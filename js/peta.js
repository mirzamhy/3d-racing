/**
 * Peta: minimap yang berputar mengikuti arah mobil, dan peta besar yang dapat digeser, diperbesar, dan dipilih.
 * Semua garis berasal dari assets/peta/*.json (OpenStreetMap). Peta hanya menunjukkan jalan; ia tidak pernah menyentuh setir.
 */
const AKSEN = '#f5b51c', KOTA = '#55c8f5', GELAP = '#0a0d11', HURUF = 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif';
const NAMA = { tp: 'Tunjungan Plaza', tugu: 'Tugu Pahlawan', bambu_runcing: 'Bambu Runcing', majapahit: 'Hotel Majapahit', siola: 'Siola', grahadi: 'Gedung Grahadi', monkasel: 'Monumen Kapal Selam', bungkul: 'Taman Bungkul', bundaran_satelit: 'Bundaran Satelit', pakuwon: 'Pakuwon Mall', ciputra: 'Ciputra World', suroboyo_tugu: 'Tugu Suro dan Boyo', suroboyo: 'Jembatan Suroboyo', suramadu: 'Jembatan Suramadu' };
const JENIS = { landmark: ['Landmark', '#ff8a5c'], sambungan: ['Sambungan rute', '#b58cff'], spbu: ['SPBU', '#7bdc8b'] };
/** Warna jalan: peta besar berwarna, minimap hanya putih tembus pandang supaya pemandangan di belakangnya tetap terlihat. */
const WARNA_BESAR = { air: '#234a63', rel: '#39424c', kecil: '#47525d', besar: '#707e8b', tol: AKSEN, kota: KOTA, tepi: true }, WARNA_MINI = { air: 'rgba(85,200,245,.2)', rel: 'rgba(255,255,255,.12)', kecil: 'rgba(255,255,255,.3)', besar: 'rgba(255,255,255,.48)', tol: '#fff', kota: '#fff', tepi: false, lebar: 1.5 };
const KOTAK = 500, jepit = (x, a, b) => (x < a ? a : x > b ? b : x);
const pendek = (t) => t.split(' · ')[0].replace(/\s*->.*/, '').replace(/\s*\([^)]*\)/, '');
const km = (m) => (m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** Bahan gambar satu rute: garis jalan per petak 500 m, air, jalur balap, dan daftar titik. */
function susun(track) {
  const P = track.peta, petak = new Map(), ambil = (x, z) => { const k = Math.floor(x / KOTAK) + ',' + Math.floor(z / KOTAK); if (!petak.has(k)) petak.set(k, { kecil: new Path2D(), besar: new Path2D(), rel: new Path2D(), kali: new Path2D(), air: new Path2D() }); return petak.get(k); };
  for (const j of P.jalan || []) { const n = (j.length - 2) / 3, t = (i) => [j[2 + i * 3] / 10, j[4 + i * 3] / 10]; if (n < 2) continue; const G = ambil(...t(n >> 1)), p = j[0] === 2 ? G.kali : j[0] === 1 ? G.rel : j[1] >= 75 ? G.besar : G.kecil; for (let i = 0; i < n; i++) i ? p.lineTo(...t(i)) : p.moveTo(...t(0)); }
  for (const a of P.air || []) { const p = ambil(a[0] / 10, a[2] / 10).air; for (let i = 0; i < a.length; i += 3) i ? p.lineTo(a[i] / 10, a[i + 2] / 10) : p.moveTo(a[0] / 10, a[2] / 10); p.closePath(); }
  // Jalur balap dipecah menjadi bagian tol dan bagian kota, tiap 12 m
  const tol = new Path2D(), kota = new Path2D(), langkah = 12, n = Math.ceil(track.length / langkah); let lalu = null; const B = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }, titikJalur = [];
  for (let i = 0; i <= n; i++) {
    const s = Math.min(i * langkah, track.length - 0.01), q = track.titik(s, 0), k = track.apakahKota(s), p = k ? kota : tol; if (lalu !== null && k !== lalu.k) { p.moveTo(lalu.x, lalu.z); } else if (lalu === null) p.moveTo(q.x, q.z);
    p.lineTo(q.x, q.z); lalu = { x: q.x, z: q.z, k }; titikJalur.push(q.x, q.z); B.x0 = Math.min(B.x0, q.x); B.x1 = Math.max(B.x1, q.x); B.z0 = Math.min(B.z0, q.z); B.z1 = Math.max(B.z1, q.z);
  }
  const dekatJalur = (x, z) => { let d = Infinity, s = 0; for (let i = 0; i < titikJalur.length; i += 2) { const e = (titikJalur[i] - x) ** 2 + (titikJalur[i + 1] - z) ** 2; if (e < d) { d = e; s = i / 2 * langkah; } } return { s: Math.min(s, track.length - 1), d: Math.sqrt(d) }; };
  const titik = [], taruh = (jenis, nama, x, z, lain = {}) => { const q = dekatJalur(x, z); if (q.d < 1600) titik.push({ jenis, nama, x, z, s: q.s, ...lain }); };
  for (const k in P.landmarks || {}) if (NAMA[k]) taruh('landmark', NAMA[k], P.landmarks[k][0], P.landmarks[k][2]);
  const agung = (P.masjid || []).find((m) => /Nasional Al-Akbar/.test(m[3])); if (agung) taruh('landmark', 'Masjid Al-Akbar', agung[0] / 10, agung[2] / 10);
  const rektorat = (P.unair || []).find((u) => u[0] === 'rektorat'); if (rektorat) taruh('landmark', 'Kampus C UNAIR', rektorat[1], rektorat[3]);
  for (const s of P.spbu || []) taruh('spbu', 'SPBU', s[0] / 10, s[2] / 10);
  for (const kn of P.koneksi || []) { const q = track.titik(kn.s, 0); titik.push({ jenis: 'sambungan', nama: kn.nama, x: q.x, z: q.z, s: kn.s, kn }); }
  // Penunjuk jalan: ruas kota berikutnya, pintu keluar, dan gerbang, berurutan menurut jarak
  const tuju = [...(P.ruasNama || []).slice(1).map((r) => [r[0], pendek(r[2])]), ...(P.keluar || []).map((k) => [k[0], k[1]])].sort((a, b) => a[0] - b[0]).filter((r, i, A) => !i || r[1] !== A[i - 1][1]);
  return { track, petak, tol, kota, B, titik, tuju };
}

