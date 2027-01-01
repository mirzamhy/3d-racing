import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loader } from './aset.js';
import { sederhanakan } from './aset.js';
import { catkan, pasangCat } from './cat.js';
import { buatKokpit } from './setir.js';
import { CAR_CATALOG, cariMobil, paketBaku } from './katalog.js';
import { CERMIN, buatLayarKabin, buatSpion, namaLayar } from './kabin.js';
import { MUNDUR, buatTangan, muatTangan, putaranSetir, ukurGelang } from './tangan.js';

export { CAR_CATALOG };

/**
 * Model mobil. Bahan polos digabung menjadi satu geometri dengan warna, kekasaran, logam, dan pernis per titik,
 * jadi satu mobil cukup sekitar 25 panggilan gambar tanpa mengubah bentuk maupun warnanya.
 * Pernis ditambah 2 menandai cat bodi (atau cat velg); warnanya diganti lewat uniform, tanpa menyentuh geometri.
 * Roda dan rem menempel ke jalan; hanya badan yang bergerak di atas suspensi.
 * Berkas baru (alat/rakit_mobil.py) memisahkan Slot_<slot>_<pilihan> dan Velg_F/Velg_R supaya dapat diganti di garasi.
 */
const jadi = new Map();
const TERPISAH = /^(LED|LED_Merah|Lensa_Merah)$/;

const POLOS = Symbol('polos');
function buatBahanPolos(cacheKey = 'mobilPolos') {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.032 });
  // uCat.a = 0 memakai warna asli; uSifatCat = kekasaran, logam, pernis; uKarbon = 1 menggambar serat karbon
  const U = m.userData.cat = { uCat: { value: new THREE.Vector4(0, 0, 0, 0) }, uSifatCat: { value: new THREE.Vector3(0.24, 0, 1) }, uKarbon: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aSifat; varying vec3 vSifat; varying vec3 vLetak;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSifat = aSifat; vLetak = position;');
    sh.fragmentShader = 'varying vec3 vSifat; varying vec3 vLetak; uniform vec4 uCat; uniform vec3 uSifatCat; uniform float uKarbon;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
 float catM = step(1.5, vSifat.z) * uCat.a; vec3 sifat = mix(vec3(vSifat.xy, vSifat.z > 1.5 ? vSifat.z - 2.0 : vSifat.z), uSifatCat, catM); vec3 wCat = uCat.rgb;
 if (uKarbon > 0.5) { vec2 k = vLetak.xz * 190.0; float a = mod(floor(k.x) + floor(k.y), 4.0), halus = 1.0 - smoothstep(0.25, 0.9, max(fwidth(k.x), fwidth(k.y))); wCat = mix(vec3(0.016), a < 2.0 ? vec3(0.008) : vec3(0.030), halus); }
 diffuseColor.rgb = mix(diffuseColor.rgb, wCat, catM);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * sifat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * sifat.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= sifat.z;');
    pasangCat(sh, 'step(0.8, sifat.z) * step(0.2, sifat.x) * step(sifat.x, 0.28) * step(sifat.y, 0.5) * (1.0 - uKarbon)');
  };
  m.customProgramCacheKey = () => cacheKey;
  return m;
}
const _w = new THREE.Color();
function aturCat(m, warna, [kasar, logam, pernis] = [0.24, 0, 1], karbon = false) { const U = m.userData.cat; if (warna) { _w.set(warna); U.uCat.value.set(_w.r, _w.g, _w.b, 1); } else U.uCat.value.w = karbon ? 1 : 0; U.uSifatCat.value.set(kasar, logam, pernis); U.uKarbon.value = karbon ? 1 : 0; }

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
function gabung(akar, acuan, kotakBuang = null, CAT = /^Cat$/) {
  acuan.updateMatrixWorld(true); const balik = acuan.matrixWorld.clone().invert(), datar = [], lain = new Map();
  akar.traverse((o) => {
    if (!o.isMesh || o.userData.buang) return; const m = o.material, M = balik.clone().multiply(o.matrixWorld), terbalik = M.determinant() < 0;
    let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(M);
    if (terbalik) for (const a of Object.values(g.attributes)) { const d = a.array, k = a.itemSize; for (let i = 0; i < d.length; i += k * 3) for (let j = 0; j < k; j++) [d[i + k + j], d[i + 2 * k + j]] = [d[i + 2 * k + j], d[i + k + j]]; }
    if (kotakBuang) { g = pangkas(g, kotakBuang); if (!g.attributes.position.count) return; }
    if (!m.map && !m.transparent && !m.normalMap && !TERPISAH.test(m.name) && !CERMIN.test(m.name) && !(m.emissiveMap)) {
      const n = g.attributes.position.count, C = new Float32Array(n * 3), S = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { C[i * 3] = m.color.r; C[i * 3 + 1] = m.color.g; C[i * 3 + 2] = m.color.b; S[i * 3] = Math.max(0.05, m.roughness); S[i * 3 + 1] = m.metalness; S[i * 3 + 2] = (m.clearcoat || 0) + (CAT.test(m.name) ? 2 : 0); }
      g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSifat', new THREE.BufferAttribute(S, 3)); datar.push(g);
    } else { if (!lain.has(m)) lain.set(m, []); lain.get(m).push(g); }
  });
  const out = []; if (datar.length) out.push([mergeGeometries(datar), POLOS]);
  for (const [m, gs] of lain) out.push([gs.length > 1 ? mergeGeometries(gs) : gs[0], m]);
  for (const [g] of out) g.userData.awet = true;
  // Dua tingkat lebih ringan untuk lawan: badan disederhanakan, bagian bertekstur tetap
  out.sedang = out.map(([g, m]) => [g.attributes.aSifat ? sederhanakan(g, 0.028) : g, m]); out.jauh = out.map(([g, m]) => [g.attributes.aSifat ? sederhanakan(g, 0.085) : g, m]);
  return out;
}

