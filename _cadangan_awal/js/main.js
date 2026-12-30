import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { CAR_CATALOG, preloadAllCars, createCarInstance } from './cars.js';
import { TRACK_CATALOG, TIME_PRESETS, buildTrack, buildSkyEnvironment } from './track.js';
import { preloadTrafficModels, TollTrafficManager } from './traffic.js';
import {
  createCarPhysicsState,
  placeCarOnGrid,
  resetCarToTrack,
  stepCarPhysics,
  resolveCarCollisions,
} from './physics.js';
import { createAIController, computeAIInput } from './ai.js';
import { RacingAudio } from './audio.js';
import { RacingVFX } from './vfx.js';

// ---------- DOM References ----------
const canvas = document.getElementById('game-canvas');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBar = document.getElementById('loading-bar');
const loadingText = document.getElementById('loading-text');
const garageOverlay = document.getElementById('garage-overlay');
const raceHud = document.getElementById('race-hud');
const pauseOverlay = document.getElementById('pause-overlay');
const finishOverlay = document.getElementById('finish-overlay');

const elCarList = document.getElementById('car-list');
const elTrackList = document.getElementById('track-list');
const elTimeList = document.getElementById('time-list');
const elLapList = document.getElementById('lap-list');
const elDiffList = document.getElementById('diff-list');
const elTransList = document.getElementById('trans-list');

const elSpecNum = document.getElementById('spec-number');
const elSpecBrand = document.getElementById('spec-brand');
const elSpecName = document.getElementById('spec-name');
const elSpecDesc = document.getElementById('spec-desc');
const elSpecEngine = document.getElementById('spec-engine');
const elStatSpeed = document.getElementById('stat-speed');
const elStatAccel = document.getElementById('stat-accel');
const elStatGrip = document.getElementById('stat-grip');
const elStatBrake = document.getElementById('stat-brake');
const elGarageBestLap = document.getElementById('garage-best-lap');

const elHudPos = document.getElementById('hud-pos');
const elHudLap = document.getElementById('hud-lap');
const elHudLapTotal = document.getElementById('hud-lap-total');
const elHudStandings = document.getElementById('hud-standings');
const elHudRaceTime = document.getElementById('hud-race-time');
const elHudLapTime = document.getElementById('hud-lap-time');
const elHudBestTime = document.getElementById('hud-best-time');
const elHudBanner = document.getElementById('hud-banner');
const elWrongWay = document.getElementById('wrong-way');
const elHudTrackName = document.getElementById('hud-track-name');
const elHudCamName = document.getElementById('hud-cam-name');
const elHudErsPct = document.getElementById('hud-ers-pct');
const elHudErsBar = document.getElementById('hud-ers-bar');
const elHudSurface = document.getElementById('hud-surface');
const elHudDrift = document.getElementById('hud-drift');
const elHudSlip = document.getElementById('hud-slipstream');
const elHudRpmBar = document.getElementById('hud-rpm-bar');
const elHudGear = document.getElementById('hud-gear');
const elHudTransMode = document.getElementById('hud-trans-mode');
const elHudSpeed = document.getElementById('hud-speed');
const elHudThrottle = document.getElementById('hud-throttle-bar');
const elHudBrake = document.getElementById('hud-brake-bar');
const elHudRpm = document.getElementById('hud-rpm');
const elShiftLights = Array.from(document.querySelectorAll('#shift-lights span'));
const elCountdownBox = document.getElementById('countdown-box');
const elCountdownText = document.getElementById('countdown-text');
const elStartLights = Array.from(document.querySelectorAll('#start-lights .light-pod'));
const elMinimap = document.getElementById('minimap-canvas');
const minimapCtx = elMinimap.getContext('2d');

// ---------- Core Renderer & HDR Post-Processing Pipeline ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const pmrem = new THREE.PMREMGenerator(renderer);
const showroomEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.15, 3200);
const audio = new RacingAudio();

// HDR EffectComposer for cinematic Forza-style headlight/brake/sunset bloom
let composer = null;
let renderPass = null;
let bloomPass = null;

function setupComposer(activeScene, bloomStrength = 0.36) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (composer) composer.dispose();

  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  composer = new EffectComposer(renderer, rt);
  renderPass = new RenderPass(activeScene, camera);
  bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), bloomStrength, 0.55, 1.32);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(w, h);
}

// ---------- Game Configuration & State ----------
const config = {
  carId: CAR_CATALOG[0].id,
  trackId: TRACK_CATALOG[0].id,
  timeId: 'sunset',
  laps: 2,
  difficulty: 'pro',
  manual: false,
};

let appMode = 'loading';
let paused = false;

// Garage state
let garageScene = null;
let garageControls = null;
let garageCar = null;
let garageSpin = 0;
let garageRevHeld = false;
let garageRevRpm = 1250;

