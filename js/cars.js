import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loader } from './aset.js';
import { sederhanakan } from './aset.js';
import { catkan, pasangCat } from './cat.js';
import { buatKokpit } from './setir.js';

export const CAR_CATALOG = [
  {
    id: 'bmw_m4_gt3',
    number: '07',
    brand: 'BMW MOTORSPORT',
    name: 'M4 GT3 EVO',
    shortName: 'BMW M4 GT3',
    color: '#1688cd',
    glb: './assets/models/bmw_m4_gt3_balap.glb',
    engine: '3.0L Inline-6 Twin-Turbo · 590 HP · 1,300 kg',
    soundProfile: 'i6',
    desc: 'Jarak sumbu panjang membuatnya paling tenang di laju tinggi. Enam silinder segaris, dua turbo.',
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
      cockpitCam: [-0.36, 1.00, 0.36],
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
    glb: './assets/models/ferrari_296_gt3_balap.glb',
    engine: '3.0L 120° V6 Twin-Turbo · 600 HP · 1,250 kg',
    soundProfile: 'v6',
    desc: 'Mesin tengah dan bobot ringan: paling cepat berpindah lajur, paling kuat menikung.',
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
      cockpitCam: [-0.335, 0.90, 0.06],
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
    glb: './assets/models/mercedes_amg_gt3_balap.glb',
    engine: '6.2L Cross-Plane NA V8 · 585 HP · 1,315 kg',
    soundProfile: 'v8',
    desc: 'V8 tanpa turbo dengan torsi besar sejak putaran rendah. Rem terkuat, tetapi paling berat.',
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
      cockpitCam: [-0.36, 0.93, 0.76],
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
    glb: './assets/models/lamborghini_huracan_gt3_balap.glb',
    engine: '5.2L Odd-Fire NA V10 · 610 HP · 1,270 kg',
    soundProfile: 'v10',
    desc: 'V10 dengan tenaga puncak di putaran atas. Tercepat di lurus, menuntut putaran tetap tinggi.',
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
      cockpitCam: [-0.324, 0.91, -0.05],
      hoodCam: [0, 1.02, -0.84],
      exhaustPos: [[0.34, 0.48, 2.20], [-0.34, 0.48, 2.20]],
    },
  },
];


/**
 * Mobil GT3. Bahan polos digabung menjadi satu geometri dengan warna, kekasaran, logam, dan pernis per titik,
 * jadi satu mobil cukup sekitar 25 panggilan gambar tanpa mengubah bentuk maupun warnanya.
 * Roda dan rem menempel ke jalan; hanya badan yang bergerak di atas suspensi.
 */
const jadi = new Map();
const TERPISAH = /^(LED|LED_Merah|Lensa_Merah)$/;

let bahanPolos = null;
function buatBahanPolos(cacheKey = 'mobilPolos') {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.032 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 aSifat; varying vec3 vSifat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSifat = aSifat;');
    sh.fragmentShader = 'varying vec3 vSifat;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vSifat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= vSifat.z;');
    pasangCat(sh, 'step(0.8, vSifat.z) * step(0.2, vSifat.x) * step(vSifat.x, 0.28) * step(vSifat.y, 0.5)');
  };
  m.customProgramCacheKey = () => cacheKey;
  return m;
}
function polos() {
  if (bahanPolos) return bahanPolos;
  bahanPolos = buatBahanPolos('mobilPolos');
  bahanPolos.userData.awet = true;
  return bahanPolos;
}

