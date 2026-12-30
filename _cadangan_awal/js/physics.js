import * as THREE from 'three';

/**
 * Forza Horizon-inspired Weighty GT3 Vehicle Dynamics.
 * Authentic 1,300 kg inertia:
 *  - 0 -> 100 km/h in ~3.2s (not arcade 1.1s rocket!)
 *  - 100 -> 200 km/h in ~6.3s, top speed ~285-290 km/h in 6th gear
 *  - Progressive speed-sensitive Ackermann steering rack with caster self-centering
 *  - Real lateral G grip limit (~1.5G - 1.85G w/ downforce) + authentic outward weight transfer
 *  - 4-wheel suspension pitch/roll + expansion joint jolt every 35m
 */

// 6-speed GT3 sequential gear ceiling speeds (m/s)
const GEAR_MAX_SPEED = [0, 21.5, 33.0, 45.5, 58.0, 70.0, 84.5];
const GEAR_MIN_SPEED = [0,  0.0, 14.5, 25.5, 37.5, 49.5, 61.0];

export function createCarPhysicsState(spec, { isPlayer = false, name = '' } = {}) {
  return {
    spec,
    isPlayer,
    displayName: name || spec.shortName,
    pos: new THREE.Vector3(0, 0, 0),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    yawRate: 0,
    steerInput: 0,       // -1..+1 smoothed steering wheel position (+ = left)
    wheelSteerRad: 0,    // actual front wheel steering angle in radians
    speed: 0,
    lateralSpeed: 0,
    latG: 0,
    longG: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    boost: false,
    ers: 1.0,
    gear: 1,
    rpm: 1350,
    onLimiter: false,
    shiftPopTimer: 0,
    shiftCutTimer: 0,
    slipRatio: 0,
    drifting: false,
    slipstream: false,
    surface: 'TOL ASPAL',
    wallHitIntensity: 0,
    carHitIntensity: 0,
    kerbIntensity: 0,

    // Suspension visual state (spring-damper pitch, roll, heave)
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    heave: 0,
    heaveVel: 0,
    prevSpeed: 0,
    lastJointIdx: -1,

    // Progression & race telemetry
    trackS: 0,
    lateral: 0,
    lap: 1,
    totalProgress: 0,
    checkpointMask: 0,
    lapStartTime: 0,
    bestLapTime: Infinity,
    lastLapTime: 0,
    finished: false,
    finishTime: 0,
    topSpeedKmh: 0,
    wrongWay: false,
    wrongWayTimer: 0,
  };
}

export function placeCarOnGrid(state, track, slotIndex) {
  // Staggered 2x2 grid in the 3 toll lanes behind Gerbang Tol Warugunung
  const gs = track.wrapS(-14 - slotIndex * 9.5);
  const glat = slotIndex % 2 === 0 ? -2.2 : 2.6;
  const samp = track.sampleTrack(gs);

  state.pos.set(samp.pos.x + samp.right.x * glat, samp.pos.y, samp.pos.z + samp.right.z * glat);
  state.vel.set(0, 0, 0);
  state.yaw = samp.yaw;
  state.yawRate = 0;
  state.steerInput = 0;
  state.wheelSteerRad = 0;
  state.speed = 0;
  state.lateralSpeed = 0;
  state.latG = 0;
  state.longG = 0;
  state.throttle = 0;
  state.brake = 0;
  state.handbrake = false;
  state.boost = false;
  state.ers = 1.0;
  state.gear = 1;
  state.rpm = 1350;
  state.onLimiter = false;
  state.shiftPopTimer = 0;
  state.shiftCutTimer = 0;
  state.pitch = 0; state.pitchVel = 0;
  state.roll = 0; state.rollVel = 0;
  state.heave = 0; state.heaveVel = 0;
  state.prevSpeed = 0;
  state.lastJointIdx = Math.floor(gs / 35);
  state.trackS = gs;
  state.lateral = glat;
  state.lap = 1;
  state.totalProgress = -14 - slotIndex * 9.5;
  state.checkpointMask = 0;
  state.lapStartTime = 0;
  state.bestLapTime = Infinity;
  state.lastLapTime = 0;
  state.finished = false;
  state.finishTime = 0;
  state.topSpeedKmh = 0;
  state.wrongWay = false;
  state.wrongWayTimer = 0;
}