// Race state
let raceScene = null;
let raceEnvTex = null;
let trackData = null;
let trafficMgr = null;
let vfx = null;
let racers = [];
let playerRacer = null;
let raceClock = 0;
let countdownTimer = 0;
let lastCountdownStep = -1;
let raceStarted = false;
let finishShown = false;
let bannerTimer = 0;

// Forza-style Weighted Camera State
const CAM_MODES = ['CHASE', 'CLOSE', 'HOOD', 'COCKPIT'];
let camModeIdx = 0;
let camYaw = 0;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

// Input state
const keys = {};
let shiftUpQueued = false;
let shiftDownQueued = false;

// ---------- Helpers ----------
function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec * 1000) % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getBestLapKey(trackId) {
  return `apex_gt3_tol_best_${trackId}`;
}
function loadTrackBestLap(trackId) {
  try {
    const v = parseFloat(localStorage.getItem(getBestLapKey(trackId)));
    return Number.isFinite(v) && v > 8 ? v : Infinity;
  } catch {
    return Infinity;
  }
}
function saveTrackBestLap(trackId, sec) {
  try {
    const prev = loadTrackBestLap(trackId);
    if (sec < prev) {
      localStorage.setItem(getBestLapKey(trackId), sec.toFixed(4));
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function showBanner(text, duration = 2.2) {
  elHudBanner.textContent = text;
  elHudBanner.classList.remove('hidden');
  bannerTimer = duration;
}

// ---------- Garage Scene ----------
function initGarageScene() {
  garageScene = new THREE.Scene();
  garageScene.background = new THREE.Color(0x090d16);
  garageScene.fog = new THREE.FogExp2(0x090d16, 0.022);
  garageScene.environment = showroomEnvTex;
  garageScene.environmentIntensity = 1.05;

  // Glossy dark epoxy showroom turntable
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(38, 72),
    new THREE.MeshStandardMaterial({ color: 0x141924, roughness: 0.24, metalness: 0.42 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  garageScene.add(floor);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.45, 3.60, 72),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.55, 0.15), side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  garageScene.add(ring);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(3.78, 3.83, 72),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.7, 2.2), transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.012;
  garageScene.add(innerRing);

  const grid = new THREE.GridHelper(48, 36, 0x24304a, 0x161d2b);
  grid.position.y = 0.005;
  garageScene.add(grid);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.8);
  keyLight.position.set(-5.5, 8.8, -5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  Object.assign(keyLight.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
  garageScene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x52a8ff, 1.9);
  rimLight.position.set(6, 5, 7);
  garageScene.add(rimLight);

  const fillLight = new THREE.HemisphereLight(0xaac8ff, 0x161922, 0.75);
  garageScene.add(fillLight);

  for (const x of [-2.4, 2.4]) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.08, 6.2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.0, 2.2) })
    );
    bar.position.set(x, 5.2, 0);
    garageScene.add(bar);
  }

  garageControls = new OrbitControls(camera, renderer.domElement);
  garageControls.enableDamping = true;
  garageControls.dampingFactor = 0.06;
  garageControls.enablePan = false;
  garageControls.minDistance = 4.2;
  garageControls.maxDistance = 12.5;
  garageControls.maxPolarAngle = Math.PI * 0.485;
  garageControls.target.set(0, 0.65, 0);
  garageControls.autoRotate = true;
  garageControls.autoRotateSpeed = 0.72;
}

function showGarageCar(carId) {
  config.carId = carId;
  if (garageCar) {
    garageScene.remove(garageCar.root);
    garageCar = null;
  }
  garageCar = createCarInstance(carId, { withHeadlightBeams: false });
  garageCar.setHeadlights(0, true);
  garageScene.add(garageCar.root);

  const spec = CAR_CATALOG.find((c) => c.id === carId);
  audio.setProfile(spec.soundProfile);

  elSpecNum.textContent = `#${spec.number}`;
  elSpecBrand.textContent = spec.brand;
  elSpecName.textContent = spec.name;
  elSpecDesc.textContent = spec.desc;
  elSpecEngine.textContent = spec.engine;
  elStatSpeed.style.width = `${spec.stats.speed}%`;
  elStatAccel.style.width = `${spec.stats.accel}%`;
  elStatGrip.style.width = `${spec.stats.grip}%`;
  elStatBrake.style.width = `${spec.stats.brake}%`;

  document.querySelectorAll('.car-card').forEach((el) => {
    el.classList.toggle('active', el.dataset.id === carId);
  });
}

function updateGarageBestLapUI() {
  const best = loadTrackBestLap(config.trackId);
  elGarageBestLap.textContent = `Rekor Rute: ${formatTime(best)}`;
}

