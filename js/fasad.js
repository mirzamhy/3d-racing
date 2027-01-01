import * as THREE from 'three';
import { FASAD } from './bahan_gedung.js';

/**
 * Bentuk rinci bangunan di tepi jalan: jendela masuk ke dinding, kusen, kanopi, pintu toko, papan nama, pagar, talang, toren.
 * Hanya sisi yang menghadap jalan yang dirinci. Semua memakai bahan bangunan yang sama (kode jenis dibaca shader di kota.js),
 * jadi tidak menambah panggilan gambar untuk dinding dan hanya satu untuk perabot kecil per petak.
 */
export const RINCI = { polos: 6, kaca: 7, rolling: 8, papan: 9, pagar: 10, pintu: 11, etalase: 12, neon: 13, lampu: 14, foto: 20 };
const pecah = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const w3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const kali = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
/** Palet cat gedung Surabaya siang hari: krem, putih gading, abu muda, terakota, hijau dan biru pucat; gelap hanya sebagian kecil. */
export const CAT = [0xdcd5c7, 0xe4e1da, 0xd3c8b4, 0xe0d5bc, 0xcfcdc8, 0xbfc0be, 0xdac4a2, 0xcbab8a, 0xb9826a, 0xab6a50, 0xc3cbc9, 0xb2bdbb, 0x9aa0a1, 0x70767b, 0xdfd6cc, 0xd2bfa8].map(w3);
/** Fasad foto untuk dinding bertingkat: memilih lapisan menurut benih dan membulatkan ke petak jendela utuh. */
const URUT_TINGGI = [0, 5, 0, 4, 6, 7, 5, 0, 1, 4], URUT_SEDANG = [1, 3, 2, 7, 1, 6, 0, 3, 4, 2];
export function ukurFoto(benih, l, h) {
  const k = (h > 42 ? URUT_TINGGI : URUT_SEDANG)[Math.floor(pecah(benih * 0.83 + 5.1) * 10)], [mx, my] = FASAD[k].m, u = Math.max(1, Math.round(l / mx)), v = Math.max(1, Math.round(h / my));
  return { k, jenis: RINCI.foto + k, u, v, uv: [[0, 0], [u, 0], [u, v], [0, v]] };
}
const AKSEN = [0x2a2f38, 0x3b424c, 0x1e2b38, 0x4a3b30, 0x263a31, 0x4f2629, 0x323b44, 0x25282e].map(w3);
const PUTIH = w3(0xc8c7c2), KELABU = w3(0x6e7278), GELAP = w3(0x1e2228), BETON = w3(0x7c7a74);
const KANOPI = [0x20352b, 0x4e2120, 0x1d2e42, 0x2c3138, 0x4b3826, 0x252a30].map(w3), TOREN = [0xd0641c, 0x2a5c94, 0x3a3d40, 0x585c62].map(w3), DAUN_PINTU = [0x46301f, 0x363b40, 0x2e3c36, 0x523c28].map(w3);