/**
 * Daftar langkah melukis dunia. px = lebar 1 piksel layar dalam meter; tebal = pengali tebal garis; x0..z1 = batas yang terlihat.
 * Peta besar menjalankan semuanya sekaligus; ubin minimap menjalankan satu langkah tiap gambar supaya laju gambar tidak tersendat.
 */
function langkahLukis(g, D, px, tebal, x0, z0, x1, z1, W = WARNA_BESAR) {
  g.lineCap = g.lineJoin = 'round'; const L = [], K = []; for (let i = Math.floor(x0 / KOTAK) - 1; i <= Math.floor(x1 / KOTAK) + 1; i++) for (let j = Math.floor(z0 / KOTAK) - 1; j <= Math.floor(z1 / KOTAK) + 1; j++) { const G = D.petak.get(i + ',' + j); if (G) L.push(G); }
  const garis = (k, w, l) => { for (let i = 0; i < L.length; i += 6) K.push(() => { g.strokeStyle = w; g.lineWidth = l; for (const G of L.slice(i, i + 6)) g.stroke(G[k]); }); };
  K.push(() => { g.fillStyle = W.air; for (const G of L) g.fill(G.air); }); garis('kali', W.air, Math.max(9, px * tebal * 1.6)); garis('rel', W.rel, px * tebal * 0.9); garis('kecil', W.kecil, px * tebal); garis('besar', W.besar, px * tebal * 1.9);
  for (const [p, w] of [[D.tol, W.tol], [D.kota, W.kota]]) K.push(() => { g.strokeStyle = GELAP; g.lineWidth = W.tepi && px * tebal * 6.4; if (W.tepi) g.stroke(p); }, () => { g.strokeStyle = w; g.lineWidth = px * tebal * 4 * (W.lebar || 1); g.stroke(p); });
  return K;
}
const lukis = (...a) => { for (const k of langkahLukis(...a)) k(); };
/** Panah mobilku di minimap: segitiga putih bertepi hitam. */
function segitiga(g, x, y, a, k) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.moveTo(0, -11); g.lineTo(10, 9); g.lineTo(0, 5.5); g.lineTo(-10, 9); g.closePath(); g.lineJoin = 'miter'; g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#0a0d11'; g.lineWidth = 2.6; g.stroke(); g.restore(); }
function panah(g, x, y, a, k, warna = '#fff') { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.moveTo(0, -11); g.lineTo(8.5, 9); g.lineTo(0, 4.5); g.lineTo(-8.5, 9); g.closePath(); g.strokeStyle = GELAP; g.lineWidth = 3.5; g.lineJoin = 'round'; g.stroke(); g.fillStyle = warna; g.fill(); g.restore(); }
function simbol(g, t, x, y, r, tepi = GELAP) { g.beginPath(); if (t.jenis === 'sambungan') { r *= 1.3; g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); } else g.arc(x, y, r, 0, 7); g.strokeStyle = tepi; g.lineWidth = r * 0.5; g.stroke(); g.fillStyle = JENIS[t.jenis][1]; g.fill(); }