function enterGarage() {
  appMode = 'garage';
  paused = false;
  garageRevHeld = false;
  audio.silenceEngine();

  if (trafficMgr) { trafficMgr.dispose(); trafficMgr = null; }
  if (trackData) { trackData.dispose(); trackData = null; }
  if (vfx) { vfx.dispose(); vfx = null; }
  if (raceEnvTex) { raceEnvTex.dispose(); raceEnvTex = null; }
  raceScene = null;
  racers = [];
  playerRacer = null;

  renderer.toneMappingExposure = 0.96;
  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(-5.6, 2.05, -5.8);
  garageControls.enabled = true;
  garageControls.target.set(0, 0.65, 0);
  garageControls.update();

  showGarageCar(config.carId);
  updateGarageBestLapUI();
  setupComposer(garageScene, 0.28);

  raceHud.classList.add('hidden');
  pauseOverlay.classList.remove('visible');
  finishOverlay.classList.remove('visible');
  garageOverlay.classList.add('visible');
}

// ---------- Build Garage UI ----------
function buildGarageUI() {
  elCarList.innerHTML = '';
  for (const car of CAR_CATALOG) {
    const btn = document.createElement('button');
    btn.className = 'car-card';
    btn.dataset.id = car.id;
    btn.innerHTML = `
      <div class="car-swatch" style="background:${car.swatchBg}">#${car.number}</div>
      <div class="car-card-info">
        <strong>${car.name}</strong>
        <span>${car.brand}</span>
      </div>
    `;
    btn.onclick = () => showGarageCar(car.id);
    elCarList.appendChild(btn);
  }

  elTrackList.innerHTML = '';
  for (const tr of TRACK_CATALOG) {
    const btn = document.createElement('button');
    btn.className = 'track-btn';
    btn.dataset.id = tr.id;
    btn.innerHTML = `
      <div>
        <strong>${tr.name}</strong>
        <small>${tr.subtitle}</small>
      </div>
      <span class="track-len">${tr.lengthLabel}</span>
    `;
    btn.onclick = () => {
      config.trackId = tr.id;
      config.timeId = tr.defaultTime;
      syncOptionButtons();
      updateGarageBestLapUI();
    };
    elTrackList.appendChild(btn);
  }

  elTimeList.innerHTML = '';
  for (const key of ['sunset', 'day', 'night']) {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.val = key;
    btn.textContent = TIME_PRESETS[key].label;
    btn.onclick = () => {
      config.timeId = key;
      syncOptionButtons();
    };
    elTimeList.appendChild(btn);
  }

  elLapList.innerHTML = '';
  for (const n of [1, 2, 3]) {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.val = String(n);
    btn.textContent = `${n}`;
    btn.onclick = () => {
      config.laps = n;
      syncOptionButtons();
    };
    elLapList.appendChild(btn);
  }

  elDiffList.innerHTML = '';
  for (const [val, label] of [
    ['rookie', 'Rookie'],
    ['pro', 'Pro'],
    ['alien', 'Alien'],
  ]) {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.val = val;
    btn.textContent = label;
    btn.onclick = () => {
      config.difficulty = val;
      syncOptionButtons();
    };
    elDiffList.appendChild(btn);
  }

  elTransList.innerHTML = '';
  for (const [val, label] of [
    ['auto', 'Auto'],
    ['manual', 'Manual'],
  ]) {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.val = val;
    btn.textContent = label;
    btn.onclick = () => {
      config.manual = val === 'manual';
      syncOptionButtons();
    };
    elTransList.appendChild(btn);
  }

  syncOptionButtons();
}

function syncOptionButtons() {
  elTrackList.querySelectorAll('.track-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === config.trackId));
  elTimeList.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.val === config.timeId));
  elLapList.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.val) === config.laps));
  elDiffList.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.val === config.difficulty));
  elTransList.querySelectorAll('.chip-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.val === (config.manual ? 'manual' : 'auto'))
  );
}

