import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PERABOT } from './aset.js';
import { modelLalin, bahanKendaraan } from './traffic.js';

/**
 * Isi halaman toko dan trotoar kota: mobil dan motor parkir, meja kafe, warung, pot, boks listrik, tumpukan barang.
 * Semua diletakkan dari jarak bebas sungguhan antara trotoar dan muka gedung, jadi tidak ada yang menembus dinding
 * atau berdiri di tengah jalan samping.
 */
const acak = (b) => { let s = b >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Tapak persegi miring dalam petak 16 m: kena(x, z, r) = jenis tapak yang memuat titik itu (1 gedung, 2 jalan samping, 3 lain), 0 bila bebas. */
export function buatTapak() {
  const S = new Map(), isi = [];
  return {
    tambah(x, z, a, b, sudut, jenis = 1) {
      const i = isi.length, c = Math.cos(sudut), s = Math.sin(sudut), rx = Math.abs(c * a) + Math.abs(s * b) + 2, rz = Math.abs(s * a) + Math.abs(c * b) + 2; isi.push([x, z, a, b, c, s, jenis]);
      for (let u = Math.floor((x - rx) / 16); u <= Math.floor((x + rx) / 16); u++) for (let v = Math.floor((z - rz) / 16); v <= Math.floor((z + rz) / 16); v++) { const k = u * 65536 + v; if (!S.has(k)) S.set(k, []); S.get(k).push(i); }
    },
    kena(x, z, r = 0) {
      const d = S.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)); if (!d) return 0;
      for (const i of d) { const t = isi[i], dx = x - t[0], dz = z - t[1]; if (Math.abs(t[4] * dx + t[5] * dz) < t[2] + r && Math.abs(-t[5] * dx + t[4] * dz) < t[3] + r) return t[6]; } return 0;
    },
  };
}

const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3();
/** Gugus perabot: daftar [nama, x, z, putar, skala, y] digabung menjadi satu geometri. */
const gugus = (daftar) => { const g = mergeGeometries(daftar.map(([n, x, z, r = 0, k = 1, y = 0]) => PERABOT.geo[n].clone().applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), K.setScalar(k))))); g.userData.awet = true; return g; };
/** Payung kafe: kain delapan sisi sedikit cembung dengan rumbai, tiang, dan kaki. Warna kain dari instance. */
function payung() {
  const kain = new THREE.ConeGeometry(1.35, 0.52, 8, 2, true).translate(0, 2.42, 0), rumbai = new THREE.CylinderGeometry(1.35, 1.37, 0.17, 8, 1, true).translate(0, 2.08, 0), tiang = new THREE.CylinderGeometry(0.024, 0.024, 2.6, 6).translate(0, 1.3, 0), kaki = new THREE.CylinderGeometry(0.24, 0.27, 0.09, 10).translate(0, 0.045, 0);
  const G = [[kain, 1, 1], [rumbai, 0.86, 1], [tiang, 0.5, 0], [kaki, 0.18, 0]].map(([g, t, w]) => { const a = g.toNonIndexed(), n = a.attributes.position.count; a.deleteAttribute('uv'); a.setAttribute('aKain', new THREE.Float32BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? w : t)), 2)); return a; }), g = mergeGeometries(G); g.userData.awet = true; return g;
}

let SIAP = null;
function siapkan() {
  if (SIAP) return SIAP;
  const mP = new THREE.MeshStandardMaterial({ map: PERABOT.atlas, roughness: 0.66, metalness: 0 }); mP.userData.awet = true;
  const mY = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide }); mY.userData.awet = true;
  mY.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec2 aKain; varying vec2 vKain;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKain = aKain;');
    sh.fragmentShader = 'varying vec2 vKain;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vec3(0.42), vColor.rgb, vKain.y) * vKain.x;');
  };
  mY.customProgramCacheKey = () => 'payung1';
  const B = {
    kafe: gugus([['kafe', 0, 0, 0], ['kafe', 2.5, 0.25, 0.9]]),
    warung: gugus([['meja', 0, 0, 0, 0.72], ['kursi', -0.55, 0.78, 3.0, 0.92], ['kursi', 0.5, 0.82, 3.3, 0.92], ['kursi', -0.45, -0.80, 0.2, 0.92], ['kursi', 0.62, -0.76, -0.25, 0.92], ['dingklik', 1.5, 0.35, 0.4, 0.8], ['krat', 1.55, -0.55, 0.3], ['krat', 1.55, -0.55, 0.2, 1, 0.25]]),
    bangku: gugus([['bangku', 0, 0, 0], ['pot1', 1.25, 0.05, 0.05]]),
    barang: gugus([['kardus', 0, 0, 0.3, 1.15], ['kardus', 0.55, 0.08, -0.2, 1], ['kardus', 0.18, 0.02, 0.9, 0.95, 0.39], ['krat', -0.72, 0.05, 0.1], ['krat', -0.72, 0.03, 0.22, 1, 0.25], ['krat', -0.70, 0.05, -0.06, 1, 0.5], ['kantong', 1.15, 0.12, 1.2, 0.95], ['kantong', 1.55, -0.14, 3.2, 0.8]]),
    tambal: gugus([['ban', 0, 0, 0, 1], ['ban', 0.12, 0.20, 0.15, 1], ['ban', 0.75, 0.05, 1.3, 1], ['dingklik', -0.8, 0.3, 0.5, 0.75], ['kardus', -0.85, -0.4, 0.1, 1]]),
    pot: gugus([['pot2', 0, 0, 0]]), tong: gugus([['tong', 0, 0, 0, 0.9]]), boks1: gugus([['boks1', 0, 0, 0, 1.12]]), boks2: gugus([['boks2', 0, 0, 0, 1.15]]),
    pembatas: gugus([['pembatas', 0, 0, 0, 0.8], ['pembatas', 1.75, 0.1, 0.06, 0.8]]), selimut: gugus([['selimut', 0, 0, 0, 1]]),
  };
  return (SIAP = { mP, mY, B, payung: payung() });
}

