import * as THREE from 'three';
import { TIME_PRESETS, panggangLangit, LAMPU, N_LAMPU } from './cahaya.js';
import { bangunJalan } from './jalan.js';
import { bangunDunia } from './dunia.js';

export { TIME_PRESETS };

/** Daftar rute, garis tengah jalan, dan perakitan satu dunia balap. */
export const TRACK_CATALOG = [
  {
    id: 'transjawa',
    name: 'Tol Surabaya – Semarang',
    subtitle: 'Trans Jawa · Gerbang Tol · Jembatan Kali Kuto',
    lengthLabel: '4.3 km',
    defaultTime: 'sunset',
    halfWidth: 7.4,        // 3 wide highway lanes + shoulders (left -7.4 .. right +7.4)
    wallLeft: -7.78,        // Outer W-beam steel guardrail on left shoulder
    wallRight: 7.52,        // Concrete New Jersey median barrier on right
    theme: 'transjawa', benih: 11, danau: [470, -40, 150, 230], jembatan: 0.46,
    wetRoad: false,
    points: [
      [0, 0, 260],         // Gerbang Tol Warugunung (Start / Finish straight)
      [0, 0, -260],        // Long high-speed Surabaya straight
      [40, 1.5, -560],     // Sweeping right curve toward Mojokerto
      [185, 4.0, -760],
      [420, 7.5, -835],    // Elevated viaduct over sawah
      [680, 9.0, -780],    // High-speed Kertosono – Ngawi stretch
      [895, 11.5, -610],   // Jembatan Kali Kuto iconic red arch crossing!
      [985, 8.5, -340],
      [920, 6.0, -40],     // Flowing S-bend near Salatiga
      [1015, 9.5, 250],
      [930, 7.0, 540],     // Sweeping Ungaran descent
      [690, 3.5, 695],     // Rest Area KM 575 straight
      [390, 1.5, 680],
      [140, 0.5, 575],     // Final sweeper back to Warugunung
      [12, 0, 425],
    ],
  },
  {
    id: 'salatiga',
    name: 'Tol Bawen – Salatiga',
    subtitle: 'Panorama Gunung Merbabu · Elevasi Tinggi',
    lengthLabel: '3.6 km',
    defaultTime: 'day',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    theme: 'mountain', benih: 23, danau: [430, -40, 120, 170], jembatan: 0,
    wetRoad: false,
    points: [
      [0, 0, 220],
      [0, 2.5, -240],
      [55, 10.0, -520],
      [230, 18.5, -685],
      [480, 24.0, -690],
      [715, 21.0, -545],
      [840, 14.5, -295],
      [790, 9.0, -15],
      [855, 13.0, 255],
      [710, 11.0, 495],
      [460, 5.5, 580],
      [200, 2.0, 520],
      [24, 0.2, 385],
    ],
  },
  {
    id: 'surabaya_night',
    name: 'Tol Waru – Juanda (Basah)',
    subtitle: 'Tol Malam Basah · Refleksi PJU & Skyline',
    lengthLabel: '3.1 km',
    defaultTime: 'night',
    halfWidth: 7.4,
    wallLeft: -7.78,
    wallRight: 7.52,
    theme: 'urban_wet', benih: 37, danau: null, jembatan: 0,
    wetRoad: true,
    points: [
      [0, 0, 210],
      [0, 0, -230],
      [45, 0.8, -460],
      [215, 1.5, -580],
      [455, 1.5, -565],
      [655, 1.0, -425],
      [725, 0.5, -180],
      [645, 0.5, 85],
      [705, 1.2, 325],
      [545, 1.0, 490],
      [295, 0.5, 515],
      [95, 0.2, 425],
      [10, 0, 320],
    ],
  },
];

const BANK_MAKS = 0.055;