/** Papan lightbox arsitektural: 4 x 12 panel aluminium gelap/akrilik berbingkai & gradasi kaca. */
const NAMA = [
  'KOPI TUNJUNGAN', '24H MART', 'AUTO GARAGE', 'BAKMI SURABAYA', 'OPTIK CENTRAL', 'HOTEL HERITAGE', 'KLINIK MEDIKA', 'BAKERY & CAFE',
  'AUDIO & TECH', 'RAMEN HOUSE', 'BATIK GALLERY', 'BARBERSHOP', 'APOTEK KITA', 'BISTRO 24', 'STUDIO ARCH', 'MOTORSPORT',
  'COFFEE ROASTERY', 'FITNESS CLUB', 'BANK SENTRAL', 'GRAND PHARMACY', 'PHOTO STUDIO', 'ARCADE SBY', 'SOTO LAMONGAN', 'VINYL BAR',
  'RAWON SETAN', 'LAUNDRY 24H', 'WATCH & JEWEL', 'CYBER CAFE', 'PET CLINIC', 'BOOK & PAPER', 'SPORT OUTLET', 'TEA ROOM',
  'SUSHI & GRILL', 'BIKE SHOP', 'OPTICAL LAB', 'CAR DETAILING', 'CRAFT BAKERY', 'DENTAL CARE', 'NOODLE CLUB', 'TAILOR HOUSE',
  'PT BAJA SENTOSA', 'CV MITRA KARGO', 'LOGISTIK TIMUR', 'PT MANDIRI TECH', 'SURABAYA PRESS', 'PT TEKSTIL JAYA', 'MARITIM EXPRESS', 'GRAHA UTAMA',
];
const LATAR = [
  ['#12161c', '#f2ece1', '#f58c1b'], ['#1a2029', '#eef2f6', '#46b8e8'], ['#0e1b2d', '#f4f6f8', '#f5a623'],
  ['#201713', '#f5e6d2', '#d98c3a'], ['#10271e', '#eaf2ee', '#45c486'], ['#2a1114', '#f6e8e6', '#e04f46'],
  ['#252930', '#f0f2f5', '#c8cfd6'], ['#d8d4ca', '#171a1f', '#b5561e'],
];
const NEON_BLADE = [
  ['TUNJUNGAN', '#070a10', '#48e8ff', '#ff3ea6'],
  ['KOPI 24H',  '#0c0907', '#ffd264', '#f58c1b'],
  ['HOTEL',     '#09070e', '#ff64ba', '#42d8ff'],
  ['ARCADE',    '#060d0b', '#4ef5b4', '#ffd85e'],
  ['BISTRO',    '#0a080c', '#74c6ff', '#ff8e3c'],
  ['STUDIO',    '#0b0709', '#ff665c', '#ffd460'],
  ['VINYL',     '#09080c', '#f5b842', '#4cc9ff'],
  ['CAFE',      '#070b0d', '#f2eee4', '#f58c1b'],
];
let texPapan = null;
export function teksturPapan() {
  if (texPapan) return texPapan;
  const W = 2048, H = 1536, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), w = W / 4, h = H / 12;
  // Kolom 0..2: 36 panel fascia horizontal (512x128px)
  for (let idx = 0; idx < 36; idx++) {
    const n = NAMA[idx], X = (idx % 3) * w, Y = Math.floor(idx / 3) * h;
    const [bg, fg, ak] = LATAR[(idx * 5 + (idx >> 2)) % LATAR.length];
    x.fillStyle = bg; x.fillRect(X, Y, w, h);
    x.strokeStyle = '#0a0d12'; x.lineWidth = 10; x.strokeRect(X + 5, Y + 5, w - 10, h - 10);
    x.fillStyle = ak; x.fillRect(X + 14, Y + 14, 10, h - 28);
    x.globalAlpha = 0.85; x.fillRect(X + 14, Y + h - 18, w - 28, 3); x.globalAlpha = 1;
    const kiri = 34, lebar = w - kiri - 22; let u = 56;
    x.font = `700 ${u}px Bahnschrift, "Segoe UI", Arial`;
    while (x.measureText(n).width > lebar && u > 24) { u -= 2; x.font = `700 ${u}px Bahnschrift, "Segoe UI", Arial`; }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(n, X + kiri + lebar / 2, Y + h / 2 - 2);
    const g = x.createLinearGradient(0, Y, 0, Y + h);
    g.addColorStop(0, 'rgba(0,0,0,.30)'); g.addColorStop(0.22, 'rgba(255,255,255,.06)'); g.addColorStop(0.76, 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
    x.fillStyle = g; x.fillRect(X, Y, w, h);
  }
  // Kolom 3 (X=1536..2048): 4 sub-kolom x 2 baris = 8 blade sign neon vertikal (128x768px, rasio 1:6 tajam!)
  const vw = w / 4, vh = H / 2;
  NEON_BLADE.forEach(([teks, bg, fg, bord], i) => {
    const X = 1536 + (i % 4) * vw, Y = Math.floor(i / 4) * vh;
    x.fillStyle = bg; x.fillRect(X, Y, vw, vh);
    x.strokeStyle = '#141922'; x.lineWidth = 10; x.strokeRect(X + 5, Y + 5, vw - 10, vh - 10);
    x.strokeStyle = bord; x.lineWidth = 4; x.strokeRect(X + 14, Y + 14, vw - 28, vh - 28);
    x.strokeStyle = fg; x.lineWidth = 2; x.strokeRect(X + 21, Y + 21, vw - 42, vh - 42);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const chars = teks.split('');
    const fsz = chars.length > 7 ? 56 : 66;
    x.font = `700 ${fsz}px Bahnschrift, "Segoe UI", Arial`;
    x.shadowColor = fg; x.shadowBlur = 10;
    const span = vh - 110;
    chars.forEach((ch, ci) => {
      const cy = Y + 55 + (chars.length === 1 ? span / 2 : ci * (span / (chars.length - 1)));
      x.fillText(ch, X + vw / 2, cy);
    });
    x.shadowBlur = 0;
  });
  texPapan = new THREE.CanvasTexture(c); texPapan.colorSpace = THREE.SRGBColorSpace; texPapan.anisotropy = 6; texPapan.flipY = false; texPapan.userData.awet = true; return texPapan;
}
const uvPapan = (i) => {
  const idx = ((i % 36) + 36) % 36, col = idx % 3, row = Math.floor(idx / 3);
  const a = col * 0.25 + 0.003, b = row / 12 + 0.004, c = a + 0.244, d = b + 1 / 12 - 0.008;
  return [[a, d], [c, d], [c, b], [a, b]];
};
const uvPapanV = (i) => {
  const idx = ((i % 8) + 8) % 8, col = idx % 4, row = Math.floor(idx / 4);
  const u0 = 0.75 + col * 0.0625 + 0.002, u1 = u0 + 0.0585, v0 = row * 0.5 + 0.004, v1 = v0 + 0.492;
  return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
};
const KOTAK01 = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** Papan gambar satu sisi dinding. P0 ke P1 dari kiri ke kanan dilihat dari luar; u = mendatar, v = tinggi di atas tanah, k = maju ke luar. */
class Sisi {
  constructor(T, P0, P1, y, benih) { this.T = T; this.l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); this.o = P0; this.y = y; this.b = benih; this.d = [(P1[0] - P0[0]) / this.l, (P1[1] - P0[1]) / this.l]; this.n = [-this.d[1], this.d[0]]; }
  t(u, v, k = 0) { return [this.o[0] + this.d[0] * u + this.n[0] * k, this.y + v, this.o[1] + this.d[1] * u + this.n[1] * k]; }
  /** Bidang menghadap luar */
  dep(u0, v0, u1, v1, k, warna, jenis = RINCI.polos, uv = null, T = this.T) { if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return; T.segi([this.t(u0, v0, k), this.t(u1, v0, k), this.t(u1, v1, k), this.t(u0, v1, k)], uv || [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], warna, jenis, this.b); }
  /** Kotak menonjol dari k0 ke k1: depan, atas, bawah, kiri, kanan */
  kotak(u0, v0, u1, v1, k0, k1, warna, T = this.T, tutup = 15) {
    const j = RINCI.polos, s = (a, w) => T.segi(a, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], w, j, this.b); s([this.t(u0, v0, k1), this.t(u1, v0, k1), this.t(u1, v1, k1), this.t(u0, v1, k1)], warna);
    if (tutup & 1) s([this.t(u0, v1, k1), this.t(u1, v1, k1), this.t(u1, v1, k0), this.t(u0, v1, k0)], warna); if (tutup & 2) s([this.t(u0, v0, k0), this.t(u1, v0, k0), this.t(u1, v0, k1), this.t(u0, v0, k1)], kali(warna, 0.62));
    if (tutup & 4) s([this.t(u0, v0, k0), this.t(u0, v0, k1), this.t(u0, v1, k1), this.t(u0, v1, k0)], warna); if (tutup & 8) s([this.t(u1, v0, k1), this.t(u1, v0, k0), this.t(u1, v1, k0), this.t(u1, v1, k1)], warna);
  }
  /** Lubang jendela/pintu: bidang masuk sedalam m dengan sisi dalam yang teduh */
  ceruk(u0, v0, u1, v1, m, warna, jenis, uv = KOTAK01, wIsi = [1, 1, 1]) {
    this.dep(u0, v0, u1, v1, -m, wIsi, jenis, uv); const T = this.T, s = (a, k) => T.segi(a, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], kali(warna, k), RINCI.polos, this.b);
    s([this.t(u0, v1, 0), this.t(u0, v1, -m), this.t(u1, v1, -m), this.t(u1, v1, 0)], 0.45); s([this.t(u0, v0, 0), this.t(u0, v0, -m), this.t(u0, v1, -m), this.t(u0, v1, 0)], 0.72); s([this.t(u1, v0, -m), this.t(u1, v0, 0), this.t(u1, v1, 0), this.t(u1, v1, -m)], 0.72); if (v0 > 0.2) s([this.t(u0, v0, -m), this.t(u0, v0, 0), this.t(u1, v0, 0), this.t(u1, v0, -m)], 0.95);
  }
  /** Satu lantai dinding dengan deret lubang [u0, u1, v0, v1, jenis, uv, warna]; dinding di antaranya diisi. Lubang harus berurutan dan sebaris. */
  baris(va, vb, lubang, warna, m) {
    if (!lubang.length) { this.dep(0, va, this.l, vb, 0, warna); return; } let u = 0;
    for (const [a, b, c, d, j, uv, w] of lubang) { this.dep(u, va, a, vb, 0, warna); this.dep(a, d, b, vb, 0, warna); this.dep(a, va, b, c, 0, warna); this.ceruk(a, c, b, d, m, warna, j, uv, w); u = b; } this.dep(u, va, this.l, vb, 0, warna);
  }
}

