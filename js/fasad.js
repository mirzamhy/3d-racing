import * as THREE from 'three';

/**
 * Bentuk rinci bangunan di tepi jalan: jendela masuk ke dinding, kusen, kanopi, pintu toko, papan nama, pagar, talang, toren.
 * Hanya sisi yang menghadap jalan yang dirinci. Semua memakai bahan bangunan yang sama (kode jenis dibaca shader di kota.js),
 * jadi tidak menambah panggilan gambar untuk dinding dan hanya satu untuk perabot kecil per petak.
 */
export const RINCI = { polos: 6, kaca: 7, rolling: 8, papan: 9, pagar: 10, pintu: 11, etalase: 12 };
const pecah = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const w3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const kali = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
/** Cat rumah dan ruko Surabaya: krem, putih, hijau pucat, biru, kuning, salem, abu-abu, bata. */
export const CAT = [0xd9ccb2, 0xe2dccd, 0xb9c9ae, 0xa9bfcb, 0xdcc48a, 0xd3a98c, 0xb4b2ab, 0xc07f5c, 0xe0d3b8, 0x9db8b0, 0xcfc7ba, 0xc9b48f, 0xd8d8d2, 0x8f9ba3, 0xc7937a, 0xdccfa0].map(w3);
const AKSEN = [0x7d2f26, 0x2f4f6b, 0x35604a, 0xb0702c, 0x4a4a4c, 0x8a3b2e, 0x2d6a78, 0x5d4632].map(w3);
const PUTIH = w3(0xd6d3ca), KELABU = w3(0x8b8a86), GELAP = w3(0x33363a), BETON = w3(0x9b978e);
const KANOPI = [0x2e6b4a, 0x9c2f28, 0x2f5a8c, 0x8a8d8f, 0xb5792a, 0x5a5e62].map(w3), TOREN = [0xd0641c, 0x2a5c94, 0xd0641c, 0x3a3d40].map(w3), DAUN_PINTU = [0x5a3a22, 0x6d4a2c, 0x3f4a44, 0x7a5a38].map(w3);

/** Papan nama: satu lembar gambar berisi 4 x 12 papan. Nama umum, bukan usaha sungguhan. */
const NAMA = ['TOKO SUMBER REJEKI', 'APOTEK SEHAT SENTOSA', 'WARUNG SOTO AYAM', 'BENGKEL MOTOR JAYA', 'FOTOKOPI & ATK', 'LAUNDRY KILAT', 'DEPOT BAKSO CAK MIN', 'TOKO BANGUNAN MAJU', 'SALON MELATI', 'KLINIK GIGI CERIA', 'RUMAH MAKAN PADANG', 'PULSA & SERVIS HP', 'TOKO EMAS MULIA', 'OPTIK TERANG', 'BIMBEL CENDEKIA', 'KEDAI KOPI KITA', 'MARTABAK & TERANG BULAN', 'TOKO KAIN INDAH', 'PERCETAKAN GRAFIKA', 'AGEN BERAS MAKMUR', 'TOKO LISTRIK SINAR', 'BAN & VELG', 'CUCI MOBIL 24 JAM', 'TOKO ROTI MANIS',
  'GROSIR SEMBAKO', 'PET SHOP SAHABAT', 'MEBEL JATI', 'TOKO CAT PELANGI', 'NASI BEBEK SINJAY', 'RAWON SETAN MALAM', 'TOKO BUAH SEGAR', 'KURSUS KOMPUTER', 'AC & KULKAS SERVIS', 'TOKO SEPEDA', 'BATIK NUSANTARA', 'STUDIO FOTO', 'TOKO MAINAN CERIA', 'KACA & ALUMINIUM', 'JAMU TRADISIONAL', 'PENJAHIT RAPI', 'PT BAJA SENTOSA', 'CV MITRA KARGO', 'GUDANG LOGISTIK TIMUR', 'PT PLASTIK MANDIRI', 'CV KAYU LESTARI', 'PT TEKSTIL JAYA', 'EKSPEDISI ANTAR PULAU', 'PT MESIN UTAMA'];
