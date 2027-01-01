import * as THREE from 'three';
import { data, tulis, garis, busur, kutub, kotak, garisM, huruf } from './spido.js';

/**
 * Bagian kabin yang hidup pada mobil jalan raya: jarum dan angka dasbor, layar tengah, serta spion.
 * Dasbor: gambar mati di model diganti kanvas dengan bidang yang sama (UV 0..1). Angkanya data asli dari fisika mobil.
 * Spion: satu kamera belakang dipakai ketiga cermin. Tiap titik cermin memantulkan garis pandang mata pengemudi, lalu mengambil warna dari gambar kamera itu,
 * jadi isi spion kiri, tengah, dan kanan berbeda dan ikut benar saat kamera bergeser. Cermin disetel ke mata pengemudi, seperti mengatur spion sungguhan.
 */
const PUTIH = '#f2f5f7', REDUP = '#98a2ab', JARUM = '#ff4a22';
const jarumPanjang = (g, x, y, a, r0, r1, l0, l1, w = JARUM) => { const p = Math.cos(a * Math.PI / 180), q = Math.sin(a * Math.PI / 180), t = (r, l) => g.lineTo(x + p * r - q * l, y + q * r + p * l); g.fillStyle = w; g.beginPath(); t(r0, -l0); t(r1, -l1); t(r1, l1); t(r0, l0); g.fill(); };
const pusat = (g, x, y, r, w = '#16181b') => { g.fillStyle = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** Piringan jarum: garis skala dan angka dari 0 sampai n. */
function piring(g, { x, y, r, a0, a1, n, kecil, angka, u = 9.5, merah = 1e9, dalam = 14, tepi = '#4a5158' }) {
  const A = (v) => a0 + (a1 - a0) * v / n; busur(g, x, y, r, 0, 360, tepi, 1.4);
  for (let v = 0; v <= n + 1e-6; v += kecil) { const b = Math.abs(v / angka - Math.round(v / angka)) < 1e-4, m = v >= merah - 1e-6; garis(g, m ? '#ff3b2b' : b ? PUTIH : '#8d969e', b ? 1.8 : 0.9, kutub(x, y, r - (b ? 8 : 5), A(v)), kutub(x, y, r - 1.5, A(v))); if (b) tulis(g, String(Math.round(v)), ...kutub(x, y, r - dalam, A(v)), u, m ? '#ff4a3c' : PUTIH, 'center', '400'); }
}

/* ---------- Dasbor tiap mobil. Ukuran bidang sama dengan gambar di model. ---------- */
const M4 = {
  w: 512, h: 182, latar: '#07080c', terang: [2.1, 1.15, 0.8],
  dasar(g, d) {
    piring(g, { x: 110, y: 95, r: 77, a0: 135, a1: 405, n: 330, kecil: 10, angka: 30, u: 9 }); piring(g, { x: 402, y: 95, r: 77, a0: 135, a1: 405, n: 8, kecil: 0.5, angka: 1, u: 11, merah: d.merah / 1000 });
    tulis(g, 'km/j', 110, 137, 9, REDUP, 'center', '400'); tulis(g, '1/min x1000', 402, 137, 8, REDUP, 'center', '400'); garisM(g, 234, 47, 20); tulis(g, 'M', 277, 47, 20, PUTIH, 'left', '700');
  },
  jarum(g, d) {
    jarumPanjang(g, 110, 95, 135 + 270 * Math.min(330, d.kmh) / 330, 30, 72, 1.8, 0.8); jarumPanjang(g, 402, 95, 135 + 270 * Math.min(8, d.rpm / 1000) / 8, 30, 72, 1.8, 0.8);
    tulis(g, String(d.kmh), 110, 96, 32, PUTIH, 'center', '600'); tulis(g, (d.gigi > 0 && d.manual ? 'M' : d.gigi > 0 ? 'D' : '') + huruf(d), 402, 96, 32, d.kedip ? '#ff4a3c' : PUTIH, 'center', '600');
    tulis(g, d.sisa, 256, 84, 15, PUTIH, 'center', '400'); tulis(g, d.waktu, 256, 106, 17, PUTIH, 'center', '600'); tulis(g, `${d.suhu} °C`, 220, 138, 11, REDUP, 'center', '400'); tulis(g, d.jam, 292, 138, 11, REDUP, 'center', '400'); if (d.abs || d.tc) tulis(g, d.abs ? 'ABS' : 'DSC', 256, 160, 13, '#ffc62e');
  },
};
/** AMG GT R: dua piringan kembar, pilihan gigi dan sisa jarak di tengah, aksen kuning. */
const AMG = {
  w: 512, h: 183, latar: '#08080a', terang: [2.1, 1.15, 0.8],
  dasar(g, d) {
    piring(g, { x: 112, y: 95, r: 79, a0: 135, a1: 405, n: 360, kecil: 10, angka: 40, u: 9 }); piring(g, { x: 400, y: 95, r: 79, a0: 135, a1: 405, n: 8, kecil: 0.5, angka: 1, u: 11, merah: d.merah / 1000 });
    tulis(g, 'km/j', 112, 140, 9, REDUP, 'center', '400'); tulis(g, '1/min x1000', 400, 140, 8, REDUP, 'center', '400'); tulis(g, 'AMG', 256, 34, 20, PUTIH, 'center', '700'); garis(g, '#e8c21a', 2, [226, 50], [286, 50]);
  },
  jarum(g, d) {
    jarumPanjang(g, 112, 95, 135 + 270 * Math.min(360, d.kmh) / 360, 32, 74, 1.9, 0.8, '#ffd21f'); jarumPanjang(g, 400, 95, 135 + 270 * Math.min(8, d.rpm / 1000) / 8, 32, 74, 1.9, 0.8, '#ffd21f');
    tulis(g, String(d.kmh), 112, 96, 32, PUTIH, 'center', '600'); tulis(g, (d.gigi > 0 && d.manual ? 'M' : d.gigi > 0 ? 'D' : '') + huruf(d), 400, 96, 32, d.kedip ? '#ff4a3c' : PUTIH, 'center', '600');
    tulis(g, d.sisa, 256, 80, 15, PUTIH, 'center', '400'); tulis(g, d.waktu, 256, 104, 17, PUTIH, 'center', '600'); tulis(g, `${d.suhu} °C`, 228, 134, 11, REDUP, 'center', '400'); tulis(g, d.jam, 286, 134, 11, REDUP, 'center', '400'); if (d.abs || d.tc) tulis(g, d.abs ? 'ABS' : 'ESP', 256, 160, 13, '#ffc62e');
  },
};
const GR86 = {
  w: 512, h: 170, latar: '#07080c', terang: [2.0, 1.15, 0.8],
  dasar(g) { tulis(g, 'KM/J', 146, 146, 14, REDUP, 'center', '600'); tulis(g, 'TRACK', 376, 98, 21, '#ff4a3c', 'center', '700'); for (let k = 0; k <= 8; k++) tulis(g, String(k), 66 + 376 * k / 8, 70, 10, REDUP, 'center', '400'); },
  jarum(g, d) {
    const n = 48; for (let i = 0; i < n; i++) { const r = (i + 0.5) / n * 8000, h = 18 + 14 * i / n, nyala = d.rpm > r; g.fillStyle = !nyala ? 'rgba(255,255,255,.09)' : d.kedip ? '#fff' : r > d.merah * 0.95 ? '#ff2d22' : r > d.merah * 0.82 ? '#ffae1f' : '#e8eef6'; g.fillRect(66 + 376 * i / n, 60 - h, 5.6, h); }
    tulis(g, String(d.kmh), 146, 114, 48, PUTIH, 'center', '700'); tulis(g, huruf(d), 256, 116, 68, d.kedip ? '#fff' : '#ff3a2c', 'center', '700'); tulis(g, String(Math.round(d.rpm / 20) * 20), 376, 128, 26, '#ffc62e', 'center', '600');
  },
};
/** 296 GTB: satu takometer besar di tengah, baterai hibrida di kiri, laju di kanan. */
const aF = (k) => 150 + 24 * k;
const F296 = {
  w: 512, h: 183, latar: '#060708', terang: [2.1, 1.15, 0.8],
  dasar(g, d) {
    const W = g.createRadialGradient(256, 100, 20, 256, 100, 92); W.addColorStop(0, '#26221a'); W.addColorStop(1, '#0c0c0d'); pusat(g, 256, 100, 90, W); busur(g, 256, 100, 90, 150, 390, '#f4c400', 3.5); busur(g, 256, 100, 86, aF(d.merah / 1000), 390, '#ff2d1c', 6);
    for (let k = 0; k <= 10; k += 0.5) { const b = Number.isInteger(k), m = k * 1000 >= d.merah - 1; garis(g, m ? '#ff3b2b' : PUTIH, b ? 2.4 : 1.1, kutub(256, 100, b ? 73 : 78, aF(k)), kutub(256, 100, 83, aF(k))); if (b) tulis(g, String(k), ...kutub(256, 100, 62, aF(k)), 13, m ? '#ff4a3c' : PUTIH, 'center', '600'); }
    tulis(g, 'HYBRID', 24, 30, 15, '#f4c400', 'left', '700'); tulis(g, 'km/j', 488, 118, 14, REDUP, 'right', '400'); garis(g, 'rgba(255,255,255,.18)', 1.5, [24, 44], [140, 44]); garis(g, 'rgba(255,255,255,.18)', 1.5, [372, 44], [488, 44]);
  },
  jarum(g, d) {
    jarumPanjang(g, 256, 100, aF(Math.min(10.1, d.rpm / 1000)), 34, 84, 3, 1, '#ff3a22'); tulis(g, huruf(d), 256, 102, 58, d.kedip ? '#ff4a3c' : PUTIH, 'center', '700');
    const n = 12; for (let i = 0; i < n; i++) { g.fillStyle = d.ers > (i + 0.5) / n ? (d.ers < 0.2 ? '#ff4a3c' : '#39c6ff') : 'rgba(255,255,255,.12)'; g.fillRect(24 + i * 9.8, 56, 7.6, 20); } tulis(g, `${Math.round(d.ers * 100)} %`, 24, 96, 22, PUTIH, 'left', '600'); tulis(g, `${d.suhu} °C`, 24, 124, 15, REDUP, 'left', '400'); tulis(g, d.waktu, 24, 152, 17, PUTIH, 'left', '600');
    tulis(g, String(d.kmh), 488, 82, 50, PUTIH, 'right', '700'); tulis(g, d.sisa, 488, 30, 16, PUTIH, 'right', '600'); tulis(g, d.jam, 488, 152, 17, REDUP, 'right', '600'); if (d.abs || d.tc) tulis(g, d.abs ? 'ABS' : 'CST', 256, 152, 14, '#ffc62e', 'center', '700');
  },
};
/** Huracán EVO: busur putaran lebar di tengah dengan laju di dalamnya, dua segi enam di kiri (mode dan waktu) dan kanan (gigi). */
const aH = (k) => 160 + 24.4 * k, enam = (g, x, y, r, w, t = 2.4) => { g.strokeStyle = w; g.lineWidth = t; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + r * Math.sin(i * Math.PI / 3), y - r * Math.cos(i * Math.PI / 3)); g.closePath(); g.stroke(); };
const HURACAN = {
  w: 512, h: 183, latar: '#050706', terang: [2.1, 1.15, 0.8],
  dasar(g, d) {
    const W = g.createRadialGradient(256, 100, 30, 256, 100, 96); W.addColorStop(0, '#0a0d0a'); W.addColorStop(1, '#17200f'); pusat(g, 256, 100, 92, W); busur(g, 256, 100, 93, aH(0), aH(9), '#4c554a', 2); busur(g, 256, 100, 89, aH(d.merah / 1000), aH(9), '#ff2d1c', 6);
    for (let k = 0; k <= 9; k += 0.5) { const b = Number.isInteger(k), m = k * 1000 >= d.merah - 1; garis(g, m ? '#ff3b2b' : PUTIH, b ? 2.4 : 1.1, kutub(256, 100, b ? 76 : 81, aH(k)), kutub(256, 100, 86, aH(k))); if (b) tulis(g, String(k), ...kutub(256, 100, 65, aH(k)), 13, m ? '#ff4a3c' : PUTIH, 'center', '600'); }
    enam(g, 78, 92, 62, '#f2c21a'); enam(g, 434, 92, 62, '#f2c21a'); tulis(g, 'km/j', 256, 130, 13, REDUP, 'center', '400'); tulis(g, 'CORSA', 78, 58, 15, '#f2c21a', 'center', '700');
  },
  jarum(g, d) {
    const k = Math.min(9, d.rpm / 1000), w = d.kedip ? '#ffffff' : d.rpm > d.merah * 0.9 ? '#ff3b22' : '#9be02a'; busur(g, 256, 100, 89, aH(0), aH(k), w, 5); jarumPanjang(g, 256, 100, aH(k), 50, 90, 2.4, 1.2, '#f2c21a'); tulis(g, String(d.kmh), 256, 104, 46, PUTIH, 'center', '700');
    tulis(g, huruf(d), 434, 93, 66, d.kedip ? '#ff4a3c' : PUTIH, 'center', '700'); tulis(g, d.waktu, 78, 86, 20, PUTIH, 'center', '600'); tulis(g, `${d.suhu} °C`, 78, 110, 14, REDUP, 'center', '400'); tulis(g, d.sisa, 78, 130, 13, REDUP, 'center', '400'); if (d.abs || d.tc) tulis(g, d.abs ? 'ABS' : 'ESC', 256, 156, 14, '#ffc62e', 'center', '700');
  },
};
const sE = (v) => 138 + 264 * (v - 20) / 240;
const E30 = {
  w: 512, h: 192, latar: '#101113', terang: [1.15, 0.85, 0.7],
  dasar(g, d) {
    for (const [x, y, r] of [[172, 92, 73], [354, 92, 73], [55, 112, 39], [462, 112, 39]]) { pusat(g, x, y, r, '#0a0b0c'); busur(g, x, y, r, 0, 360, '#3a3e43', 2); }
    for (let v = 20; v <= 260; v += 10) { const b = v % 20 === 0; garis(g, PUTIH, b ? 2 : 1, kutub(172, 92, b ? 61 : 64, sE(v)), kutub(172, 92, 69, sE(v))); if (b) tulis(g, String(v), ...kutub(172, 92, 50, sE(v)), 11, PUTIH); } tulis(g, 'km/h', 172, 136, 9, PUTIH);
    for (let v = 0; v <= 8; v += 0.25) { const b = Number.isInteger(v), a = 163 + 26.8 * v, m = v * 1000 >= d.merah; garis(g, m ? '#ff3b2b' : PUTIH, b ? 2 : 1, kutub(354, 92, b ? 61 : 65, a), kutub(354, 92, 69, a)); if (b) tulis(g, String(v), ...kutub(354, 92, 50, a), 12, m ? '#ff4a3c' : PUTIH); } tulis(g, '1/min', 354, 66, 8, PUTIH); tulis(g, 'x1000', 354, 74, 7, PUTIH);
    for (const [x, t] of [[55, 1], [462, 0]]) for (let k = 0; k <= 4; k++) { const a = 205 + 32.5 * k; garis(g, t && !k || !t && k === 4 ? '#ff3b2b' : !t && !k ? '#4a8cff' : PUTIH, 2.4, kutub(x, 112, 26, a), kutub(x, 112, 33, a)); } garisM(g, 251, 140, 11); tulis(g, 'M', 275, 140.5, 10, PUTIH, 'left', '700'); g.fillStyle = '#050606'; g.fillRect(145, 110, 54, 13);
  },
  jarum(g, d) {
    tulis(g, String(132657 + Math.floor((d.jalan || 0) / 1000)), 172, 117, 11, PUTIH, 'center', '600');
    for (const [x, y, a, r] of [[172, 92, sE(Math.max(12, Math.min(262, d.kmh))), 62], [354, 92, 163 + 26.8 * Math.min(8.3, d.rpm / 1000), 62]]) { jarumPanjang(g, x, y, a, -12, r, 2, 0.9); pusat(g, x, y, 7); }
    for (const [x, k] of [[55, d.ers], [462, Math.min(1, (d.suhu - 40) / 110)]]) { jarumPanjang(g, x, 112, 205 + 130 * k, -5, 27, 1.5, 0.8); pusat(g, x, 112, 5); }
    if (d.abs) tulis(g, 'ABS', 264, 30, 12, '#ffb02e');
  },
};
/** Skyline GT-R: panel perak, rpm 0 sampai 10 (0 sampai 3 dirapatkan seperti aslinya), kecepatan memakai skala Nismo 320 km/j, suhu air kiri, bensin kanan (isi ERS). */
const rG = (k) => (k < 3 ? 143 + 12.3 * k : 180 + 31 * (k - 3)), kG = (v) => 143 + 254 * v / 320, miring = (g, s, x, y, u, w = PUTIH) => { g.fillStyle = w; g.font = `italic 700 ${u}px "Saira Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const PANEL_GTR = [[2, 176], [0, 104], [11, 87], [78, 84], [103, 21], [124, 10], [140, 2], [196, -2], [209, 13], [306, 13], [314, -2], [372, 2], [388, 10], [409, 21], [434, 84], [501, 87], [512, 104], [510, 176]];
const GTR = {
  w: 512, h: 171, latar: '#08090a', terang: [1.5, 0.8, 0.45],
  dasar(g, d) {
    const W = g.createLinearGradient(0, 0, 0, 171); W.addColorStop(0, '#8f8b86'); W.addColorStop(0.5, '#a5a19b'); W.addColorStop(1, '#6d6a66'); g.save(); g.beginPath(); PANEL_GTR.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = W; g.fill(); g.clip();
    for (let x = 0; x < 512; x += 1.3) { const k = Math.sin(x * 12.9898) * 43758.5453; g.fillStyle = `rgba(${k % 2 > 0 ? '255,255,255' : '0,0,0'},${(Math.abs(k) % 1 * 0.1).toFixed(3)})`; g.fillRect(x, 0, 1.3, 171); } g.restore();
    for (const [x, y, r] of [[167, 76, 73], [345, 76, 73], [49, 109, 39], [463, 109, 39]]) { pusat(g, x, y, r, '#0b0c0e'); busur(g, x, y, r, 0, 360, '#34373b', 1.6); }
    for (let i = 0; i <= 50; i++) { const k = i / 5, b = i % 5 === 0, m = k * 1000 >= Math.min(8000, d.merah) - 1; if (k < 3 && !b) continue; garis(g, m ? '#ff4b26' : PUTIH, b ? 2.2 : 1.1, kutub(167, 76, b ? 61 : 65, rG(k)), kutub(167, 76, 70, rG(k))); if (b) miring(g, String(k), ...kutub(167, 76, 51, rG(k)), k < 3 ? 10 : 15); }
    miring(g, 'x1000 r/min', 167, 55, 8.5); for (let v = 0; v <= 320; v += 10) { const b = v % 20 === 0; garis(g, PUTIH, b ? 2.1 : 1, kutub(345, 76, b ? 62 : 66, kG(v)), kutub(345, 76, 70, kG(v))); if (v % 40 === 0) miring(g, String(v), ...kutub(345, 76, 48, kG(v)), 13.5); } miring(g, 'km/h', 345, 55, 8.5); kotak(g, 311, 122, 68, 14, 2, '#39413a');
    for (const a of [40, 5, -30]) garis(g, a === -30 ? '#ff4b26' : PUTIH, 2, kutub(40, 108, 34, a), kutub(40, 108, 41, a)); miring(g, 'H', 58, 84, 10); miring(g, 'C', 56, 139, 10); for (const a of [148, 170, 192, 215]) garis(g, PUTIH, 2, kutub(470, 111, 34, a), kutub(470, 111, 40, a)); miring(g, 'F', 452, 84, 10); miring(g, 'E', 453, 139, 10);
  },
  jarum(g, d) {
    tulis(g, String(41820 + Math.floor((d.jalan || 0) / 1000)).padStart(6, '0'), 345, 129.5, 12, '#c9d6b4', 'center', '600');
    for (const [x, a] of [[167, rG(Math.max(0, Math.min(10.1, d.rpm / 1000)))], [345, kG(Math.min(324, d.kmh))]]) { jarumPanjang(g, x, 76, a, -13, 64, 2.1, 1.1); pusat(g, x, 76, 7); }
    for (const [x, y, a] of [[40, 108, 40 - 70 * Math.max(0, Math.min(1, (d.suhu - 40) / 90))], [470, 111, 148 + 67 * d.ers]]) { jarumPanjang(g, x, y, a, -4, 37, 1.5, 0.9); pusat(g, x, y, 5); } if (d.abs || d.tc) miring(g, d.abs ? 'ABS' : 'SLIP', 256, 30, 12, '#8a2a00');
  },
};
/** Layar MFD 5,8 inci khas R34: tujuh baris alat ukur mesin. */
const MFD_BARIS = [['BOOST', 'kg/cm²'], ['THROTTLE', '%'], ['INJECTOR', '%'], ['OIL TEMP', '°C'], ['WATER TEMP', '°C'], ['IN TEMP', '°C'], ['EX TEMP', '°C']];
const GTR_MFD = {
  w: 512, h: 285, latar: '#0d0b0a', terang: [1.7, 0.95, 0.65], pelan: 70,
  dasar(g) { MFD_BARIS.forEach(([n], i) => { const y = 8 + i * 38.6; g.strokeStyle = '#d9d4cc'; g.lineWidth = 1.6; g.strokeRect(8, y, 496, 34); garis(g, '#d9d4cc', 1.4, [158, y], [158, y + 34]); garis(g, '#d9d4cc', 1.4, [372, y], [372, y + 34]); tulis(g, n, 18, y + 18, 20, '#efe9df', 'left', '600'); }); },
  jarum(g, d) {
    const beban = d.gas * Math.min(1, d.rpm / 7000), N = [d.turbo * 1.05 - 0.62 * (1 - d.gas), d.gas * 100, beban * 88 + 2, d.suhu + 7, d.suhu, 27 + 14 * beban, 380 + 470 * beban], T = [(N[0] + 0.7) / 2, N[1] / 100, N[2] / 100, N[3] / 150, N[4] / 130, N[5] / 80, N[6] / 1000];
    N.forEach((v, i) => { const y = 8 + i * 38.6, k = Math.max(0, Math.min(1, T[i])); g.fillStyle = k > 0.9 ? '#ff4b26' : '#3fd04a'; g.fillRect(162, y + 6, 206 * k, 22); if (!i) garis(g, '#efe9df', 1.2, [162 + 206 * 0.35, y + 3], [162 + 206 * 0.35, y + 31]); tulis(g, `${i ? Math.round(v) : (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',')}`, i ? 452 : 436, y + 18, 23, '#fff8ec', 'right', '600'); tulis(g, MFD_BARIS[i][1], 498, y + 19, i ? 15 : 14, '#cfc8bd', 'right', '400'); });
  },
};
/** Brio: gambar piringan asli dipakai sebagai alas karena memang tanpa jarum. */
const BRIO_KEC = { w: 510, h: 510, asli: true, skala: 0.62, terang: [1.5, 1.0, 0.8], jarum(g, d) { jarumPanjang(g, 255, 255, 154.5 + 230 * Math.min(185, d.kmh) / 180, 74, 226, 7, 3); } };
const BRIO_RPM = { w: 510, h: 510, asli: true, skala: 0.62, terang: [1.5, 1.0, 0.8], dasar(g) { kotak(g, 212, 360, 88, 76, 10, '#050607', PUTIH, 5); }, jarum(g, d) { jarumPanjang(g, 255, 255, 152 + 18 * Math.min(8.2, d.rpm / 1000), 40, 222, 7, 3); pusat(g, 255, 255, 40, '#101215'); tulis(g, huruf(d), 256, 401, 62, d.kedip ? '#ff4a3c' : PUTIH, 'center', '700'); } };

/* ---------- Layar tengah ---------- */
/** Jalan di depan mobil dilihat dari atas, arah mobil selalu ke atas. */
function jalanDepan(g, d, x, y, w, h, warna) {
  const P = d.rute; g.save(); g.beginPath(); g.roundRect(x, y, w, h, 8); g.clip(); g.fillStyle = '#11161c'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { garis(g, 'rgba(255,255,255,.06)', 1.5, [x + w * i / 6, y], [x + w * i / 6, y + h]); garis(g, 'rgba(255,255,255,.06)', 1.5, [x, y + h * i / 6], [x + w, y + h * i / 6]); }
  if (P?.length) { const k = h * 0.74 / 420, X0 = x + w / 2, Y0 = y + h * 0.78; g.lineJoin = g.lineCap = 'round'; for (const [l, c] of [[15, 'rgba(255,255,255,.2)'], [8, warna]]) { g.beginPath(); P.forEach(([u, v], i) => (i ? g.lineTo(X0 + u * k, Y0 - v * k) : g.moveTo(X0 + u * k, Y0 - v * k))); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }
    g.beginPath(); g.moveTo(X0, Y0 - 12); g.lineTo(X0 + 10, Y0 + 10); g.lineTo(X0, Y0 + 5); g.lineTo(X0 - 10, Y0 + 10); g.closePath(); g.fillStyle = '#fff'; g.fill(); } g.restore();
}
const pasRuang = (g, s, x, y, u, w, lebar, r = 'left', gaya = '600') => { do tulis(g, '', x, y, u, w, r, gaya); while (g.measureText(s).width > lebar && --u > 9); g.fillStyle = w; g.fillText(s, x, y); };
const M4_TENGAH = {
  w: 512, h: 213, latar: '#090d13', terang: [1.7, 0.95, 0.65], pelan: 220, dasar() {},
  jarum(g, d) {
    jalanDepan(g, d, 12, 12, 272, 189, '#2f8cff'); pasRuang(g, d.jalanKini || '', 300, 34, 21, PUTIH, 200); pasRuang(g, d.jalanLanjut || '', 300, 62, 15, REDUP, 200, 'left', '400');
    garis(g, 'rgba(255,255,255,.14)', 1.5, [300, 84], [500, 84]); tulis(g, d.sisa, 300, 112, 30, PUTIH, 'left', '600'); tulis(g, 'tersisa', 300, 138, 14, REDUP, 'left', '400'); tulis(g, d.jam, 500, 112, 30, PUTIH, 'right', '600'); tulis(g, '27 °C', 500, 138, 14, REDUP, 'right', '400'); for (let i = 0; i < 4; i++) kotak(g, 300 + i * 52, 162, 44, 36, 6, 'rgba(255,255,255,.08)'); ['NAV', 'FM', 'TEL', 'M'].forEach((t, i) => tulis(g, t, 322 + i * 52, 181, 14, i ? REDUP : PUTIH));
  },
};
const GR_TENGAH = {
  w: 512, h: 256, latar: '#07080c', terang: [1.7, 0.95, 0.65], pelan: 60,
  dasar(g) { g.fillStyle = '#16191f'; g.fillRect(0, 0, 512, 32); g.fillStyle = '#e2231a'; g.fillRect(0, 32, 512, 4); tulis(g, 'G METER', 18, 17, 20, PUTIH, 'left', '700'); for (const r of [36, 72]) busur(g, 134, 148, r, 0, 360, '#59626c', 2); garis(g, '#3a4149', 1.5, [56, 148], [212, 148]); garis(g, '#3a4149', 1.5, [134, 70], [134, 226]); tulis(g, '1', 142, 104, 12, REDUP, 'left', '400'); ['GAS', 'REM', 'ERS'].forEach((t, i) => tulis(g, t, 262, 70 + i * 54, 14, REDUP, 'left', '600')); },
  jarum(g, d) { pusat(g, 134 + Math.max(-76, Math.min(76, -d.latG * 48)), 148 + Math.max(-76, Math.min(76, d.longG * 48)), 9, '#ff2d22'); tulis(g, Math.hypot(d.latG, d.longG).toFixed(2).replace('.', ',') + ' G', 494, 17, 20, '#ffc62e', 'right', '700'); [[d.gas, '#e8eef6'], [d.rem, '#ff2d22'], [d.ers, '#2f9dff']].forEach(([k, w], i) => { g.fillStyle = '#20252b'; g.fillRect(262, 82 + i * 54, 222, 16); g.fillStyle = w; g.fillRect(262, 82 + i * 54, 222 * k, 16); }); },
};
const F296_TENGAH = {
  w: 512, h: 195, latar: '#0a0708', terang: [1.7, 0.95, 0.65], pelan: 240, dasar(g) { g.fillStyle = '#c3121c'; g.fillRect(0, 0, 512, 4); tulis(g, 'G', 486, 166, 18, REDUP, 'right', '600'); },
  jarum(g, d) { jalanDepan(g, d, 12, 16, 250, 167, '#ff3a2c'); pasRuang(g, d.jalanKini || '', 280, 36, 21, PUTIH, 216); pasRuang(g, d.jalanLanjut || '', 280, 62, 15, REDUP, 216, 'left', '400'); garis(g, 'rgba(255,255,255,.14)', 1.5, [280, 82], [496, 82]); tulis(g, d.sisa, 280, 112, 30, PUTIH, 'left', '600'); tulis(g, 'tersisa', 280, 138, 14, REDUP, 'left', '400'); tulis(g, Math.hypot(d.latG, d.longG).toFixed(1).replace('.', ','), 466, 160, 34, '#f4c400', 'right', '700'); },
};
/** Layar tegak 8,4 inci di konsol Huracán: peta jalan di atas, gaya G dan pedal di bawah. */
const HURACAN_TENGAH = {
  w: 404, h: 512, latar: '#070a07', terang: [1.7, 0.95, 0.65], pelan: 120,
  dasar(g) { g.fillStyle = '#121a0e'; g.fillRect(0, 0, 404, 34); g.fillStyle = '#9be02a'; g.fillRect(0, 34, 404, 3); for (const r of [34, 68]) busur(g, 92, 422, r, 0, 360, '#56604f', 1.8); garis(g, '#39422f', 1.4, [18, 422], [166, 422]); garis(g, '#39422f', 1.4, [92, 348], [92, 496]); ['GAS', 'REM', 'ERS'].forEach((t, i) => tulis(g, t, 190, 352 + i * 50, 15, REDUP, 'left', '600')); },
  jarum(g, d) {
    tulis(g, d.jam, 14, 18, 21, PUTIH, 'left', '600'); tulis(g, '27 °C', 390, 18, 17, REDUP, 'right', '400'); jalanDepan(g, d, 12, 48, 380, 220, '#9be02a'); pasRuang(g, d.jalanKini || '', 14, 292, 23, PUTIH, 268); pasRuang(g, d.jalanLanjut || '', 14, 319, 16, REDUP, 268, 'left', '400'); tulis(g, d.sisa, 390, 298, 26, PUTIH, 'right', '600');
    pusat(g, 92 + Math.max(-72, Math.min(72, -d.latG * 45)), 422 + Math.max(-72, Math.min(72, d.longG * 45)), 8, '#9be02a'); [[d.gas, '#e8eef6'], [d.rem, '#ff2d22'], [d.ers, '#f2c21a']].forEach(([k, w], i) => { g.fillStyle = '#1d221a'; g.fillRect(190, 364 + i * 50, 200, 14); g.fillStyle = w; g.fillRect(190, 364 + i * 50, 200 * k, 14); });
  },
};
const AMG_TENGAH = {
  w: 512, h: 213, latar: '#0b0a07', terang: [1.7, 0.95, 0.65], pelan: 60,
  dasar(g) { for (const r of [34, 68]) busur(g, 92, 104, r, 0, 360, '#5d5a4a', 1.8); garis(g, '#3c3a30', 1.4, [18, 104], [166, 104]); garis(g, '#3c3a30', 1.4, [92, 30], [92, 178]); tulis(g, 'GAYA G', 92, 197, 13, REDUP, 'center', '600'); ['GAS', 'REM', 'ERS'].forEach((t, i) => tulis(g, t, 190, 30 + i * 38, 13, REDUP, 'left', '600')); },
  jarum(g, d) {
    pusat(g, 92 + Math.max(-72, Math.min(72, -d.latG * 45)), 104 + Math.max(-72, Math.min(72, d.longG * 45)), 8, '#ffd21f'); [[d.gas, '#e8eef6'], [d.rem, '#ff2d22'], [d.ers, '#ffd21f']].forEach(([k, w], i) => { g.fillStyle = '#232118'; g.fillRect(232, 24 + i * 38, 262, 13); g.fillStyle = w; g.fillRect(232, 24 + i * 38, 262 * k, 13); });
    garis(g, 'rgba(255,255,255,.14)', 1.5, [190, 132], [496, 132]); pasRuang(g, d.jalanKini || '', 190, 154, 20, PUTIH, 214); pasRuang(g, d.jalanLanjut || '', 190, 182, 15, REDUP, 214, 'left', '400'); tulis(g, d.sisa, 496, 156, 24, PUTIH, 'right', '600'); tulis(g, d.jam, 496, 184, 15, REDUP, 'right', '400');
  },
};
const BRIO_TENGAH = {
  w: 512, h: 289, latar: '#08162e', terang: [1.6, 0.95, 0.65], pelan: 260, dasar(g) { g.fillStyle = '#04080f'; g.fillRect(0, 0, 512, 32); },
  jarum(g, d) { tulis(g, d.jam, 16, 17, 20, PUTIH, 'left', '600'); tulis(g, 'FM 100', 496, 17, 16, REDUP, 'right', '400'); jalanDepan(g, d, 12, 44, 488, 168, '#2f8cff'); pasRuang(g, d.jalanKini || '', 16, 236, 22, PUTIH, 340); pasRuang(g, d.jalanLanjut || '', 16, 265, 16, REDUP, 340, 'left', '400'); tulis(g, d.sisa, 496, 242, 26, PUTIH, 'right', '600'); tulis(g, 'tersisa', 496, 267, 14, REDUP, 'right', '400'); },
};
const LAYAR = {
  bmw_m4: { Layar_Meter: M4, Layar_Tengah: M4_TENGAH }, ferrari_296: { Layar_Meter: F296, Layar_Tengah: F296_TENGAH }, lamborghini_huracan: { Layar_Meter: HURACAN, Layar_Tengah: HURACAN_TENGAH }, mercedes_amg_gt: { Layar_Meter: AMG, Layar_Tengah: AMG_TENGAH }, toyota_gr86: { Layar_Meter: GR86, Layar_Tengah: GR_TENGAH }, bmw_m3_e30: { Kluster: E30 }, nissan_skyline_r34: { Klaster_GTR: GTR, MFD_Layar: GTR_MFD }, honda_brio_rs: { Meter_Kec: BRIO_KEC, Meter_Rpm: BRIO_RPM, Layar: BRIO_TENGAH },
};
export const namaLayar = (id, nama) => !!LAYAR[id]?.[nama];

/** Semua layar hidup satu mobil. bahan(m0) mengganti bahan bergambar mati dengan kanvas. */
export function buatLayarKabin(id) {
  const L = [], r = { rpm: 900, suhu: 90 }; let giliran = 0, malamLalu = -1, lalu = 0;
  return {
    bahan(m0) {
      const G = LAYAR[id][m0.name], S = G.skala || 1.5, c = document.createElement('canvas'); c.width = Math.round(G.w * S); c.height = Math.round(G.h * S);
      const g = c.getContext('2d', { willReadFrequently: true, alpha: false }), t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.MeshBasicMaterial({ map: t, side: m0.side }); L.push({ G, S, c, g, t, m, alas: G.asli ? (m0.emissiveMap || m0.map).image : null, dasar: null, lalu: -1e9 }); return m;
    },
    /** Satu layar tiap gambar supaya beban pindah tekstur merata. */
    gambar(s, info, malam) {
      if (!L.length) return; if (malam !== malamLalu) { malamLalu = malam; for (const l of L) l.m.color.setScalar(l.G.terang[malam > 0.8 ? 2 : malam > 0.5 ? 1 : 0]); }
      const kini = performance.now(), d = data(s, r, info); Object.assign(d, { latG: s.latG || 0, longG: s.longG || 0, jalanKini: info.jalanKini, jalanLanjut: info.jalanLanjut, jalan: s.totalProgress });
      for (let i = 0; i < L.length; i++) {
        const l = L[(giliran + i) % L.length], { G, S, g, c } = l; if (kini - l.lalu < (G.pelan || 30)) continue; l.lalu = kini; giliran = (giliran + i + 1) % L.length; if (G.pelan > 100) d.rute = info.rute?.();
        if (!l.dasar) { l.dasar = document.createElement('canvas'); l.dasar.width = c.width; l.dasar.height = c.height; const b = l.dasar.getContext('2d', { willReadFrequently: true, alpha: false }); b.scale(S, S); if (l.alas) b.drawImage(l.alas, 0, 0, G.w, G.h); else { b.fillStyle = G.latar; b.fillRect(0, 0, G.w, G.h); } G.dasar?.(b, d); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(l.dasar, 0, 0); g.setTransform(S, 0, 0, S, 0, 0); G.jarum(g, d); l.t.needsUpdate = true; break;
      }
    },
    dispose() { for (const l of L) { l.t.dispose(); l.m.dispose(); } },
  };
}

/* ---------- Spion ---------- */
export const CERMIN = /^(Cermin|Kaca_Spion)$/;
const TAN_X = Math.tan(41 * Math.PI / 180), TAN_Y = TAN_X * 0.37, PETAK = [512, 288];
let bahanCermin = null;
function siapkanCermin() {
  if (bahanCermin) return bahanCermin;
  const rt = new THREE.WebGLRenderTarget(832, 308, { type: THREE.HalfFloatType, samples: 2 }); rt.texture.generateMipmaps = false;
  const badan = new THREE.WebGLRenderTarget(PETAK[0] * 3, PETAK[1], { count: 2, samples: 4 }); for (const t of badan.textures) t.generateMipmaps = false;
  bahanCermin = new THREE.ShaderMaterial({
    uniforms: { tBelakang: { value: rt.texture }, tWarna: { value: badan.textures[0] }, tArah: { value: badan.textures[1] }, uMata: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2(TAN_X, TAN_Y) }, uBatas: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uSurya: { value: new THREE.Vector3(0, 1, 0) }, uTerang: { value: new THREE.Vector3() } },
    vertexShader: 'attribute vec3 aCermin; varying vec3 vP, vN; void main() { vP = position; vN = aCermin; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tBelakang, tWarna, tArah; uniform vec3 uMata, uSurya, uTerang; uniform vec2 uTan; uniform vec4 uBatas[3]; varying vec3 vP, vN;
      vec3 dunia(vec2 t) { return texture2D(tBelakang, clamp(t / uTan * 0.5 + 0.5, 0.002, 0.998)).rgb; }
      vec2 tan2(vec3 r) { return vec2(-r.x, r.y) / max(r.z, 0.05); }
      void main() {
        vec3 r = reflect(normalize(vP - uMata), normalize(vN)); vec2 t = tan2(r); vec3 w = dunia(t);
        int k = vP.x < -0.5 ? 0 : vP.x > 0.5 ? 2 : 1; vec4 b = uBatas[k]; vec2 q = clamp((t - b.xy) / (b.zw - b.xy), 0.002, 0.998); q.x = (q.x + float(k)) / 3.0;
        // Badan mobil sendiri: warnanya dipotret sekali, cahayanya dihitung dari langit dan aspal yang sedang terlihat di belakang
        vec4 c = texture2D(tWarna, q);
        if (c.a > 0.01) {
          vec4 a = texture2D(tArah, q) / c.a; vec3 n = normalize(a.xyz * 2.0 - 1.0), dasar = c.rgb / c.a; dasar *= dasar; float luar = k == 1 ? step(1.5, a.w * 2.0) * step(0.02, max(dasar.r, max(dasar.g, dasar.b))) : 1.0; dasar = max(dasar, vec3(0.022));
          vec3 langit = dunia(vec2(0.0, uTan.y * 0.9)), aspal = dunia(vec2(0.0, -uTan.y * 0.8)), cahaya = mix(aspal, langit, n.y * 0.5 + 0.5) * mix(0.42, 0.85, luar) + uTerang * max(0.0, dot(n, uSurya)) * luar;
          float f = (0.04 + 0.52 * pow(1.0 - clamp(-dot(r, n), 0.0, 1.0), 5.0)) * a.w * luar; w = mix(w, mix(dasar * cahaya, dunia(tan2(reflect(r, n))), f), c.a);
        }
        gl_FragColor = vec4(w * vec3(0.86, 0.9, 0.93), 1.0);
      }`,
  });
  bahanCermin.userData = { rt, badan, awet: true }; return bahanCermin;
}
/**
 * Arah tiap titik cermin (ruang badan mobil) supaya dari mata pengemudi cermin itu menghadap jalan di belakang, sedikit cembung.
 * Hasil tiap cermin: titik temu garis pantul di balik kaca (mata bayangan) dan batas pandangnya, dipakai memotret badan mobil sendiri.
 */
