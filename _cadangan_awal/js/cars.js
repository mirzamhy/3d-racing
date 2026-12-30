import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const CAR_CATALOG = [
  {
    id: 'bmw_m4_gt3',
    number: '07',
    brand: 'BMW MOTORSPORT',
    name: 'M4 GT3 EVO',
    shortName: 'BMW M4 GT3',
    color: '#1688cd',
    swatchBg: 'linear-gradient(135deg, #1688cd 0%, #162860 55%, #d6182a 100%)',
    glb: './assets/models/bmw_m4_gt3_balap.glb',
    engine: '3.0L Inline-6 Twin-Turbo · 590 HP · 1,300 kg',
    soundProfile: 'i6',
    desc: 'Stabil dan presisi di kecepatan 280+ km/j di Tol Trans Jawa. Inline-6 twin-turbo dengan blow-off valve halus dan kestabilan tinggi.',
    stats: { speed: 94, accel: 91, grip: 92, brake: 93 },
    physics: {
      mass: 1300,
      peakPowerW: 440000,      // ~590 HP
      topSpeed: 79.2,          // ~285 km/h
      brakeDecel: 15.2,        // ~1.55G realistic GT3 race brakes
      gripG: 1.52,
      aeroDownforce: 0.0022,
      aeroDrag: 0.00056,
      wheelbase: 2.917,
      wheelRadiusF: 0.345,
      wheelRadiusR: 0.350,
      redlineRpm: 7900,
      cockpitCam: [-0.36, 1.06, 0.16],
      hoodCam: [0, 1.16, -0.75],
      exhaustPos: [[0.55, 0.30, 2.35], [-0.55, 0.30, 2.35]],
    },
  },
  {
    id: 'ferrari_296_gt3',
    number: '29',
    brand: 'SCUDERIA GT3',
    name: 'Ferrari 296 GT3',
    shortName: 'Ferrari 296',
    color: '#e0222e',
    swatchBg: 'linear-gradient(135deg, #ce1622 0%, #8a0c14 70%, #f4be18 100%)',
    glb: './assets/models/ferrari_296_gt3_balap.glb',
    engine: '3.0L 120° V6 Twin-Turbo · 600 HP · 1,250 kg',
    soundProfile: 'v6',
    desc: 'Mid-engine ringan dengan kelincahan selap-selip terbaik di antara truk & bus tol. Jeritan V6 120° tajam hingga 8.400 RPM.',
    stats: { speed: 93, accel: 95, grip: 96, brake: 94 },
    physics: {
      mass: 1250,
      peakPowerW: 447000,
      topSpeed: 78.6,          // ~283 km/h
      brakeDecel: 15.6,
      gripG: 1.60,
      aeroDownforce: 0.0025,
      aeroDrag: 0.00058,
      wheelbase: 2.660,
      wheelRadiusF: 0.340,
      wheelRadiusR: 0.355,
      redlineRpm: 8400,
      cockpitCam: [-0.335, 0.96, -0.14],
      hoodCam: [0, 1.04, -0.82],
      exhaustPos: [[0.24, 0.42, 2.22], [-0.24, 0.42, 2.22]],
    },
  },
  {
    id: 'mercedes_amg_gt3',
    number: '21',
    brand: 'MERCEDES-AMG',
    name: 'AMG GT3 Evo',
    shortName: 'AMG GT3 Evo',
    color: '#d4df20',
    swatchBg: 'linear-gradient(135deg, #434952 0%, #1d2129 62%, #d4df20 100%)',
    glb: './assets/models/mercedes_amg_gt3_balap.glb',
    engine: '6.2L Cross-Plane NA V8 · 585 HP · 1,315 kg',
    soundProfile: 'v8',
    desc: 'Gelegar V8 cross-plane berkarakter berat dan bertorsi besar dari putaran bawah. Pengereman paling menggigit saat late-braking.',
    stats: { speed: 93, accel: 92, grip: 91, brake: 97 },
    physics: {
      mass: 1315,
      peakPowerW: 436000,
      topSpeed: 78.9,          // ~284 km/h
      brakeDecel: 16.2,
      gripG: 1.50,
      aeroDownforce: 0.0023,
      aeroDrag: 0.00056,
      wheelbase: 2.630,
      wheelRadiusF: 0.340,
      wheelRadiusR: 0.352,
      redlineRpm: 7600,
      cockpitCam: [-0.36, 0.99, 0.56],
      hoodCam: [0, 1.09, -0.78],
      exhaustPos: [[0.92, 0.24, 0.65], [-0.92, 0.24, 0.65]],
    },
  },
  {
    id: 'lamborghini_huracan_gt3',
    number: '63',
    brand: 'SQUADRA CORSE',
    name: 'Huracán GT3 EVO2',
    shortName: 'Huracán GT3',
    color: '#70c416',
    swatchBg: 'linear-gradient(135deg, #70c416 0%, #2c6d12 72%, #181a1f 100%)',
    glb: './assets/models/lamborghini_huracan_gt3_balap.glb',
    engine: '5.2L Odd-Fire NA V10 · 610 HP · 1,270 kg',
    soundProfile: 'v10',
    desc: 'Raungan V10 54°/90° ikonik dengan tenaga puncak tertinggi di jalur lurus Tol Surabaya–Semarang hingga 290+ km/j.',
    stats: { speed: 97, accel: 94, grip: 94, brake: 93 },
    physics: {
      mass: 1270,
      peakPowerW: 455000,
      topSpeed: 80.6,          // ~290 km/h
      brakeDecel: 15.4,
      gripG: 1.55,
      aeroDownforce: 0.0024,
      aeroDrag: 0.00054,
      wheelbase: 2.648,
      wheelRadiusF: 0.340,
      wheelRadiusR: 0.352,
      redlineRpm: 8600,
      cockpitCam: [-0.324, 0.97, -0.25],
      hoodCam: [0, 1.02, -0.84],
      exhaustPos: [[0.34, 0.48, 2.20], [-0.34, 0.48, 2.20]],
    },
  },
];