let geoKerucut = null;
function buatKerucutLampu() {
  if (!geoKerucut) {
    // Kerucut menghadap ke -Z sepanjang 22m
    geoKerucut = new THREE.CylinderGeometry(0.16, 2.55, 22, 16, 1, true);
    geoKerucut.translate(0, -11, 0);
    geoKerucut.rotateX(-Math.PI / 2);
    geoKerucut.userData.awet = true;
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { uKuat: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vV; uniform float uKuat;
      void main() {
        float t = 1.0 - vUv.y; // 0 di lampu, 1 di ujung 22m
        float fres = pow(abs(dot(normalize(vN), normalize(vV))), 2.1);
        float len = smoothstep(0.0, 0.12, t) * pow(max(0.0, 1.0 - t), 1.9);
        float a = fres * len * uKuat;
        gl_FragColor = vec4(vec3(1.0, 0.94, 0.82) * a, 0.0);
      }`,
  });
  const g = new THREE.Group();
  for (const sx of [-0.72, 0.72]) {
    const m = new THREE.Mesh(geoKerucut, mat);
    m.position.set(sx, 0.62, -2.18);
    m.rotation.set(-0.045, sx * 0.03, 0);
    m.renderOrder = 5;
    g.add(m);
  }
  return { group: g, mat };
}

/** Menggabung mesh di bawah akar: bahan polos jadi satu, yang bertekstur/tembus/lampu tetap sendiri. */
/** Membuang segitiga yang seluruhnya berada di dalam kotak. */
function pangkas(g, daftar) {
  const p = g.attributes.position, simpan = [], v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { let dalam = false; for (const kotak of daftar) { let n = 0; for (let k = 0; k < 3; k++) if (kotak.containsPoint(v.fromBufferAttribute(p, i + k))) n++; if (n === 3) dalam = true; } if (!dalam) simpan.push(i, i + 1, i + 2); }
  if (simpan.length === p.count) return g; const h = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const u = a.itemSize, z = new a.array.constructor(simpan.length * u); simpan.forEach((s, i) => { for (let j = 0; j < u; j++) z[i * u + j] = a.array[s * u + j]; }); h.setAttribute(k, new THREE.BufferAttribute(z, u, a.normalized)); } return h;
}
function gabung(akar, acuan, kotakBuang = null) {
  acuan.updateMatrixWorld(true); const balik = acuan.matrixWorld.clone().invert(), datar = [], lain = new Map();
  akar.traverse((o) => {
    if (!o.isMesh || o.userData.buang) return; const m = o.material, M = balik.clone().multiply(o.matrixWorld), terbalik = M.determinant() < 0;
    let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(M);
    if (terbalik) for (const a of Object.values(g.attributes)) { const d = a.array, k = a.itemSize; for (let i = 0; i < d.length; i += k * 3) for (let j = 0; j < k; j++) [d[i + k + j], d[i + 2 * k + j]] = [d[i + 2 * k + j], d[i + k + j]]; }
    if (kotakBuang) { g = pangkas(g, kotakBuang); if (!g.attributes.position.count) return; }
    if (!m.map && !m.transparent && !m.normalMap && !TERPISAH.test(m.name) && !(m.emissiveMap)) {
      const n = g.attributes.position.count, C = new Float32Array(n * 3), S = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { C[i * 3] = m.color.r; C[i * 3 + 1] = m.color.g; C[i * 3 + 2] = m.color.b; S[i * 3] = Math.max(0.05, m.roughness); S[i * 3 + 1] = m.metalness; S[i * 3 + 2] = m.clearcoat || 0; }
      g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSifat', new THREE.BufferAttribute(S, 3)); datar.push(g);
    } else { if (!lain.has(m)) lain.set(m, []); lain.get(m).push(g); }
  });
  const out = []; if (datar.length) out.push([mergeGeometries(datar), polos()]);
  for (const [m, gs] of lain) out.push([gs.length > 1 ? mergeGeometries(gs) : gs[0], m]);
  for (const [g] of out) g.userData.awet = true;
  // Dua tingkat lebih ringan untuk lawan: badan disederhanakan, bagian bertekstur tetap
  out.sedang = out.map(([g, m]) => [g.attributes.aSifat ? sederhanakan(g, 0.028) : g, m]); out.jauh = out.map(([g, m]) => [g.attributes.aSifat ? sederhanakan(g, 0.085) : g, m]);
  return out;
}

export async function preloadAllCars(renderer, onProgress) {
  const an = Math.min(12, renderer.capabilities.getMaxAnisotropy()); let n = 0;
  await Promise.all(CAR_CATALOG.map(async (spec) => {
    const akar = (await loader.loadAsync(spec.glb)).scene; akar.updateMatrixWorld(true);
    akar.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.userData.awet = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = an; if (m.transparent) { m.depthWrite = false; m.forceSinglePass = true; } else if (!TERPISAH.test(m.name) && m.map) catkan(m); });
    let emblem = null; akar.traverse((o) => { if (o.isMesh && o.material.name === 'T_emblem') emblem = o.material.map?.image; });
    // Layar balap lama di atas dasbor dibuang bersama rumahnya; speedometer baru dipasang oleh setir.js di belakang setir
    const kotakLayar = new THREE.Box3(); akar.getObjectByName('Bodi').traverse((o) => { if (o.isMesh && o.material.name === 'T_layar') { kotakLayar.expandByObject(o); o.userData.buang = true; } }); if (!kotakLayar.isEmpty()) kotakLayar.expandByVector(new THREE.Vector3(0.022, 0.022, 0.035));
    // Tiang setir lama juga dibuang: setir baru membawa tiangnya sendiri
    const mata = spec.physics.cockpitCam, kotakTiang = new THREE.Box3(new THREE.Vector3(mata[0] - 0.075, mata[1] - 0.40, mata[2] - 0.79), new THREE.Vector3(mata[0] + 0.075, mata[1] - 0.13, mata[2] - 0.38));
    const d = { badan: gabung(akar.getObjectByName('Bodi'), akar, [kotakLayar, kotakTiang]), roda: [], emblem };
    const st = akar.getObjectByName('Steering_Wheel'); if (st) d.setir = { bagian: gabung(st, st), p: st.position.clone(), q: st.quaternion.clone(), s: st.scale.clone() };
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      const w = akar.getObjectByName('Wheel_' + k), b = akar.getObjectByName('Brake_' + k);
      d.roda.push({ kode: k, depan: k[0] === 'F', kiri: k[1] === 'L', p: w.position.clone(), q: w.quaternion.clone(), bagian: gabung(w, w), rem: b ? { bagian: gabung(b, b), q: b.quaternion.clone(), p: b.position.clone() } : null });
    }
    const kotak = new THREE.Box3(); for (const [g] of d.badan) { g.computeBoundingBox(); kotak.union(g.boundingBox); } d.kotak = [Math.max(-kotak.min.x, kotak.max.x) + 0.04, kotak.max.y + 0.05, Math.max(-kotak.min.z, kotak.max.z) + 0.06];
    jadi.set(spec.id, d); onProgress?.(++n / CAR_CATALOG.length, spec.name);
  }));
}

const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');

function kanvasLembut(w, h, lukis) { const c = document.createElement('canvas'); c.width = w; c.height = h; lukis(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.userData.awet = true; return t; }
let texBayang, texSorot, texRem, geoAlas;
function siapkanAlas() {
  if (geoAlas) return;
  geoAlas = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); geoAlas.userData.awet = true;
  texBayang = kanvasLembut(128, 256, (x) => { const d = x.createImageData(128, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) { const u = Math.abs(i - 63.5) / 64, v = Math.abs(j - 127.5) / 128, a = Math.max(0, Math.min(1, (1 - u) / 0.34)) * Math.max(0, Math.min(1, (1 - v) / 0.2)); d.data[(j * 128 + i) * 4 + 3] = 255 * a * a * (3 - 2 * a); } x.putImageData(d, 0, 0); });
  texSorot = kanvasLembut(128, 256, (x) => { const d = x.createImageData(128, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) { const t = 1 - j / 255, u = (i - 63.5) / 64, b = 0.22 + 0.7 * t, a = Math.exp(-(((u - 0.18) / b) ** 2) * 3) * 0.5 + Math.exp(-(((u + 0.18) / b) ** 2) * 3) * 0.5, k = a * Math.min(1, t * 9) * Math.exp(-t * 3.1) * Math.max(0, 1 - Math.abs(u)) ** 0.5; d.data.set([255, 255, 255, 255 * Math.min(1, k * 1.25)], (j * 128 + i) * 4); } x.putImageData(d, 0, 0); });
  texRem = kanvasLembut(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
}
/** Kolam cahaya di aspal untuk mobil yang tidak membawa lampu sungguhan. */
export function alasCahaya(jenis, lebar, panjang, warna, z) {
  siapkanAlas(); const rem = jenis === 'rem';
  const m = new THREE.Mesh(geoAlas, new THREE.MeshBasicMaterial({ map: jenis === 'bayang' ? texBayang : rem ? texRem : texSorot, color: warna, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: jenis === 'bayang' ? THREE.NormalBlending : THREE.AdditiveBlending }));
  m.scale.set(lebar, 1, panjang); m.position.set(0, 0.022, z); m.renderOrder = jenis === 'bayang' ? 1 : 2; return m;
}

export function createCarInstance(carId, { sorotAlas = 0, layarHidup = false } = {}) {
  const d = jadi.get(carId), spec = CAR_CATALOG.find((c) => c.id === carId); if (!d) throw new Error(`Model belum dimuat: ${carId}`);
  const root = new THREE.Group(), badan = new THREE.Group(), sasis = new THREE.Group(); root.add(sasis); sasis.add(badan);
  const rem = [], depan = [], milik = [], bertingkat = [], rinci = [], reflektif = []; let tingkat = 0;
  // Mobil pemain mendapat salinan material polos tersendiri agar pantulan CubeCamera dinamis hanya pada mobil pemain
  let polosPemain = null;
  if (layarHidup) {
    polosPemain = buatBahanPolos('mobilPolosPemain');
    milik.push(polosPemain);
    reflektif.push(polosPemain);
  }
  const mesh = (bagian, induk, bayang = true) => { for (let i = 0; i < bagian.length; i++) { const [g, m0] = bagian[i];
    let m = m0;
    if (layarHidup && m0 === polos()) m = polosPemain;
    else if (TERPISAH.test(m.name)) { m = m0.clone(); milik.push(m); (m.name === 'LED' ? depan : rem).push(m); }
    else if (layarHidup && !m.transparent && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && (m.roughness ?? 1) < 0.55) {
      m = catkan(m0.clone()); milik.push(m); reflektif.push(m);
    }
    const o = new THREE.Mesh(g, m); o.castShadow = bayang && !m.transparent && !TERPISAH.test(m.name); o.receiveShadow = true; induk.add(o);
    if (!layarHidup) { if (g.attributes.aSifat) bertingkat.push([o, g, bagian.sedang[i][0], bagian.jauh[i][0]]); if (!bayang || m.transparent && !TERPISAH.test(m.name)) rinci.push(o); }
  } };
  mesh(d.badan, badan);
  const roda = d.roda.map((r) => { const w = new THREE.Group(); w.position.copy(r.p); mesh(r.bagian, w); sasis.add(w); let b = null; if (r.rem) { b = new THREE.Group(); b.position.copy(r.rem.p); mesh(r.rem.bagian, b, false); sasis.add(b); } return { ...r, w, b }; });
  // Pemain mendapat setir dan speedometer versi jalan raya mereknya; lawan cukup setir ringkas dari berkas model
  const kokpit = layarHidup ? buatKokpit(carId, spec.physics.cockpitCam, d.emblem) : null; if (kokpit) { badan.add(kokpit.akar); milik.push(kokpit); }
  let setir = null; if (d.setir && !kokpit) { setir = new THREE.Group(); setir.position.copy(d.setir.p); setir.quaternion.copy(d.setir.q); setir.scale.copy(d.setir.s); mesh(d.setir.bagian, setir, false); badan.add(setir); }
  const bayang = alasCahaya('bayang', 2.65, 5.45, 0x000000, 0); bayang.material.opacity = 0.94; root.add(bayang); milik.push(bayang.material);
  const kolamRem = alasCahaya('rem', 3.4, 4.6, new THREE.Color(1, 0.05, 0.03), 3.5); kolamRem.visible = false; root.add(kolamRem); milik.push(kolamRem.material);
  let kolam = null; if (sorotAlas > 0) { kolam = alasCahaya('sorot', 9, 34, new THREE.Color(1, 0.94, 0.82).multiplyScalar(sorotAlas), -19.6); root.add(kolam); milik.push(kolam.material); }
  let kerucut = null; if (layarHidup) { kerucut = buatKerucutLampu(); badan.add(kerucut.group); milik.push(kerucut.mat); }
  let putarF = 0, putarR = 0;

  return {
    spec, root, badan, sasis, roda, kotak: d.kotak, putar: 0,
    kapsul: { F: [d.roda[0].p.z, d.roda[0].p.y, spec.physics.wheelRadiusF, Math.abs(d.roda[0].p.x) - 0.2], R: [d.roda[2].p.z, d.roda[2].p.y, spec.physics.wheelRadiusR, Math.abs(d.roda[2].p.x) - 0.22] },
    /** Speedometer dasbor pemain: hanya digambar saat kamera kokpit dipakai. */
    gambarLayar(s, info) { kokpit?.gambar(s, info); },
    setHeadlights(kuat) { for (const m of depan) m.emissiveIntensity = kuat; },
    setEnvMap(tex, int = 1.15) { for (const m of reflektif) { m.envMap = tex; m.envMapIntensity = int; m.needsUpdate = true; } },
    /** s = keadaan fisika; pos = posisi yang sudah dihaluskan ke waktu gambar. */
    update(s, pos, dt, { remKuat = 0, malam = 0.3, hujan = 0, jarak = 0 } = {}) {
      const t = jarak < 13 ? 0 : jarak < 48 ? 1 : 2; if (t !== tingkat && !layarHidup) { tingkat = t; for (const b of bertingkat) b[0].geometry = b[1 + t]; for (const o of rinci) o.visible = t < 2; }
      root.position.copy(pos); eul.set(s.lereng, s.yaw, -s.miring); root.quaternion.setFromEuler(eul);
      const df = s.wF * dt, dr = s.wR * dt; putarF = (putarF + df) % (Math.PI * 2); putarR = (putarR + dr) % (Math.PI * 2); this.putar = Math.min(0.6, Math.abs(df)) * Math.sign(df);
      for (const r of roda) {
        q1.setFromAxisAngle(Y, r.depan ? s.wheelSteerRad : 0); q2.setFromAxisAngle(X, (r.kiri ? 1 : -1) * (r.depan ? putarF : putarR));
        r.w.quaternion.copy(q1).multiply(r.q).multiply(q2); if (r.b) r.b.quaternion.copy(q1).multiply(r.rem.q);
      }
      kokpit?.update(s, dt, malam);
      if (setir) { q1.setFromAxisAngle(Y, -s.wheelSteerRad * 5.2); setir.quaternion.copy(d.setir.q).multiply(q1); }
      badan.rotation.set(-s.pitch, 0, -s.roll); badan.position.y = s.heave;
      for (const m of rem) if (m.name === 'LED_Merah') m.emissiveIntensity = 0.7 + malam * 1.4 + remKuat * 9;
      kolamRem.visible = remKuat > 0.02; if (kolamRem.visible) kolamRem.material.color.setRGB(1, 0.05, 0.03).multiplyScalar(remKuat * (0.03 + malam * malam * 0.24));
      if (kerucut) {
        const k = malam > 0.5 ? (0.19 + hujan * 0.17) : malam > 0.3 ? 0.08 : 0;
        kerucut.group.visible = k > 0.005;
        kerucut.mat.uniforms.uKuat.value = k;
      }
    },
    dispose() { root.removeFromParent(); for (const m of milik) m.dispose(); },
  };
}