// ---------- Race Initialization ----------
async function startRace() {
  await audio.init();
  appMode = 'race';
  paused = false;
  garageRevHeld = false;
  garageControls.enabled = false;

  garageOverlay.classList.remove('visible');
  pauseOverlay.classList.remove('visible');
  finishOverlay.classList.remove('visible');
  raceHud.classList.remove('hidden');

  if (trafficMgr) { trafficMgr.dispose(); trafficMgr = null; }
  if (trackData) { trackData.dispose(); trackData = null; }
  if (vfx) { vfx.dispose(); vfx = null; }
  if (raceEnvTex) { raceEnvTex.dispose(); raceEnvTex = null; }

  raceScene = new THREE.Scene();
  // Real-time sky-generated HDR IBL so GT3 clearcoat reflects the Javanese sky & highway lights!
  raceEnvTex = buildSkyEnvironment(renderer, config.timeId);
  raceScene.environment = raceEnvTex;
  raceScene.environmentIntensity = config.timeId === 'night' ? 0.85 : 1.15;

  trackData = buildTrack(raceScene, config.trackId, config.timeId);
  renderer.toneMappingExposure = trackData.time.exposure;
  setupComposer(raceScene, trackData.time.bloomStrength);

  // Spawn real Indonesian Tol Trans Jawa traffic (MPV, SUV, Sedan, Bus, Truk Boks, Pikap!)
  trafficMgr = new TollTrafficManager(raceScene, trackData, trackData.time.pjuOn);
  vfx = new RacingVFX(raceScene);

  // Place 3 AI rivals ahead + Player in P4 behind Gerbang Tol Warugunung
  const aiSpecs = CAR_CATALOG.filter((c) => c.id !== config.carId);
  const playerSpec = CAR_CATALOG.find((c) => c.id === config.carId);
  const gridSpecs = [...aiSpecs, playerSpec];

  racers = gridSpecs.map((spec, slotIdx) => {
    const isPlayer = spec.id === config.carId;
    const state = createCarPhysicsState(spec, {
      isPlayer,
      name: isPlayer ? `${spec.shortName} (YOU)` : spec.shortName,
    });
    placeCarOnGrid(state, trackData, slotIdx);

    const visual = createCarInstance(spec.id, { withHeadlightBeams: isPlayer });
    visual.setHeadlights(trackData.time.isNight ? 95 : 28, trackData.time.headlights);
    visual.root.position.copy(state.pos);
    visual.root.rotation.y = state.yaw;
    raceScene.add(visual.root);

    const ai = isPlayer ? null : createAIController(slotIdx, config.difficulty);
    return { state, visual, ai };
  });

  playerRacer = racers.find((r) => r.state.isPlayer);
  audio.setProfile(playerSpec.soundProfile);

  // Initialize weighted chase camera cleanly behind player
  const p = playerRacer.state;
  camYaw = p.yaw;
  const fx = -Math.sin(camYaw);
  const fz = -Math.cos(camYaw);
  camPos.set(p.pos.x - fx * 6.8, p.pos.y + 2.25, p.pos.z - fz * 6.8);
  camLook.set(p.pos.x + fx * 12, p.pos.y + 1.0, p.pos.z + fz * 12);
  camera.fov = 52;
  camera.updateProjectionMatrix();

  raceClock = 0;
  countdownTimer = 4.2;
  lastCountdownStep = -1;
  raceStarted = false;
  finishShown = false;
  bannerTimer = 0;

  elHudLapTotal.textContent = `/${config.laps}`;
  elHudTrackName.textContent = trackData.def.name.toUpperCase();
  elHudBestTime.textContent = formatTime(loadTrackBestLap(config.trackId));
  elHudTransMode.textContent = config.manual ? 'MAN [Q/E]' : 'AUTO';
  elHudCamName.textContent = CAM_MODES[camModeIdx];
  elHudBanner.classList.add('hidden');
  elWrongWay.classList.add('hidden');

  elCountdownBox.classList.remove('hidden');
  elCountdownText.textContent = 'GERBANG TOL SIAP';
  elStartLights.forEach((pod) => pod.classList.remove('red', 'green'));
  trackData.setGantryLights(0, false);

  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  document.getElementById('touch-controls').classList.toggle('hidden', !isTouch);
}

// ---------- Countdown Sequence ----------
function updateCountdown(dt) {
  if (raceStarted) {
    if (countdownTimer > -1.1) {
      countdownTimer -= dt;
      if (countdownTimer <= -1.1) elCountdownBox.classList.add('hidden');
    }
    return;
  }

  countdownTimer -= dt;
  const lightsLit = Math.max(0, Math.min(5, Math.floor((4.2 - countdownTimer) / 0.72)));

  if (lightsLit !== lastCountdownStep && lightsLit > 0 && lightsLit <= 5) {
    lastCountdownStep = lightsLit;
    audio.playBeep(460, 0.14, 0.22);
    elStartLights.forEach((pod, i) => {
      pod.classList.toggle('red', i < lightsLit);
      pod.classList.remove('green');
    });
    trackData.setGantryLights(lightsLit, false);
    elCountdownText.textContent = lightsLit < 4 ? 'SIAPKAN GAS...' : 'LAUNCH CONTROL!';
  }

  if (countdownTimer <= 0) {
    raceStarted = true;
    audio.playBeep(920, 0.30, 0.30);
    elStartLights.forEach((pod) => {
      pod.classList.remove('red');
      pod.classList.add('green');
    });
    trackData.setGantryLights(5, true);
    elCountdownText.textContent = 'GAS POL!!';
  }
}

function readPlayerInput() {
  const throttle = keys.w || keys.arrowup || keys.gas ? 1 : 0;
  const brake = keys.s || keys.arrowdown || keys.brake ? 1 : 0;
  const steer =
    (keys.a || keys.arrowleft || keys.left ? 1 : 0) -
    (keys.d || keys.arrowright || keys.right ? 1 : 0);
  const handbrake = Boolean(keys[' ']);
  const boost = Boolean(keys.shift || keys.boost);

  const out = {
    throttle,
    brake,
    steer,
    handbrake,
    boost,
    manual: config.manual,
    shiftUp: shiftUpQueued,
    shiftDown: shiftDownQueued,
  };
  shiftUpQueued = false;
  shiftDownQueued = false;
  return out;
}

// ---------- Forza Horizon Weighted Inertia Chase Camera ----------
const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();