function unitAC(S, D, u, v) { S.kotak(u, v, u + 0.82, v + 0.56, 0.06, 0.38, PUTIH, D, 15); S.dep(u + 0.08, v + 0.06, u + 0.56, v + 0.5, 0.385, GELAP, RINCI.polos, null, D); }
function toren(D, S, u, v, k, i) { // tandon air di atap, delapan sisi
  const w = TOREN[i % TOREN.length], r = 0.58, h = 1.45, q = (a, vv, rr) => S.t(u + Math.cos(a) * rr, vv, k + Math.sin(a) * rr); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, b = a + Math.PI / 4; D.segi([q(b, v + 0.5, r), q(a, v + 0.5, r), q(a, v + 0.5 + h, r), q(b, v + 0.5 + h, r)], [[0, 0], [1, 0], [1, 1], [0, 1]], w, RINCI.polos, S.b); D.segi([q(b, v + 0.5 + h, r), q(a, v + 0.5 + h, r), q(a, v + 0.82 + h, 0.18), q(b, v + 0.82 + h, 0.18)], [[0, 0], [1, 0], [1, 1], [0, 1]], kali(w, 1.1), RINCI.polos, S.b); }
  for (const [a, b] of [[-0.45, -0.45], [0.38, -0.45], [-0.45, 0.38], [0.38, 0.38]]) S.kotak(u + a, v, u + a + 0.07, v + 0.5, k + b, k + b + 0.07, GELAP, D, 12);
}
function antena(D, S, u, v, k) { S.kotak(u, v, u + 0.05, v + 2.6, k, k + 0.05, KELABU, D, 12); for (const [q, l] of [[2.5, 0.7], [2.25, 0.9], [2.0, 0.55]]) S.kotak(u - l / 2, v + q, u + l / 2, v + q + 0.035, k, k + 0.035, KELABU, D, 3); }