function setelCermin(g, mata) {
  const p = g.attributes.position, n = p.count, K = [[], [], []], N = new Float32Array(n * 3), v = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), kotak = new THREE.Box3(), hasil = [];
  for (let i = 0; i < n; i++) { const x = p.getX(i); K[x < -0.5 ? 0 : x > 0.5 ? 2 : 1].push(i); }
  K.forEach((I, k) => {
    if (!I.length) return; kotak.makeEmpty(); for (const i of I) kotak.expandByPoint(v.fromBufferAttribute(p, i)); kotak.getCenter(c);
    const keluar = (k === 1 ? new THREE.Vector3(0, -0.02, 1) : new THREE.Vector3(k ? 0.12 : -0.12, -0.035, 1)).normalize(), arah = keluar.clone().sub(v.copy(c).sub(mata).normalize()).normalize(), jari = k === 1 ? 1.5 : 1.1, B = [9, 9, -9, -9];
    for (const i of I) {
      v.fromBufferAttribute(p, i).sub(c); v.addScaledVector(arah, -v.dot(arah)).multiplyScalar(1 / jari).add(arah).normalize(); N.set([v.x, v.y, v.z], i * 3);
      q.fromBufferAttribute(p, i).sub(mata).normalize().reflect(v); const a = -q.x / Math.max(q.z, 0.05), b = q.y / Math.max(q.z, 0.05); B[0] = Math.min(B[0], a - 0.03); B[1] = Math.min(B[1], b - 0.03); B[2] = Math.max(B[2], a + 0.03); B[3] = Math.max(B[3], b + 0.03);
    }
    const maya = 1 / (1 / c.distanceTo(mata) + 2 / jari); hasil.push({ k, batas: B, maya, pusat: c.clone().addScaledVector(keluar, -maya) });
  });
  g.setAttribute('aCermin', new THREE.BufferAttribute(N, 3)); return hasil;
}
/** Spion satu mobil. meshes = cermin di badan; hanya dinyalakan di kamera kokpit, di kamera lain bahannya kembali ke krom. lewati = isi badan yang bukan bodi (tangan, kerucut lampu). */
export function buatSpion(meshes, mata, badan, lewati = []) {
  const bahan = siapkanCermin(), lihat = [], M = meshes.map((o) => { const g = o.geometry.clone(); lihat.push(...setelCermin(g, mata)); return { o, asli: o.material, geoAsli: o.geometry, g }; }); let nyala = false;
  return {
    ada: M.length > 0, mata, badan, lihat, lewati: [...meshes, ...lewati], dipotret: false,
    set nyala(v) { if (v === nyala) return; nyala = v; for (const q of M) { q.o.material = v ? bahan : q.asli; q.o.geometry = v ? q.g : q.geoAsli; } }, get nyala() { return nyala; },
    dispose() { for (const q of M) q.g.dispose(); },
  };
}