function updateRaceCamera(dt) {
  const s = playerRacer.state;
  const spec = s.spec;
  const mode = CAM_MODES[camModeIdx];
  const speedNorm = Math.min(1, Math.abs(s.speed) / spec.physics.topSpeed);

  // Subtle vibration from speed, shoulder rumble, or impacts
  const shakeAmt =
    s.kerbIntensity * 0.035 +
    (s.wallHitIntensity + s.carHitIntensity) * 0.12 +
    Math.max(0, speedNorm - 0.72) * 0.012;
  const shX = (Math.random() - 0.5) * shakeAmt;
  const shY = (Math.random() - 0.5) * shakeAmt;

  if (mode === 'CHASE' || mode === 'CLOSE') {
    // Weighted yaw lag: camera follows car heading smoothly with natural inertia (NEVER fights steering!)
    const yawDiff = wrapAngle(s.yaw - camYaw);
    const followSpeed = mode === 'CHASE' ? 5.6 : 7.0;
    camYaw += yawDiff * (1 - Math.exp(-dt * followSpeed));

    const cfx = -Math.sin(camYaw);
    const cfz = -Math.cos(camYaw);

    // Pull back gently on hard acceleration, lean forward slightly on hard braking!
    const inertiaDist = Math.max(-0.55, Math.min(0.85, s.longG * 0.52));
    const baseDist = mode === 'CHASE' ? 6.45 : 4.95;
    const dist = baseDist + speedNorm * 0.75 + inertiaDist;
    const height = mode === 'CHASE' ? 2.08 : 1.55;

    _desiredPos.set(
      s.pos.x - cfx * dist + shX,
      s.pos.y + height + s.heave * 0.4 + shY,
      s.pos.z - cfz * dist
    );

    const carFx = -Math.sin(s.yaw);
    const carFz = -Math.cos(s.yaw);
    _desiredLook.set(
      s.pos.x + carFx * 12.0,
      s.pos.y + 0.96,
      s.pos.z + carFz * 12.0
    );

    const pLerp = 1 - Math.exp(-dt * 12.5);
    const lLerp = 1 - Math.exp(-dt * 16.0);
    camPos.lerp(_desiredPos, pLerp);
    camLook.lerp(_desiredLook, lLerp);

    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else if (mode === 'HOOD') {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const [hx, hy, hz] = spec.physics.hoodCam;
    camera.position.set(
      s.pos.x + rx * hx - fx * hz + shX * 0.35,
      s.pos.y + hy + s.heave + shY * 0.35,
      s.pos.z + rz * hx - fz * hz
    );
    camera.lookAt(s.pos.x + fx * 36, s.pos.y + hy - 0.14, s.pos.z + fz * 36);
  } else {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    const [cx, cy, cz] = spec.physics.cockpitCam;
    camera.position.set(
      s.pos.x + rx * cx - fx * cz + shX * 0.25,
      s.pos.y + cy + s.heave + shY * 0.25,
      s.pos.z + rz * cx - fz * cz
    );
    camera.lookAt(s.pos.x + rx * cx + fx * 36, s.pos.y + cy - 0.12, s.pos.z + rz * cx + fz * 36);
  }

  // Smooth Forza speed-sense FOV expansion (subtle, classy, never fisheye!)
  const baseFov = mode === 'COCKPIT' ? 60 : mode === 'HOOD' ? 56 : 50;
  const targetFov = baseFov + speedNorm * 14.5 + (s.boost ? 5.5 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
  camera.updateProjectionMatrix();
}

// ---------- Minimap & HUD ----------
function drawMinimap(sortedRacers) {
  const mm = trackData.minimap;
  const w = elMinimap.width;
  const h = elMinimap.height;
  const pad = 16;
  const spanX = Math.max(1, mm.maxX - mm.minX);
  const spanZ = Math.max(1, mm.maxZ - mm.minZ);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const offX = (w - spanX * scale) * 0.5 - mm.minX * scale;
  const offY = (h - spanZ * scale) * 0.5 - mm.minZ * scale;

  minimapCtx.clearRect(0, 0, w, h);

  minimapCtx.beginPath();
  mm.pts.forEach((pt, i) => {
    const mx = pt.x * scale + offX;
    const my = pt.z * scale + offY;
    if (i === 0) minimapCtx.moveTo(mx, my);
    else minimapCtx.lineTo(mx, my);
  });
  minimapCtx.closePath();
  minimapCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  minimapCtx.lineWidth = 6.5;
  minimapCtx.lineJoin = 'round';
  minimapCtx.stroke();

  minimapCtx.strokeStyle = 'rgba(255,255,255,0.82)';
  minimapCtx.lineWidth = 2.2;
  minimapCtx.stroke();

  const sf = mm.pts[0];
  minimapCtx.fillStyle = '#f5b800';
  minimapCtx.fillRect(sf.x * scale + offX - 3, sf.z * scale + offY - 3, 6, 6);

  for (const r of sortedRacers) {
    if (r.state.isPlayer) continue;
    const mx = r.state.pos.x * scale + offX;
    const my = r.state.pos.z * scale + offY;
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, 4.0, 0, Math.PI * 2);
    minimapCtx.fillStyle = r.state.spec.color;
    minimapCtx.fill();
    minimapCtx.strokeStyle = '#090b10';
    minimapCtx.lineWidth = 1.4;
    minimapCtx.stroke();
  }

  const ps = playerRacer.state;
  const px = ps.pos.x * scale + offX;
  const py = ps.pos.z * scale + offY;
  minimapCtx.beginPath();
  minimapCtx.arc(px, py, 5.2, 0, Math.PI * 2);
  minimapCtx.fillStyle = '#ffffff';
  minimapCtx.fill();
  minimapCtx.strokeStyle = '#f5b800';
  minimapCtx.lineWidth = 2.2;
  minimapCtx.stroke();
}

let hudStandingsThrottle = 0;

function updateRaceHUD(dt) {
  const s = playerRacer.state;
  const sorted = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
  const playerPos = sorted.findIndex((r) => r.state.isPlayer) + 1;

  elHudPos.textContent = String(playerPos);
  elHudLap.textContent = String(Math.min(config.laps, s.lap));
  elHudRaceTime.textContent = formatTime(raceClock);
  elHudLapTime.textContent = formatTime(Math.max(0, raceClock - s.lapStartTime));

  const kmh = Math.round(Math.abs(s.speed) * 3.6);
  elHudSpeed.textContent = String(kmh);
  elHudGear.textContent = s.gear < 0 ? 'R' : s.gear === 0 ? 'N' : String(s.gear);
  elHudRpm.textContent = String(Math.round(s.rpm));

  const redline = s.spec.physics.redlineRpm;
  const rpmPct = Math.max(0, Math.min(100, ((s.rpm - 1100) / (redline - 1100)) * 100));
  elHudRpmBar.style.width = `${rpmPct}%`;

  const activeLeds = Math.round(Math.max(0, (rpmPct - 35) / 65) * 10);
  elShiftLights.forEach((led, idx) => {
    led.className = '';
    if (idx < activeLeds) {
      if (idx < 4) led.classList.add('on-green');
      else if (idx < 7) led.classList.add('on-yellow');
      else led.classList.add('on-red');
    }
  });

  elHudThrottle.style.height = `${Math.round(s.throttle * 100)}%`;
  elHudBrake.style.height = `${Math.round(s.brake * 100)}%`;

  const ersPct = Math.round(s.ers * 100);
  elHudErsPct.textContent = `${ersPct}%`;
  elHudErsBar.style.width = `${ersPct}%`;
  elHudSurface.textContent = s.surface;
  elHudDrift.classList.toggle('hidden', !s.drifting);
  elHudSlip.classList.toggle('hidden', !s.slipstream);
  elWrongWay.classList.toggle('hidden', !s.wrongWay);

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) elHudBanner.classList.add('hidden');
  }

  hudStandingsThrottle += dt;
  if (hudStandingsThrottle > 0.16) {
    hudStandingsThrottle = 0;
    const leaderProg = sorted[0].state.totalProgress;
    elHudStandings.innerHTML = sorted
      .map((r, i) => {
        const gapMeters = Math.max(0, leaderProg - r.state.totalProgress);
        const gapSec = gapMeters / Math.max(28, Math.abs(r.state.speed) || 55);
        const gapTxt = i === 0 ? 'LEADER' : `+${gapSec.toFixed(1)}s`;
        return `
          <div class="stand-row ${r.state.isPlayer ? 'is-player' : ''}">
            <span class="stand-pos">P${i + 1}</span>
            <span class="stand-dot" style="background:${r.state.spec.color}"></span>
            <span class="stand-name">#${r.state.spec.number} ${r.state.spec.shortName}</span>
            <span class="stand-gap">${gapTxt}</span>
          </div>
        `;
      })
      .join('');
  }

  drawMinimap(sorted);
}