const gltfCache = new Map();
const loader = new GLTFLoader();

export async function preloadAllCars(renderer, onProgress) {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  let loaded = 0;

  await Promise.all(
    CAR_CATALOG.map(async (spec) => {
      const gltf = await loader.loadAsync(spec.glb);
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.anisotropy = maxAniso;
          if (m.normalMap) m.normalMap.anisotropy = maxAniso;
          if (m.roughnessMap) m.roughnessMap.anisotropy = maxAniso;
          // Rich automotive clearcoat / PBR metallic reflection response
          if (m.name === 'Cat' || m.name === 'Cat_Bodi' || m.name === 'Cat_Putih' || m.name === 'Cat_Hijau') {
            m.envMapIntensity = 1.45;
            if ('roughness' in m) m.roughness = Math.min(m.roughness, 0.22);
          } else if (m.name === 'Kaca_Depan' || m.name === 'Kaca') {
            m.envMapIntensity = 1.5;
          } else if (m.name === 'Karbon' || m.name === 'Velg') {
            m.envMapIntensity = 1.25;
          }
        }
      });
      gltfCache.set(spec.id, gltf.scene);
      loaded++;
      if (onProgress) onProgress(loaded / CAR_CATALOG.length, spec.name);
    })
  );
}

const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const _qSteer = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _qWheelSteer = new THREE.Quaternion();