export class Peta {
  constructor(mini, besar) { this.mini = mini; this.gm = mini.getContext('2d'); this.besar = besar; this.D = null; this.tujuan = null; this.arah = null; this.ubin = document.createElement('canvas'); this.cadangan = document.createElement('canvas'); this.calon = null; this.nyala = { landmark: true, sambungan: true, spbu: true }; this._pasang(); }
  ganti(track) { if (this.D?.track === track) return; this.D = susun(track); this.tujuan = null; this.pusat = this.calon = null; this.arah = null; this.skalaMini = 1; }

  /** Nama jalan sekarang dan petunjuk berikutnya. */
  petunjuk(s) {
    const { track, tuju } = this.D, ws = track.wrapS(s), maju = (x) => { const d = x - ws; return track.tutup && d < 0 ? d + track.length : d; }; let lanjut = null, d0 = Infinity;
    if (this.tujuan) { const d = maju(this.tujuan.s); if (d < 30 || d > track.length - 60) { const t = this.tujuan; this.tujuan = null; return { kini: pendek(track.zonaDi(s).nama), lanjut: '', sampai: t.nama }; } return { kini: pendek(track.zonaDi(s).nama), lanjut: `${this.tujuan.nama} ${km(d)}`, tuju: true }; }
    const kini = pendek(track.zonaDi(s).nama); for (const r of tuju) { const d = maju(r[0]); if (d > 15 && d < d0 && r[1] !== kini) { d0 = d; lanjut = r[1]; } }
    return { kini, lanjut: lanjut ? `${lanjut} ${km(d0)}` : '' };
  }