function showFinishModal() {
  finishShown = true;
  audio.silenceEngine();
  audio.playBeep(880, 0.25, 0.25);

  const sorted = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
  const pRank = sorted.findIndex((r) => r.state.isPlayer) + 1;
  const ps = playerRacer.state;

  const titles = [
    'FINISH P1 — RAJA TOL TRANS JAWA!',
    'FINISH P2 — RUNNER UP!',
    'FINISH P3 — PODIUM!',
    'FINISH P4 — GAS LAGI BRO!',
  ];
  document.getElementById('finish-headline').textContent = titles[Math.min(3, pRank - 1)];
  document.getElementById('res-total-time').textContent = formatTime(ps.finishTime || raceClock);
  document.getElementById('res-best-lap').textContent = formatTime(ps.bestLapTime);
  document.getElementById('res-top-speed').textContent = `${Math.round(ps.topSpeedKmh)} km/h`;

  document.getElementById('finish-table').innerHTML = sorted
    .map((r, i) => {
      const timeTxt = r.state.finished
        ? formatTime(r.state.finishTime)
        : `LAP ${r.state.lap}/${config.laps}`;
      return `
        <div class="fin-row ${r.state.isPlayer ? 'player' : ''}">
          <span class="pos">P${i + 1}</span>
          <span>#${r.state.spec.number} ${r.state.displayName}</span>
          <span class="time">${timeTxt}</span>
        </div>
      `;
    })
    .join('');

  finishOverlay.classList.add('visible');
}