/**
 * Muka toko dan gedung bertingkat.
 * o: { h, warna, aksen, toko, dekat }  D = perabot kecil yang hanya tampil dari dekat
 */
export function mukaGedung(T, D, P0, P1, y, o, benih) {
  const S = new Sisi(T, P0, P1, y, benih), l = S.l, r = (k) => pecah(benih * 1.37 + k * 3.1 + l), nl = Math.max(1, Math.round(o.h / 3.4)), tl = o.h / nl, n = Math.max(1, Math.round(l / 3.3)), lb = l / n;
  const foto = o.h >= 14.5 && l > 6 && r(5) > 0.22 ? ukurFoto(benih, l, o.h - tl) : null; // gedung lima lantai ke atas: dinding foto di atas deret toko
  const gaya = foto ? 5 : (o.h >= 16 && r(1) > 0.76) ? 4 : Math.floor(r(1) * 4); // 0 pita, 1 lubang, 2 balkon, 3 sirip, 4 curtain-wall gelap modern, 5 foto
  const w = o.warna, W2 = gaya === 3 ? PUTIH : gaya === 4 ? kali(GELAP, 1.35) : foto ? (r(6) > 0.5 ? PUTIH : kali(w, 0.9)) : kali(w, 0.82);
  S.dep(0, -1.2, l, 0, 0, kali(BETON, 0.7));
  for (let f = 0; f < (foto ? 1 : nl); f++) {
    const va = f * tl, vb = va + tl, L = [];
    for (let i = 0; i < n; i++) {
      const a = i * lb, b = a + lb, q = r(20 + i + f * 13);
      if (f === 0 && o.toko) { const kaca = q > 0.14, m = Math.min(0.22, lb * 0.065); const ta = Math.min(tl - 0.55, 3.15); L.push([a + m, b - m, 0.02, ta, kaca ? RINCI.etalase : RINCI.rolling, kaca ? [[a + m, 0], [b - m, 0], [b - m, ta], [a + m, ta]] : [[0, 0], [lb, 0], [lb, 3.0], [0, 3.0]], kaca ? [1, 1, 1] : [KELABU, w3(0x3a4a58), w3(0x4b4f54), w3(0x36453c)][Math.floor(r(60 + i) * 4)]]); }
      else if (gaya === 4) L.push([a + 0.08, b - 0.08, va + 0.52, vb - 0.36, RINCI.kaca, KOTAK01, [1, 1, 1]]);
      else if (gaya === 0) L.push([a + (i ? 0.06 : 0.35), b - (i < n - 1 ? 0.06 : 0.35), va + 0.90, vb - 0.58, RINCI.kaca, KOTAK01, [1, 1, 1]]);
      else if (gaya === 2 && q > 0.32) L.push([a + lb * 0.2, b - lb * 0.2, va + 0.12, va + Math.min(2.55, tl - 0.55), RINCI.kaca, KOTAK01, [1, 1, 1]]);
      else L.push([a + lb * 0.22, b - lb * 0.22, va + 0.92, vb - 0.62, RINCI.kaca, KOTAK01, [1, 1, 1]]);
    }
    S.baris(va, vb, L, f === 0 && o.toko ? kali(w, 0.86) : (gaya === 4 ? kali(GELAP, 1.15) : w), f === 0 && o.toko ? 0.42 : (gaya === 4 ? 0.18 : 0.26));
    if (f > 0) S.kotak(0, va - 0.16, l, va + 0.12, 0, gaya === 2 ? 1.02 : 0.28, W2, T, 3);
    if (gaya === 2 && f > 0) { S.dep(0, va + 0.12, l, va + 1.04, 0.99, [0.16, 0.18, 0.21], RINCI.pagar, null, D); }
    if (gaya === 1) for (const [a, b, , d] of L) if (f > 0 || !o.toko) S.kotak(a - 0.14, d + 0.02, b + 0.14, d + 0.14, 0, 0.56, W2, T, 3);
    if (f > 0 && !o.infill) for (let i = 0; i < n; i++) if (r(90 + i * 3 + f * 17) > 0.60) unitAC(S, D, i * lb + lb / 2 - 0.4, va + 0.16);
  }
  if (foto) {
    S.dep(0, tl, l, o.h, 0, w, foto.jenis, [[0, 1], [foto.u, 1], [foto.u, foto.v + 1], [0, foto.v + 1]]); // baris 0 dikhususkan untuk muka toko
    S.kotak(-0.04, tl - 0.20, l + 0.04, tl + 0.16, 0, 0.42, W2, T, 15);
    for (const u of [0, l - 0.42]) S.kotak(u, tl, u + 0.42, o.h + 0.3, 0, 0.24, W2, T, 13);
    if (foto.k !== 0 && foto.k !== 5) { const mx = l / foto.u, lt = (o.h - tl) / foto.v; for (let f = 2; f < foto.v; f += 3) S.kotak(0.42, tl + f * lt - 0.10, l - 0.42, tl + f * lt + 0.10, 0, 0.20, W2, T, 3); if (!o.infill) for (let i = 0; i < foto.u; i++) for (let f = 0; f < Math.min(5, foto.v); f++) if (r(400 + i * 3 + f * 17) > 0.74) unitAC(S, D, i * mx + mx * 0.5 - 0.41, tl + f * lt + 0.05); }
  }
  if (gaya === 3 || gaya === 0 || gaya === 4) for (let i = 0; i <= n; i += gaya === 0 ? 2 : 1) { const u = Math.min(l - 0.3, Math.max(0, i * lb - 0.15)); S.kotak(u, o.toko ? tl : 0, u + (gaya === 4 ? 0.18 : 0.3), o.h + 0.5, 0, gaya === 4 ? 0.26 : 0.30, W2, T, 13); }
  // Pipa talang vertikal di sudut dinding & cornice atap lebih tegas
  if (!o.infill) S.kotak(l - 0.16, 0, l - 0.08, o.h + 0.2, 0, 0.11, GELAP, D, 12);
  S.kotak(-0.08, o.h, l + 0.08, o.h + 0.86, -0.24, 0.34, W2, T, 15);
  if (o.toko) {
    for (let i = 0; i < n;) { const g = Math.min(n - i, r(130 + i) > 0.55 ? 2 : 1), a = i * lb + 0.12, b = (i + g) * lb - 0.12, v = Math.min(tl - 0.72, 3.06), t = Math.min(0.88, (b - a) / 4.2), ix = Math.floor(r(160 + i) * 36);
      // Recessed architectural steel fascia channel box (panel masuk di dalam bingkai 3D atas/bawah/kiri/kanan)
      S.kotak(a, v - 0.04, b, v + 0.10 + t, 0, 0.24, GELAP, T, 15);
      S.kotak(a - 0.04, v + 0.06 + t, b + 0.04, v + 0.14 + t, 0, 0.38, kali(GELAP, 1.25), T, 15);
      S.kotak(a - 0.04, v - 0.08, b + 0.04, v + 0.02, 0, 0.34, kali(GELAP, 0.9), T, 15);
      S.kotak(a - 0.04, v - 0.04, a + 0.06, v + 0.10 + t, 0, 0.34, GELAP, T, 15);
      S.kotak(b - 0.06, v - 0.04, b + 0.04, v + 0.10 + t, 0, 0.34, GELAP, T, 15);
      const L = Math.min(b - a - 0.20, t * 4.4), m = (a + b) / 2;
      S.dep(m - L / 2, v + 0.03, m + L / 2, v + 0.04 + t, 0.255, [1, 1, 1], RINCI.papan, uvPapan(ix));
      // Garis soffit hangat tipis di bawah fascia lightbox
      if (r(180 + i) > 0.20) S.dep(a + 0.10, v - 0.07, b - 0.10, v - 0.02, 0.24, [1.0, 0.90, 0.74], RINCI.lampu, KOTAK01);
      if (r(200 + i) > 0.36) {
        const kw = KANOPI[Math.floor(r(210 + i) * KANOPI.length)], mj = 1.20 + r(220 + i) * 0.65;
        T.segi([S.t(a, v - 0.34, mj), S.t(b, v - 0.34, mj), S.t(b, v - 0.04, 0.02), S.t(a, v - 0.04, 0.02)], [[0, 0], [b - a, 0], [b - a, 1.4], [0, 1.4]], kw, 5, benih);
        S.dep(a, v - 0.50, b, v - 0.34, mj, kali(kw, 0.8));
        if (b - a > 5.8) for (const up of [a + 0.18, b - 0.28]) S.kotak(up, -0.1, up + 0.10, v - 0.36, mj - 0.14, mj - 0.04, GELAP, D, 12);
      }
      // Blade sign neon vertikal 3D berbingkai baja + 3 braket I menempel penuh ke pilar dinding gedung (nol plang melayang!)
      if (o.h >= 10 && r(240 + i) > 0.48) {
        const u = b - 0.14, hBlade = Math.min(o.h - tl - 0.8, 3.8 + r(245 + i) * 1.6);
        if (hBlade >= 2.6) {
          const z = Math.floor(r(250 + i) * 8), uvV = uvPapanV(z), y0b = tl + 0.35, y1b = y0b + hBlade, yMid = (y0b + y1b) * 0.5;
          S.kotak(u - 0.09, y0b, u + 0.09, y1b, 0.28, 1.28, GELAP, D, 15);
          for (const yb of [y0b + 0.22, yMid, y1b - 0.32]) S.kotak(u - 0.05, yb, u + 0.05, yb + 0.12, 0, 0.32, kali(GELAP, 1.15), D, 15);
          D.segi([S.t(u - 0.095, y0b + 0.10, 0.32), S.t(u - 0.095, y0b + 0.10, 1.24), S.t(u - 0.095, y1b - 0.10, 1.24), S.t(u - 0.095, y1b - 0.10, 0.32)], uvV, [1, 1, 1], RINCI.neon, S.b);
          D.segi([S.t(u + 0.095, y0b + 0.10, 1.24), S.t(u + 0.095, y0b + 0.10, 0.32), S.t(u + 0.095, y1b - 0.10, 0.32), S.t(u + 0.095, y1b - 0.10, 1.24)], uvV, [1, 1, 1], RINCI.neon, S.b);
        }
      }
      i += g; }
  }
  if (!o.infill && o.h > 5 && r(300) > 0.35) toren(D, S, l * (0.2 + r(301) * 0.6), o.h, -2.2, Math.floor(r(302) * 4));
  if (o.h > 9) S.kotak(l * 0.55, o.h, l * 0.55 + Math.min(4.2, l * 0.32), o.h + 2.8, -6.2, -2.4, kali(w, 0.78), T, 15);
  if (!o.infill && o.h > 11 && r(310) > 0.55) {
    // Unit chiller HVAC & rumah tangga atap beton gelap (tanpa papan iklan warna polos!)
    S.kotak(l * 0.16, o.h + 0.1, l * 0.16 + 2.4, o.h + 1.65, -2.8, -1.0, KELABU, D, 15);
    S.kotak(l * 0.16 + 0.15, o.h + 0.35, l * 0.16 + 2.25, o.h + 1.45, -0.99, -0.92, GELAP, D, 15);
    if (l > 11) S.kotak(l * 0.62, o.h + 0.1, l * 0.62 + 1.9, o.h + 1.4, -2.5, -1.1, GELAP, D, 15);
  }
}