/* Potret badan mobil sendiri: gambar pertama akar warna + tutupan, gambar kedua arah permukaan + kilap. */
const bahanPotret = (polos) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, defines: polos ? { POLOS: 1 } : {}, uniforms: { uWarna: { value: new THREE.Color() }, uCat: { value: new THREE.Vector4() }, uKilap: { value: 0 }, uDalam: { value: 0 } },
  vertexShader: `out vec3 vA, vW, vS;
    #ifdef POLOS
    in vec3 color, aSifat;
    #else
    uniform vec3 uWarna; uniform float uKilap;
    #endif
    void main() {
      #ifdef POLOS
      vW = color; vS = aSifat;
      #else
      vW = uWarna; vS = vec3(0.5, 0.0, uKilap);
      #endif
      vA = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `in vec3 vA, vW, vS; uniform vec4 uCat; uniform float uDalam; layout(location = 0) out vec4 oW; layout(location = 1) out vec4 oA;
    void main() { float cat = step(1.5, vS.z) * uCat.a; vec3 w = mix(vW, uCat.rgb, cat); float kilap = vS.z > 1.5 ? 1.0 : clamp(vS.z, 0.0, 1.0); bool balik = !gl_FrontFacing;
      if (balik && uDalam > 0.5) w = vec3(0.012); oW = vec4(sqrt(w), 1.0); oA = vec4(normalize(balik ? -vA : vA) * 0.5 + 0.5, kilap); }`,
});
let potretPolos = null, potretBiasa = null; const adeganPotret = new THREE.Scene(), kamPotret = new THREE.Camera(), _balikBadan = new THREE.Matrix4();
adeganPotret.matrixWorldAutoUpdate = false;
function potretBadan(renderer, s) {
  const { badan } = bahanCermin.userData, batas = bahanCermin.uniforms.uBatas.value, isi = []; potretPolos ||= bahanPotret(true); potretBiasa ||= bahanPotret(false);
  s.badan.updateWorldMatrix(true, true); _balikBadan.copy(s.badan.matrixWorld).invert();
  const telusur = (o) => { if (s.lewati.includes(o)) return; for (const c of o.children) telusur(c); if (!o.isMesh || !o.geometry.attributes.normal || o.material.isShaderMaterial) return;
    const m = o.material, polos = !!(o.geometry.attributes.aSifat && m.userData.cat), q = new THREE.Mesh(o.geometry, polos ? potretPolos : potretBiasa); q.matrixWorld.multiplyMatrices(_balikBadan, o.matrixWorld); q.frustumCulled = false; q.userData.kaca = m.transparent;
    q.onBeforeRender = (_r, _s, _k, _g, b) => { const u = b.uniforms; if (polos) u.uCat.value.copy(m.userData.cat.uCat.value); else { u.uWarna.value.copy(m.color || u.uWarna.value.set(0x222222)); if (m.transparent) u.uWarna.value.setScalar(0.006); u.uKilap.value = m.transparent || (m.roughness ?? 1) < 0.3 ? 1 : 0; } b.uniformsNeedUpdate = true; }; isi.push(q); };
  telusur(s.badan); adeganPotret.clear(); adeganPotret.add(...isi);
  const rt0 = renderer.getRenderTarget(), b0 = renderer.autoClear, w0 = renderer.getClearColor(new THREE.Color()), a0 = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 0); badan.scissorTest = false; renderer.setRenderTarget(badan); renderer.clear(); renderer.autoClear = false;
  for (const { k, batas: B, maya, pusat } of s.lihat) {
    const d = maya + 0.035; kamPotret.matrixWorld.makeRotationY(Math.PI).setPosition(pusat); kamPotret.matrixWorldInverse.copy(kamPotret.matrixWorld).invert(); kamPotret.matrixAutoUpdate = kamPotret.matrixWorldAutoUpdate = false; kamPotret.projectionMatrix.makePerspective(B[0] * d, B[2] * d, B[3] * d, B[1] * d, d, 9); kamPotret.projectionMatrixInverse.copy(kamPotret.projectionMatrix).invert();
    for (const q of isi) q.visible = k !== 1 || !q.userData.kaca; potretPolos.uniforms.uDalam.value = potretBiasa.uniforms.uDalam.value = k === 1 ? 1 : 0; potretPolos.uniformsNeedUpdate = potretBiasa.uniformsNeedUpdate = true;
    badan.viewport.set(k * PETAK[0], 0, ...PETAK); badan.scissor.copy(badan.viewport); badan.scissorTest = true; renderer.setRenderTarget(badan); renderer.render(adeganPotret, kamPotret); batas[k].set(...B);
  }
  badan.scissorTest = false; badan.viewport.set(0, 0, PETAK[0] * 3, PETAK[1]); renderer.setRenderTarget(rt0); renderer.autoClear = b0; renderer.setClearColor(w0, a0); adeganPotret.clear(); s.dipotret = true;
}

const kamBelakang = new THREE.PerspectiveCamera(2 * Math.atan(TAN_Y) * 180 / Math.PI, TAN_X / TAN_Y, 0.3, 320), _q = new THREE.Quaternion(), _balik = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
/** Menggambar pemandangan belakang. badan = kelompok badan mobil pemain; sembunyi = benda yang tidak boleh ikut (mobil pemain sendiri); suasana = matahari saat ini. */
export function gambarSpion(renderer, scene, mobil, sembunyi, suasana) {
  const s = mobil.spion, B = siapkanCermin(), U = B.uniforms; U.uMata.value.copy(s.mata); mobil.badan.updateWorldMatrix(true, false); kamBelakang.position.set(0, 1.12, 0.9).applyMatrix4(mobil.badan.matrixWorld); mobil.badan.getWorldQuaternion(_q); kamBelakang.quaternion.copy(_q).multiply(_balik); kamBelakang.updateMatrixWorld();
  if (suasana) { const L = suasana.cahayaDir || suasana.sunDir; U.uSurya.value.copy(L).applyQuaternion(_q.invert()).normalize(); U.uTerang.value.setFromColor(suasana.sunColor).multiplyScalar(suasana.sunIntensity / Math.PI); }
  const rt0 = renderer.getRenderTarget(), b0 = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; if (!s.dipotret) potretBadan(renderer, s); for (const o of sembunyi) o.visible = false;
  renderer.setRenderTarget(B.userData.rt); renderer.clear(); renderer.render(scene, kamBelakang); renderer.setRenderTarget(rt0); for (const o of sembunyi) o.visible = true; renderer.shadowMap.autoUpdate = b0;
}