const LATAR = [['#a3211b', '#ffe9a8'], ['#f3f0e6', '#1d5a38'], ['#1c4680', '#ffffff'], ['#f0c02c', '#7a1712'], ['#1f6a43', '#fff6d0'], ['#e9e6dd', '#a3211b'], ['#2a2c30', '#f3b13a'], ['#d4661e', '#fffaf0'], ['#f5f3ee', '#1c4680'], ['#6a2350', '#ffe6f2']];
let texPapan = null;
export function teksturPapan() {
  if (texPapan) return texPapan;
  const W = 2048, H = 1536, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), w = W / 4, h = H / 12;
  NAMA.forEach((n, i) => {
    const X = (i % 4) * w, Y = Math.floor(i / 4) * h, [bg, fg] = i >= 40 ? [['#e6e6e1', '#22384f'], ['#22384f', '#ffffff'], ['#d9dad6', '#8c1f1a']][i % 3] : LATAR[(i * 7) % LATAR.length];
    x.fillStyle = bg; x.fillRect(X, Y, w, h); x.fillStyle = fg; x.globalAlpha = 0.85; x.fillRect(X + 10, Y + h - 16, w - 20, 5); if (i % 3 === 0) { x.beginPath(); x.arc(X + 50, Y + h / 2 - 5, 30, 0, 7); x.fill(); } x.globalAlpha = 1;
    const kiri = i % 3 === 0 ? 92 : 18, lebar = w - kiri - 18; let u = 62; x.font = `700 ${u}px Bahnschrift, "Segoe UI", Arial`; while (x.measureText(n).width > lebar && u > 26) { u -= 2; x.font = `700 ${u}px Bahnschrift, "Segoe UI", Arial`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, X + kiri + lebar / 2, Y + h / 2 - 4);
    const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,20,.22)'); x.fillStyle = g; x.fillRect(X, Y, w, h);
  });
  texPapan = new THREE.CanvasTexture(c); texPapan.colorSpace = THREE.SRGBColorSpace; texPapan.anisotropy = 6; texPapan.flipY = false; texPapan.userData.awet = true; return texPapan;
}
const uvPapan = (i) => { const a = (i % 4) / 4 + 0.003, b = Math.floor(i / 4) / 12 + 0.004, c = a + 0.244, d = b + 1 / 12 - 0.008; return [[a, d], [c, d], [c, b], [a, b]]; };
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
  const S = new Sisi(T, P0, P1, y, benih), l = S.l, r = (k) => pecah(benih * 1.37 + k * 3.1 + l), nl = Math.max(1, Math.round(o.h / 3.4)), tl = o.h / nl, n = Math.max(1, Math.round(l / 3.3)), lb = l / n, gaya = Math.floor(r(1) * 4); // 0 pita, 1 lubang, 2 balkon, 3 sirip
  const w = o.warna, W2 = gaya === 3 ? PUTIH : kali(w, 0.82);
  S.dep(0, -1.2, l, 0, 0, kali(BETON, 0.7));
  for (let f = 0; f < nl; f++) {
    const va = f * tl, vb = va + tl, L = [];
    for (let i = 0; i < n; i++) {
      const a = i * lb, b = a + lb, q = r(20 + i + f * 13);
      if (f === 0 && o.toko) { const kaca = q > 0.42, m = Math.min(0.32, lb * 0.1); L.push([a + m, b - m, 0.02, Math.min(tl - 0.95, 2.75), kaca ? RINCI.etalase : RINCI.rolling, kaca ? KOTAK01 : [[0, 0], [lb, 0], [lb, 2.7], [0, 2.7]], kaca ? [1, 1, 1] : [KELABU, w3(0x4e6f86), w3(0x7a7d80), w3(0x5e7a64)][Math.floor(r(60 + i) * 4)]]); }
      else if (gaya === 0) L.push([a + (i ? 0.06 : 0.35), b - (i < n - 1 ? 0.06 : 0.35), va + 0.95, vb - 0.65, RINCI.kaca, KOTAK01, [1, 1, 1]]);
      else if (gaya === 2 && q > 0.35) L.push([a + lb * 0.2, b - lb * 0.2, va + 0.12, va + Math.min(2.45, tl - 0.6), RINCI.kaca, KOTAK01, [1, 1, 1]]);
      else L.push([a + lb * 0.24, b - lb * 0.24, va + 0.95, vb - 0.7, RINCI.kaca, KOTAK01, [1, 1, 1]]);
    }
    S.baris(va, vb, L, f === 0 && o.toko ? kali(w, 0.9) : w, f === 0 && o.toko ? 0.30 : 0.17);
    if (f > 0) S.kotak(0, va - 0.14, l, va + 0.10, 0, gaya === 2 ? 0.95 : 0.16, W2, T, 3);
    if (gaya === 2 && f > 0) { S.dep(0, va + 0.1, l, va + 1.0, 0.93, [0.30, 0.31, 0.32], RINCI.pagar, null, D); }
    if (gaya === 1) for (const [a, b, , d] of L) if (f > 0 || !o.toko) S.kotak(a - 0.12, d + 0.02, b + 0.12, d + 0.12, 0, 0.5, W2, T, 3);
    if (f > 0) for (let i = 0; i < n; i++) if (r(90 + i * 3 + f * 17) > 0.62) unitAC(S, D, i * lb + lb / 2 - 0.4, va + 0.16);
  }
  if (gaya === 3 || gaya === 0) for (let i = 0; i <= n; i += gaya === 0 ? 2 : 1) { const u = Math.min(l - 0.3, Math.max(0, i * lb - 0.15)); S.kotak(u, o.toko ? tl : 0, u + 0.3, o.h + 0.5, 0, 0.26, W2, T, 13); }
  S.kotak(-0.05, o.h, l + 0.05, o.h + 0.75, -0.18, 0.20, W2, T, 15);
  if (o.toko) {
    for (let i = 0; i < n;) { const g = Math.min(n - i, r(130 + i) > 0.55 ? 2 : 1), a = i * lb + 0.12, b = (i + g) * lb - 0.12, v = Math.min(tl - 0.92, 2.78), t = Math.min(0.95, (b - a) / 4), ix = Math.floor(r(160 + i) * 40);
      S.kotak(a, v + 0.02, b, v + 0.06 + t, 0, 0.16, GELAP, T, 15); const L = Math.min(b - a - 0.1, t * 4.6), m = (a + b) / 2; S.dep(m - L / 2, v + 0.06, m + L / 2, v + 0.04 + t, 0.175, [1, 1, 1], RINCI.papan, uvPapan(ix));
      if (r(200 + i) > 0.35) { const kw = KANOPI[Math.floor(r(210 + i) * KANOPI.length)], mj = 1.15 + r(220 + i) * 0.7; T.segi([S.t(a, v - 0.32, mj), S.t(b, v - 0.32, mj), S.t(b, v, 0.02), S.t(a, v, 0.02)], [[0, 0], [b - a, 0], [b - a, 1.4], [0, 1.4]], kw, 5, benih); S.dep(a, v - 0.52, b, v - 0.32, mj, kali(kw, 0.8)); }
      if (r(240 + i) > 0.7) { const u = b - 0.1, z = Math.floor(r(250 + i) * 40); S.kotak(u - 0.05, tl + 0.5, u + 0.05, tl + 2.6, 0.12, 0.95, AKSEN[z % AKSEN.length], D, 15); }
      i += g; }
  }
  if (o.h > 5 && r(300) > 0.35) toren(D, S, l * (0.2 + r(301) * 0.6), o.h, -2.2, Math.floor(r(302) * 4));
  if (o.h > 9) S.kotak(l * 0.55, o.h, l * 0.55 + Math.min(4, l * 0.3), o.h + 2.7, -6, -2.6, kali(w, 0.85), T, 15);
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
    S.baris(va, vb, L, w, 0.14);
    for (const [a, b, c, d, j] of L) if (j === RINCI.kaca) { S.kotak(a - 0.10, c - 0.12, b + 0.10, c, 0, 0.12, lis, T, 1); if (f > 0 || r(30) > 0.5) S.kotak(a - 0.18, d + 0.05, b + 0.18, d + 0.13, 0, 0.55, lis, T, 3); }
    if (f > 0) S.kotak(0, va - 0.12, l, va + 0.06, 0, 0.1, lis, T, 3);
    if (f > 0 && r(40 + f) > 0.4) unitAC(S, D, Math.min(l - 1, l * r(41 + f)), va + 0.12);
  }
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
  S.baris(0, h, L, w, 0.16);
  let u = 0; for (const [a, b, , , j] of [...L.filter((q) => q[4] === RINCI.rolling), [l, l]]) { if (a - u > 0.4) S.kotak(u, 0, a, 1.15, 0, 0.09, kali(BETON, 0.95), T, 1); if (j === RINCI.rolling) S.kotak(a - 0.4, tp + 0.15, b + 0.4, tp + 0.3, 0, 1.3, aks, T, 15); u = b; }
  for (let i = 0; i <= n; i++) { const q = Math.min(l - 0.22, i * lb); S.kotak(q, 0, q + 0.22, h, 0, 0.16, kali(w, 0.8), T, 12); } // rangka baja
  S.kotak(-0.1, h - 0.22, l + 0.1, h + 0.08, 0, 0.32, kali(w, 0.7), T, 3); S.dep(0, h - 0.62, l, h - 0.24, 0.012, aks);
  if (l > 14) { const p = Math.min(11, l * 0.45), t = p / 5.2, m = l * (0.3 + 0.4 * r(30)); if (h > tp + t * 0.5) S.dep(m - p / 2, h - 0.8 - t, m + p / 2, h - 0.8, 0.2, [1, 1, 1], RINCI.papan, uvPapan(40 + Math.floor(r(31) * 8))); }
}

/** Lisplang di keliling tepi atap dan bubungan. t = pengubah titik lokal bangunan. */
export function lisplang(T, t, A, B, y0, R, y1, benih, warna) {
  const v = 0.2, s = (a, b) => T.segi([t(a[0], a[1], y0 - v), t(b[0], b[1], y0 - v), t(b[0], b[1], y0 + 0.03), t(a[0], a[1], y0 + 0.03)], [[0, 0], [1, 0], [1, 1], [0, 1]], warna, RINCI.polos, benih);
  s([-A, B], [A, B]); s([A, B], [A, -B]); s([A, -B], [-A, -B]); s([-A, -B], [-A, B]);
  if (R > 0.4) { const g = 0.16, e = 0.1; for (const q of [1, -1]) T.segi(q > 0 ? [t(-R, g, y1 - e * 0.6), t(R, g, y1 - e * 0.6), t(R, 0, y1 + e), t(-R, 0, y1 + e)] : [t(R, -g, y1 - e * 0.6), t(-R, -g, y1 - e * 0.6), t(-R, 0, y1 + e), t(R, 0, y1 + e)], [[0, 0], [1, 0], [1, 1], [0, 1]], kali([0.30, 0.13, 0.08], 1), RINCI.polos, benih); }
}
