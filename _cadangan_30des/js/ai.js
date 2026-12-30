import { batasBelok } from './physics.js';

/**
 * Lawan memakai fisika yang sama dengan pemain. Ia membaca jalan di depan, mengerem sebelum tikungan,
 * dan memilih lajur dari jarak kosong di antara kendaraan tol serta mobil balap lain.
 */
const TINGKAT = {
  rookie: { laju: 0.80, tikung: 0.72, karet: 0.05, boost: 0.15, reaksi: 0.34 },
  pro: { laju: 0.915, tikung: 0.84, karet: 0.06, boost: 0.45, reaksi: 0.22 },
  alien: { laju: 1.0, tikung: 0.93, karet: 0.05, boost: 0.8, reaksi: 0.14 },
};
const LAJUR = [-3.8, 0, 3.8];
const jepit = (x, a, b) => (x < a ? a : x > b ? b : x);

export function createAIController(i, difficulty = 'pro') {
  return { p: TINGKAT[difficulty] || TINGKAT.pro, bakat: 0.975 + (i % 3) * 0.018, sasaran: null, lajur: 2, tunggu: 0, boostTunggu: 3 + i * 1.7, setir: 0, fase: i * 2.1, t: 0 };
}

export function computeAIInput(ai, st, track, semua, lalin, pemain, dt) {
  const { p } = ai, v = Math.max(0, st.speed), b = batasBelok(st, track), spec = st.spec.physics; ai.t += dt; ai.tunggu -= dt;
  if (ai.sasaran === null) ai.sasaran = st.lateral;
  const putar = track.tutup ? (ds) => track.deltaS(ds, 0) : (ds) => ds;

  // Laju tikungan: v² = muG·k / (|c| - k·tekan), lalu mundur dengan jarak rem
  const rem = 11.5 * (b.mu / 1.5) * p.tikung; let batas = spec.topSpeed * p.laju * ai.bakat, cJauh = 0;
  for (let d = 4; d < 30 + v * 3.2; d += 9) {
    const c = track.curvAt(track.wrapS(st.trackS + d)), a = Math.abs(c), k = p.tikung, bawah = a - k * b.tekan; if (Math.abs(c) > Math.abs(cJauh)) cJauh = c;
    if (bawah > 1e-5) batas = Math.min(batas, Math.sqrt(k * b.muG / bawah + 2 * rem * Math.max(0, d - 6)));
  }
  if (pemain && !st.finished && pemain !== st) { const j = pemain.totalProgress - st.totalProgress; if (j > 60) batas *= 1 + p.karet * Math.min(1, (j - 60) / 160); else if (j < -90) batas *= 1 - p.karet * Math.min(1, (-j - 90) / 200); }

  // Penilaian lajur
  const depan = (lat) => {
    let jarak = 400, laju = 99;
    for (const t of lalin || []) { if (t.arah < 0) continue; const ds = putar(t.s - st.trackS) - t.jenis.L - 2.3; if (ds < -t.jenis.L * 2 - 6 || ds > 170) continue; if (Math.abs(t.lat - lat) < t.jenis.W + 1.35) { if (ds < jarak) { jarak = ds; laju = t.v; } } }
    for (const o of semua) { if (o === st) continue; const ds = putar(o.trackS - st.trackS) - 4.6; if (ds < -7 || ds > 45) continue; if (Math.abs(o.lateral - lat) < 2.25 && ds < jarak && (ds > 0 || Math.abs(o.lateral - st.lateral) > 1.2)) { jarak = ds; laju = Math.max(0, o.speed); } }
    return { jarak, laju };
  };
  const nilai = (lat) => { const d = depan(lat), dv = Math.max(0.1, v - d.laju), ttc = Math.max(0, d.jarak) / dv; return Math.min(6, ttc) * 1.5 + Math.min(d.jarak, 160) / 50 - Math.abs(lat - st.lateral) * 0.16 + (Math.sign(cJauh) * lat > 0 ? Math.min(0.8, Math.abs(cJauh) * 160) : 0) + (lat > 1 ? 0.35 : 0); };
  if (ai.tunggu <= 0) { const n = LAJUR.map(nilai); let k = ai.lajur; for (let i = 0; i < 3; i++) if (n[i] > n[k] + 0.7) k = i; if (k !== ai.lajur) { if (Math.abs(k - ai.lajur) > 1 && n[1] < 2.2) k = ai.lajur; ai.lajur = k; ai.tunggu = 0.7; } else ai.tunggu = p.reaksi; }
  const potong = Math.sign(track.curvAt(track.wrapS(st.trackS + v * 0.9))) * Math.min(1, Math.abs(cJauh) * 180) * 0.9; // merapat ke dalam tikungan
  const tuju = st.finished ? -5 : jepit(LAJUR[ai.lajur] + potong + Math.sin(ai.t * 0.4 + ai.fase) * 0.22, -5.0, 5.0), geser = 2.4 + v * 0.028;
  ai.sasaran += jepit(tuju - ai.sasaran, -geser * dt, geser * dt);

  // Setir: kejar titik di depan + umpan maju kelengkungan
  const Ld = 9 + v * 0.42, sm = track.sampleTrack(track.wrapS(st.trackS + Ld)), x = sm.pos.x + sm.right.x * ai.sasaran - st.pos.x, z = sm.pos.z + sm.right.z * ai.sasaran - st.pos.z;
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), maju = x * fx + z * fz, kiri = x * fz - z * fx, k = 2 * kiri / Math.max(20, maju * maju + kiri * kiri); // + = kiri
  const ayFrak = Math.min(1.2, Math.abs(k) * v * v / b.ay), delta = b.Lw * k + Math.sign(k) * 0.045 * ayFrak * ayFrak - (st.yawRate - k * v) * 0.035 * Math.min(1, v / 20);
  const setir = Math.sign(delta) * Math.pow(Math.min(1, Math.abs(delta) / b.kunci), 0.8); ai.setir += (setir - ai.setir) * Math.min(1, dt * 14);

  // Jarak aman ke kendaraan di jalur yang sedang dilewati
  const d0 = depan(st.lateral), d1 = depan(ai.sasaran), d = d0.jarak < d1.jarak ? d0 : d1;
  if (d.jarak < 160) batas = Math.min(batas, Math.sqrt(d.laju * d.laju + 2 * 9.5 * Math.max(0, d.jarak - 3.5)));

  let gas = 0, r = 0; const e = batas - v; if (e > 0) gas = Math.min(1, 0.35 + e * 0.35); else if (e > -1.2) gas = 0.25; else r = Math.min(1, -e * 0.16);
  gas *= 1 - 0.55 * Math.max(0, ayFrak - 0.75) / 0.45;
  ai.boostTunggu -= dt; let boost = false; if (st.ers > 0.6 && ai.boostTunggu <= 0 && e > 6 && Math.abs(cJauh) < 0.002 && v > 40) { ai.dorong = 1.8 * p.boost; ai.boostTunggu = 9; } if (ai.dorong > 0) { ai.dorong -= dt; boost = gas > 0.9; }
  if (st.finished) { gas = 0; r = v > 45 ? 0.4 : 0.22; boost = false; } // menepi dan berhenti sesudah finis
  // Terjepit di dinding: mundur sebentar
  if (v < 1.5 && !st.finished && ai.t > 6) { ai.macet = (ai.macet || 0) + dt; } else if (v > 4) ai.macet = 0;
  return { throttle: gas, brake: r, steer: ai.setir, handbrake: false, boost, manual: false, macet: ai.macet > 2.5 };
}