/** Garis tengah jalan: posisi, arah, kelengkungan, dan kemiringan melintang (superelevasi). */
export function buatLintasan(def) {
  const kurva = new THREE.CatmullRomCurve3(def.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal', 0.5);
  kurva.arcLengthDivisions = 4000;
  const length = kurva.getLength();
  const N = Math.max(800, Math.round(length / 1.5));
  const langkah = length / N;
  const pos = [], tan = [], right = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    pos.push(kurva.getPointAt(i / N));
    tan.push(kurva.getTangentAt(i / N).normalize());
    right.push(new THREE.Vector3().crossVectors(tan[i], up).normalize());
  }
  const halus = (a, r) => { const b = new Float32Array(N); let acc = 0; for (let k = -r; k <= r; k++) acc += a[(k + N) % N]; for (let i = 0; i < N; i++) { b[i] = acc / (2 * r + 1); acc += a[(i + r + 1) % N] - a[(i - r + N) % N]; } return b; };
  let curv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = tan[(i - 4 + N) % N], b = tan[(i + 4) % N];
    let da = Math.atan2(b.x, -b.z) - Math.atan2(a.x, -a.z);
    if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    curv[i] = da / (8 * langkah); // + = belok kanan
  }
  curv = halus(curv, 5);
  let bank = curv.map((c) => Math.max(-BANK_MAKS, Math.min(BANK_MAKS, c * 14)));
  bank = halus(halus(bank, 22), 14); // peralihan sepanjang kira-kira 60 m

  const wrapS = (s) => { const r = s % length; return r < 0 ? r + length : r; };
  const lerp = (a, b, f) => a + (b - a) * f;

  function sampleTrack(s) {
    const ws = wrapS(s), fi = ws / langkah, i0 = Math.floor(fi) % N, i1 = (i0 + 1) % N, f = fi - Math.floor(fi);
    const t = new THREE.Vector3().lerpVectors(tan[i0], tan[i1], f).normalize();
    return {
      s: ws, pos: new THREE.Vector3().lerpVectors(pos[i0], pos[i1], f), tangent: t,
      right: new THREE.Vector3().lerpVectors(right[i0], right[i1], f).normalize(),
      curv: lerp(curv[i0], curv[i1], f), bank: lerp(bank[i0], bank[i1], f), yaw: Math.atan2(-t.x, -t.z),
    };
  }
  const curvAt = (s) => { const fi = wrapS(s) / langkah, i = Math.floor(fi) % N; return lerp(curv[i], curv[(i + 1) % N], fi - Math.floor(fi)); };

  /** Titik di jalan pada jarak s, geser lat ke kanan, setinggi h dari permukaan. */
  function titik(s, lat, h = 0, out = new THREE.Vector3()) {
    const fi = wrapS(s) / langkah, i0 = Math.floor(fi) % N, i1 = (i0 + 1) % N, f = fi - Math.floor(fi);
    out.lerpVectors(pos[i0], pos[i1], f);
    out.x += lerp(right[i0].x, right[i1].x, f) * lat; out.z += lerp(right[i0].z, right[i1].z, f) * lat;
    out.y += h - lat * lerp(bank[i0], bank[i1], f);
    return out;
  }

  /** Proyeksi tanpa alokasi memori; dipanggil ratusan kali per detik oleh fisika. */
  function proyeksi(x, z, petunjuk, o) {
    let bi = 0, bd = Infinity;
    const cek = (i) => { const p = pos[i], dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bi = i; } };
    if (Number.isFinite(petunjuk)) {
      const c = Math.floor(wrapS(petunjuk) / langkah) % N;
      for (let k = -14; k <= 14; k++) cek((c + k + N) % N);
    }
    if (bd > 1400) { bd = Infinity; for (let i = 0; i < N; i += 4) cek(i); const c = bi; for (let k = -4; k <= 4; k++) cek((c + k + N) % N); }
    const p0 = pos[bi], t0 = tan[bi], h = Math.hypot(t0.x, t0.z) || 1;
    const s = wrapS(bi * langkah + ((x - p0.x) * t0.x + (z - p0.z) * t0.z) / (h * h));
    const fi = s / langkah, i0 = Math.floor(fi) % N, i1 = (i0 + 1) % N, f = fi - Math.floor(fi);
    const rx = lerp(right[i0].x, right[i1].x, f), rz = lerp(right[i0].z, right[i1].z, f);
    const lat = (x - lerp(pos[i0].x, pos[i1].x, f)) * rx + (z - lerp(pos[i0].z, pos[i1].z, f)) * rz;
    o.s = s; o.lateral = lat; o.bank = lerp(bank[i0], bank[i1], f);
    o.y = lerp(pos[i0].y, pos[i1].y, f) - lat * o.bank;
    o.rx = rx; o.rz = rz; o.tx = rz; o.tz = -rx; // arah maju mendatar
    o.tanjak = lerp(tan[i0].y, tan[i1].y, f); o.curv = lerp(curv[i0], curv[i1], f);
    return o;
  }

  return { def, length, N, langkah, pos, tan, right, curv, bank, wrapS, sampleTrack, titik, proyeksi, curvAt, halfWidth: def.halfWidth, wallLeft: def.wallLeft, wallRight: def.wallRight };
}