/** Muka rumah: pintu, jendela berkusen, teras beratap, pagar depan. */
export function mukaRumah(T, D, P0, P1, y, o, benih) {
  const S = new Sisi(T, P0, P1, y, benih), l = S.l, r = (k) => pecah(benih * 1.91 + k * 2.7 + l), nl = Math.max(1, Math.round(o.h / 3.3)), tl = o.h / nl, n = Math.max(1, Math.round(l / 3.1)), lb = l / n, w = o.warna, ip = Math.floor(r(1) * n), lis = r(2) > 0.4 ? PUTIH : kali(w, 0.7);
  S.dep(0, -1.2, l, 0, 0, kali(BETON, 0.66));
  for (let f = 0; f < nl; f++) {
    const va = f * tl, vb = va + tl, L = [];
    for (let i = 0; i < n; i++) { const m = (i + 0.5) * lb;
      if (f === 0 && i === ip) { L.push([m - 0.55, m + 0.55, 0.04, Math.min(2.25, tl - 0.4), RINCI.pintu, KOTAK01, DAUN_PINTU[Math.floor(r(3) * 4)]]); continue; }
      const g = Math.min(lb * 0.34, 0.62 + r(10 + i + f * 7) * 0.5); L.push([m - g, m + g, va + 0.85, Math.min(va + 2.3, vb - 0.35), RINCI.kaca, KOTAK01, [1, 1, 1]]); }
    S.baris(va, vb, L, w, 0.20);
    for (const [a, b, c, d, j] of L) if (j === RINCI.kaca) { S.kotak(a - 0.10, c - 0.12, b + 0.10, c, 0, 0.14, lis, T, 1); if (f > 0 || r(30) > 0.5) S.kotak(a - 0.18, d + 0.05, b + 0.18, d + 0.13, 0, 0.58, lis, T, 3); }
    if (f > 0) S.kotak(0, va - 0.12, l, va + 0.06, 0, 0.12, lis, T, 3);
    if (f > 0 && r(40 + f) > 0.4) unitAC(S, D, Math.min(l - 1, l * r(41 + f)), va + 0.12);
  }
  S.kotak(l - 0.14, 0, l - 0.06, o.h, 0, 0.09, KELABU, D, 12);
  // Teras
  if (o.depan > 3.4) {
    const a = Math.max(0, ip * lb - lb * 0.4), b = Math.min(l, a + Math.max(3, lb * 1.8)), mj = 1.9 + r(50) * 0.8, v = Math.min(2.75, tl - 0.1), kw = o.atap;
    T.segi([S.t(a, v - 0.42, mj), S.t(b, v - 0.42, mj), S.t(b, v + 0.12, 0.02), S.t(a, v + 0.12, 0.02)], [[0, 0], [b - a, 0], [b - a, 2.2], [0, 2.2]], kw, o.jenisAtap, benih); S.dep(a, v - 0.60, b, v - 0.42, mj, lis);
    for (const u of [a + 0.12, b - 0.26]) S.kotak(u, 0, u + 0.14, v - 0.45, mj - 0.24, mj - 0.10, lis, T, 12); S.kotak(a, -0.4, b, 0.12, 0, mj, BETON, T, 13);
    // Pagar: tembok rendah, tiang, jeruji
    if (o.depan > 6.5 && r(60) > 0.18) {
      const k = Math.min(o.depan - 2.2, 4.2 + r(61) * 1.6), u0 = -0.6, u1 = l + 0.6, g0 = Math.min(u1 - 3.2, Math.max(0.2, u0 + (u1 - u0) * r(62))), g1 = g0 + 2.9, pw = r(63) > 0.5 ? kali(w, 0.92) : BETON, tb = 0.55 + r(64) * 0.5;
      for (const [p, q] of [[u0, g0], [g1, u1]]) if (q - p > 0.3) { S.kotak(p, -0.5, q, tb, k - 0.14, k, pw, T, 15); S.dep(p, tb, q, 1.65, k - 0.07, [0.05, 0.055, 0.06], RINCI.pagar, null, D); }
      for (const p of [u0, g0 - 0.25, g1, u1 - 0.25]) S.kotak(p, -0.5, p + 0.25, 1.85, k - 0.22, k + 0.04, pw, T, 15); S.dep(g0, 0.05, g1, 1.6, k - 0.06, AKSEN[Math.floor(r(65) * AKSEN.length)], RINCI.pagar, null, D);
    }
  }
  if (r(70) > 0.62) toren(D, S, l * 0.8, o.h + 0.2, -1.4, Math.floor(r(71) * 4)); if (r(72) > 0.55) antena(D, S, l * (0.2 + 0.5 * r(73)), o.h + 0.6, -1.6);
}