  /** Minimap: dunia dilukis ke ubin besar dan hanya diulang tiap 250 m; tiap gambar cukup memutar ubin itu. */
  gambarMini(racers, pemain, dt) {
    const D = this.D; if (!D) return; const c = this.mini, n = c.width, g = this.gm, R = n / 2, s = pemain.state, x = s.pos.x, z = s.pos.z, S = n / 190 * 0.34, U = 1100, H = U / 2 / S;
    if (!this.pusat || (!this.calon && Math.hypot(x - this.pusat[0], z - this.pusat[1]) > 220)) { const u = this.cadangan; u.width = u.height = U; const q = u.getContext('2d'); q.translate(U / 2, U / 2); q.scale(S, S); q.translate(-x, -z); this.calon = { pusat: [x, z], K: langkahLukis(q, D, n / 190 / S, 1.45, x - H, z - H, x + H, z + H, WARNA_MINI) }; }
    if (this.calon) { const k = this.calon.K; do k.shift()(); while (!this.pusat && k.length); if (!k.length) { [this.ubin, this.cadangan] = [this.cadangan, this.ubin]; this.pusat = this.calon.pusat; this.calon = null; } }
    const mau = s.yaw; this.arah = this.arah === null ? mau : this.arah + Math.atan2(Math.sin(mau - this.arah), Math.cos(mau - this.arah)) * (1 - Math.exp(-dt * 7));
    const kz = 1.12 - 0.34 * Math.min(1, Math.abs(s.speed) / 72); this.skalaMini += (kz - this.skalaMini) * (1 - Math.exp(-dt * 1.5)); const k = this.skalaMini, py = R * 1.36, a = this.arah, co = Math.cos(a), si = Math.sin(a), r0 = R - n * 0.012;
    const ke = (wx, wz) => { const dx = (wx - x) * S * k, dz = (wz - z) * S * k; return [R + dx * co - dz * si, py + dx * si + dz * co]; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.save(); g.beginPath(); g.arc(R, R, r0, 0, 7); g.clip(); g.fillStyle = 'rgba(8,11,15,.3)'; g.fillRect(0, 0, n, n); g.globalAlpha = 0.92; g.translate(R, py); g.rotate(a); g.scale(k, k); g.translate((this.pusat[0] - x) * S, (this.pusat[1] - z) * S); g.drawImage(this.ubin, -U / 2, -U / 2); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    const f = n / 190; for (const t of D.titik) { const [u, v] = ke(t.x, t.z); if (u > -20 && v > -20 && u < n + 20 && v < n + 20) simbol(g, t, u, v, 4 * f); }
    for (const r of racers) { if (r === pemain) continue; const [u, v] = ke(r.state.pos.x, r.state.pos.z); g.beginPath(); g.arc(u, v, 5.5 * f, 0, 7); g.fillStyle = r.state.spec.color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8 * f; g.stroke(); }
    g.restore(); g.beginPath(); g.arc(R, R, r0, 0, 7); g.strokeStyle = 'rgba(226,231,236,.55)'; g.lineWidth = 1.6 * f; g.stroke(); segitiga(g, R, py, a - s.yaw, f);
    // Tujuan yang masih di luar lingkaran ditunjuk di tepi
    if (this.tujuan) { let [u, v] = ke(this.tujuan.x, this.tujuan.z); const dx = u - R, dy = v - R, l = Math.hypot(dx, dy), m = r0 - 7 * f; if (l > m) { u = R + dx / l * m; v = R + dy / l * m; } g.beginPath(); g.arc(u, v, 6.5 * f, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#d8321f'; g.lineWidth = 3.5 * f; g.stroke(); }
    const ux = R + Math.sin(a) * (r0 - 2), uy = R - Math.cos(a) * (r0 - 2), m = 9 * f; g.font = `700 ${14 * f}px ${HURUF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,11,15,.75)'; g.lineWidth = 4 * f; g.fillStyle = '#fff'; for (const k of ['strokeText', 'fillText']) g[k]('U', jepit(ux, m, n - m), jepit(uy, m, n - m));
  }

  /* ---------- Peta besar ---------- */
  _pasang() {
    const e = this.besar, c = (this.kb = e.querySelector('canvas')); this.gb = c.getContext('2d'); this.v = { z: 1, x: 0, y: 0 }; this.pilih = null; let d = null; const jari = new Map(); let cubit = 0;
    c.addEventListener('wheel', (q) => { q.preventDefault(); this._zoom(Math.exp(-q.deltaY * 0.0014), q.offsetX, q.offsetY); }, { passive: false });
    c.addEventListener('pointerdown', (q) => { c.setPointerCapture(q.pointerId); jari.set(q.pointerId, [q.offsetX, q.offsetY]); d = { x: q.offsetX, y: q.offsetY, vx: this.v.x, vy: this.v.y, geser: jari.size > 1 }; cubit = 0; });
    c.addEventListener('pointermove', (q) => {
      if (!jari.has(q.pointerId)) { const t = this._kena(q.offsetX, q.offsetY); c.style.cursor = t ? 'pointer' : 'grab'; return; } jari.set(q.pointerId, [q.offsetX, q.offsetY]);
      if (jari.size === 2) { const [a, b] = [...jari.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (cubit) this._zoom(l / cubit, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); cubit = l; return; }
      if (d && (d.geser || Math.hypot(q.offsetX - d.x, q.offsetY - d.y) > 5)) { d.geser = true; this.v.x = d.vx + q.offsetX - d.x; this.v.y = d.vy + q.offsetY - d.y; this.lukisBesar(); }
    });
    const lepas = (q) => { jari.delete(q.pointerId); if (d && !d.geser && q.type === 'pointerup') { const t = this._kena(q.offsetX, q.offsetY); if (t) { this.pilih = t; this.lukisBesar(); } } if (!jari.size) d = null; else { const [a] = jari.values(); d = { x: a[0], y: a[1], vx: this.v.x, vy: this.v.y, geser: true }; } };
    c.addEventListener('pointerup', lepas); c.addEventListener('pointercancel', lepas);
    e.querySelector('[data-zoom="+"]').onclick = () => this._zoom(1.6); e.querySelector('[data-zoom="-"]').onclick = () => this._zoom(1 / 1.6); e.querySelector('[data-zoom="o"]').onclick = () => this.keMobil();
    const s = e.querySelector('.saring'); for (const k in JENIS) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'true'); b.innerHTML = `<i style="background:${JENIS[k][1]}"></i>${JENIS[k][0]}`; b.onclick = () => { this.nyala[k] = !this.nyala[k]; b.setAttribute('aria-pressed', this.nyala[k]); if (this.pilih && !this.nyala[this.pilih.jenis]) this.pilih = null; this.lukisBesar(); }; s.append(b); }
    addEventListener('resize', () => { if (this.terbuka) this.lukisBesar(); });
  }
  get terbuka() { return this.besar.classList.contains('tampil'); }
  /** bolehTujuan: false di menu, karena belum ada balapan yang berjalan. */
  buka(racers, pemain, { bolehTujuan = true, catatan = '', pindah = null } = {}) { Object.assign(this, { racers, pemain, bolehTujuan, catatan, pindah }); this.v = { z: 1, x: 0, y: 0 }; this.pilih = this.tujuan; this.besar.classList.add('tampil'); this.besar.querySelector('h3').textContent = this.D.track.def.name; this.besar.querySelector('.panjang').textContent = this.D.track.def.lengthLabel; this.lukisBesar(); this.kb.focus?.(); }
  tutup() { this.besar.classList.remove('tampil'); }
  _ukur() { const c = this.kb, w = c.clientWidth, h = c.clientHeight, B = this.D.B, sempit = w < 721, tepi = sempit ? [20, 150, 20, 190] : [Math.min(300, w * 0.24), 50, Math.min(330, w * 0.26), 50]; const dw = w - tepi[0] - tepi[2], dh = h - tepi[1] - tepi[3], k = Math.min(dw / (B.x1 - B.x0), dh / (B.z1 - B.z0)); return { w, h, k: k * this.v.z, ox: tepi[0] + dw / 2, oy: tepi[1] + dh / 2, cx: (B.x0 + B.x1) / 2, cz: (B.z0 + B.z1) / 2 }; }
  _ke(u, x, z) { return [(x - u.cx) * u.k + u.ox + this.v.x, (z - u.cz) * u.k + u.oy + this.v.y]; }
  _kena(px, py) { const u = this._ukur(); let d = 24, t = null; for (const q of this.D.titik) { if (!this.nyala[q.jenis]) continue; const [a, b] = this._ke(u, q.x, q.z), l = Math.hypot(a - px, b - py); if (l < d) { d = l; t = q; } } return t; }
  _zoom(f, px, py) { const u = this._ukur(), z = jepit(this.v.z * f, 1, 16), k = z / this.v.z; px ??= u.ox; py ??= u.oy; this.v.x = px - u.ox - (px - u.ox - this.v.x) * k; this.v.y = py - u.oy - (py - u.oy - this.v.y) * k; this.v.z = z; if (z === 1) this.v.x = this.v.y = 0; this.lukisBesar(); }
  keMobil() { this.v = { z: 5, x: 0, y: 0 }; const u = this._ukur(), p = this.pemain.state.pos, [a, b] = this._ke(u, p.x, p.z); this.v.x = u.ox - a; this.v.y = u.oy - b; this.lukisBesar(); }
  lukisBesar() {
    const c = this.kb, d = Math.min(2, devicePixelRatio || 1), D = this.D, u = this._ukur(), g = this.gb; c.width = u.w * d; c.height = u.h * d; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0c1015'; g.fillRect(0, 0, u.w, u.h);
    const [ax, az] = [u.cx - (u.ox + this.v.x) / u.k, u.cz - (u.oy + this.v.y) / u.k]; g.save(); g.translate(u.ox + this.v.x, u.oy + this.v.y); g.scale(u.k, u.k); g.translate(-u.cx, -u.cz); lukis(g, D, 1 / u.k, jepit(0.62 + this.v.z * 0.09, 0.7, 1.3), ax, az, ax + u.w / u.k, az + u.h / u.k); g.restore();
    const kena = [], T = D.titik.filter((t) => this.nyala[t.jenis]).sort((a, b) => (a === this.pilih) - (b === this.pilih)); for (const t of T) { const [x, y] = this._ke(u, t.x, t.z), p = t === this.pilih; simbol(g, t, x, y, p ? 9 : 6, p ? '#fff' : GELAP); }
    g.font = `600 14px ${HURUF}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const t of T.reverse()) { if (t.jenis === 'spbu' && t !== this.pilih) continue; if (t.jenis === 'sambungan' && t !== this.pilih && this.v.z < 2) continue; const [x, y] = this._ke(u, t.x, t.z), l = g.measureText(t.nama).width, b = [x + 11, y - 10, l + 6, 20]; if (kena.some((k) => k[0] < b[0] + b[2] && b[0] < k[0] + k[2] && k[1] < b[1] + b[3] && b[1] < k[1] + k[3])) continue; kena.push(b); g.strokeStyle = '#0c1015'; g.lineWidth = 4.5; g.strokeText(t.nama, x + 14, y); g.fillStyle = '#fff'; g.fillText(t.nama, x + 14, y); }
    if (this.bolehTujuan) for (const r of this.racers) if (r !== this.pemain) { const [x, y] = this._ke(u, r.state.pos.x, r.state.pos.z); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = r.state.spec.color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke(); }
    const s = this.pemain.state; panah(g, ...this._ke(u, s.pos.x, s.pos.z), -s.yaw, 1.25); if (this.tujuan) { const [x, y] = this._ke(u, this.tujuan.x, this.tujuan.z); g.beginPath(); g.arc(x, y, 13, 0, 7); g.strokeStyle = '#d8321f'; g.lineWidth = 3; g.stroke(); } this._kartu();
  }
  _kartu() {
    const k = this.besar.querySelector('.titik'), t = this.pilih; k.hidden = !t; if (!t) return; const b = k.querySelector('button'), s = this.pemain.state.trackS, tr = this.D.track; let d = t.s - tr.wrapS(s); if (tr.tutup && d < 0) d += tr.length;
    k.querySelector('b').textContent = t.nama; k.querySelector('p').textContent = [t.jenis === 'sambungan' ? pendek(t.kn.hub) : JENIS[t.jenis][0], this.bolehTujuan ? `${km(Math.max(0, d))} di depan` : '', t.jenis === 'sambungan' ? this.catatan : ''].filter(Boolean).join(' · ');
    const ada = this.tujuan === t; b.hidden = t.jenis !== 'sambungan' && !this.bolehTujuan; b.textContent = t.jenis === 'sambungan' ? 'Pindah ke rute ini' : ada ? 'Hapus tujuan' : 'Pasang tujuan'; b.onclick = () => { if (t.jenis === 'sambungan') this.pindah?.(t.kn); else { this.tujuan = ada ? null : t; this.lukisBesar(); } };
  }
}