export function createCarInstance(carId, { withHeadlightBeams = false } = {}) {
  const template = gltfCache.get(carId);
  const spec = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];
  if (!template) throw new Error(`Car model not loaded: ${carId}`);

  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const model = template.clone(true);
  bodyTilt.add(model);

  const brakeMats = [];
  const headMats = [];

  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const handleMat = (m) => {
      if (m && (m.name === 'LED_Merah' || m.name === 'LED' || m.name === 'Lensa_Merah')) {
        const clone = m.clone();
        if (m.name === 'LED_Merah' || m.name === 'Lensa_Merah') brakeMats.push(clone);
        if (m.name === 'LED') headMats.push(clone);
        return clone;
      }
      return m;
    };
    if (Array.isArray(obj.material)) obj.material = obj.material.map(handleMat);
    else if (obj.material) obj.material = handleMat(obj.material);
  });

  const wheels = [];
  for (const code of ['FL', 'FR', 'RL', 'RR']) {
    const w = model.getObjectByName('Wheel_' + code);
    const b = model.getObjectByName('Brake_' + code);
    if (w) {
      wheels.push({
        code,
        w,
        b,
        isFront: code[0] === 'F',
        isLeft: code[1] === 'L',
        radius: code[0] === 'F' ? spec.physics.wheelRadiusF : spec.physics.wheelRadiusR,
        qW0: w.quaternion.clone(),
        qB0: b ? b.quaternion.clone() : null,
      });
    }
  }

  const steeringWheel = model.getObjectByName('Steering_Wheel');
  const qSteerWheel0 = steeringWheel ? steeringWheel.quaternion.clone() : null;

  // Dynamic rear brake glow light onto the asphalt
  const brakeLight = new THREE.PointLight(0xff1a28, 0, 7.5, 2.0);
  brakeLight.position.set(0, 0.72, 2.55);
  bodyTilt.add(brakeLight);

  // Dual realistic headlight beam cones for night/sunset highway driving
  let headSpot = null;
  if (withHeadlightBeams) {
    headSpot = new THREE.SpotLight(0xfff4e0, 0, 125, Math.PI / 3.8, 0.56, 1.15);
    headSpot.position.set(0, 0.72, -2.0);
    const target = new THREE.Object3D();
    target.position.set(0, 0.0, -38);
    bodyTilt.add(target);
    headSpot.target = target;
    bodyTilt.add(headSpot);
  }

  // Deep ambient-occlusion underbody contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(64, 128, 14, 64, 128, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.40)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 5.45),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  let spinAngle = 0;

  return {
    spec,
    root,
    bodyTilt,
    model,
    wheels,
    brakeLight,
    headSpot,
    setHeadlights(intensity, nightMode) {
      for (const m of headMats) {
        if ('emissiveIntensity' in m) {
          m.emissiveIntensity = nightMode ? 5.2 : 1.6;
        }
      }
      if (headSpot) headSpot.intensity = nightMode ? intensity : 0;
    },
    updateVisuals({ dt, speed, wheelSteerRad, steerInput, brakeAmount, pitch, roll, heave = 0 }) {
      spinAngle += (speed * dt) / spec.physics.wheelRadiusF;

      for (const wh of wheels) {
        _qSteer.setFromAxisAngle(AXIS_Y, wh.isFront ? wheelSteerRad : 0);
        _qSpin.setFromAxisAngle(AXIS_X, wh.isLeft ? spinAngle : -spinAngle);
        wh.w.quaternion.copy(_qSteer).multiply(wh.qW0).multiply(_qSpin);
        if (wh.b && wh.qB0) {
          wh.b.quaternion.copy(_qSteer).multiply(wh.qB0);
        }
      }

      if (steeringWheel && qSteerWheel0) {
        // Rotate steering wheel naturally matching player input
        _qWheelSteer.setFromAxisAngle(AXIS_Z, steerInput * 1.15);
        steeringWheel.quaternion.copy(qSteerWheel0).multiply(_qWheelSteer);
      }

      bodyTilt.rotation.x = pitch;
      bodyTilt.rotation.z = roll;
      bodyTilt.position.y = heave;

      const bPow = Math.max(0, Math.min(1, brakeAmount));
      for (const m of brakeMats) {
        if (m.name === 'LED_Merah') {
          m.emissiveIntensity = 1.1 + bPow * 6.5;
        }
      }
      brakeLight.intensity = bPow * 5.8;
    },
  };
}
