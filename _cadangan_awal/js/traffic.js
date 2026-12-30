import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TRAFFIC_CATALOG = [
  { id: 'mpv',   glb: './assets/traffic/mobil_mpv_semi.glb',   lane: 'mid',  speed: 27, halfW: 0.96, halfL: 2.25 },
  { id: 'suv',   glb: './assets/traffic/mobil_suv_semi.glb',   lane: 'mid',  speed: 29, halfW: 1.05, halfL: 2.45 },
  { id: 'sedan', glb: './assets/traffic/mobil_sedan_semi.glb', lane: 'mid',  speed: 31, halfW: 0.96, halfL: 2.25 },
  { id: 'pikap', glb: './assets/traffic/mobil_pikap_semi.glb', lane: 'slow', speed: 23, halfW: 0.95, halfL: 2.35 },
  { id: 'truk',  glb: './assets/traffic/truk_boks_semi.glb',   lane: 'slow', speed: 20, halfW: 1.22, halfL: 3.25 },
  { id: 'bus',   glb: './assets/traffic/bus_kota_semi.glb',    lane: 'slow', speed: 22, halfW: 1.38, halfL: 6.10 },
];

const trafficCache = new Map();
const loader = new GLTFLoader();

function makeGlowSpriteTex(rgb) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, `rgba(${rgb}, 1.0)`);
  g.addColorStop(0.28, `rgba(${rgb}, 0.55)`);
  g.addColorStop(1, `rgba(${rgb}, 0.0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let headGlowTex = null;
let tailGlowTex = null;

export async function preloadTrafficModels(renderer) {
  if (trafficCache.size > 0) return;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  headGlowTex = makeGlowSpriteTex('255,244,214');
  tailGlowTex = makeGlowSpriteTex('255,34,42');

  await Promise.all(
    TRAFFIC_CATALOG.map(async (item) => {
      try {
        const gltf = await loader.loadAsync(item.glb);
        gltf.scene.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && m.map) m.map.anisotropy = maxAniso;
          }
        });
        trafficCache.set(item.id, gltf.scene);
      } catch (e) {
        console.warn('Traffic model skipped:', item.id, e);
      }
    })
  );
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Manages live Indonesian Tol Trans Jawa traffic:
 *  - Same-direction traffic in slow (left) & middle lanes (with overtaking gaps!)
 *  - Opposing-direction traffic on the other side of the concrete median with glowing headlights!
 */
export class TollTrafficManager {
  constructor(scene, track, isNightOrDusk) {
    this.scene = scene;
    this.track = track;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.vehicles = [];

    if (trafficCache.size === 0) return;
    const R = seeded(2026);

    const sameDirCount = Math.max(12, Math.floor(track.length / 260));
    const oppDirCount = Math.max(14, Math.floor(track.length / 220));

    // Same-direction vehicles (spaced generously so GT3 cars always have clean weaving gaps!)
    for (let i = 0; i < sameDirCount; i++) {
      const s = track.wrapS(165 + (i / sameDirCount) * (track.length - 260) + (R() - 0.5) * 45);
      const isSlowLane = i % 2 === 0;
      const pool = TRAFFIC_CATALOG.filter((c) => (isSlowLane ? c.lane === 'slow' : c.lane === 'mid'));
      const spec = pool[(R() * pool.length) | 0];
      const lat = isSlowLane ? -4.1 : -0.4; // Indonesian LHD: Left = slow, Center = cruising, Right = fast overtake!
      this.spawnVehicle(spec, s, lat, +1, spec.speed * (0.88 + R() * 0.24), isNightOrDusk);
    }

    // Opposing-direction vehicles across the New Jersey median (pure visual atmosphere!)
    for (let i = 0; i < oppDirCount; i++) {
      const s = track.wrapS((i / oppDirCount) * track.length + R() * 60);
      const spec = TRAFFIC_CATALOG[(R() * TRAFFIC_CATALOG.length) | 0];
      const oppLane = 11.4 + (i % 3) * 3.4; // Right side opposing carriageway
      this.spawnVehicle(spec, s, oppLane, -1, spec.speed * (0.95 + R() * 0.28), isNightOrDusk);
    }
  }

  spawnVehicle(spec, s, lateral, dir, speed, glowingLights) {
    const tmpl = trafficCache.get(spec.id);
    if (!tmpl) return;

    const root = new THREE.Group();
    const model = tmpl.clone(true);
    root.add(model);

    // Subtle HDR light halos for night / sunset realism
    if (glowingLights) {
      const headMat = new THREE.SpriteMaterial({
        map: headGlowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: dir < 0 ? 0.95 : 0.65,
        color: new THREE.Color(2.2, 2.0, 1.7),
      });
      const tailMat = new THREE.SpriteMaterial({
        map: tailGlowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
        color: new THREE.Color(2.4, 0.3, 0.3),
      });

      const wx = spec.halfW * 0.68;
      const ly = spec.id === 'bus' ? 1.05 : 0.72;
      for (const sx of [-wx, wx]) {
        const hl = new THREE.Sprite(headMat);
        hl.position.set(sx, ly, -(spec.halfL + 0.12));
        hl.scale.setScalar(dir < 0 ? 2.4 : 1.5);
        root.add(hl);

        const tl = new THREE.Sprite(tailMat);
        tl.position.set(sx, ly + 0.08, spec.halfL + 0.12);
        tl.scale.setScalar(1.65);
        root.add(tl);
      }
    }

    const wheels = [];
    model.traverse((obj) => {
      if (obj.name && obj.name.startsWith('Wheel_')) {
        wheels.push(obj);
      }
    });

    this.group.add(root);
    this.vehicles.push({
      spec,
      root,
      wheels,
      s,
      lateral,
      dir,
      speed,
      pos: new THREE.Vector3(),
      yaw: 0,
      nearMissCooldown: 0,
    });
  }

  update(dt, racers, onNearMiss) {
    const track = this.track;

    for (const v of this.vehicles) {
      v.s = track.wrapS(v.s + v.dir * v.speed * dt);
      if (v.nearMissCooldown > 0) v.nearMissCooldown -= dt;

      const samp = track.sampleTrack(v.s);
      v.pos.set(
        samp.pos.x + samp.right.x * v.lateral,
        samp.pos.y,
        samp.pos.z + samp.right.z * v.lateral
      );
      v.yaw = v.dir > 0 ? samp.yaw : samp.yaw + Math.PI;
      v.root.position.copy(v.pos);
      v.root.rotation.y = v.yaw;

      // Rotate wheels smoothly
      for (const w of v.wheels) {
        w.rotation.x -= v.speed * dt * 2.6;
      }

      // Only check collisions & near-misses for same-direction traffic
      if (v.dir < 0 || !racers) continue;

      for (const r of racers) {
        const s = r.state;
        const dx = s.pos.x - v.pos.x;
        const dz = s.pos.z - v.pos.z;
        const maxRange = v.spec.halfL + 3.2;
        if (Math.abs(dx) > maxRange || Math.abs(dz) > maxRange) continue;

        // Transform racer offset into traffic vehicle local space
        const fx = -Math.sin(v.yaw);
        const fz = -Math.cos(v.yaw);
        const rx = Math.cos(v.yaw);
        const rz = -Math.sin(v.yaw);
        const localZ = dx * fx + dz * fz; // + ahead, - behind
        const localX = dx * rx + dz * rz; // + right, - left

        const hitW = v.spec.halfW + 1.02;
        const hitL = v.spec.halfL + 2.32;

        if (Math.abs(localX) < hitW && Math.abs(localZ) < hitL) {
          // Push racer cleanly out of traffic bounding box
          const penX = hitW - Math.abs(localX);
          const penZ = hitL - Math.abs(localZ);
          if (penX < penZ) {
            const signX = localX >= 0 ? 1 : -1;
            s.pos.x += rx * signX * (penX + 0.06);
            s.pos.z += rz * signX * (penX + 0.06);
            s.vel.x = s.vel.x * 0.85 + rx * signX * 5.0;
            s.vel.z = s.vel.z * 0.85 + rz * signX * 5.0;
          } else {
            const signZ = localZ >= 0 ? 1 : -1;
            s.pos.x += fx * signZ * (penZ + 0.08);
            s.pos.z += fz * signZ * (penZ + 0.08);
            // Match traffic speed on rear-end impact so it feels solid
            s.vel.x = fx * (v.speed * 0.82);
            s.vel.z = fz * (v.speed * 0.82);
          }
          s.carHitIntensity = Math.max(s.carHitIntensity, 0.72);
        } else if (
          s.isPlayer &&
          v.nearMissCooldown <= 0 &&
          Math.abs(s.speed) > 46 && // > 165 km/h!
          Math.abs(localX) < hitW + 1.55 &&
          Math.abs(localZ) < hitL + 1.4
        ) {
          v.nearMissCooldown = 3.5;
          s.ers = Math.min(1, s.ers + 0.16);
          if (onNearMiss) onNearMiss(Math.round(Math.abs(s.speed) * 3.6));
        }
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.vehicles = [];
  }
}