const VELG = /^(Velg|Aluminium$|Nogaro|Pelek|Jari)/;
let aniso = 8, paketVelg = null; const memuat = new Map(); const kunci = (id, paket) => `${id}|${paket}`;
const bagiRoda = (w, acuan) => { const v = w.children.find((o) => o.name.startsWith('Velg_')); if (!v) return { ban: gabung(w, w, null, VELG), velg: null }; const b = w.children.find((o) => o.name.startsWith('Ban_')); return { ban: gabung(b, acuan), velg: gabung(v, acuan, null, VELG) }; };
/** Jari-jari dan lebar velg, untuk menyesuaikan velg mobil lain ke ban mobil ini. */
function ukurVelg(bagian) { let r = 0, x0 = 9, x1 = -9; for (const [g] of bagian) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { r = Math.max(r, Math.hypot(p.getY(i), p.getZ(i))); x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); } } return { r, x0, x1 }; }
function rapikanBahan(akar) { akar.traverse((o) => { if (!o.isMesh) return; const m = o.material; m.userData.awet = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = aniso; if (m.transparent) { m.depthWrite = false; m.forceSinglePass = true; } else if (!TERPISAH.test(m.name) && m.map) catkan(m); }); }

/** Memuat satu model (sekali saja). Aman dipanggil berulang. */
export function muatModel(id, paket) {
  const spec = cariMobil(id), P = spec.paket[paket] ? paket : paketBaku(spec), k = kunci(id, P); if (memuat.has(k)) return memuat.get(k);
  const janji = (async () => {
    const info = spec.paket[P], akar = (await loader.loadAsync(info.glb)).scene; akar.updateMatrixWorld(true); rapikanBahan(akar); const bodi = akar.getObjectByName('Bodi');
    let emblem = null, buang = null; akar.traverse((o) => { if (o.isMesh && o.material.name === 'T_emblem') emblem = o.material.map?.image; });
    if (info.kokpit) {
      // Layar balap lama di atas dasbor dan tiang setirnya dibuang; setir.js membawa setir, tiang, dan speedometer baru
      const kotakLayar = new THREE.Box3(), mata = info.mata; bodi.traverse((o) => { if (o.isMesh && o.material.name === 'T_layar') { kotakLayar.expandByObject(o); o.userData.buang = true; } }); if (!kotakLayar.isEmpty()) kotakLayar.expandByVector(new THREE.Vector3(0.022, 0.022, 0.035));
      buang = [kotakLayar, new THREE.Box3(new THREE.Vector3(mata[0] - 0.075, mata[1] - 0.40, mata[2] - 0.79), new THREE.Vector3(mata[0] + 0.075, mata[1] - 0.13, mata[2] - 0.38))];
    }
    const d = { badan: gabung(bodi, akar, buang), slot: {}, roda: [], emblem };
    for (const o of akar.children) { const c = /^Slot_([a-z]+)_(\w+)$/.exec(o.name); if (c) (d.slot[c[1]] ||= {})[c[2]] = gabung(o, akar); }
    const st = akar.getObjectByName('Steering_Wheel'); if (st) d.setir = { bagian: gabung(st, st), p: st.position.clone(), q: st.quaternion.clone(), s: st.scale.clone() };
    const isi = {}; for (const k of ['FR', 'RR', 'FL', 'RL']) {
      const w = akar.getObjectByName('Wheel_' + k), b = akar.getObjectByName('Brake_' + k); isi[k[0]] ||= bagiRoda(w, w);
      d.roda.push({ kode: k, depan: k[0] === 'F', kiri: k[1] === 'L', p: w.position.clone(), q: w.quaternion.clone(), ...isi[k[0]], rem: b ? { bagian: gabung(b, b), q: b.quaternion.clone(), p: b.position.clone() } : null });
    }
    d.roda.sort((a, b) => ['FL', 'FR', 'RL', 'RR'].indexOf(a.kode) - ['FL', 'FR', 'RL', 'RR'].indexOf(b.kode)); d.velg = isi.F.velg ? { F: ukurVelg(isi.F.velg), R: ukurVelg(isi.R.velg) } : null;
    const kotak = new THREE.Box3(); for (const [g] of d.badan) { g.computeBoundingBox(); kotak.union(g.boundingBox); } d.kotak = [Math.max(-kotak.min.x, kotak.max.x) + 0.04, kotak.max.y + 0.05, Math.max(-kotak.min.z, kotak.max.z) + 0.06]; jadi.set(k, d); return d;
  })(); memuat.set(k, janji); janji.catch(() => memuat.delete(k)); return janji;
}
/** Semua desain velg dalam satu berkas: simpul <id>_F dan <id>_R. */
export function muatVelg() {
  return (paketVelg ||= (async () => { const akar = (await loader.loadAsync('./assets/models/velg.glb')).scene; akar.updateMatrixWorld(true); rapikanBahan(akar); const V = {}; for (const o of akar.children) { const c = /^(.+)_([FR])$/.exec(o.name); if (!c) continue; const bagian = gabung(o, o, null, VELG); (V[c[1]] ||= {})[c[2]] = { bagian, ...ukurVelg(bagian) }; } paketVelg.isi = V; return V; })());
}
/** Memuat semua yang dipakai daftar peserta: [{ id, dandan }]. */
export async function muatPeserta(renderer, daftar, kabar) {
  aniso = Math.min(12, renderer.capabilities.getMaxAnisotropy()); let n = 0; const J = new Map(); for (const e of daftar) { const s = cariMobil(e.id), p = s.paket[e.dandan?.paket] ? e.dandan.paket : paketBaku(s); J.set(kunci(e.id, p), [e.id, p, s.name]); }
  const perlu = [...J.values()].filter(([id, p]) => !jadi.has(kunci(id, p))), velg = daftar.some((e) => e.dandan?.velg && e.dandan.velg !== 'asli') && !paketVelg?.isi;
  await Promise.all([...perlu.map(async ([id, p, nama]) => { await muatModel(id, p); kabar?.(++n / perlu.length, nama); }), ...(velg ? [muatVelg()] : []), muatTangan()]);
}
export const sudahDimuat = (id, paket) => jadi.has(kunci(id, paket));
/** Bagian yang dapat diganti pada satu model: { slot: [pilihan] }. */
export const slotModel = (id, paket) => { const d = jadi.get(kunci(id, paket)); return d ? { slot: Object.fromEntries(Object.entries(d.slot).map(([k, v]) => [k, Object.keys(v)])), velg: !!d.velg } : null; };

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

