/**
 * Speedometer tiap merek, meniru layar mobil jalan rayanya: BMW M4 (G82), Ferrari 296 GTB, Lamborghini Huracán EVO, Mercedes-AMG GT.
 * Satu lukisan dipakai dua kali: layar penuh di dasbor kokpit, dan bagian tengahnya (dial) di pojok layar untuk kamera luar.
 * Bidang gambar 1024 x 420. Bagian diam dilukis sekali lalu disimpan; hanya jarum, angka, dan batang yang dilukis ulang.
 * Putaran mesin, gigi, laju, waktu, jarak, ERS, ABS, TC, gas, dan rem adalah data asli. Suhu mesin hanya perkiraan dari putaran mesin.
 */
const T = Math.PI / 180, PUTIH = '#f4f6f8', REDUP = '#98a2ab', MERAH = '#ff3324';
export const LEBAR = 1024, TINGGI = 420;

export const tulis = (g, s, x, y, u, w = PUTIH, r = 'center', gaya = '600') => { g.font = `${gaya} ${u}px Bahnschrift, "Segoe UI", sans-serif`; g.textAlign = r; g.textBaseline = 'middle'; g.fillStyle = w; g.fillText(s, x, y); };
export const garis = (g, w, l, ...p) => { g.strokeStyle = w; g.lineWidth = l; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
export const busur = (g, x, y, r, a, b, w, l) => { g.strokeStyle = w; g.lineWidth = l; g.beginPath(); g.arc(x, y, r, a * T, b * T); g.stroke(); };
export const kutub = (x, y, r, a) => [x + Math.cos(a * T) * r, y + Math.sin(a * T) * r];
export const kotak = (g, x, y, w, h, r, isi, tepi, l = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (isi) { g.fillStyle = isi; g.fill(); } if (tepi) { g.strokeStyle = tepi; g.lineWidth = l; g.stroke(); } };
const batang = (g, x, y, w, h, k, warna, latar = 'rgba(255,255,255,.14)') => { g.fillStyle = latar; g.fillRect(x, y, w, h); g.fillStyle = warna; g.fillRect(x, y, w * Math.max(0, Math.min(1, k)), h); };
export const huruf = (d) => (d.gigi < 0 ? 'R' : String(d.gigi));
/** Tiga garis miring M (biru muda, biru tua, merah) atau garis AMG. */
export const garisM = (g, x, y, h, warna = ['#59b8ea', '#1c4fa0', '#e4252f']) => { warna.forEach((w, i) => { g.fillStyle = w; g.beginPath(); const a = x + i * h * 0.36; g.moveTo(a, y + h / 2); g.lineTo(a + h * 0.3, y - h / 2); g.lineTo(a + h * 0.62, y - h / 2); g.lineTo(a + h * 0.32, y + h / 2); g.fill(); }); };
/** Titik di sepanjang garis patah menurut jarak 0..1. */
function telusur(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const S = L[L.length - 1]; return (t) => { const d = Math.max(0, Math.min(1, t)) * S; let i = 1; while (i < P.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / (L[i] - L[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; }; }

/* ---------- BMW M4: dua pita putaran mesin berbentuk kurung, gigi dan laju di tengah ---------- */
const pitaKiri = telusur([[322, 372], [262, 262], [250, 210], [262, 158], [322, 48]]), X = (p, cermin) => (cermin ? [1024 - p[0], p[1]] : p);
function pitaBmw(g, a, b, warna, tebal) { for (const c of [false, true]) { g.beginPath(); for (let i = 0; i <= 24; i++) { const p = X(pitaKiri(a + (b - a) * i / 24), c); i ? g.lineTo(...p) : g.moveTo(...p); } g.strokeStyle = warna; g.lineWidth = tebal; g.stroke(); } }
const bmw = {
  maks: 8000, hud: [512, 214, 284],
  panel(g) {
    for (const c of [false, true]) { g.beginPath(); [[60, 90], [120, 52], [285, 52], [225, 160], [213, 210], [225, 262], [262, 330], [96, 330], [60, 290]].forEach((p, i) => { const q = X(p, c); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fillStyle = '#15181c'; g.fill(); }
  },
  inti(g, d) {
    pitaBmw(g, 0, 1, '#2a2f35', 24); pitaBmw(g, d.merah / 8000 - 0.10, d.merah / 8000 - 0.03, '#d7a41e', 24); pitaBmw(g, d.merah / 8000 - 0.03, 1, '#c3202a', 24);
    for (let k = 0; k <= 8; k++) for (const c of [false, true]) { const p = pitaKiri(k / 8), q = X([p[0] + (k % 2 ? 16 : 24), p[1]], c); garis(g, '#dfe5ea', k % 2 ? 2 : 3, X([p[0] - 12, p[1]], c), X([p[0] + 12, p[1]], c)); if (k % 2 === 0) tulis(g, String(k), q[0] + (c ? -14 : 14), q[1] + (k === 0 ? -8 : k === 8 ? 8 : 0), 27); }
    garisM(g, 452, 76, 30); tulis(g, 'M4', 503, 77, 34, PUTIH, 'left', 'italic 700'); garis(g, 'rgba(255,255,255,.5)', 2, [400, 240], [624, 240]);
  },
  jarum(g, d) {
    const k = Math.min(1, d.rpm / 8000); pitaBmw(g, 0.004, Math.max(0.01, k), d.kedip ? '#ff3a2a' : k > d.merah / 8000 - 0.03 ? '#ff4630' : k > d.merah / 8000 - 0.10 ? '#ffc62e' : '#eef3f7', 13);
    tulis(g, (d.manual ? 'M' : 'S') + huruf(d), 512, 168, 104, d.kedip ? '#ff5a42' : PUTIH); tulis(g, String(d.kmh), 512, 300, 98); tulis(g, 'km/h', 512, 366, 24, REDUP);
  },
  sisi(g, d) {
    tulis(g, 'ERS', 100, 128, 22, REDUP, 'left'); tulis(g, `${Math.round(d.ers * 100)}%`, 100, 166, 40, PUTIH, 'left'); batang(g, 100, 196, 96, 8, d.ers, '#59b8ea'); tulis(g, 'SISA', 100, 250, 20, REDUP, 'left'); tulis(g, d.sisa, 100, 282, 30, PUTIH, 'left');
    tulis(g, 'WAKTU', 924, 128, 22, REDUP, 'right'); tulis(g, d.waktu, 924, 166, 38, PUTIH, 'right'); tulis(g, 'ABS', 924, 236, 26, d.abs ? '#ffc62e' : '#4b545c', 'right'); tulis(g, 'DSC', 860, 236, 26, d.tc ? '#ffc62e' : '#4b545c', 'right'); tulis(g, `${d.suhu} °C`, 924, 286, 28, PUTIH, 'right');
    tulis(g, d.jam, 180, 392, 24, PUTIH); tulis(g, 'TRACK', 512, 402, 22, '#ff4630');
  },
};

/* ---------- Ferrari 296: dial bulat 0-10, kotak laju dan gigi menumpang di kanan bawah pusat ---------- */
const fA = (k) => 92 + 22 * k;
const ferrari = {
  maks: 10000, hud: [512, 210, 206],
  panel(g) {
    g.fillStyle = '#0d1014'; g.fillRect(0, 0, 1024, 420);
    g.beginPath(); g.moveTo(90, 96); g.lineTo(330, 60); g.lineTo(330, 332); g.lineTo(60, 332); g.closePath(); g.fillStyle = '#12352f'; g.fill(); g.beginPath(); g.moveTo(694, 60); g.lineTo(934, 96); g.lineTo(964, 332); g.lineTo(694, 332); g.closePath(); g.fillStyle = '#191c21'; g.fill();
    garis(g, '#5fd046', 4, [200, 62], [342, 40]); tulis(g, 'HYBRID', 262, 34, 22, '#7be05c'); garis(g, '#e8262a', 4, [682, 40], [824, 62]); tulis(g, 'RACE', 764, 34, 22, '#ff4038'); garis(g, '#e8262a', 5, [690, 334], [760, 350], [950, 350]);
  },
  inti(g, d) {
    const gr = g.createRadialGradient(512, 210, 30, 512, 210, 190); gr.addColorStop(0, '#050607'); gr.addColorStop(0.8, '#14171b'); gr.addColorStop(1, '#0a0c0e'); g.fillStyle = gr; g.beginPath(); g.arc(512, 210, 186, 0, 7); g.fill();
    busur(g, 512, 210, 186, 0, 360, '#aeb6bd', 4); busur(g, 512, 210, 172, 0, 360, '#3b4249', 2); busur(g, 512, 210, 72, 90, 300, '#59616a', 2); busur(g, 512, 210, 163, fA(d.merah / 1000), fA(10), '#e8262a', 12);
    for (let r = 0; r <= 10; r += 0.2) { const b = Math.abs(r - Math.round(r)) < 0.01, m = r >= d.merah / 1000 - 0.05; garis(g, m ? '#ff4a3c' : b ? PUTIH : '#7f8890', b ? 4 : 2, kutub(512, 210, b ? 148 : 157, fA(r)), kutub(512, 210, 168, fA(r))); }
    for (let k = 1; k <= 10; k++) tulis(g, String(k), ...kutub(512, 210, 121, fA(k)), 37, k >= 9 ? '#ff4a3c' : PUTIH, 'center', '700');
  },
  jarum(g, d) {
    const a = fA(d.rpm / 1000); g.save(); g.shadowColor = 'rgba(255,40,20,.9)'; g.shadowBlur = 12; garis(g, d.kedip ? '#ffd23c' : '#ff2a1c', 7, kutub(512, 210, 8, a), kutub(512, 210, 166, a)); g.restore();
    kotak(g, 514, 152, 166, 66, 4, '#0b0d10', d.kedip ? '#ff4a3c' : '#c3cad0', 2.5); tulis(g, String(d.kmh), 634, 187, 56, PUTIH, 'right', '700'); tulis(g, 'km/h', 674, 197, 17, REDUP, 'right');
    kotak(g, 514, 221, 104, 100, 4, d.kedip ? '#b8161a' : '#0b0d10', '#c3cad0', 2.5); tulis(g, huruf(d), 566, 263, 74, PUTIH, 'center', '700'); tulis(g, d.manual ? 'MANUAL' : 'AUTO', 566, 307, 17, '#ffd23c');
  },
  sisi(g, d) {
    tulis(g, 'WAKTU', 118, 130, 21, '#8fc4b4', 'left'); tulis(g, d.waktu, 118, 166, 42, PUTIH, 'left'); tulis(g, 'SISA', 118, 226, 21, '#8fc4b4', 'left'); tulis(g, d.sisa, 118, 260, 36, PUTIH, 'left');
    tulis(g, 'BATERAI', 724, 130, 21, REDUP, 'left'); tulis(g, `${Math.round(d.ers * 100)}%`, 906, 130, 30, PUTIH, 'right'); batang(g, 724, 152, 184, 12, d.ers, '#6fdc4e'); tulis(g, 'ABS', 724, 206, 26, d.abs ? '#ffc62e' : '#4b545c', 'left'); tulis(g, 'ASR', 782, 206, 26, d.tc ? '#ffc62e' : '#4b545c', 'left'); tulis(g, 'eMotor', 928, 206, 22, d.dorong ? '#6fdc4e' : '#4b545c', 'right'); tulis(g, 'AIR', 724, 266, 21, REDUP, 'left'); tulis(g, `${d.suhu} °C`, 908, 266, 32, PUTIH, 'right');
    batang(g, 70, 366, 190, 10, d.gas, '#ff9a2e'); tulis(g, 'GAS', 70, 392, 18, REDUP, 'left'); batang(g, 290, 366, 100, 10, d.rem, '#ff4038'); tulis(g, 'REM', 290, 392, 18, REDUP, 'left'); tulis(g, d.jam, 700, 386, 26);
  },
};

/* ---------- Lamborghini Huracán: dial miring dengan gigi besar, laju keluar dari lingkaran ---------- */
const lA = (k) => 90 + 27 * k, lx = 506, ly = 216, busurAir = telusur([[252, 92], [232, 130], [214, 190], [204, 300]]), busurBensin = telusur([[762, 92], [788, 130], [814, 190], [842, 300]]);
const jalur = (g, f, a, b, w, l) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const p = f(a + (b - a) * i / 14); i ? g.lineTo(...p) : g.moveTo(...p); } g.strokeStyle = w; g.lineWidth = l; g.stroke(); };
const lambo = {
  maks: 10000, hud: [534, 216, 224],
  panel(g) {
    garis(g, '#2e62ff', 5, [262, 62], [288, 124], [250, 250], [176, 356]); garis(g, '#2e62ff', 5, [752, 62], [728, 124], [778, 270], [866, 356]); jalur(g, busurAir, 0, 1, '#dfe4ea', 13); jalur(g, busurAir, 0, 0.3, '#d8232b', 13); jalur(g, busurBensin, 0, 1, '#dfe4ea', 13); jalur(g, busurBensin, 0.82, 1, '#d8232b', 13);
    tulis(g, '130', 216, 92, 25, '#ff4038', 'right', 'italic 700'); tulis(g, '90', 192, 178, 25, PUTIH, 'right', 'italic 700'); tulis(g, '50', 176, 300, 25, PUTIH, 'right', 'italic 700'); tulis(g, 'AIR °C', 150, 130, 18, REDUP, 'center', 'italic 600');
    tulis(g, '100', 790, 84, 25, PUTIH, 'left', 'italic 700'); tulis(g, '50%', 826, 160, 25, PUTIH, 'left', 'italic 700'); tulis(g, '0', 866, 302, 25, '#ff4038', 'left', 'italic 700'); tulis(g, 'ERS', 850, 120, 20, REDUP, 'left', 'italic 600');
  },
  inti(g, d) {
    const gr = g.createRadialGradient(lx, ly, 20, lx, ly, 196); gr.addColorStop(0, 'rgba(8,10,16,.95)'); gr.addColorStop(1, 'rgba(18,16,24,.9)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 192, 0, 7); g.fill();
    busur(g, lx, ly, 190, 88, 275, '#e6d9e6', 7); busur(g, lx, ly, 190, 283, 360, '#cdb7c4', 7); busur(g, lx, ly, 179, 88, 360, '#5b5563', 2); busur(g, lx, ly, 178, 60, 88, '#2e62ff', 6); busur(g, lx, ly, 168, lA(d.merah / 1000), 360, '#e8262a', 13);
    for (let r = 0; r <= 10; r += 0.25) { const b = Number.isInteger(r), m = r >= d.merah / 1000 - 0.05; garis(g, m ? '#ff4a3c' : b ? PUTIH : '#968f9c', b ? 4 : 2, kutub(lx, ly, b ? 158 : 167, lA(r)), kutub(lx, ly, 177, lA(r))); }
    for (let k = 0; k <= 10; k++) tulis(g, String(k), ...kutub(lx, ly, 133, lA(k)), 36, k >= 9 ? '#ff4038' : PUTIH, 'center', 'italic 700');
    tulis(g, 'RPM x 1000', lx - 4, ly - 72, 16, REDUP, 'center', 'italic 600'); tulis(g, 'CORSA', lx + 74, ly + 184, 27, PUTIH, 'center', 'italic 700');
  },
  jarum(g, d) {
    const a = lA(d.rpm / 1000); g.save(); g.shadowColor = 'rgba(255,50,30,.9)'; g.shadowBlur = 10; garis(g, d.kedip ? '#ffd23c' : '#ff3526', 7, kutub(lx, ly, 104, a), kutub(lx, ly, 180, a)); g.restore();
    tulis(g, huruf(d), lx - 14, ly + 2, 124, d.kedip ? '#ff5a42' : PUTIH, 'center', 'italic 600'); tulis(g, d.manual ? 'M' : 'A', lx + 50, ly - 28, 32, '#c9b8c6', 'center', 'italic 700');
    const s = String(d.kmh).padStart(3, '0'); g.save(); g.shadowColor = '#000'; g.shadowBlur = 14; tulis(g, s, lx + 128, ly + 82, 74, PUTIH, 'center', 'italic 700'); g.restore(); tulis(g, 'km/h', lx + 190, ly + 126, 23, REDUP, 'center', 'italic 600');
  },
  sisi(g, d) {
    const a = busurAir(1 - (d.suhu - 50) / 80), b = busurBensin(1 - d.ers); garis(g, '#ff3526', 6, [a[0] - 14, a[1]], [a[0] + 20, a[1]]); garis(g, '#ff3526', 6, [b[0] - 20, b[1]], [b[0] + 14, b[1]]);
    tulis(g, d.jam, 984, 212, 28, PUTIH, 'right', 'italic 700'); tulis(g, d.waktu, 984, 252, 28, PUTIH, 'right', 'italic 700'); tulis(g, d.sisa, 984, 292, 28, PUTIH, 'right', 'italic 700'); tulis(g, 'ABS', 62, 208, 24, d.abs ? '#ffc62e' : '#4b545c', 'left', 'italic 700'); tulis(g, 'ESC', 62, 246, 24, d.tc ? '#ffc62e' : '#4b545c', 'left', 'italic 700');
    batang(g, 44, 290, 88, 9, d.gas, '#6fdc4e'); batang(g, 44, 308, 88, 9, d.rem, '#ff4038');
  },
};

/* ---------- Mercedes-AMG GT: dial lengkung bergaris kuning, laju miring di tengah, batang tekanan turbo ---------- */
const aA = (k) => 164 + 26.5 * k, ax = 503, ay = 210;
const ruji = (g, x, y, r0, r1) => { for (let i = 0; i < 120; i++) garis(g, i % 5 ? 'rgba(170,190,215,.07)' : 'rgba(170,190,215,.16)', 2, kutub(x, y, r0, 164 + i * 1.78), kutub(x, y, r1, 164 + i * 1.78)); };
const amg = {
  maks: 8000, hud: [503, 214, 206],
  panel(g) {
    const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, '#15131f'); gr.addColorStop(0.55, '#101722'); gr.addColorStop(0.8, '#1a4152'); gr.addColorStop(1, '#0a1016'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 420);
    g.strokeStyle = '#f0c419'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 326); g.quadraticCurveTo(230, 350, 262, 334); g.quadraticCurveTo(290, 306, 320, 306); g.lineTo(690, 306); g.quadraticCurveTo(720, 306, 746, 334); g.quadraticCurveTo(780, 350, 950, 326); g.stroke();
    tulis(g, 'BOOST', 172, 92, 24, PUTIH, 'center', 'italic 600'); tulis(g, 'OLI', 58, 172, 20, REDUP, 'left', 'italic 600'); tulis(g, 'ERS', 58, 212, 20, REDUP, 'left', 'italic 600'); g.fillStyle = '#0c1218'; g.fillRect(320, 309, 370, 111);
    garisM(g, 400, 344, 34, ['#aeb8c0', '#aeb8c0', '#aeb8c0', '#aeb8c0']); tulis(g, 'AMG', 474, 345, 46, '#dfe5ea', 'left', 'italic 800');
  },
  inti(g, d) {
    const gr = g.createRadialGradient(ax, ay + 60, 10, ax, ay, 186); gr.addColorStop(0, '#24586c'); gr.addColorStop(0.5, '#0d1a24'); gr.addColorStop(1, '#07090d'); g.fillStyle = gr; g.beginPath(); g.arc(ax, ay, 184, 152 * T, 388 * T); g.fill(); ruji(g, ax, ay, 66, 168);
    busur(g, ax, ay, 190, 152, 388, '#f0c419', 3); busur(g, ax, ay, 181, 152, 388, '#b9c7d2', 9); busur(g, ax, ay, 163, aA(d.merah / 1000), aA(8), '#e8262a', 11);
    for (let r = 0; r <= 8; r += 0.2) { const b = Math.abs(r - Math.round(r)) < 0.01, m = r >= d.merah / 1000 - 0.05; garis(g, m ? '#ff4a3c' : b ? PUTIH : '#a9b4bd', b ? 4 : 2, kutub(ax, ay, b ? 151 : 160, aA(r)), kutub(ax, ay, 170, aA(r))); }
    for (let k = 0; k <= 8; k++) tulis(g, String(k), ...kutub(ax, ay, 126, aA(k)), 37, k * 1000 >= d.merah ? '#ff4a3c' : PUTIH, 'center', 'italic 600');
  },
  jarum(g, d) {
    const a = aA(d.rpm / 1000); g.save(); g.shadowColor = 'rgba(255,40,20,.9)'; g.shadowBlur = 12; garis(g, d.kedip ? '#ffd23c' : '#ff2f22', 7, kutub(ax, ay, 76, a), kutub(ax, ay, 170, a)); g.restore();
    tulis(g, 'km/h', ax, ay - 32, 23, '#cfd8df', 'center', 'italic 600'); tulis(g, String(d.kmh), ax - 3, ay + 20, 84, PUTIH, 'center', 'italic 600');
    kotak(g, ax - 34, ay + 66, 68, 46, 6, d.kedip ? '#c3202a' : '#0a0e12', '#f0c419', 3); tulis(g, (d.manual ? 'M' : 'D') + huruf(d), ax, ay + 91, 34, PUTIH, 'center', '700');
  },
  sisi(g, d) {
    batang(g, 58, 112, 228, 14, d.turbo, d.turbo > 0.9 ? '#ff4038' : '#8fa8ff', '#233050'); batang(g, 104, 166, 118, 12, (d.suhu + 8 - 50) / 80, '#c7cdfa', '#233050'); tulis(g, `${d.suhu + 8} °C`, 264, 172, 24, PUTIH, 'center', 'italic 600'); batang(g, 104, 206, 118, 12, d.ers, '#ffb02e', '#233050'); tulis(g, `${Math.round(d.ers * 100)}%`, 262, 212, 24, PUTIH, 'center', 'italic 600');
    tulis(g, d.jam, 850, 44, 26); tulis(g, 'WAKTU', 736, 116, 20, REDUP, 'left', 'italic 600'); tulis(g, d.waktu, 950, 116, 34, PUTIH, 'right', 'italic 600'); tulis(g, 'SISA', 736, 162, 20, REDUP, 'left', 'italic 600'); tulis(g, d.sisa, 950, 162, 32, PUTIH, 'right', 'italic 600');
    tulis(g, 'ABS', 760, 216, 24, d.abs ? '#ffc62e' : '#55606a', 'left', 'italic 600'); tulis(g, 'ESP', 840, 216, 24, d.tc ? '#ffc62e' : '#55606a', 'left', 'italic 600'); kotak(g, 812, 256, 60, 38, 4, null, '#ff8a1e', 3); tulis(g, 'R', 842, 276, 27); ['P', 'R', 'N', 'D'].forEach((h, i) => { const n = d.gigi < 0 ? h === 'R' : h === 'D'; if (n) kotak(g, 730 + i * 46, 339, 36, 38, 5, null, PUTIH, 3); tulis(g, h, 748 + i * 46, 359, 28, n ? PUTIH : '#7c8790'); });
  },
};

const GAYA = { bmw_m4_gt3: bmw, ferrari_296_gt3: ferrari, lamborghini_huracan_gt3: lambo, mercedes_amg_gt3: amg };

function kanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/** Data layar dari keadaan fisika mobil. */
export function data(s, r, info) {
  const merah = s.spec.physics.redlineRpm; r.rpm += (s.rpm - r.rpm) * 0.55; r.suhu += (88 + 14 * Math.min(1, s.rpm / merah) - r.suhu) * 0.004; const kini = new Date();
  return { rpm: r.rpm, merah, gigi: s.gear, kmh: Math.round(Math.abs(s.speed) * 3.6), ers: s.ers, dorong: s.boost, abs: s.abs > 0.05, tc: s.tc > 0.05 && s.speed > 1, gas: s.throttle, rem: s.brake, turbo: s.throttle * Math.min(1, Math.max(0, s.rpm - 1500) / 2600), suhu: Math.round(r.suhu),
    kedip: s.rpm > merah * 0.965 && ((performance.now() / 60) | 0) % 2 === 0, manual: !!info.manual, waktu: info.waktu || '0:00.0', sisa: info.sisa || '', jam: `${String(kini.getHours()).padStart(2, '0')}:${String(kini.getMinutes()).padStart(2, '0')}` };
}

/** Layar penuh untuk dasbor kokpit. */
export function buatSpidoDasbor(id) {
  // Kanvas sengaja diolah di prosesor (willReadFrequently): memindahkan kanvas GPU menjadi tekstur menahan gambar 15 ms lebih
  const S = 0.8, w = Math.round(LEBAR * S), h = Math.round(TINGGI * S), G = GAYA[id], c = kanvas(w, h), g = c.getContext('2d', { willReadFrequently: true, alpha: false }), r = { rpm: 900, suhu: 90 }; let dasar = null, lalu = 0;
  return { kanvas: c, gambar(s, info) {
    const kini = performance.now(); if (kini - lalu < 38) return false; lalu = kini; const d = data(s, r, info);
    if (!dasar) { dasar = kanvas(w, h); const b = dasar.getContext('2d', { willReadFrequently: true, alpha: false }); b.scale(S, S); b.fillStyle = '#050608'; b.fillRect(0, 0, LEBAR, TINGGI); G.panel(b, d); G.inti(b, d); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dasar, 0, 0); g.setTransform(S, 0, 0, S, 0, 0); G.sisi(g, d); G.jarum(g, d); return true;
  } };
}

/** Lebar penuh putaran mesin di dial balap: garis merah dibulatkan ke atas ke ribuan berikutnya. */
const penuh = (d) => Math.ceil((d.merah + 400) / 1000);
/**
 * Speedometer pojok layar, bidang 190 x 170. Gaya "balap": busur tipis, satu ruas tiap 1000 putaran dengan kait kecil di ujungnya, jarum pendek yang memudar
 * ke tengah, gigi di lingkaran, dan laju besar miring di bukaan kanan bawah. Gaya "merek" memakai lukisan layar mobilnya bila ada.
 */
const DX = 106, DY = 80, DR = 72, W0 = 2.094, W1 = 6.283, MERAH_BALAP = '#ff2d5f', TIPIS = 'rgba(226,231,236,.82)';
const miring = (g, s, x, y, u, w, r = 'center') => tulis(g, s, x, y, u, w, r, 'italic 700');
const dialBalap = {
  inti(g, d) {
    const n = penuh(d), w = (q) => W0 + (W1 - W0) * q / n, celah = 0.021, m = d.merah / 1000; g.lineCap = 'butt';
    const b = (p, q, c) => { if (q - p < 0.004) return; g.beginPath(); g.arc(DX, DY, DR, p, q); g.strokeStyle = c; g.lineWidth = 2.4; g.stroke(); };
    const kait = (q, c) => garis(g, c, 1.7, [DX + Math.cos(q) * (DR + 1.2), DY + Math.sin(q) * (DR + 1.2)], [DX + Math.cos(q) * (DR - 4.6), DY + Math.sin(q) * (DR - 4.6)]);
    for (let i = 0; i < n; i++) { const p = w(i) + celah, q = w(i + 1) - celah, k = Math.min(q, Math.max(p, w(m))); b(p, k, TIPIS); b(k, q, MERAH_BALAP); kait(q, i + 1 > m ? MERAH_BALAP : TIPIS); } kait(w(0), TIPIS);
    for (let i = 0; i <= n; i++) { const q = w(i) - (i === n ? 0.09 : i ? 0.03 : -0.06); tulis(g, String(i), DX + Math.cos(q) * (DR - 12.5), DY + Math.sin(q) * (DR - 12.5), 10.5, i > m ? MERAH_BALAP : 'rgba(226,231,236,.9)', 'center', '400'); }
    miring(g, 'km/j', DX + 69, DY + 15, 13.5, 'rgba(226,231,236,.86)', 'right');
  },
  jarum(g, d) {
    const n = penuh(d), panas = d.rpm > d.merah * 0.94, q = W0 + (W1 - W0) * Math.min(1, d.rpm / 1000 / n), c = Math.cos(q), s = Math.sin(q), t = (r, l) => [DX + c * r - s * l, DY + s * r + c * l];
    const gr = g.createLinearGradient(...t(DR * 0.56, 0), ...t(DR * 0.97, 0)); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,.85)'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.beginPath(); for (const p of [t(DR * 0.56, -1.1), t(DR * 0.99, -1.7), t(DR * 0.99, 1.7), t(DR * 0.56, 1.1)]) g.lineTo(...p); g.fill();
    // Kotak gigi oranye-amber bergaya A_VUepzxwGA
    kotak(g, DX - 17.5, DY - 17.5, 35, 35, 6, panas ? (d.kedip ? '#fff' : MERAH_BALAP) : '#f58c1b', panas ? '#fff' : 'rgba(255,255,255,.28)', 1.5);
    miring(g, huruf(d), DX - 0.5, DY + 1.5, 24, panas && d.kedip ? '#15120a' : '#140e07'); if (d.manual) miring(g, 'M', DX + 26, DY + 1, 11, TIPIS);
    miring(g, String(d.kmh), DX + 69, DY + 49, 60, '#fff', 'right');
  },
};
export class DialLayar {
  constructor(c) { this.g = c.getContext('2d'); this.w = c.width; this.h = c.height; this.S = c.width / 190; this.r = { rpm: 900, suhu: 90 }; this.kunci = ''; }
  gambar(s, info) {
    const d = data(s, this.r, info), M = info.gaya === 'merek' && GAYA[s.spec.dial || s.spec.id], G = M || dialBalap, S = this.S, g = this.g;
    const pasang = (q) => { if (M) { const [cx, cy, h] = M.hud, k = 84 * S / h; q.setTransform(k, 0, 0, k, DX * S - cx * k, (DY - 3) * S - cy * k); } else q.setTransform(S, 0, 0, S, 0, 0); };
    const kunci = `${s.spec.id}|${info.gaya}`; if (this.kunci !== kunci) {
      this.kunci = kunci; this.dasar = kanvas(this.w, this.h); const b = this.dasar.getContext('2d'), p = M ? 0.82 : 0.4; b.setTransform(S, 0, 0, S, 0, 0); const gr = b.createRadialGradient(DX, DY, 20, DX, DY, 84); gr.addColorStop(0, `rgba(8,11,15,${p})`); gr.addColorStop(0.8, `rgba(8,11,15,${p * 0.7})`); gr.addColorStop(1, 'rgba(8,11,15,0)'); b.fillStyle = gr; b.fillRect(0, 0, 190, 170);
      // Batang gas, rem, dan ERS: alas dan hurufnya dilukis sekali
      const u = 'rgba(226,231,236,.3)', h = 'rgba(226,231,236,.9)'; b.shadowColor = 'rgba(0,0,0,.9)'; b.shadowBlur = 4 * S; b.fillStyle = u; for (const x of [10, 19]) b.fillRect(x, 92, 3, 56); b.fillRect(DX - 30, 160, 99, 3); tulis(b, 'G', 11.5, 156, 10, h, 'center', '400'); tulis(b, 'R', 20.5, 156, 10, h, 'center', '400'); tulis(b, 'ERS', DX - 35, 161.5, 10, h, 'right', '400');
      pasang(b); G.inti(b, d); b.shadowBlur = 0;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.w, this.h); g.drawImage(this.dasar, 0, 0); pasang(g); if (!M) { g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 4 * S; } G.jarum(g, d); g.shadowBlur = 0;
    g.setTransform(S, 0, 0, S, 0, 0); for (const [x, k, w] of [[10, d.gas, '#fff'], [19, d.rem, MERAH_BALAP]]) { g.fillStyle = w; g.fillRect(x, 148 - 56 * k, 3, 56 * k); } g.fillStyle = d.dorong ? '#fff' : '#55c8f5'; g.fillRect(DX - 30, 160, 99 * d.ers, 3);
  }
}
