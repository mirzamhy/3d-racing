/**
 * Competitive Tol Trans Jawa GT3 AI Driver Controller.
 * Smoothly weaves around Indonesian highway traffic (MPV, SUV, Bus, Truk),
 * follows high-speed sweeping racing lines, and battles wheel-to-wheel!
 */

const DIFF_SETTINGS = {
  rookie: { speedScale: 0.78, cornerGrip: 0.80, rubberBand: 0.04, boostUse: 0.15 },
  pro:    { speedScale: 0.90, cornerGrip: 0.92, rubberBand: 0.055, boostUse: 0.42 },
  alien:  { speedScale: 0.99, cornerGrip: 1.02, rubberBand: 0.065, boostUse: 0.75 },
};

export function createAIController(carIndex, difficulty = 'pro') {
  const preset = DIFF_SETTINGS[difficulty] || DIFF_SETTINGS.pro;
  const skillVariance = 0.965 + (carIndex % 3) * 0.022;
  return {
    preset,
    skillVariance,
    // Prefer fast right overtaking lane (+3.6m) & middle lane (+0.2m) on Indonesian tollway
    preferredLane: [3.6, 0.2, 3.2][carIndex % 3],
    targetLane: [3.6, 0.2, 3.2][carIndex % 3],
    boostCooldown: 3 + carIndex * 1.6,
  };
}

export function computeAIInput(ai, state, track, allCars, trafficVehicles, playerState, dt) {
  const { preset, skillVariance } = ai;
  const p = state.spec.physics;

  const speed = Math.max(0, state.speed);
  const lookDist = Math.max(24, Math.min(72, 20 + speed * 0.78));

  // Scan upcoming highway bend curvature
  let maxCurv = 0;
  let signedCurvAhead = 0;
  for (let d = 18; d <= 120; d += 14) {
    const samp = track.sampleTrack(state.trackS + d);
    const ac = Math.abs(samp.curv);
    const w = 1.0 - (d - 18) / 145;
    if (ac * w > maxCurv) {
      maxCurv = ac * w;
      signedCurvAhead = samp.curv;
    }
  }

  // Choose clean highway lane avoiding both Indonesian traffic vehicles & rival GT3 cars!
  let desiredLane = ai.preferredLane;
  // Slightly lean toward inside of sweeping highway curves
  desiredLane += Math.sign(signedCurvAhead) * Math.min(1.6, Math.abs(signedCurvAhead) * 280);

  // Check traffic ahead within 65m
  const candidateLanes = [3.8, 0.0, -3.8]; // Fast right, Middle, Slow left
  let blockedCurrent = false;
  const isLaneBlocked = (laneLat, checkDist) => {
    if (trafficVehicles) {
      for (const tv of trafficVehicles) {
        if (tv.dir < 0) continue;
        let ds = tv.s - state.trackS;
        if (ds < -track.length * 0.5) ds += track.length;
        if (ds > track.length * 0.5) ds -= track.length;
        if (ds > -4 && ds < checkDist && Math.abs(tv.lateral - laneLat) < tv.spec.halfW + 1.55) {
          return true;
        }
      }
    }
    for (const other of allCars) {
      if (other === state) continue;
      let ds = other.trackS - state.trackS;
      if (ds < -track.length * 0.5) ds += track.length;
      if (ds > track.length * 0.5) ds -= track.length;
      if (ds > 1 && ds < 24 && Math.abs(other.lateral - laneLat) < 2.6) {
        return true;
      }
    }
    return false;
  };

  const scanRange = Math.max(28, speed * 1.15);
  if (isLaneBlocked(desiredLane, scanRange)) {
    blockedCurrent = true;
    // Pick the clearest available toll lane
    for (const cand of candidateLanes) {
      if (!isLaneBlocked(cand, scanRange)) {
        desiredLane = cand;
        blockedCurrent = false;
        break;
      }
    }
  }

  desiredLane = Math.max(-5.1, Math.min(5.2, desiredLane));
  ai.targetLane += (desiredLane - ai.targetLane) * Math.min(1, dt * 3.0);

  const targetSamp = track.sampleTrack(state.trackS + lookDist);
  const tx = targetSamp.pos.x + targetSamp.right.x * ai.targetLane;
  const tz = targetSamp.pos.z + targetSamp.right.z * ai.targetLane;

  const targetYaw = Math.atan2(-(tx - state.pos.x), -(tz - state.pos.z));
  let yawErr = targetYaw - state.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;

  // Scaled steering matching our weighty speed-sensitive physics rack
  const steerGain = 3.2 + (speed / 75) * 3.5;
  const steer = Math.max(-1, Math.min(1, yawErr * steerGain));

  const latLimit = p.gripG * 9.81 * preset.cornerGrip * 1.05;
  const cornerSpeed =
    maxCurv > 0.0012 ? Math.sqrt(latLimit / Math.max(0.0012, maxCurv)) : p.topSpeed * 1.1;

  let rbMult = 1.0;
  if (playerState && !state.finished) {
    const gap = playerState.totalProgress - state.totalProgress;
    if (gap > 85) rbMult = 1.0 + preset.rubberBand;
    else if (gap < -150) rbMult = 1.0 - preset.rubberBand * 0.7;
  }

  let targetSpeed = Math.min(p.topSpeed * preset.speedScale * skillVariance * rbMult, cornerSpeed);
  if (blockedCurrent) targetSpeed = Math.min(targetSpeed, 26);

  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed - 1.0) {
    throttle = Math.min(1, (targetSpeed - speed) / 6.5 + 0.4);
  } else if (speed > targetSpeed + 2.5) {
    brake = Math.min(1, (speed - targetSpeed) / 14);
  } else {
    throttle = 0.25;
  }

  ai.boostCooldown = Math.max(0, ai.boostCooldown - dt);
  let boost = false;
  if (
    !blockedCurrent &&
    maxCurv < 0.0018 &&
    Math.abs(steer) < 0.16 &&
    speed > 42 &&
    state.ers > 0.55 &&
    ai.boostCooldown <= 0 &&
    Math.random() < preset.boostUse
  ) {
    boost = true;
  }
  if (state.ers < 0.2) ai.boostCooldown = 5.0;

  if (state.finished) {
    throttle = speed < 24 ? 0.25 : 0;
    brake = speed > 30 ? 0.35 : 0;
    boost = false;
  }

  return { throttle, brake, steer, handbrake: false, boost, manual: false };
}