export async function buildTrack(renderer, scene, trackId, timeId, aset) {
  const def = TRACK_CATALOG.find((t) => t.id === trackId) || TRACK_CATALOG[0];
  const time = TIME_PRESETS[timeId] || TIME_PRESETS[def.defaultTime];
  const basah = def.wetRoad ? Math.max(0.85, time.basah) : time.basah;
  const group = new THREE.Group(); scene.add(group);

  const langit = panggangLangit(renderer, time);
  group.add(langit.kubah);
  scene.environment = langit.env; scene.environmentIntensity = time.envInt;
  scene.fog = new THREE.FogExp2(0xffffff, 0.001); // warna dan kerapatan sesungguhnya diatur cahaya.js

  const sun = new THREE.DirectionalLight(time.sunColor, time.sunIntensity);
  sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.045;
  const SC = 74; Object.assign(sun.shadow.camera, { left: -SC, right: SC, top: SC, bottom: -SC, near: 1, far: 460 });
  sun.shadow.radius = 2.2;
  group.add(sun, sun.target);

  const L = buatLintasan(def);
  const jalan = bangunJalan(L, time, basah, aset); group.add(jalan.group);
  const dunia = bangunDunia(L, time, aset, jalan); group.add(dunia.group);

  // Satu bahan yang dipakai benda instanced dan benda biasa membuat three.js memilih ulang program tiap gambar: pecah jadi kembaran.
  const pakai = new Map();
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return; const m = o.material, k = `${o.isInstancedMesh}|${!!o.instanceColor}|${o.receiveShadow}|${!!o.geometry.attributes.color}`; let q = pakai.get(m); if (!q) pakai.set(m, (q = new Map()));
    if (!q.has(k)) { if (!q.size) q.set(k, m); else { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; q.set(k, c); } } o.material = q.get(k);
  });
  // Dunia tidak bergerak: matriks dihitung sekali lalu dilewati
  for (const g of [jalan.group, dunia.group]) { g.updateMatrixWorld(true); g.updateMatrixWorld = () => {}; }

  // Sumbu peta bayangan, untuk mengunci pusatnya ke kisi texel (bayangan tidak berenang saat mobil melaju)
  const sz = time.sunDir.clone(), sx = new THREE.Vector3(0, 1, 0).cross(sz).normalize(), sy = sz.clone().cross(sx);
  const texel = (2 * SC) / 3072, _p = new THREE.Vector3();

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity; const pts = [];
  for (let i = 0; i < L.N; i += 6) { const p = L.pos[i]; minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); pts.push({ x: p.x, z: p.z }); }

  return {
    ...L, time, basah, group, sun, jalan, dunia,
    minimap: { pts, minX, maxX, minZ, maxZ },
    setGantryLights: jalan.setLampuStart,
    /** Dipanggil tiap frame: bayangan, lampu jalan terdekat, angin, dan LOD mengikuti kamera. */
    update(dt, fokus, arahX, arahZ, kamera, s) {
      _p.copy(fokus); _p.x += arahX * 42; _p.z += arahZ * 42;
      const a = Math.round(_p.dot(sx) / texel) * texel, b = Math.round(_p.dot(sy) / texel) * texel, c = _p.dot(sz);
      sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(sz, c);
      sun.position.copy(sun.target.position).addScaledVector(sz, 260); sun.target.updateMatrixWorld();
      if (time.isNight) {
        const k0 = Math.round((s + 12 - jalan.LAMPU_AWAL) / jalan.LAMPU_JARAK);
        for (let i = 0; i < N_LAMPU; i++) {
          const k = k0 + (i >> 1) - 1, sl = jalan.LAMPU_AWAL + k * jalan.LAMPU_JARAK;
          L.titik(sl, i % 2 ? 10.65 : 5.55, 11, _p);
          let ds = Math.abs(sl - s - 12); const redup = Math.max(0, Math.min(1, (74 - ds) / 22));
          LAMPU[i * 4] = _p.x; LAMPU[i * 4 + 1] = _p.y; LAMPU[i * 4 + 2] = _p.z; LAMPU[i * 4 + 3] = Math.max(1e-4, jalan.KUAT_LAMPU * redup);
        }
      }
      dunia.update(dt, kamera);
    },
    dispose() {
      scene.remove(group); langit.dispose(); sun.shadow.map?.dispose();
      const sudah = new Set();
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.awet) o.geometry.dispose(); for (const m of [o.material].flat()) if (m && !m.userData.awet && !sudah.has(m)) { sudah.add(m); for (const k of ['map', 'emissiveMap']) if (m[k] && !m[k].userData.awet) m[k].dispose(); m.dispose(); } });
    },
  };
}