export function resetCarToTrack(state, track) {
  const samp = track.sampleTrack(state.trackS);
  state.pos.copy(samp.pos);
  state.vel.set(0, 0, 0);
  state.yaw = samp.yaw;
  state.yawRate = 0;
  state.speed = 0;
  state.lateralSpeed = 0;
  state.steerInput = 0;
  state.wrongWay = false;
  state.wrongWayTimer = 0;
}

export function stepCarPhysics(state, input, track, dt, { raceTime, totalLaps, canMove, allCars }) {
  const p = state.spec.physics;
  state.wallHitIntensity = 0;
  state.carHitIntensity = 0;
  state.kerbIntensity = 0;
  if (state.shiftPopTimer > 0) state.shiftPopTimer = Math.max(0, state.shiftPopTimer - dt);
  if (state.shiftCutTimer > 0) state.shiftCutTimer = Math.max(0, state.shiftCutTimer - dt);

  // Smooth throttle & brake pedal inertia (feels weighted like real pedals, not digital 0/1 switches!)
  const rawThrottle = Math.max(0, Math.min(1, input.throttle || 0));
  const rawBrake = Math.max(0, Math.min(1, input.brake || 0));
  state.throttle += (rawThrottle - state.throttle) * Math.min(1, dt * (rawThrottle > state.throttle ? 9.5 : 14.0));
  state.brake += (rawBrake - state.brake) * Math.min(1, dt * (rawBrake > state.brake ? 11.0 : 15.0));

  // Countdown launch-control revving on the starting grid
  if (!canMove) {
    const launchRpm = 1350 + state.throttle * (p.redlineRpm * 0.68 - 1350);
    state.rpm += (launchRpm - state.rpm) * Math.min(1, dt * 8.5);
    state.onLimiter = state.throttle > 0.85 && state.rpm > p.redlineRpm * 0.65;
    state.steerInput += ((input.steer || 0) - state.steerInput) * Math.min(1, dt * 5.0);
    state.wheelSteerRad = state.steerInput * 0.36;
    state.pitch = -state.throttle * 0.008;
    state.roll = 0;
    return null;
  }

  // Current forward (-Z rotated by yaw) and right (+X rotated by yaw) basis vectors
  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);
  const rx = Math.cos(state.yaw);
  const rz = -Math.sin(state.yaw);

  let vFwd = state.vel.x * fx + state.vel.z * fz;
  let vLat = state.vel.x * rx + state.vel.z * rz;
  const absV = Math.abs(vFwd);

  const proj = track.projectToTrack(state.pos.x, state.pos.z, state.trackS);
  state.surface = proj.surface;
  state.lateral = proj.lateral;

  // Slipstream drafting behind rival GT3 cars on Tol Trans Jawa!
  let slipstream = false;
  if (vFwd > 34 && allCars) {
    for (const other of allCars) {
      if (other === state) continue;
      const dx = other.pos.x - state.pos.x;
      const dz = other.pos.z - state.pos.z;
      const ahead = dx * fx + dz * fz;
      const side = Math.abs(dx * rx + dz * rz);
      if (ahead > 4.5 && ahead < 30 && side < 2.2) {
        slipstream = true;
        break;
      }
    }
  }
  state.slipstream = slipstream;

  // ERS / Push-to-Pass boost (realistic +14% electric torque boost, NOT cartoon hyperspeed!)
  const wantsBoost = Boolean(input.boost) && vFwd > 12 && state.ers > 0.04;
  state.boost = wantsBoost;
  if (wantsBoost) {
    state.ers = Math.max(0, state.ers - dt * 0.22);
  } else {
    const regen = 0.032 + (state.brake > 0.25 ? 0.085 : 0) + (slipstream ? 0.045 : 0);
    state.ers = Math.min(1, state.ers + dt * regen);
  }

  // ---------- WEIGHTED FORZA-STYLE STEERING RACK ----------
  const rawSteer = Math.max(-1, Math.min(1, input.steer || 0));
  const speedKmh = absV * 3.6;
  // Progressive steering rack speed: heavier at high speed, quick caster self-centering when released
  const isReturning = Math.abs(rawSteer) < 0.05 || Math.sign(rawSteer) !== Math.sign(state.steerInput);
  const rackRate = isReturning ? 7.2 : Math.max(2.6, 5.2 - (speedKmh / 280) * 2.4);
  state.steerInput += (rawSteer - state.steerInput) * Math.min(1, dt * rackRate);

  // Speed-dependent front wheel max lock angle (Ackermann stability at 260 km/h!)
  //   0 km/h -> 0.44 rad (~25 deg)
  // 120 km/h -> 0.14 rad (~8.0 deg)
  // 220 km/h -> 0.068 rad (~3.9 deg)
  // 280 km/h -> 0.048 rad (~2.7 deg)
  const maxWheelAngle = 0.44 / (1.0 + Math.pow(absV / 17.5, 1.48));
  state.wheelSteerRad = state.steerInput * maxWheelAngle;

  // ---------- REALISTIC POWER / TORQUE / DRAG LONGITUDINAL PHYSICS ----------
  const onShoulder = state.surface === 'BAHU JALAN';
  const gripMult = onShoulder ? 0.82 : 1.0;
  state.handbrake = Boolean(input.handbrake);

  let accelFwd = 0;

  // Engine drive force from real power/torque curve (P = F * v, capped by tire traction limit ~1.05G!)
  if (state.throttle > 0.01 && state.shiftCutTimer <= 0) {
    const gIdx = Math.max(1, Math.min(6, state.gear));
    // RPM torque efficiency curve (strongest between 4500..7800 RPM)
    const rpmFrac = (state.rpm - 1200) / (p.redlineRpm - 1200);
    const torqueShape = 0.72 + 0.34 * Math.sin(Math.min(1, Math.max(0, rpmFrac)) * Math.PI * 0.85);

    const effPower = p.peakPowerW * (wantsBoost ? 1.18 : 1.0) * torqueShape;
    // Physical force F = P / max(v, 11.5) capped by rear tire traction (~10.4 m/s^2 = 0-100 in ~3.2s!)
    const rawDriveAccel = effPower / (p.mass * Math.max(12.2, vFwd + 3.5));
    const tractionCap = (10.5 * gripMult) * (wantsBoost ? 1.08 : 1.0);
    let driveAccel = Math.min(tractionCap, rawDriveAccel);

    // Gear rev-limiter soft cut
    const gearCeil = GEAR_MAX_SPEED[gIdx] * (wantsBoost ? 1.06 : 1.0);
    if (vFwd > gearCeil && (input.manual || gIdx === 6)) {
      driveAccel *= 0.05;
      state.onLimiter = true;
    } else {
      state.onLimiter = false;
    }

    accelFwd += state.throttle * driveAccel;
  } else {
    state.onLimiter = false;
  }

  // Progressive GT3 Braking (1.5G + aero downforce!) or gentle Reverse
  if (state.brake > 0.01) {
    if (vFwd > 0.8) {
      const aeroBrakeBonus = 1.0 + p.aeroDownforce * vFwd * vFwd * 0.65;
      accelFwd -= state.brake * p.brakeDecel * gripMult * aeroBrakeBonus;
    } else {
      accelFwd -= state.brake * 6.8;
    }
  }

  if (state.handbrake && absV > 1.5) {
    accelFwd -= Math.sign(vFwd) * 9.5;
  }

  // Authentic quadratic aerodynamic drag + engine braking + rolling resistance
  const slipDragMult = slipstream ? 0.78 : 1.0;
  const aeroDragDecel = p.aeroDrag * slipDragMult * vFwd * Math.abs(vFwd);
  const engineBraking = state.throttle < 0.05 && vFwd > 2 ? 0.95 + (state.rpm / p.redlineRpm) * 1.15 : 0;
  const rollResist = (onShoulder ? 0.55 : 0.14) * Math.sign(vFwd) * Math.min(1, absV);

  accelFwd -= aeroDragDecel + engineBraking + rollResist;
  // Real road slope gravity component
  accelFwd -= proj.sample.tangent.y * 9.81;

  vFwd += accelFwd * dt;
  const absTop = p.topSpeed * (wantsBoost ? 1.065 : 1.0) * (slipstream ? 1.035 : 1.0);
  vFwd = Math.max(-16, Math.min(absTop, vFwd));

  // ---------- WEIGHTED LATERAL & YAW BICYCLE DYNAMICS ----------
  const downforceFactor = 1.0 + p.aeroDownforce * vFwd * vFwd;
  const maxLatAccel = p.gripG * 9.81 * gripMult * downforceFactor; // ~15-19 m/s^2

  // Kinematic Ackermann yaw rate from wheel steering angle & wheelbase
  const rawYawTarget = (vFwd * Math.tan(state.wheelSteerRad)) / p.wheelbase;
  // Clamp by real tire lateral grip ceiling so the car NEVER snaps unrealistically at 250 km/h!
  const maxGripYaw = maxLatAccel / Math.max(6.5, Math.abs(vFwd));
  const clampedYawTarget =
    Math.sign(rawYawTarget) * Math.min(Math.abs(rawYawTarget), maxGripYaw * (state.handbrake ? 1.38 : 1.0));

  // Heavy chassis yaw rotational inertia
  const yawResponse = state.handbrake ? 4.8 : 7.8;
  state.yawRate += (clampedYawTarget - state.yawRate) * Math.min(1, dt * yawResponse);
  state.yaw += state.yawRate * dt;

  // Real centrifugal lateral velocity: turning LEFT (yawRate > 0) pushes mass RIGHT (+vLat)!
  const centrifugal = state.yawRate * vFwd;
  vLat += centrifugal * dt * (state.handbrake ? 0.65 : 0.24);

  // Pacejka-like lateral tire grip damping (high grip when planted, slides smoothly on handbrake)
  const tireLatStiffness = (state.handbrake ? 2.6 : 8.2) * gripMult * Math.min(1.4, downforceFactor);
  vLat *= Math.exp(-tireLatStiffness * dt);

  // Recompute world XZ velocity
  const nfx = -Math.sin(state.yaw);
  const nfz = -Math.cos(state.yaw);
  const nrx = Math.cos(state.yaw);
  const nrz = -Math.sin(state.yaw);

  state.vel.x = nfx * vFwd + nrx * vLat;
  state.vel.z = nfz * vFwd + nrz * vLat;

  state.pos.x += state.vel.x * dt;
  state.pos.z += state.vel.z * dt;

  // Post-move track projection & elevation follow
  const postProj = track.projectToTrack(state.pos.x, state.pos.z, state.trackS);
  state.pos.y = postProj.y;

  // Smooth Tol Guardrail (left) & Concrete New Jersey Median (right) deflection
  const minLat = track.wallLeft + 1.08;
  const maxLat = track.wallRight - 1.08;
  if (postProj.lateral < minLat || postProj.lateral > maxLat) {
    const clampedLat = postProj.lateral < minLat ? minLat : maxLat;
    const wallSide = postProj.lateral < minLat ? -1 : 1;
    const samp = postProj.sample;

    state.pos.x = samp.pos.x + samp.right.x * clampedLat;
    state.pos.z = samp.pos.z + samp.right.z * clampedLat;

    const vDotR = state.vel.x * samp.right.x + state.vel.z * samp.right.z;
    if (vDotR * wallSide > 0) {
      state.wallHitIntensity = Math.min(1, Math.abs(vDotR) / 14);
      state.vel.x -= samp.right.x * vDotR * 1.15;
      state.vel.z -= samp.right.z * vDotR * 1.15;
      state.vel.multiplyScalar(0.94);
    }
    let yawDiff = samp.yaw - state.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    state.yaw += yawDiff * Math.min(1, dt * 6.5);
  }

  // Update telemetry
  state.speed = state.vel.x * nfx + state.vel.z * nfz;
  state.lateralSpeed = state.vel.x * nrx + state.vel.z * nrz;
  const kmh = Math.abs(state.speed) * 3.6;
  if (kmh > state.topSpeedKmh) state.topSpeedKmh = kmh;

  state.latG = (state.yawRate * state.speed) / 9.81;
  state.longG = (state.speed - state.prevSpeed) / Math.max(0.001, dt * 9.81);
  state.prevSpeed = state.speed;

  state.slipRatio = Math.min(1, Math.abs(state.lateralSpeed) / Math.max(7, Math.abs(state.speed) * 0.28));
  state.drifting = Math.abs(state.speed) > 16 && (state.slipRatio > 0.42 || (state.handbrake && Math.abs(state.lateralSpeed) > 3.2));
  if (onShoulder && Math.abs(state.speed) > 12) {
    state.kerbIntensity = Math.min(0.65, Math.abs(state.speed) / 60);
  }

  // ---------- 6-SPEED SEQUENTIAL GEARBOX WITH REAL HYSTERESIS ----------
  const prevGear = state.gear;
  if (state.speed < -0.6) {
    state.gear = -1;
  } else if (input.manual) {
    if (input.shiftUp && state.gear < 6) state.gear++;
    if (input.shiftDown && state.gear > 1) state.gear--;
    if (state.gear < 1) state.gear = 1;
  } else {
    if (state.gear < 1) state.gear = 1;
    // Upshift near redline, downshift cleanly below torque band (prevents gear hunting!)
    if (state.gear < 6 && state.speed > GEAR_MAX_SPEED[state.gear] * 0.96) {
      state.gear++;
    } else if (state.gear > 1 && state.speed < GEAR_MIN_SPEED[state.gear]) {
      state.gear--;
    }
  }

  if (state.gear !== prevGear && Math.abs(state.speed) > 12) {
    state.shiftPopTimer = 0.22;
    state.shiftCutTimer = state.gear > prevGear ? 0.065 : 0.03; // Crisp sequential upshift ignition cut!
  }

  const gIdx = Math.max(1, Math.min(6, state.gear));
  const gLow = gIdx === 1 ? 0 : GEAR_MIN_SPEED[gIdx] * 0.78;
  const gHigh = GEAR_MAX_SPEED[gIdx];
  const gearProgress = Math.max(0, Math.min(1.04, (Math.abs(state.speed) - gLow) / Math.max(10, gHigh - gLow)));
  const idleRpm = 1250;
  const targetRpm = idleRpm + gearProgress * (p.redlineRpm - idleRpm) + (state.throttle > 0.1 && gIdx === 1 && absV < 8 ? 1100 * state.throttle : 0);
  state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 13.0);
  state.rpm = Math.max(1150, Math.min(p.redlineRpm + 250, state.rpm));

  // ---------- SPRING-DAMPER CHASSIS SUSPENSION (WEIGHTY FORZA FEEL!) ----------
  // Pitch: dive forward (+x) when braking hard, squat back (-x) on launch!
  const pitchTarget = Math.max(-0.034, Math.min(0.044, -state.longG * 0.022));
  const pitchForce = (pitchTarget - state.pitch) * 65 - state.pitchVel * 11;
  state.pitchVel += pitchForce * dt;
  state.pitch += state.pitchVel * dt;

  // Roll: lean outward smoothly with lateral G-force
  const rollTarget = Math.max(-0.052, Math.min(0.052, -state.latG * 0.026));
  const rollForce = (rollTarget - state.roll) * 58 - state.rollVel * 10;
  state.rollVel += rollForce * dt;
  state.roll += state.rollVel * dt;

  // Vertical road suspension heave + subtle concrete tollway expansion joint impulse every 35m!
  const jointIdx = Math.floor(postProj.s / 35);
  if (jointIdx !== state.lastJointIdx && Math.abs(state.speed) > 15) {
    state.lastJointIdx = jointIdx;
    state.heaveVel += 0.14 * Math.min(1, Math.abs(state.speed) / 65);
  }
  const heaveForce = -state.heave * 110 - state.heaveVel * 14;
  state.heaveVel += heaveForce * dt;
  state.heave += state.heaveVel * dt;

  // ---------- LAP & CHECKPOINT PROGRESSION ----------
  const prevS = state.trackS;
  const newS = postProj.s;
  state.trackS = newS;

  const dotForward = nfx * postProj.sample.tangent.x + nfz * postProj.sample.tangent.z;
  if (dotForward < -0.35 && state.speed > 3) {
    state.wrongWayTimer += dt;
    if (state.wrongWayTimer > 0.8) state.wrongWay = true;
  } else {
    state.wrongWayTimer = 0;
    state.wrongWay = false;
  }

  const frac = newS / track.length;
  if (frac > 0.18 && frac < 0.42) state.checkpointMask |= 1;
  if (frac > 0.45 && frac < 0.72) state.checkpointMask |= 2;
  if (frac > 0.74 && frac < 0.96) state.checkpointMask |= 4;

  let lapEvent = null;
  const crossedForward = prevS > track.length * 0.78 && newS < track.length * 0.22;
  if (crossedForward && (state.checkpointMask & 7) === 7 && !state.finished) {
    const lapTime = raceTime - state.lapStartTime;
    state.lastLapTime = lapTime;
    const isBest = lapTime < state.bestLapTime;
    if (isBest) state.bestLapTime = lapTime;
    state.lapStartTime = raceTime;
    state.checkpointMask = 0;

    if (state.lap >= totalLaps) {
      state.finished = true;
      state.finishTime = raceTime;
      lapEvent = { type: 'FINISH', lapTime, isBest };
    } else {
      state.lap++;
      lapEvent = { type: 'LAP', lap: state.lap, lapTime, isBest };
    }
  }

  const effectiveS =
    state.lap === 1 && state.checkpointMask === 0 && newS > track.length * 0.75
      ? newS - track.length
      : newS;
  state.totalProgress = (state.lap - 1) * track.length + effectiveS;
  if (state.finished) {
    state.totalProgress = totalLaps * track.length + 10000 - state.finishTime;
  }

  return lapEvent;
}

export function resolveCarCollisions(cars) {
  const minDist = 2.38;
  const minDist2 = minDist * minDist;

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < minDist2) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minDist - d) * 0.52;

        a.pos.x -= nx * overlap;
        a.pos.z -= nz * overlap;
        b.pos.x += nx * overlap;
        b.pos.z += nz * overlap;

        const rvx = b.vel.x - a.vel.x;
        const rvz = b.vel.z - a.vel.z;
        const relNorm = rvx * nx + rvz * nz;

        if (relNorm < 0) {
          const impulse = -relNorm * 0.62;
          a.vel.x -= nx * impulse;
          a.vel.z -= nz * impulse;
          b.vel.x += nx * impulse;
          b.vel.z += nz * impulse;

          const hit = Math.min(1, Math.abs(relNorm) / 14);
          a.carHitIntensity = Math.max(a.carHitIntensity, hit);
          b.carHitIntensity = Math.max(b.carHitIntensity, hit);
        }
      }
    }
  }
}