/** Muka gudang dan pabrik: tembok bawah, pintu gulung besar, jendela tinggi, talang, papan perusahaan. */
export function mukaGudang(T, D, P0, P1, y, o, benih) {
  const S = new Sisi(T, P0, P1, y, benih), l = S.l, r = (k) => pecah(benih * 1.23 + k * 2.3 + l), n = Math.max(1, Math.round(l / 6.2)), lb = l / n, h = o.h, w = o.warna, tp = Math.min(4.4, h * 0.62), aks = AKSEN[Math.floor(r(1) * AKSEN.length)], L = [];
  S.dep(0, -1.2, l, 0, 0, kali(BETON, 0.7));
  for (let i = 0; i < n; i++) { const a = i * lb, q = r(10 + i); if (q > 0.66 && lb > 4.4) L.push([a + lb / 2 - 1.9, a + lb / 2 + 1.9, 0.05, tp, RINCI.rolling, [[0, 0], [3.8, 0], [3.8, tp], [0, tp]], q > 0.83 ? KELABU : kali(aks, 1.25)]); else if (h > 5.6) L.push([a + lb * 0.18, a + lb * 0.82, h - 1.9, h - 0.9, RINCI.kaca, KOTAK01, [1, 1, 1]]); }
  S.baris(0, h, L, w, 0.22);
  let u = 0; for (const [a, b, , , j] of [...L.filter((q) => q[4] === RINCI.rolling), [l, l]]) { if (a - u > 0.4) S.kotak(u, 0, a, 1.15, 0, 0.09, kali(BETON, 0.95), T, 1); if (j === RINCI.rolling) S.kotak(a - 0.4, tp + 0.15, b + 0.4, tp + 0.3, 0, 1.3, aks, T, 15); u = b; }
  for (let i = 0; i <= n; i++) { const q = Math.min(l - 0.22, i * lb); S.kotak(q, 0, q + 0.22, h, 0, 0.16, kali(w, 0.8), T, 12); } // rangka baja
  S.kotak(-0.1, h - 0.22, l + 0.1, h + 0.08, 0, 0.32, kali(w, 0.7), T, 3); S.dep(0, h - 0.62, l, h - 0.24, 0.012, aks);
  if (l > 14) { const p = Math.min(11, l * 0.45), t = p / 5.2, m = l * (0.3 + 0.4 * r(30)); if (h > tp + t * 0.5) S.dep(m - p / 2, h - 0.8 - t, m + p / 2, h - 0.8, 0.2, [1, 1, 1], RINCI.papan, uvPapan(40 + Math.floor(r(31) * 8))); }
  if (l > 16) for (let k = 0; k < 2; k++) S.kotak(l * (0.28 + k * 0.44), h, l * (0.28 + k * 0.44) + 1.4, h + 0.9, -2.8, -1.6, KELABU, D, 15);
}

/** Lisplang di keliling tepi atap dan bubungan. t = pengubah titik lokal bangunan. */
export function lisplang(T, t, A, B, y0, R, y1, benih, warna) {
  const v = 0.2, s = (a, b) => T.segi([t(a[0], a[1], y0 - v), t(b[0], b[1], y0 - v), t(b[0], b[1], y0 + 0.03), t(a[0], a[1], y0 + 0.03)], [[0, 0], [1, 0], [1, 1], [0, 1]], warna, RINCI.polos, benih);
  s([-A, B], [A, B]); s([A, B], [A, -B]); s([A, -B], [-A, -B]); s([-A, -B], [-A, B]);
  if (R > 0.4) { const g = 0.16, e = 0.1; for (const q of [1, -1]) T.segi(q > 0 ? [t(-R, g, y1 - e * 0.6), t(R, g, y1 - e * 0.6), t(R, 0, y1 + e), t(-R, 0, y1 + e)] : [t(R, -g, y1 - e * 0.6), t(-R, -g, y1 - e * 0.6), t(-R, 0, y1 + e), t(R, 0, y1 + e)], [[0, 0], [1, 0], [1, 1], [0, 1]], kali([0.30, 0.13, 0.08], 1), RINCI.polos, benih); }
}