/** Kendaraan parkir [model, warna], memakai tingkat rincian sedang dan jauh milik lalu lintas. */
const JENIS_MOBIL = [['mobil_mpv', 0], ['mobil_mpv', 2], ['mobil_suv', 1], ['mobil_suv', 0], ['mobil_city', 1], ['mobil_city', 0], ['mobil_sedan', 1], ['mobil_pikap', 0]], JENIS_MOTOR = [0, 1, 2, 3];
/**
 * L = lintasan, tapak = rintangan (gedung, jalan samping, batang pohon), tinggi(x, z) = muka tanah, lewati(s) = simpang, jembatan, gerbang.
 * susun/kolam = kolam instance milik dunia.js. Mengembalikan letak tanaman pot supaya ikut kolam semak.
 */
export function isiHalaman({ L, tapak, tinggi, lewati, satuArah, susun, kolam }) {
  if (!PERABOT.geo || !modelLalin.size || !L.peta.kota?.length) return [];
  const { mP, mY, B, payung: gPayung } = siapkan(), R = acak(L.def.benih * 77 + 5), q = new THREE.Vector3(), mobil = JENIS_MOBIL.map(() => []), motor = JENIS_MOTOR.map(() => []), isi = Object.fromEntries(Object.keys(B).map((k) => [k, []])), payungIsi = [], tanaman = [];
  const derau = (x) => { const h = (k) => { const v = Math.sin(k * 127.1 + L.def.benih * 3.7) * 43758.5453; return v - Math.floor(v); }; return h(Math.floor(x)); };
  const letak = (s, lat) => { L.titik(s, lat, 0, q); const y = tinggi(q.x, q.z); return Math.abs(y - q.y) > 1.1 ? null : { x: q.x, y: y + 0.01, z: q.z }; };
  const taruh = (P, s, lat, putar, lain = {}) => { const t = letak(s, lat); if (t) P.push({ ...t, putar, k: 1, w: R(), ...lain }); return t; };
  const bebas = (s, lat, r) => { L.titik(s, lat, 0, q); return !tapak.kena(q.x, q.z, r); };
  for (const [ka, kb] of L.peta.kota) for (const sisi of [-1, 1]) {
    let sb = -99, sm = -99;
    for (let s = ka + 14; s < kb - 14; s += 2.75) {
      if (lewati(s)) continue; const ow = satuArah(s), lat0 = sisi < 0 ? -11.9 : ow ? 11.9 : 28.1, lat = (d) => lat0 + sisi * d, yaw = L.sampleTrack(s).yaw, luar = yaw + sisi * Math.PI / 2; // luar = menghadap jalan
      // Jarak dari tepi trotoar ke muka gedung terdekat
      let d = 0, kn = 0; for (; d < 24; d += 0.5) { L.titik(s, lat(d), 0, q); if ((kn = tapak.kena(q.x, q.z))) break; }
      const jenis = derau(s / 27 + sisi * 300), jenis2 = derau(s / 11 + sisi * 700 + 50), ada = kn === 1; let parkir = false;
      // Mobil parkir tegak lurus jalan di halaman yang cukup dalam
      if (kn && d >= 6.0 && jenis < 0.66 && R() < 0.76 && bebas(s, lat(2.9), 1.25) && bebas(s, lat(0.9), 0.9) && bebas(s, lat(4.9), 0.9)) {
        const n = R() < 0.05 ? -1 : Math.floor(R() * mobil.length), pt = luar + (R() < 0.72 ? 0 : Math.PI) + (R() - 0.5) * 0.09; parkir = true;
        taruh(n < 0 ? isi.selimut : mobil[n], s + (R() - 0.5) * 0.25, lat(2.9 + (R() - 0.5) * 0.5), pt);
      }
      // Muka toko: motor berderet, kafe, warung, barang dagangan
      if (ada && d >= 2.4 && (!parkir || d > 9)) {
        const lm = lat(d - 1.35);
        if (jenis2 < 0.42) { for (const ds of [-0.95, -0.2, 0.55]) if (R() < 0.86 && bebas(s + ds, lat(d - 1.3), 0.35)) taruh(motor[Math.floor(R() * motor.length)], s + ds, lat(d - 1.45 + (R() - 0.5) * 0.22), luar + (R() - 0.5) * 0.16 + 0.12, { mz: 0.13 }); }
        else if (s - sb > 7 && bebas(s, lat(d - 1.6), 1.0)) {
          const r = R();
          if (jenis2 < 0.60 && d >= 3.4) { sb = s; taruh(isi.kafe, s, lat(d - 1.9), yaw + Math.PI / 2 + (R() - 0.5) * 0.2); taruh(payungIsi, s + 0.05, lat(d - 1.9), R() * 0.8); }
          else if (jenis2 < 0.74 && d >= 3.4) { sb = s; taruh(isi.warung, s, lat(d - 1.9), yaw + Math.PI / 2 + (R() - 0.5) * 0.3); if (r < 0.6) taruh(payungIsi, s, lat(d - 1.9), R()); }
          else if (jenis2 < 0.82) { sb = s; taruh(isi.barang, s, lat(d - 0.75), luar + (R() - 0.5) * 0.15); }
          else if (jenis2 < 0.86) { sb = s; taruh(isi.tambal, s, lat(d - 0.9), luar + (R() - 0.5) * 0.3); }
          else { sb = s; const t = taruh(isi.pot, s, lat(d - 0.55), luar); if (t) for (const [ds, k] of [[-0.3, 0.62], [0.32, 0.7]]) { L.titik(s + ds, lat(d - 0.55), 0, q); tanaman.push({ x: q.x, y: t.y + 0.34, z: q.z, putar: R() * 6.283, k, w: R() }); } if (r < 0.4) taruh(isi.bangku, s + 2.2, lm, luar); }
        }
      }
      // Perabot kota di tepi luar trotoar
      if (s - sm > 46 && R() < 0.10) { sm = s; const r = R(), t = L.titik(s, lat0 - sisi * 0.75, 0.15, q), y = q.y; if (bebas(s, lat0 - sisi * 0.75, 0.3)) (r < 0.34 ? isi.boks2 : r < 0.56 ? isi.boks1 : r < 0.86 ? isi.tong : isi.pembatas).push({ x: q.x, y, z: q.z, putar: luar + (r >= 0.86 ? 0.05 : 0), k: 1, w: R() }); }
    }
  }
  const putih = (d, c) => c.setRGB(0.86 + d.w * 0.14, 0.86 + d.w * 0.14, 0.86 + d.w * 0.14), KAIN = [0xb3261c, 0xe8e2d4, 0x1f5a8c, 0x2f6b46, 0xd98a1f], kain = (d, c) => c.setHex(KAIN[Math.floor(d.w * KAIN.length)]), mK = bahanKendaraan();
  const pasang = (data, id, w, da, ja) => { const j = modelLalin.get(id), g = j?.badan[w % j.badan.length]; if (!data.length || !g) return; const s = susun(data, 40, putih); kolam([[g.sedang, mK]], s, 0, da, true); kolam([[g.jauh, mK]], s, da, ja, false); };
  mobil.forEach((d, i) => pasang(d, JENIS_MOBIL[i][0], JENIS_MOBIL[i][1], 44, 330)); motor.forEach((d, i) => pasang(d, 'motor_matik', i, 26, 170));
  for (const [k, d] of Object.entries(isi)) if (d.length) kolam([[B[k], mP]], susun(d, 50, putih), 0, k === 'selimut' ? 260 : 170, k === 'selimut' || k === 'kafe' || k === 'warung');
  if (payungIsi.length) kolam([[gPayung, mY]], susun(payungIsi, 50, kain), 0, 300, true);
  isiHalaman.jumlah = { mobil: mobil.reduce((a, b) => a + b.length, 0), motor: motor.reduce((a, b) => a + b.length, 0), ...Object.fromEntries(Object.entries(isi).map(([k, d]) => [k, d.length])), payung: payungIsi.length };
  return tanaman;
}
