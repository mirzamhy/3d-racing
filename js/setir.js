/**
 * Setir bulat dan rumah speedometer versi jalan raya tiap merek, dibentuk langsung di sini (tanpa berkas model).
 * Ukuran dalam milimeter dibaca dari foto depan: BMW M4 G82, Ferrari 296 GTB, Lamborghini Huracán EVO, Mercedes-AMG GT R Pro.
 * Sumbu setir: x kanan, y atas, z ke arah pengemudi. Satu gambar muka (400 x 400 mm) menutup semua bagian selain gelang.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buatSpidoDasbor, LEBAR, TINGGI } from './spido.js';
import { putaranSetir } from './tangan.js';

const T = Math.PI / 180, NM = 1024, PX = NM / 400;
const cermin = (P) => P.map(([x, y]) => [-x, y]).reverse();

/* ---------- Bentuk dasar ---------- */
/** Menumpulkan sudut garis tertutup; r = jari-jari kira-kira dalam mm. */
function tumpul(P, r, n = 5) {
  const O = []; for (let i = 0; i < P.length; i++) {
    const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), k = Math.min(b[2] ?? r, lu * 0.48, lv * 0.48);
    const p = [b[0] + u[0] / lu * k, b[1] + u[1] / lu * k], q = [b[0] + v[0] / lv * k, b[1] + v[1] / lv * k];
    for (let j = 0; j <= n; j++) { const t = j / n, s = 1 - t; O.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]); }
  } return O;
}
const elips = (x, y, a, b = a, n = 40) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * a, y + Math.sin(i / n * 2 * Math.PI) * b]);
/** uv diambil lurus dari depan sehingga gambar muka jatuh tepat pada tempatnya. */
function uvMuka(g) { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / 400 + 0.5; u[i * 2 + 1] = p.getY(i) / 400 + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g.index ? g.toNonIndexed() : g; }
const jalurBentuk = (P) => P.map(([x, y]) => new THREE.Vector2(x, y));
/** Pelat tebal bertepi tumpul. lubang = daftar garis tertutup. */
function pelat(P, z0, z1, tepi = 1.5, lubang = []) {
  const s = new THREE.Shape(jalurBentuk(P)); for (const l of lubang) s.holes.push(new THREE.Path(jalurBentuk(l)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.1, z1 - z0 - 2 * tepi), bevelEnabled: tepi > 0, bevelThickness: tepi, bevelSize: tepi, bevelOffset: -tepi, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, z0 + tepi); return uvMuka(g);
}
/** Bantalan cembung: garis tepi yang sama diperkecil bertahap mengikuti daftar [skala, tinggi]. */
function kubah(P, L, pusat) {
  const n = P.length, c = pusat || P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), pos = [], idx = [];
  for (const [k, z] of L) for (const p of P) pos.push(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, z);
  const arah = P.reduce((a, p, i) => { const q = P[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
  for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, d = a + n, e = b + n; arah ? idx.push(a, b, e, a, e, d) : idx.push(a, e, b, a, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return uvMuka(g);
}
const puck = (x, y, r, z0, z1, tepi = 1.2) => kubah(elips(x, y, r, r, 28), [[1, z0], [1, z1 - tepi], [1 - tepi / r * 0.4, z1 - tepi * 0.35], [1 - tepi / r, z1], [0.02, z1]]);

/** Gelang setir: jari(a) = jari-jari garis tengah, tebal(a) = [setengah lebar, setengah tebal]. u memanjang, v mengelilingi. */
function gelang(jari, tebal, a0, a1, dalam = (a) => 0) {
  const N = Math.max(8, Math.round((a1 - a0) / 2.5)), M = 20, pos = [], uv = [], idx = [], titik = (a) => { const r = jari(a); return [Math.cos(a * T) * r, Math.sin(a * T) * r]; };
  for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, c = titik(a), p = titik(a - 0.6), q = titik(a + 0.6); let nx = q[1] - p[1], ny = -(q[0] - p[0]); const l = Math.hypot(nx, ny); nx /= l; ny /= l; const [w, h] = tebal(a);
    for (let j = 0; j <= M; j++) { const f = j / M * 2 * Math.PI, s = Math.sin(f), k = Math.cos(f), o = s * w - (s < 0 ? dalam(a) * -s : 0); pos.push(c[0] + nx * o, c[1] + ny * o, k * h); uv.push(a / 360, 1 - j / M); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g.toNonIndexed();
}
/** Lingkaran yang dasarnya dipapas datar setinggi h di bawah pusat. */
const papas = (R, h, p = 16) => (a) => { const s = -Math.sin(a * T); return s <= 0.05 ? R : (R ** -p + (h / s) ** -p) ** (-1 / p); };
const gundukan = (a, pusat, lebar) => { const d = Math.abs(((a - pusat + 540) % 360) - 180); return Math.exp(-((d / lebar) ** 2)); };

/* ---------- Gambar muka ---------- */
function kuas() {
  const buat = (w = NM, h = NM) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }, a = buat(), b = buat(); b.fillStyle = '#000'; b.fillRect(0, 0, NM, NM); a.fillStyle = '#1b1c1f'; a.fillRect(0, 0, NM, NM);
  for (const g of [a, b]) { g.setTransform(PX, 0, 0, -PX, NM / 2, NM / 2); g.lineJoin = g.lineCap = 'round'; }
  const K = {
    a, b, jalan(g, P) { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); },
    isi(P, w) { K.jalan(a, P); a.fillStyle = w; a.fill(); }, tepi(P, w, l = 0.6, putus) { K.jalan(a, P); a.strokeStyle = w; a.lineWidth = l; a.setLineDash(putus || []); a.stroke(); a.setLineDash([]); },
    /** Serat karbon 2x2 di dalam bidang P. */
    karbon(P, terang = 74, gelap = 24, s = 1.9) { a.save(); K.jalan(a, P); a.clip(); const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])); for (let i = Math.floor(x0 / s); i * s < x1; i++) for (let j = Math.floor(y0 / s); j * s < y1; j++) { const k = ((i + j) % 4 + 4) % 4 < 2, v = k ? terang - 12 * ((i & 1)) : gelap + 6 * (j & 1); a.fillStyle = `rgb(${v},${v + 1},${v + 3})`; a.fillRect(i * s, j * s, s * 1.04, s * 1.04); } a.restore(); },
    /** Tulisan dalam mm; nyala = ikut menyala di malam hari. */
    tulis(s, x, y, u, w = '#e6eaee', { nyala = true, putar = 0, gaya = '600', rata = 'center' } = {}) { for (const g of nyala ? [a, b] : [a]) { g.save(); g.translate(x, y); g.rotate(putar * T); g.scale(1, -1); g.font = `${gaya} ${u}px Bahnschrift, "Segoe UI Symbol", "Segoe UI", sans-serif`; g.textAlign = rata; g.textBaseline = 'middle'; g.fillStyle = w; g.fillText(s, 0, 0); g.restore(); } },
    garis(P, w = '#e6eaee', l = 0.5, nyala = false) { for (const g of nyala ? [a, b] : [a]) { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = w; g.lineWidth = l; g.stroke(); } },
    bulat(x, y, r, w, nyala = false) { for (const g of nyala ? [a, b] : [a]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = w; g.fill(); } },
    cincin(x, y, r, w, l, nyala = false, m = 0, n = 360) { for (const g of nyala ? [a, b] : [a]) { g.beginPath(); g.arc(x, y, r, m * T, n * T); g.strokeStyle = w; g.lineWidth = l; g.stroke(); } },
    gambar(img, x, y, w, h) { a.save(); a.translate(x, y); a.scale(1, -1); a.drawImage(img, -w / 2, -h / 2, w, h); a.restore(); },
    /** Bintik halus kulit atau suede. */
    kulit(P, kuat = 7) { a.save(); K.jalan(a, P); a.clip(); const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1])); let q = 7; const acak = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 1.6; i++) { const v = acak() > 0.5 ? 255 : 0; a.fillStyle = `rgba(${v},${v},${v},${0.006 * kuat * acak()})`; a.fillRect(x0 + acak() * (x1 - x0), y0 + acak() * (y1 - y0), 0.9, 0.9); } a.restore(); },
  }; return K;
}
/** Gambar gelang 2048 x 256: warna dasar, jahitan di sisi dalam, sambungan kulit, dan bagian karbon atau hitam kilap. */
function gambarGelang({ dasar, karbon = [], kilap = [], jahit, sambung = [], tengah, mulaiJahit = [[0, 360]] }) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const g = c.getContext('2d'), x = (a) => (((a % 360) + 360) % 360) / 360 * 2048; let q = 11; const acak = () => ((q = (q * 16807) % 2147483647) / 2147483647);
  g.fillStyle = dasar; g.fillRect(0, 0, 2048, 256); for (let i = 0; i < 42000; i++) { const v = acak() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.05 * acak()})`; g.fillRect(acak() * 2048, acak() * 256, 2, 2); }
  for (const [m, n] of mulaiJahit) for (let u = x(m); u < x(m) + (n - m) / 360 * 2048; u += 9) { jahit.forEach((w, i) => { g.strokeStyle = w; g.lineWidth = 2.2; g.beginPath(); const o = (u + i * 4.5) % 2048; g.moveTo(o, 200 + (i % 2) * 5); g.lineTo(o + 6, 212 - (i % 2) * 5); g.stroke(); }); }
  for (const a of sambung) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x(a) - 2, 0, 4, 256); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x(a) + 2, 0, 2, 256); }
  for (const [m, n] of karbon) for (let i = 0; i * 7 < (n - m) / 360 * 2048; i++) for (let j = 0; j < 37; j++) { const v = (i + j) % 4 < 2 ? 56 - 10 * (i & 1) : 19 + 5 * (j & 1); g.fillStyle = `rgb(${v},${v + 1},${v + 3})`; g.fillRect((x(m) + i * 7) % 2048, j * 7, 7.3, 7.3); }
  for (const [m, n] of kilap) { g.fillStyle = '#08090b'; g.fillRect(x(m), 0, (n - m) / 360 * 2048, 256); }
  if (tengah) { g.fillStyle = tengah; g.fillRect(x(90) - 12, 0, 24, 256); }
  return c;
}

/* ---------- BMW M4 G82 ---------- */
function setirBmw(K, emblem) {
  const B = { doff: [], kilap: [], logam: [], tuasL: [], tuasR: [] }, bantal = tumpul([[-60, 60], [-30, 71], [30, 71], [60, 60], [76, 22], [75, -28], [52, -63], [22, -76], [-22, -76], [-52, -63], [-75, -28], [-76, 22]], 26, 6);
  const sayap = tumpul([[60, 22], [95, 14], [128, 14], [157, 2], [158, -22], [146, -42], [100, -49], [52, -54]], 9), tuts = tumpul([[92, 9], [131, 3], [142, -10], [137, -31], [100, -39], [82, -36]], 4);
  const lengan = tumpul([[-44, -60], [44, -60], [48, -100], [52, -174], [-52, -174], [-48, -100]], 6), celah = tumpul([[17, -78], [30, -78], [37, -156], [17, -156]], 4), tengah = tumpul([[-18, -72], [18, -72], [18, -169], [-18, -169]], 3), lubang = tumpul([[-7, -98], [7, -98], [7, -146], [-7, -146]], 3);
  K.isi(lengan, '#303236'); K.kulit(lengan); for (const P of [sayap, cermin(sayap)]) { K.karbon(P); K.tepi(P, '#0a0b0c', 1.6); }
  for (const s of [1, -1]) { const P = s > 0 ? tuts : cermin(tuts); K.isi(P, '#17181b'); K.tepi(P, '#07080a', 1.2); K.garis([[s * 84, -11], [s * 141, -9]], '#050607', 1.4); K.garis([[s * 86, -24], [s * 139, -21]], '#050607', 1.4); K.garis([[s * 112, 8], [s * 111, -10]], '#050607', 1); K.garis([[s * 103, -23], [s * 102, -38]], '#050607', 1); K.garis([[s * 121, -22], [s * 120, -35]], '#050607', 1); for (let i = -4; i <= 4; i++) K.garis([[s * 112 + i * 1.5, -13], [s * 112 + i * 1.5, -20]], '#777c82', 0.6); }
  K.tulis('RESUME', -125, -3, 4.4); K.tulis('CANCEL', -98, 0.5, 4.2); K.tulis('SET', -129, -28, 5.4); K.tulis('◔', -111, -30, 7); K.tulis('LIM', -92, -31, 5.2); K.tulis('−', 100, 1, 8); K.tulis('+', 126, -3, 8); K.tulis('◁', 94, -16, 5); K.tulis('▷', 133, -15, 5); K.tulis('✆', 94, -31, 7); K.tulis('☰', 111, -30, 6.4); K.tulis('●', 129, -27, 4.5);
  K.isi(bantal, '#202225'); K.kulit(bantal, 10); const dalam = bantal.map(([x, y]) => [x * 0.91, (y + 4) * 0.91 - 4]); K.tepi(dalam, '#0b0c0d', 1.3); K.tepi(dalam.map(([x, y]) => [x * 0.985, y * 0.985]), '#6d7278', 0.55, [2, 1.5]); K.tulis('AIRBAG', 0, -56, 7.5, '#0d0e10', { nyala: false }); K.gambar(emblem, 0, -8, 45, 45);
  K.karbon(tengah); K.tepi(tengah, '#c5cace', 0.7); K.isi(lubang, '#030304'); K.isi(tumpul([[-7, -80], [7, -80], [7, -92], [-7, -92]], 2), '#101113'); K.cincin(0, -86, 3, '#dfe3e6', 0.8, true); K.garis([[-3, -86], [3, -86]], '#dfe3e6', 0.7, true); K.garis([[0, -86], [0, -89]], '#dfe3e6', 0.7, true);
  const warnaM = ['#5bb7ea', '#1d4c9c', '#e3242e']; K.isi(tumpul([[-10, -156], [10, -156], [10, -165], [-10, -165]], 1.5), '#c9ced2'); warnaM.forEach((w, i) => K.isi([[-8 + i * 3, -164], [-6 + i * 3, -157], [-3.2 + i * 3, -157], [-5.2 + i * 3, -164]], w)); K.tulis('M', 5, -160.6, 8, '#1a1c1f', { nyala: false, gaya: '800' });
  for (const s of [1, -1]) { let P = tumpul([[70, 17], [82, 27], [104, 32], [107, 22], [96, 14], [74, 9]], 3); if (s < 0) P = cermin(P); K.isi(P, '#c4161c'); K.tulis('M', s * 92 - 2, 21, 9, '#fff', { gaya: '800' }); K.tulis(s > 0 ? '2' : '1', s * 92 + 4.6, 23.6, 5.6, '#fff', { gaya: '800' }); B.kilap.push(pelat(P, 2, 14, 2));
    let Q = tumpul([[104, 6], [107, 50], [124, 57], [138, 50], [141, 4]], 5); if (s < 0) Q = cermin(Q); K.karbon(Q.filter(([, y]) => y > 14).length > 2 ? Q.map(([x, y]) => [x, Math.max(y, 15)]) : Q); K.tulis(s > 0 ? '+' : '−', s * 121, 43, 17, '#ff2a22', { gaya: '800' }); B[s > 0 ? 'tuasR' : 'tuasL'].push(pelat(Q, -24, -19, 1.2)); }
  B.doff.push(kubah(bantal, [[1.02, -26], [1.02, 4], [1, 12], [0.95, 19], [0.86, 23], [0.6, 26], [0.36, 26.5], [0.33, 25.5], [0.02, 25.5]], [0, -6]), pelat(lengan, -14, -3, 4, [celah, cermin(celah)].slice(0, 0))); B.logam.push(pelat(elips(0, -8, 23.6, 23.6, 44), 22, 27.4, 0.5, [elips(0, -8, 21.6, 21.6, 44)])); B.kilap.push(puck(0, -8, 22, 22, 27));
  for (const P of [sayap, cermin(sayap)]) B.kilap.push(pelat(P, -12, 6, 3)); for (const P of [tuts, cermin(tuts)]) B.doff.push(pelat(P, 2, 8.2, 1)); B.kilap.push(pelat(tengah, -8, 1, 1.5, [lubang])); for (const x of [-112, 112]) B.logam.push(silinderDatar(x, -16.5, 6.5, 4.6, 8));
  return { B, jari: papas(168.5, 172, 20), tebal: (a) => { const k = gundukan(a, 22, 15) + gundukan(a, 158, 15); return [16.5 + 2.2 * k, 15 + 1.5 * k]; }, dalam: (a) => 5 * (gundukan(a, 24, 9) + gundukan(a, 156, 9)), bagian: [['doff', 0, 360]], gelang: { dasar: '#1d1e21', jahit: ['#4aa6dd', '#e0343c', '#2a58ad'], sambung: [58, 122, 236, 304] } };
}
/** Roda gulir mendatar kecil (sumbu x). */
function silinderDatar(x, y, z, r, p) { const g = new THREE.CylinderGeometry(r, r, p, 16).rotateZ(Math.PI / 2); g.translate(x, y, z); return uvMuka(g); }

/* ---------- Ferrari 296 GTB ---------- */
/** Kuda jingkrak sederhana untuk tengah setir; satuan mm, tinggi sekitar 30. */
const KUDA = tumpul([[-3.6, 15.4], [-2.4, 13.4], [0.4, 11.4], [2.0, 8.6], [2.8, 5.4], [4.4, 2.2], [6.8, -0.4], [8.6, -2.4], [10.6, -0.8], [11.4, 2.2], [10.4, 5.6], [11.2, 8.8], [13.8, 11.0], [12.6, 7.6], [13.8, 4.6], [13.6, 0.4], [12.0, -3.2], [9.8, -5.2], [9.6, -7.2], [7.8, -9.2], [9.0, -11.2], [7.2, -14.2], [7.4, -15.6], [4.6, -15.6], [5.2, -14.2], [6.4, -11.4], [4.6, -9.2], [3.2, -7.6], [2.6, -9.4], [3.4, -11.6], [0.8, -14.3], [0.8, -15.6], [-1.9, -15.6], [-1.0, -14.0], [1.2, -11.4], [-0.2, -8.6], [-0.6, -5.6], [-1.9, -2.4], [-3.6, 0.0], [-5.8, -0.6], [-8.4, 0.4], [-8.8, -2.6], [-10.4, -3.2], [-10.3, 1.0], [-8.8, 2.3], [-5.8, 2.0], [-7.4, 3.6], [-10.2, 5.4], [-12.2, 3.4], [-13.5, 4.2], [-11.4, 7.3], [-9.6, 7.3], [-5.8, 5.6], [-4.4, 6.6], [-4.2, 8.9], [-5.6, 9.5], [-8.6, 7.9], [-9.8, 8.7], [-9.3, 10.0], [-6.6, 12.4], [-4.6, 13.7]], 0.7, 3);
/** Banteng menyeruduk untuk perisai Lamborghini, tinggi sekitar 14 mm. */
const BANTENG = tumpul([[-8.2, 2.6], [-4, 3.0], [0, 4.4], [3, 5.6], [5.4, 4.4], [7.2, 3.0], [9.0, 5.2], [9.0, 2.2], [9.8, -1.4], [8.2, -2.6], [6.4, -0.6], [5.2, -2.4], [8.4, -4.2], [8.2, -7.0], [6.6, -7.0], [6.6, -5.0], [2.6, -3.8], [1.6, -7.2], [0, -7.2], [0.2, -3.4], [-3.8, -2.0], [-4.4, -4.4], [-6.4, -5.6], [-7.0, -7.8], [-8.7, -7.8], [-8.4, -4.8], [-7.4, -2.4], [-9.2, 0.2]], 0.8, 3);
function setirFerrari(K) {
  const B = { doff: [], kilap: [], logam: [], tuasL: [], tuasR: [] }, bantal = tumpul([[-46, 43], [-20, 46], [20, 46], [46, 43], [74, 26], [79, 4], [70, -26], [46, -56], [24, -63], [-24, -63], [-46, -56], [-70, -26], [-79, 4], [-74, 26]], 20, 6);
  const alas = tumpul([[-120, -20], [-86, 0], [86, 0], [120, -20], [92, -58], [64, -80], [30, -85], [-30, -85], [-64, -80], [-92, -58]], 9), sayap = tumpul([[70, 28], [100, 23], [146, 14], [148, -20], [118, -26], [68, -22]], 6), tab = tumpul([[72, 36], [104, 32], [116, 14], [84, 18]], 4), kail = tumpul([[92, -34], [116, -18], [128, -28], [102, -56]], 6);
  const lengan = tumpul([[-20, -76], [20, -76], [19, -164], [-19, -164]], 4), lubang = tumpul([[-6.5, -96], [6.5, -96], [6.5, -148], [-6.5, -148]], 5);
  K.isi(alas, '#0a0b0d'); for (const P of [sayap, cermin(sayap)]) { K.isi(P, '#0c0d10'); K.tepi(P, '#24272b', 0.8); } for (const P of [tab, cermin(tab)]) K.isi(P, '#3b3f45'); for (const P of [kail, cermin(kail)]) K.isi(P, '#24272c');
  K.tulis('⇦', -96, 25, 10); K.tulis('⇨', 96, 25, 10); K.garis([[-140, -3], [-84, -1]], '#2b2f34', 0.7); K.garis([[84, -1], [140, -3]], '#2b2f34', 0.7);
  K.tulis('◖)', -116, 7, 6); K.tulis('✆', -96, 8, 7.5); K.tulis('◔', -124, -11, 7); K.tulis('RES', -106, -11, 5.2); K.tulis('⊜', -89, -10, 7); K.tulis('⌂', 92, -11, 8); K.tulis('✳', 92, 8, 6.5); K.tulis('◂ ▸', 111, -2, 6); K.tulis('▴', 111, 5, 5); K.tulis('▾', 111, -9, 5); K.tulis('VIEW', 131, -11, 5.2); K.tulis('≡D', -108, -31, 6.5); K.tulis('AUTO', -101, -43, 4.6); K.tulis('⌓', 111, -31, 7); K.tulis('⌔', 103, -43, 7);
  K.tulis('ENGINE', 0, -68.5, 5, '#ff3326'); K.tulis('START', 0, -73.6, 4.2, '#ff3326'); K.tulis('STOP', 0, -78.2, 4.2, '#ff3326'); K.tulis('H', -56, -66, 7, '#7be05c'); [['#4ccf6a', 205, 245], ['#e9e2c4', 160, 200], ['#ff8a1e', 115, 155], ['#ff3326', 70, 110]].forEach(([w, m, n]) => K.cincin(64, -61, 13.5, w, 1.8, true, m, n));
  K.isi(bantal, '#1e2023'); K.kulit(bantal, 9); K.tulis('AIRBAG', 0, -50, 6, '#0d0e10', { nyala: false }); K.bulat(0, -10, 30.5, '#08090a'); K.bulat(0, -10, 21.6, '#f4c400'); K.isi(KUDA.map(([x, y]) => [x * 1.12, y * 1.12 - 10]), '#0a0a0a'); K.karbon(lengan); K.isi(lubang, '#020203');
  for (const s of [1, -1]) { let Q = tumpul([[104, 34], [112, 96], [126, 104], [140, 92], [146, 30], [138, 14], [112, 14]], 8); if (s < 0) Q = cermin(Q); K.karbon(Q.map(([x, y]) => [x, Math.max(y, 34)])); K.tulis(s > 0 ? 'UP' : 'DOWN', s * 126, 88, 6.5, '#e6eaee', { nyala: false }); B[s > 0 ? 'tuasR' : 'tuasL'].push(pelat(Q, -30, -25, 1.4)); }
  B.doff.push(kubah(bantal, [[1.02, -24], [1.02, 6], [0.99, 14], [0.93, 21], [0.82, 25.5], [0.6, 28], [0.45, 28], [0.41, 26], [0.3, 26]], [0, -10])); B.kilap.push(puck(0, -10, 31, 22, 27), puck(0, -10, 21.8, 24, 30, 2.2), pelat(alas, -14, 5, 3)); for (const P of [sayap, cermin(sayap)]) B.kilap.push(pelat(P, -11, 9, 3)); for (const P of [tab, cermin(tab)]) B.doff.push(pelat(P, 0, 15, 2)); for (const P of [kail, cermin(kail)]) B.doff.push(pelat(P, -8, 11, 2.5));
  B.kilap.push(pelat(lengan, -10, 4, 3, [lubang])); K.isi(elips(64, -61, 9, 9), '#b3121a'); B.kilap.push(puck(64, -61, 9, 4, 13, 1.5), pelat(tumpul([[60, -53], [68, -53], [68, -69], [60, -69]], 3), 11, 21, 2)); for (const x of [-103, 103]) B.logam.push(silinderDatar(x, -27, 11, 4.4, 9));
  return { B, jari: papas(165, 146, 14), tebal: (a) => { const k = gundukan(a, 14, 22) + gundukan(a, 166, 22), t = gundukan(a, 90, 30); return [16 + 4 * k - 0.8 * t, 15.5 + 2 * k]; }, dalam: (a) => 7 * (gundukan(a, 26, 9) + gundukan(a, 154, 9)), bagian: [['kilap', 48, 132], ['doff', 132, 226], ['kilap', 226, 314], ['doff', 314, 408]], lampu: true, gelang: { dasar: '#1c1d20', karbon: [[48, 132], [226, 314]], jahit: ['#f2d21c', '#d9b90e'], mulaiJahit: [[133, 225], [315, 360], [0, 47]], sambung: [48, 132, 226, 314] } };
}

/* ---------- Lamborghini Huracán EVO ---------- */
function setirLambo(K, emblem) {
  const B = { doff: [], kilap: [], logam: [], tuasL: [], tuasR: [] }, bantal = tumpul([[-48, 60], [48, 60], [70, 38], [86, -46], [74, -66], [34, -101], [-34, -101], [-74, -66], [-86, -46], [-70, 38]], 9, 4), segi = tumpul([[-34, 33], [34, 33], [53, -12], [28, -58], [-28, -58], [-53, -12]], 3, 3);
  const sayap = tumpul([[66, 34], [128, 30], [150, 12], [146, -18], [134, -28], [72, -24]], 4), tuts = tumpul([[84, 20], [122, 18], [134, -4], [126, -16], [90, -14]], 3), kecil = tumpul([[60, -78], [80, -86], [98, -44], [84, -32]], 3), taring = tumpul([[-36, -94], [36, -94], [26, -160], [-26, -160]], 4), papan = tumpul([[-16, -98], [16, -98], [17, -124], [-17, -124]], 2), tuas = tumpul([[-17, -127], [17, -127], [15, -142], [-15, -142]], 2.5);
  for (const P of [sayap, cermin(sayap)]) { K.isi(P, '#090a0c'); K.tepi(P, '#33373d', 0.8); } for (const s of [1, -1]) { const P = s > 0 ? tuts : cermin(tuts), Q = s > 0 ? kecil : cermin(kecil); K.isi(P, '#25272b'); K.garis([[s * 86, 4], [s * 131, 4]], '#050607', 1.6); K.isi(tumpul([[s * 102, 2], [s * 113, 2], [s * 113, -13], [s * 102, -13]], 2), '#0b0c0e'); K.isi(Q, '#1d1f23'); K.tepi(Q, '#060708', 1); K.garis([[s * 66, -63], [s * 87, -71]], '#050607', 1.2); K.garis([[s * 74, -47], [s * 93, -56]], '#050607', 1.2); }
  K.tulis('≡D', -106, 11, 7.5); K.tulis('⇦', -122, -5, 8); K.tulis('⇨', -93, -6, 8); K.tulis('⌓', 106, 11, 8); K.tulis('−', 93, -6, 8); K.tulis('+', 122, -5, 8); K.tulis('△', -88, -44, 5); K.tulis('☰', -80, -60, 5.2); K.tulis('▽', -71, -76, 5); K.tulis('RES', 88, -44, 4.6); K.tulis('◔', 80, -60, 6); K.tulis('SET', 71, -76, 4.6);
  K.isi(bantal, '#26282b'); K.kulit(bantal, 13); K.tepi(segi, '#0c0d0f', 2.4); K.a.save(); K.jalan(K.a, segi); K.a.clip(); for (let y = -60; y < 36; y += 1.7) K.garis([[-56, y], [56, y]], '#17181b', 0.75); K.a.restore(); K.gambar(emblem, 0, -7, 31, 41.8); K.isi([[-11, 6], [11, 6], [11, -14], [6, -20], [-6, -20], [-11, -14]], '#101010'); K.isi(BANTENG.map(([x, y]) => [x * 1.02, y * 1.02 - 5]), '#d9a93a'); K.garis([[-8.6, -3.2], [-11, -0.6], [-9.8, 2.4], [-6.6, 1.8]], '#d9a93a', 0.9); K.tulis('AIRBAG', 0, -47, 5, '#0d0e10', { nyala: false });
  K.isi(taring, '#08090b'); K.isi(papan, '#050506'); K.tulis('STRADA', 0, -103.5, 5.2, '#8d949b'); K.tulis('SPORT', 0, -111, 5.2, '#8d949b'); K.tulis('CORSA', 0, -118.6, 5.6, '#ff3326'); K.isi(tuas, '#d0131a'); K.tulis('ANIMA', 0, -134.5, 5.4, '#fff', { nyala: false });
  for (const s of [1, -1]) { let Q = tumpul([[72, 28], [128, 100], [142, 92], [146, 44], [134, 30], [104, 22]], 6), L = tumpul([[104, 44], [126, 74], [130, 50], [122, 40]], 3); if (s < 0) { Q = cermin(Q); L = cermin(L); } K.karbon(Q.map(([x, y]) => [x, Math.max(y, 35)]), 66, 24, 3.4); B[s > 0 ? 'tuasR' : 'tuasL'].push(pelat(Q, -30, -24, 1.6, [L])); }
  B.doff.push(kubah(bantal, [[1.02, -24], [1.02, 6], [1, 13], [0.93, 23], [0.86, 26], [0.66, 27.5], [0.62, 26.4], [0.02, 26.4]], [0, -12])); B.kilap.push(pelat(tumpul([[-15.5, 12.5], [0, 14.4], [15.5, 12.5], [15.5, -9], [10.6, -20], [0, -28], [-10.6, -20], [-15.5, -9]], 2, 3), 25, 29.5, 1)); for (const P of [sayap, cermin(sayap)]) B.kilap.push(pelat(P, -12, 6, 3)); for (const P of [tuts, cermin(tuts)]) B.doff.push(pelat(P, 2, 9, 1.4)); for (const P of [kecil, cermin(kecil)]) B.doff.push(pelat(P, -8, 9, 2)); B.kilap.push(pelat(taring, -10, 7, 3), pelat(papan, 4, 9, 1), pelat(tuas, 4, 14, 2.4)); for (const x of [-107.5, 107.5]) B.logam.push(silinderDatar(x, -5.5, 8, 4.8, 8));
  return { B, jari: papas(166, 148, 12), tebal: (a) => { const k = gundukan(a, 20, 18) + gundukan(a, 160, 18); return [17 + 2.6 * k, 15.5 + 1.6 * k]; }, dalam: (a) => 6 * (gundukan(a, 27, 8) + gundukan(a, 153, 8)), bagian: [['doff', -61, 241], ['kilap', 241, 299]], gelang: { dasar: '#2c2d30', kilap: [[241, 299]], jahit: ['#55595e', '#3c3f44'], mulaiJahit: [[0, 240], [300, 360]], sambung: [50, 130, 241, 299] } };
}

/* ---------- Mercedes-AMG GT R Pro ---------- */
function setirAmg(K) {
  const B = { doff: [], kilap: [], logam: [], tuasL: [], tuasR: [] }, bantal = elips(0, -6, 66, 66, 56), sayap = tumpul([[56, 20], [92, 25], [136, 22], [156, 8], [154, -20], [140, -32], [104, -36], [58, -34]], 11), lengan = tumpul([[20, -56], [48, -46], [56, -100], [62, -164], [30, -164], [24, -110]], 5), pelatAmg = tumpul([[-32, -134], [32, -134], [34, -166], [-34, -166]], 4);
  for (const P of [sayap, cermin(sayap)]) { K.isi(P, '#08090b'); K.tepi(P, '#2c3036', 0.8); } for (const P of [lengan, cermin(lengan)]) { K.isi(P, '#08090b'); K.garis([[P[0][0] * 0.98, -62], [P[0][0] * 1.2, -150]], '#2b2f35', 1); } K.isi(pelatAmg, '#0b0c0e');
  for (const s of [1, -1]) { K.isi(tumpul([[s * 70, 15], [s * 144, 12], [s * 147, -14], [s * 134, -26], [s * 72, -26]], 6), '#0f1114'); K.garis([[s * 84, -9], [s * 134, -9]], '#c4cace', 2); K.isi(tumpul([[s * 102, 14], [s * 114, 14], [s * 114, 3], [s * 102, 3]], 3), '#1b1d21'); K.tepi(tumpul([[s * 102, 14], [s * 114, 14], [s * 114, 3], [s * 102, 3]], 3), '#9aa1a8', 0.7); }
  K.tulis('↶', -89, 9, 7); K.tulis('⌂', -128, 9, 7.5); K.tulis('⌂', 89, 9, 7.5); K.tulis('↶', 128, 9, 7); K.tulis('SET+', -108, -2, 4.4); K.tulis('SET−', -108, -17, 4.4); K.tulis('RES', -131, -2, 4.4); K.tulis('CNCL', -131, -18, 4.2); K.tulis('◔', -84, -1, 6); K.tulis('LIM', -84, -18, 4.4); K.tulis('VOL', 108, -2, 4.4); K.tulis('◖)', 84, -1, 5.4); K.tulis('✆', 131, -1, 6); K.tulis('☆', 86, -19, 6.4); K.tulis('◁×', 108, -18, 5.4); K.tulis('✆', 131, -18, 6, '#ff4038');
  K.isi(bantal, '#232528'); K.kulit(elips(0, -6, 66, 66, 40), 12); K.tulis('AIRBAG', 0, -50, 6, '#0d0e10', { nyala: false }); K.bulat(0, -6, 29.5, '#0c0d0f'); K.cincin(0, -6, 27, '#d9dee2', 2.6);
  for (let i = 0; i < 3; i++) { const a = (90 + i * 120) * T, p = [Math.cos(a) * 26, Math.sin(a) * 26 - 6], l = [Math.cos(a + 60 * T) * 4.6, Math.sin(a + 60 * T) * 4.6 - 6], r = [Math.cos(a - 60 * T) * 4.6, Math.sin(a - 60 * T) * 4.6 - 6]; K.isi([p, l, [0, -6]], '#f3f6f8'); K.isi([p, r, [0, -6]], '#a7afb6'); }
  for (let i = 0; i < 4; i++) K.isi([[-24 + i * 4, -155], [-20.5 + i * 4, -145], [-18 + i * 4, -145], [-21.5 + i * 4, -155]], '#c9ced3'); K.tulis('AMG', 8, -150.4, 13, '#d5dade', { nyala: false, gaya: 'italic 800' });
  for (const s of [1, -1]) { const x = s * 78, y = -58; K.bulat(x, y, 17.5, '#0a0b0d'); K.cincin(x, y, 17, '#8d949b', 1.1); if (s > 0) { K.bulat(x, y, 13.5, '#060608', true); K.tulis('S+', x, y + 3.6, 9.5, '#fff', { gaya: '700' }); K.isi([[x - 11, y - 3], [x + 11, y - 3], [x + 8, y - 8], [x - 8, y - 8]], '#ff3326'); K.b.fillStyle = '#ff3326'; K.b.fillRect(x - 8, y - 7.6, 16, 4.4); } else { K.garis([[x - 14, y + 2], [x + 14, y - 2]], '#2f3338', 1.2); K.tulis('◎', x, y + 7, 8.5, '#ff5a42'); K.tulis('AERO', x, y - 7, 5.4, '#7fb6ff'); }
    let Q = tumpul([[96, 34], [106, 62], [120, 68], [136, 54], [140, 26], [110, 24]], 6); if (s < 0) Q = cermin(Q); K.isi(Q.map(([p, q]) => [p, Math.max(q, 27)]), '#34383d'); K.tulis(s > 0 ? '+' : '−', s * 120, 51, 15, '#c9ced3', { nyala: false, gaya: '700' }); B[s > 0 ? 'tuasR' : 'tuasL'].push(pelat(Q, -26, -21, 1.4)); B.kilap.push(puck(x, y, 17.5, -10, 9, 2)); }
  B.doff.push(kubah(bantal, [[1.02, -24], [1.02, 6], [0.99, 13], [0.93, 19], [0.82, 23], [0.6, 25.4], [0.46, 25.6], [0.42, 24], [0.02, 24]], [0, -6])); B.logam.push(pelat(elips(0, -6, 28.6, 28.6, 48), 22, 27.5, 1, [elips(0, -6, 25.6, 25.6, 48)])); B.logam.push(...[0, 1, 2].map((i) => { const a = (90 + i * 120) * T, q = [[Math.cos(a) * 26, Math.sin(a) * 26 - 6], [Math.cos(a + 60 * T) * 4.6, Math.sin(a + 60 * T) * 4.6 - 6], [0, -6], [Math.cos(a - 60 * T) * 4.6, Math.sin(a - 60 * T) * 4.6 - 6]]; return pelat(q, 23, 27, 0.5); }));
  for (const P of [sayap, cermin(sayap)]) B.kilap.push(pelat(P, -12, 7, 4)); for (const P of [lengan, cermin(lengan)]) B.kilap.push(pelat(P, -13, 4, 3.5)); B.kilap.push(pelat(pelatAmg, -12, 1, 3)); for (const x of [-108, 108]) B.logam.push(silinderDatar(x, -9.5, 7.5, 4.6, 22));
  return { B, jari: papas(166.5, 154, 13), tebal: (a) => { const k = gundukan(a, 20, 18) + gundukan(a, 160, 18); return [16.5 + 2.6 * k, 15.5 + 1.6 * k]; }, dalam: (a) => 5 * (gundukan(a, 26, 9) + gundukan(a, 154, 9)), bagian: [['doff', 0, 360]], gelang: { dasar: '#27282b', jahit: ['#e3c21a', '#b99d10'], sambung: [48, 132, 236, 304], tengah: '#f0c800' } };
}

const SETIR = { bmw_m4_gt3: setirBmw, ferrari_296_gt3: setirFerrari, lamborghini_huracan_gt3: setirLambo, mercedes_amg_gt3: setirAmg };
/** Rumah speedometer: garis luar layar (mm) dan warna jahitan tudung. */
const RUMAH = {
  bmw_m4_gt3: { P: tumpul([[-128, 46], [-104, 54], [104, 54], [128, 46], [138, 10], [132, -40], [112, -52], [-112, -52], [-132, -40], [-138, 10]], 12), w: 7, tudung: 42 },
  ferrari_296_gt3: { P: tumpul([[-60, 48], [-30, 56], [30, 56], [60, 48], [118, 30], [138, -4], [132, -44], [110, -52], [-110, -52], [-132, -44], [-138, -4], [-118, 30]], 20), w: 7, tudung: 46 },
  lamborghini_huracan_gt3: { P: tumpul([[-88, 55], [88, 55], [122, 32], [140, -8], [120, -42], [96, -54], [-96, -54], [-120, -42], [-140, -8], [-122, 32]], 7), w: 9, tudung: 46 },
  mercedes_amg_gt3: { P: tumpul([[-96, 54], [96, 54], [138, 32], [140, -28], [98, -54], [-98, -54], [-140, -28], [-138, 32]], 40), w: 8, tudung: 46 },
};
/** Letak setir dan speedometer terhadap mata pengemudi (m). */
const LETAK = {
  bmw_m4_gt3: { setir: [0, -0.250, -0.470], layar: [0, -0.202, -0.710] }, ferrari_296_gt3: { setir: [0, -0.250, -0.470], layar: [0, -0.202, -0.700] },
  lamborghini_huracan_gt3: { setir: [0, -0.250, -0.470], layar: [0, -0.202, -0.700] }, mercedes_amg_gt3: { setir: [0, -0.250, -0.470], layar: [0, -0.202, -0.700] },
};
const MIRING = 20 * T, SATUAN = 0.001;

function tekstur(c, milik, an = 8) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; milik.push(t); return t; }

/** Kokpit pemain: setir yang berputar, tuas gigi, tiang, dan speedometer hidup. mata = letak kamera kokpit di badan mobil. */
const simpanan = new Map();
export function buatKokpit(id, mata, emblem) {
  if (!simpanan.has(id)) simpanan.set(id, susunKokpit(id, mata, emblem)); return simpanan.get(id);
}
function susunKokpit(id, mata, emblem) {
  // Bagian dalam kabin terlindung atap: pantulan langit diredam agar kulit hitam tidak tampak kebiruan
  const teduh = document.createElement('canvas'); teduh.width = teduh.height = 4; { const g = teduh.getContext('2d'); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 4, 4); } const aoMap = new THREE.CanvasTexture(teduh);
  const milik = [aoMap], akar = new THREE.Group(), K = kuas(), S = SETIR[id](K, emblem), L = LETAK[id], R = RUMAH[id]; akar.name = 'Kokpit';
  const muka = tekstur(K.a.canvas, milik), std = (o) => new THREE.MeshStandardMaterial({ aoMap, ...o }), nyala = tekstur(K.b.canvas, milik), TERANG = new THREE.Color(1.95, 1.7, 1.42), bahan = (rough, metal, warna = TERANG.clone()) => { const m = std({ map: muka, emissiveMap: nyala, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: rough, metalness: metal, color: warna }); milik.push(m); return m; };
  const doff = bahan(0.78, 0), kilap = bahan(0.24, 0), logam = std({ color: 0xc8cdd2, roughness: 0.22, metalness: 1 }); milik.push(logam);
  const teksGelang = tekstur(gambarGelang(S.gelang), milik); teksGelang.wrapS = THREE.RepeatWrapping; const gDoff = std({ map: teksGelang, color: TERANG, roughness: 0.8, metalness: 0 }), gKilap = std({ map: teksGelang, color: TERANG, roughness: 0.22, metalness: 0 }); milik.push(gDoff, gKilap);
  const mesh = (daftar, m, induk) => { if (!daftar.length) return null; const g = daftar.length > 1 ? mergeGeometries(daftar) : daftar[0]; g.scale(SATUAN, SATUAN, SATUAN); milik.push(g); const o = new THREE.Mesh(g, m); o.receiveShadow = true; induk.add(o); return o; };

  const dudukan = new THREE.Group(); dudukan.position.set(mata[0] + L.setir[0], mata[1] + L.setir[1], mata[2] + L.setir[2]); dudukan.rotation.x = -MIRING; akar.add(dudukan);
  const setir = new THREE.Group(); dudukan.add(setir);
  mesh(S.B.doff, doff, setir); mesh(S.B.kilap, kilap, setir); mesh(S.B.logam, logam, setir);
  for (const [jenis, m] of [['doff', gDoff], ['kilap', gKilap]]) mesh(S.bagian.filter((b) => b[0] === jenis).map(([, a, b]) => gelang(S.jari, S.tebal, a, b, S.dalam)), m, setir);
  const tuas = [S.B.tuasL, S.B.tuasR].map((d) => { const g = new THREE.Group(); setir.add(g); mesh(d, kilap, g); return g; });

  // Lampu pindah gigi di puncak gelang karbon Ferrari
  let titik = null; if (S.lampu) { const D = [], n = 9; for (let i = 0; i < n; i++) { const a = (90 + (n / 2 - 0.5 - i) * 4.4) * T, g = new THREE.CircleGeometry(2.7, 10); g.translate(Math.cos(a) * 164, Math.sin(a) * 164, 16.4); const w = new Float32Array(g.attributes.position.count * 3); g.setAttribute('color', new THREE.BufferAttribute(w, 3)); D.push(g); } const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); milik.push(m); titik = mesh(D, m, setir); titik.receiveShadow = false; titik.userData = { n, per: D[0].attributes.position.count, k: -1 }; }

  // Tiang setir dan rumah layar
  const plastik = std({ color: 0x141518, roughness: 0.72, metalness: 0 }); milik.push(plastik);
  const tiang = new THREE.CylinderGeometry(44, 58, 170, 24).rotateX(Math.PI / 2); tiang.translate(0, -6, -112); mesh([tiang.toNonIndexed()], plastik, dudukan);
  const layar = new THREE.Group(); layar.position.set(mata[0] + L.layar[0], mata[1] + L.layar[1], mata[2] + L.layar[2]); layar.rotation.x = -16 * T; akar.add(layar);
  const luar = R.P.map(([x, y]) => { const l = Math.hypot(x, y * 2.2); return [x * (1 + R.w / l * 1.0), y * (1 + R.w * 2.2 / l)]; });
  const bingkai = pelat(luar, -16, 9, 3, [R.P]); { const p = bingkai.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { const k = Math.max(0, Math.min(1, (p.getY(i) + 10) / 60)); p.setZ(i, p.getZ(i) + k * R.tudung); } bingkai.computeVertexNormals(); }
  const punggung = pelat(luar, -46, -14, 6); mesh([bingkai, punggung], plastik, layar);
  const spido = buatSpidoDasbor(id), tLayar = tekstur(spido.kanvas, milik, 4); tLayar.generateMipmaps = true; const mLayar = new THREE.MeshBasicMaterial({ map: tLayar }); milik.push(mLayar);
  const gl = new THREE.ShapeGeometry(new THREE.Shape(jalurBentuk(R.P))), pl = gl.attributes.position, ul = gl.attributes.uv; for (let i = 0; i < pl.count; i++) ul.setXY(i, pl.getX(i) / (LEBAR / TINGGI * 116) + 0.5, pl.getY(i) / 116 + 0.5); mesh([gl], mLayar, layar).position.z = 0.0005;

  const REDAM = new THREE.Color(0.75, 0.85, 1.05); for (const m of milik) if (m.userData) m.userData.awet = true; let malamLalu = -1, gigi = 1, tarik = [0, 0]; const w = new THREE.Color();
  return { akar, spido, tekstur: tLayar, gelang: { induk: dudukan, R: S.jari(180) * SATUAN },
    gambar(s, info) { if (spido.gambar(s, info)) tLayar.needsUpdate = true; },
    update(s, dt, malam) {
      setir.rotation.z = putaranSetir(s.wheelSteerRad); if (s.gear !== gigi) { tarik[s.gear > gigi ? 1 : 0] = 1; gigi = s.gear; }
      tuas.forEach((g, i) => { tarik[i] = Math.max(0, tarik[i] - dt * 6); g.rotation.y = (i ? -1 : 1) * 0.10 * Math.sin(tarik[i] * Math.PI); });
      if (malam !== malamLalu) { malamLalu = malam; w.copy(TERANG).lerp(REDAM, malam > 0.8 ? 1 : malam > 0.5 ? 0.55 : 0); for (const m of [doff, kilap, gDoff, gKilap]) m.color.copy(w); }
      doff.emissiveIntensity = kilap.emissiveIntensity = 0.12 + malam * 0.75; mLayar.color.setScalar(malam > 0.8 ? 0.7 : malam > 0.5 ? 1.0 : 2.0);
      if (titik) { const red = s.spec.physics.redlineRpm, k = s.rpm > red * 0.975 ? (((performance.now() / 60) | 0) % 2 ? 99 : 0) : Math.ceil(Math.max(0, s.rpm / red - 0.72) / 0.26 * titik.userData.n); if (k !== titik.userData.k) { titik.userData.k = k; const c = titik.geometry.attributes.color, { n, per } = titik.userData; for (let i = 0; i < n; i++) { w.set(i < k ? (i < 4 ? 0x39ff5a : i < 7 ? 0xffb01e : 0xff2a1c) : 0x17191c); for (let j = 0; j < per; j++) c.setXYZ(i * per + j, w.r, w.g, w.b); } c.needsUpdate = true; } }
    },
    /** Disimpan untuk dipakai lagi saat mobil ini dipilih kembali; cukup dilepas dari badan mobil. */
    dispose() { akar.removeFromParent(); },
  };
}