// ---------- Main Loop ----------
let prevTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.04, Math.max(0.001, (now - prevTime) / 1000));
  prevTime = now;

  if (appMode === 'garage' && garageScene) {
    garageControls.update();
    if (garageCar) {
      garageSpin += dt * 0.45;
      const spec = garageCar.spec;
      const targetRev = garageRevHeld ? spec.physics.redlineRpm * 0.94 : 1220;
      garageRevRpm += (targetRev - garageRevRpm) * Math.min(1, dt * (garageRevHeld ? 6.5 : 3.2));
      const vibr = garageRevHeld ? Math.sin(now * 0.08) * 0.005 : 0;

      garageCar.updateVisuals({
        dt,
        speed: 0,
        wheelSteerRad: Math.sin(garageSpin) * 0.14,
        steerInput: Math.sin(garageSpin) * 0.3,
        brakeAmount: garageRevHeld ? 0.1 : 0.25,
        pitch: garageRevHeld ? -0.009 + vibr : 0,
        roll: vibr * 0.6,
      });

      if (audio.ready) {
        if (garageRevHeld || garageRevRpm > 1380) {
          audio.updateRaceSound({
            rpm: garageRevRpm,
            throttle: garageRevHeld ? 0.95 : 0.0,
            speed: 0,
            slipRatio: 0,
            boost: false,
            kerbIntensity: 0,
            trackS: NaN,
            onLimiter: garageRevHeld && garageRevRpm > spec.physics.redlineRpm * 0.90,
          });
        } else {
          audio.silenceEngine();
        }
      }
    }
    if (composer) composer.render();
    else renderer.render(garageScene, camera);
    return;
  }

  if (appMode === 'race' && raceScene && trackData) {
    if (!paused) {
      updateCountdown(dt);
      if (raceStarted) raceClock += dt;

      const allStates = racers.map((r) => r.state);
      const playerInput = readPlayerInput();
      const trafficList = trafficMgr ? trafficMgr.vehicles : null;

      for (const r of racers) {
        const input = r.state.isPlayer
          ? r.state.finished
            ? { throttle: 0, brake: 0.35, steer: 0, handbrake: false, boost: false, manual: false }
            : playerInput
          : computeAIInput(r.ai, r.state, trackData, allStates, trafficList, playerRacer.state, dt);

        const prevPop = r.state.shiftPopTimer;
        const lapEvt = stepCarPhysics(r.state, input, trackData, dt, {
          raceTime: raceClock,
          totalLaps: config.laps,
          canMove: raceStarted,
          allCars: allStates,
        });

        if (r.state.isPlayer) {
          if (r.state.shiftPopTimer > 0.19 && prevPop <= 0.05) {
            audio.playShiftPop();
          }
          if (lapEvt) {
            if (lapEvt.isBest) {
              const newRecord = saveTrackBestLap(config.trackId, lapEvt.lapTime);
              elHudBestTime.textContent = formatTime(
                Math.min(loadTrackBestLap(config.trackId), r.state.bestLapTime)
              );
              if (newRecord && lapEvt.type === 'LAP') {
                showBanner(`LAP ${lapEvt.lap}/${config.laps} · REKOR BARU ${formatTime(lapEvt.lapTime)}!`, 3.0);
              }
            }
            if (lapEvt.type === 'LAP') {
              audio.playBeep(760, 0.22, 0.24);
              if (lapEvt.lap === config.laps) showBanner('FINAL LAP!!', 2.8);
              else if (bannerTimer <= 0) showBanner(`LAP ${lapEvt.lap} / ${config.laps} · ${formatTime(lapEvt.lapTime)}`, 2.4);
            } else if (lapEvt.type === 'FINISH' && !finishShown) {
              showFinishModal();
            }
          }
        }
      }

      // Move Indonesian toll traffic + check near-miss ERS bonus!
      if (trafficMgr) {
        trafficMgr.update(dt, racers, (kmh) => {
          audio.playBeep(1040, 0.09, 0.16);
          showBanner(`⚡ NEAR MISS ${kmh} KM/J · +ERS!`, 1.4);
        });
      }

      resolveCarCollisions(allStates);

      const hit = Math.max(playerRacer.state.wallHitIntensity, playerRacer.state.carHitIntensity);
      if (hit > 0.15) audio.playImpact(hit);

      for (const r of racers) {
        const s = r.state;
        r.visual.root.position.copy(s.pos);
        r.visual.root.rotation.y = s.yaw;
        r.visual.updateVisuals({
          dt,
          speed: s.speed,
          wheelSteerRad: s.wheelSteerRad,
          steerInput: s.steerInput,
          brakeAmount: s.brake > 0.05 ? 1 : s.handbrake ? 0.8 : 0,
          pitch: s.pitch,
          roll: s.roll,
          heave: s.heave,
        });
        vfx.emitForCar(s, dt);
      }

      vfx.update(dt);
      trackData.updateSunFollow(playerRacer.state.pos);
      updateRaceCamera(dt);
      updateRaceHUD(dt);

      if (!finishShown) {
        audio.updateRaceSound(playerRacer.state);
      }
    }

    if (composer) composer.render();
    else renderer.render(raceScene, camera);
  }
}