/** Jenis cat: kekasaran, logam, pernis. */
export const JENIS_CAT = { kilap: [0.22, 0.04, 1], metalik: [0.25, 0.48, 1], satin: [0.42, 0.34, 0.46], doff: [0.64, 0.05, 0.10] };
export function createCarInstance(carId, { sorotAlas = 0, layarHidup = false, dandan = {}, spec = cariMobil(carId) } = {}) {
  const asal = cariMobil(carId), paket = asal.paket[dandan.paket] ? dandan.paket : paketBaku(asal), info = asal.paket[paket], d = jadi.get(kunci(carId, paket)); if (!d) throw new Error(`Model belum dimuat: ${carId} ${paket}`);
  const root = new THREE.Group(), badan = new THREE.Group(), sasis = new THREE.Group(); root.add(sasis); sasis.add(badan);
  const rem = [], depan = [], milik = [], bertingkat = [], rinci = [], reflektif = []; let tingkat = 0;
  // Tiap mobil punya bahan polosnya sendiri karena warnanya bisa berbeda; programnya tetap satu. Pemain memakai program kedua dengan pantulan CubeCamera
  const buatPolos = (warna, sifat, karbon) => { const m = buatBahanPolos(layarHidup ? 'mobilPolosPemain' : 'mobilPolos'); aturCat(m, warna, sifat, karbon); milik.push(m); if (layarHidup) reflektif.push(m); return m; };
  const jenis = JENIS_CAT[dandan.jenis] || JENIS_CAT.kilap, polosBodi = buatPolos(dandan.cat || (dandan.jenis || info.catKatalog ? spec.color : null), jenis), polosKap = dandan.kap === 'karbon' ? buatPolos(null, [0.3, 0, 1], true) : polosBodi, polosVelg = buatPolos(dandan.velgWarna || null, dandan.velgWarna ? [0.3, 0.55, 0.7] : undefined), FILM = [null, 0.62, 0.88][dandan.kaca | 0];
  const layar = layarHidup ? buatLayarKabin(carId) : null, cermin = [], kacaKu = []; if (layar) milik.push(layar);
  const mesh = (bagian, induk, bayang = true, polosKu = polosBodi) => { for (let i = 0; i < bagian.length; i++) { const [g, m0] = bagian[i];
    let m = m0;
    if (m0 === POLOS) m = polosKu;
    else if (FILM && /^Kaca(?!_(Spion|Depan))/.test(m0.name)) { m = m0.clone(); m.opacity = Math.max(m.opacity, FILM); m.color.setScalar(0.004); milik.push(m); kacaKu.push([m, m.opacity, FILM * 0.55]); }
    else if (layarHidup && m.transparent && /^Kaca(?!_Spion)/.test(m0.name)) { m = m0.clone(); milik.push(m); kacaKu.push([m, m.opacity, Math.min(m.opacity, 0.1)]); }
    else if (TERPISAH.test(m.name)) { m = m0.clone(); milik.push(m); (m.name === 'LED' ? depan : rem).push(m); }
    else if (layar && namaLayar(carId, m.name)) m = layar.bahan(m);
    else if (layarHidup && !m.transparent && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && (m.roughness ?? 1) < 0.55) {
      m = catkan(m0.clone()); milik.push(m); reflektif.push(m);
    }
    const o = new THREE.Mesh(g, m); o.castShadow = bayang && !m.transparent && !TERPISAH.test(m.name); o.receiveShadow = true; induk.add(o); if (layarHidup && CERMIN.test(m0.name)) cermin.push(o);
    if (!layarHidup) { if (g.attributes.aSifat) bertingkat.push([o, g, bagian.sedang[i][0], bagian.jauh[i][0]]); if (!bayang || m.transparent && !TERPISAH.test(m.name)) rinci.push(o); }
  } };
  mesh(d.badan, badan);
  for (const s in d.slot) { const pilih = dandan[s] ?? (s === 'kap' ? 'standar' : 'asli' in d.slot[s] ? 'asli' : Object.keys(d.slot[s])[0]), b = s === 'kap' ? d.slot.kap.standar : d.slot[s][pilih]; if (b) mesh(b, badan, true, s === 'kap' ? polosKap : polosBodi); }
  const velgLuar = dandan.velg && dandan.velg !== 'asli' && d.velg ? paketVelg?.isi?.[dandan.velg] : null, geser = dandan.lebar === 'tanpa' ? info.masuk || 0 : 0;
  const roda = d.roda.map((r) => { const w = new THREE.Group(); w.position.copy(r.p); w.position.x -= Math.sign(r.p.x) * geser; mesh(r.ban, w, true, polosVelg);
    if (velgLuar) { const s = r.depan ? 'F' : 'R', v = velgLuar[s], u = d.velg[s], k = u.r / v.r, g = new THREE.Group(); g.scale.setScalar(k); g.position.x = u.x1 - v.x1 * k; mesh(v.bagian, g, true, polosVelg); w.add(g); } else if (r.velg) mesh(r.velg, w, true, polosVelg);
    sasis.add(w); let b = null; if (r.rem) { b = new THREE.Group(); b.position.copy(r.rem.p); b.position.x -= Math.sign(r.p.x) * geser; mesh(r.rem.bagian, b, false); sasis.add(b); } return { ...r, w, b }; });
  // Pemain mendapat setir dan speedometer versi jalan raya mereknya; lawan cukup setir ringkas dari berkas model
  const kokpit = layarHidup && info.kokpit ? buatKokpit(info.kokpit, info.mata, d.emblem) : null; if (kokpit) { badan.add(kokpit.akar); milik.push(kokpit); }
  let setir = null; if (d.setir && !kokpit) { setir = new THREE.Group(); setir.position.copy(d.setir.p); setir.quaternion.copy(d.setir.q); setir.scale.copy(d.setir.s); mesh(d.setir.bagian, setir, false); badan.add(setir); }
  // Tangan hanya untuk mobil pemain; terlihat hanya dari kamera kokpit
  let tangan = null, arahSetir = -1; if (layarHidup) {
    const warna = dandan.cat || spec.color; if (kokpit) tangan = buatTangan(kokpit.gelang.induk, { ...kokpit.gelang, warna, mata: info.mata, badan });
    else if (setir) { const u = (d.setir.ukuran ||= ukurGelang(d.setir.bagian, d.setir.q, d.setir.s)), k = new THREE.Group(); k.position.copy(d.setir.p); k.quaternion.copy(u.putar); badan.add(k); arahSetir = u.tanda; tangan = buatTangan(k, { ...u, warna, mata: info.mata, badan }); }
    if (tangan) milik.push(tangan);
  }
  const spion = layarHidup ? buatSpion(cermin, new THREE.Vector3(info.mata[0], info.mata[1], info.mata[2] + MUNDUR), badan, tangan ? [tangan.akar] : []) : null; if (spion) milik.push(spion);
  const [kw, , kl] = d.kotak, turun = dandan.tinggi || 0, bayang = alasCahaya('bayang', kw * 2 + 0.5, kl * 2 + 0.4, 0x000000, 0); bayang.material.opacity = 0.94; root.add(bayang); milik.push(bayang.material);
  const kolamRem = alasCahaya('rem', 3.4, 4.6, new THREE.Color(1, 0.05, 0.03), kl + 1); kolamRem.visible = false; root.add(kolamRem); milik.push(kolamRem.material);
  let kolam = null; if (sorotAlas > 0) { kolam = alasCahaya('sorot', 9, 34, new THREE.Color(1, 0.94, 0.82).multiplyScalar(sorotAlas), -17.1 - kl); root.add(kolam); milik.push(kolam.material); }
  let kerucut = null; if (layarHidup) { kerucut = buatKerucutLampu(); kerucut.group.position.z = 2.4 - kl; badan.add(kerucut.group); milik.push(kerucut.mat); }
  let putarF = 0, putarR = 0;

  return {
    spec, dandan, root, badan, sasis, roda, kotak: d.kotak, putar: 0,
    kapsul: { F: [d.roda[0].p.z, d.roda[0].p.y, info.roda[0], Math.abs(d.roda[0].p.x) - 0.2], R: [d.roda[2].p.z, d.roda[2].p.y, info.roda[1], Math.abs(d.roda[2].p.x) - 0.22] },
    /** Speedometer dasbor pemain: hanya digambar saat kamera kokpit dipakai. */
    gambarLayar(s, info, malam) { kokpit?.gambar(s, info); layar?.gambar(s, info, malam); }, spion,
    /** Kamera kokpit dipakai atau tidak: tangan pengemudi dan isi spion hanya hidup dari dalam. */
    set dariDalam(v) { if (tangan) tangan.akar.visible = v; if (spion) spion.nyala = v; for (const [m, luar, dalam] of kacaKu) m.opacity = v ? dalam : luar; },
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
      const putar = putaranSetir(s.wheelSteerRad); if (setir) { q1.setFromAxisAngle(Y, arahSetir * putar); setir.quaternion.copy(d.setir.q).multiply(q1); } tangan?.update(putar);
      badan.rotation.set(-s.pitch, 0, -s.roll); badan.position.y = s.heave + turun;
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