// ---------- Event Listeners ----------
async function toggleMute() {
  await audio.init();
  audio.setMuted(!audio.muted);
  document.getElementById('btn-sound-garage').textContent = audio.muted ? '🔇 Audio: OFF' : '🔊 Audio: ON';
  document.getElementById('btn-mute').textContent = audio.muted ? '🔇' : '🔊';
}

function togglePause() {
  if (appMode !== 'race' || finishShown) return;
  paused = !paused;
  pauseOverlay.classList.toggle('visible', paused);
  if (paused) audio.silenceEngine();
}

// Garage Engine Rev Tester button
const btnRevGarage = document.getElementById('btn-rev-garage');
if (btnRevGarage) {
  const startRev = async (e) => {
    e.preventDefault();
    await audio.init();
    audio.setProfile(CAR_CATALOG.find((c) => c.id === config.carId).soundProfile);
    garageRevHeld = true;
  };
  const stopRev = () => { garageRevHeld = false; };
  btnRevGarage.addEventListener('mousedown', startRev);
  btnRevGarage.addEventListener('touchstart', startRev, { passive: false });
  window.addEventListener('mouseup', stopRev);
  window.addEventListener('touchend', stopRev);
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys[k] = true;

  if (e.repeat) return;
  if (k === 'm') toggleMute();
  if (k === 'escape') togglePause();

  if (appMode === 'race' && !paused) {
    if (k === 'c') {
      camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
      elHudCamName.textContent = CAM_MODES[camModeIdx];
      showBanner(`KAMERA: ${CAM_MODES[camModeIdx]}`, 1.2);
    }
    if (k === 'r' && raceStarted && !finishShown) {
      resetCarToTrack(playerRacer.state, trackData);
      showBanner('RESET KE LAJUR TOL', 1.2);
    }
    if (k === 'e') shiftUpQueued = true;
    if (k === 'q') shiftDownQueued = true;
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

document.querySelectorAll('.touch-btn').forEach((btn) => {
  const key = btn.dataset.key;
  const set = (v) => (e) => {
    e.preventDefault();
    keys[key] = v;
  };
  btn.addEventListener('touchstart', set(true), { passive: false });
  btn.addEventListener('touchend', set(false), { passive: false });
  btn.addEventListener('touchcancel', set(false), { passive: false });
  btn.addEventListener('mousedown', set(true));
  btn.addEventListener('mouseup', set(false));
  btn.addEventListener('mouseleave', set(false));
});

document.getElementById('btn-start-race').onclick = () => startRace();
document.getElementById('btn-sound-garage').onclick = () => toggleMute();
document.getElementById('btn-mute').onclick = () => toggleMute();
document.getElementById('btn-pause').onclick = () => togglePause();
document.getElementById('btn-cam').onclick = () => {
  camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
  elHudCamName.textContent = CAM_MODES[camModeIdx];
};
document.getElementById('btn-resume').onclick = () => togglePause();
document.getElementById('btn-restart-pause').onclick = () => startRace();
document.getElementById('btn-to-garage-pause').onclick = () => enterGarage();
document.getElementById('btn-race-again').onclick = () => startRace();
document.getElementById('btn-to-garage-finish').onclick = () => enterGarage();

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
});

// ---------- Boot ----------
async function boot() {
  initGarageScene();
  buildGarageUI();

  try {
    await preloadAllCars(renderer, (pct, name) => {
      loadingBar.style.width = `${Math.round(pct * 75)}%`;
      loadingText.textContent = `Memuat GT3 3D: ${name} (${Math.round(pct * 75)}%)`;
    });

    loadingText.textContent = 'Memuat kendaraan lalu lintas Tol Trans Jawa…';
    loadingBar.style.width = '88%';
    await preloadTrafficModels(renderer);

    loadingBar.style.width = '100%';
    loadingText.textContent = 'Siap meluncur di Tol Surabaya – Semarang!';
    setTimeout(() => {
      loadingOverlay.classList.remove('visible');
      enterGarage();
    }, 220);
  } catch (err) {
    console.error(err);
    loadingText.textContent = `Gagal memuat model 3D: ${err.message}. Jalankan lewat play.bat di folder apex-gt3-racing.`;
  }

  requestAnimationFrame(animate);
}

boot();
