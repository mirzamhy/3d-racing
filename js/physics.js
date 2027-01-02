import * as THREE from 'three';
import { gayaTekan } from './katalog.js';

/**
 * Dinamika mobil (model sepeda dua poros, langkah tetap 240 Hz).
 *  - Ban: kurva slip gabungan. Gas atau rem berlebih mengurangi daya belok.
 *  - Beban poros berubah oleh gas, rem, tanjakan, dan gaya tekan aerodinamika.
 *  - RPM mengikuti putaran roda lewat rasio gigi; kopling selip hanya saat start.
 *  - ABS dan TC menjaga slip di sekitar puncak, jadi tetap bisa dimainkan dengan papan ketik.
 * Tanda: yaw + = kiri, setir + = kiri, lateral + = kanan.
 */
const G = 9.81, H = 1 / 240;
// Laju (m/s) pada garis merah tiap gigi untuk mobil berlaju puncak 79,2 m/s; diskalakan ke laju puncak tiap mobil
const V_REDLINE = { 5: [0, 22, 38, 54.5, 69.5, 84], 6: [0, 26, 36, 46.5, 57.5, 69.5, 84] };
const PUNCAK_F = 0.118, PUNCAK_R = 0.108, PUNCAK_K = 0.095;
const GRIP_BELAKANG = 1.20, GRIP_REM_TANGAN = 1.045, PEKA_BEBAN = 0.4; // cadangan grip poros belakang: depan habis lebih dulu, jadi lepas gas saat menikung tidak memutar mobil

// Kurva torsi ternormalkan terhadap putaran (0..1 dari garis merah) dan sifat khas tiap mobil
const WATAK = {
  i6: { torsi: [[0, 0.45], [0.25, 0.72], [0.42, 1.0], [0.75, 0.98], [0.9, 0.86], [1, 0.72]], beratDepan: 0.505, inersia: 0.13, cg: 0.43, langsam: 1150 },
  v6: { torsi: [[0, 0.42], [0.25, 0.68], [0.45, 1.0], [0.78, 0.97], [0.92, 0.86], [1, 0.74]], beratDepan: 0.440, inersia: 0.11, cg: 0.40, langsam: 1250 },
  v8: { torsi: [[0, 0.60], [0.25, 0.82], [0.5, 0.97], [0.68, 1.0], [0.88, 0.90], [1, 0.76]], beratDepan: 0.480, inersia: 0.17, cg: 0.43, langsam: 980 },
  v10: { torsi: [[0, 0.50], [0.25, 0.74], [0.5, 0.90], [0.76, 1.0], [0.92, 0.95], [1, 0.84]], beratDepan: 0.425, inersia: 0.13, cg: 0.40, langsam: 1200 },
  rb26: { torsi: [[0, 0.42], [0.3, 0.68], [0.5, 0.98], [0.62, 1.0], [0.85, 0.93], [1, 0.76]], beratDepan: 0.550, inersia: 0.15, cg: 0.46, langsam: 950 },
  flat4: { torsi: [[0, 0.44], [0.28, 0.70], [0.46, 1.0], [0.78, 0.97], [0.92, 0.88], [1, 0.76]], beratDepan: 0.530, inersia: 0.12, cg: 0.42, langsam: 850 },
  i4s: { torsi: [[0, 0.58], [0.3, 0.82], [0.55, 0.95], [0.68, 1.0], [0.88, 0.97], [1, 0.86]], beratDepan: 0.520, inersia: 0.11, cg: 0.46, langsam: 900 },
  i4: { torsi: [[0, 0.62], [0.3, 0.90], [0.55, 0.98], [0.72, 1.0], [0.9, 0.92], [1, 0.80]], beratDepan: 0.610, inersia: 0.08, cg: 0.50, langsam: 800 },
};
const interp = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + (d - b) * (x - a) / (c - a); } return t[t.length - 1][1]; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const balut = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const kurva = (r) => Math.sin(1.42 * Math.atan(1.99 * r)); // puncak 1 di r = 1, turun perlahan ke 0,79

function siapkan(spec) {
  if (spec._f) return spec._f;
  const p = spec.physics, w = WATAK[spec.soundProfile], m = p.mass, Lw = p.wheelbase, R = p.wheelRadiusR, wr = p.redlineRpm * Math.PI / 30;
  let pk = 0; for (let x = 0.3; x <= 1; x += 0.01) pk = Math.max(pk, interp(w.torsi, x) * x * wr);
  const vGigi = V_REDLINE[p.gigi || 6].map((v) => v * p.topSpeed / 79.2), gigi = vGigi.map((v) => (v ? wr * R / v : 0)); // laju garis merah dan rasio akhir tiap gigi
  const mu = p.gripG * 0.985, cd = (p.peakPowerW * 0.91 - 230 * p.topSpeed) / p.topSpeed ** 3;
  return (spec._f = { m, Lw, R, a: Lw * (1 - w.beratDepan), b: Lw * w.beratDepan, h: w.cg, Iz: m * 1.52, w, wr, torsiMaks: p.peakPowerW / pk, gigi, vGigi, nGigi: gigi.length - 1, depan: p.gerakDepan || 0, mu, cd, tekan: gayaTekan(p), rem: p.brakeDecel * m * 1.18, jagaTC: 0.9 + 0.2 * clamp((p.peakPowerW / m - 300) / 90, 0, 1), remDepan: Math.max(0.61, 0.63 + (w.beratDepan - 0.49) * 0.7), Iroda: 2.6 });
}

/** Batas belok pada laju u: percepatan samping maksimum dan sudut roda saat setir penuh. Dipakai pengemudi AI. */
export function batasBelok(st, track, u = Math.abs(st.speed)) {
  const f = siapkan(st.spec), mu = f.mu * (track.basah > 0.7 ? 0.80 : track.basah > 0.3 ? 0.92 : 1), v = Math.max(u, 4.5), ay = mu * (G + f.tekan * v * v / f.m) * 0.96;
  return { ay, kunci: Math.min(0.46, f.Lw * ay / (v * v) + PUNCAK_F * 0.62), mu, muG: mu * G, tekan: mu * f.tekan / f.m, Lw: f.Lw };
}

/**
 * Mode setir stabil opsional (tidak pernah membelokkan mobil mengikuti lengkung jalan!).
 * Jika pemain menahan lurus (minta === 0), keluaran selalu 0 sehingga mobil berjalan 100% lurus mengikuti hukum fisika.
 */
export function setirBantu(st, track, minta, dt) {
  const b = st.bantu || (st.bantu = { minta: 0 });
  const naik = (minta === 0 || Math.sign(minta) !== Math.sign(b.minta) ? 8.5 : 3.2) * dt;
  b.minta += clamp(minta - b.minta, -naik, naik);
  return b.minta;
}

const NOL = { steerInput: 0, wheelSteerRad: 0, yawRate: 0, speed: 0, lateralSpeed: 0, latG: 0, longG: 0, throttle: 0, brake: 0, handbrake: false, boost: false, ers: 1, gear: 1, onLimiter: false, shiftPopTimer: 0, shiftCutTimer: 0, shiftDir: 0, slipRatio: 0, slipF: 0, slipR: 0, wF: 0, wR: 0, drifting: false, slipstream: false, abs: 0, tc: 0, kopling: 0, pitch: 0, pitchVel: 0, roll: 0, rollVel: 0, heave: 0, heaveVel: 0, sisa: 0, axHalus: 0, ayHalus: 0, waktuGigi: 0, totalProgress: 0, lap: 1, checkpointMask: 0, lapStartTime: 0, bestLapTime: Infinity, lastLapTime: 0, finished: false, finishTime: 0, topSpeedKmh: 0, wrongWay: false, wrongWayTimer: 0, wallHitIntensity: 0, wallScrape: 0, wallSide: 0, carHitIntensity: 0, kerbIntensity: 0, bebanMesin: 0, spin: 0 };

export function createCarPhysicsState(spec, { isPlayer = false, name = '' } = {}) {
  siapkan(spec);
  return { spec, isPlayer, displayName: name || spec.shortName, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, rpm: 1200, surface: 'ASPAL', trackS: 0, lateral: 0, lereng: 0, miring: 0, pr: {}, lastJointIdx: -1, ...NOL };
}

export function placeCarOnGrid(state, track, slot) {
  const jauh = -14 - slot * 9.5, s = track.wrapS(track.mulai + jauh), lat = slot % 2 === 0 ? -2.2 : 2.6;
  Object.assign(state, NOL); track.titik(s, lat, 0, state.pos); state.vel.set(0, 0, 0); state.yaw = track.sampleTrack(s).yaw;
  state.rpm = siapkan(state.spec).w.langsam; state.trackS = s; state.lateral = lat; state.totalProgress = jauh; state.lastJointIdx = Math.floor(s / 35); ikutiJalan(state, track.proyeksi(state.pos.x, state.pos.z, s, state.pr));
}

export function resetCarToTrack(state, track) {
  const keep = track.sampleTrack(state.trackS); track.titik(state.trackS, 0, 0, state.pos); state.yaw = keep.yaw;
  const v = 14; state.vel.set(-Math.sin(state.yaw) * v, 0, -Math.cos(state.yaw) * v); state.wF = state.wR = v / 0.35; state.speed = v; state.gear = 1;
  state.yawRate = state.lateralSpeed = state.steerInput = 0; state.wrongWay = false; state.wrongWayTimer = 0;
}

function ikutiJalan(st, p) {
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), maju = fx * p.tx + fz * p.tz, kanan = fx * p.rx + fz * p.rz;
  // naik/turun menurut arah hadap mobil, dan miring melintang
  st.lereng = Math.atan(p.tanjak * maju - p.bank * kanan); st.miring = Math.atan(p.bank * maju + p.tanjak * kanan);
  st.pos.y = p.y;
}

/** Impuls di titik (rx, rz) relatif pusat massa. */
function impuls(st, jx, jz, rx, rz) { const f = siapkan(st.spec); st.vel.x += jx / f.m; st.vel.z += jz / f.m; st.yawRate += (rz * jx - rx * jz) / f.Iz; }

function langkah(st, inp, track, dt, f, bantuan) { // bantuan 0..1
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), rx = -fz, rz = fx;
  let u = st.vel.x * fx + st.vel.z * fz, v = st.vel.x * rx + st.vel.z * rz; const r = st.yawRate, au = Math.abs(u);
  const p = st.pr, bahu = Math.abs(st.lateral) > 5.95, mu = f.mu * (bahu ? 0.86 : 1) * (track.basah > 0.7 ? 0.80 : track.basah > 0.3 ? 0.92 : 1);

  // --- Beban poros ---
  const tekan = f.tekan * u * u, Ft = f.m * G + tekan, pindah = f.m * st.axHalus * f.h / f.Lw;
  const FzF = Math.max(600, Ft * (f.b / f.Lw) * 1.0 - pindah), FzR = Math.max(600, Ft * (f.a / f.Lw) + pindah);
  const kepekaan = 1 - 0.035 * Math.min(2.5, Math.abs(st.ayHalus) / G); // ban luar terbebani lebih, daya cengkeram bersih turun

  // --- Setir murni: tanpa auto-steer, lurus ya lurus mengikuti fisika ban & kemiringan ---
  const minta = clamp(inp.steer || 0, -1, 1), v2 = Math.max(au, 4.5), ayM = mu * (G + tekan / f.m) * 0.96;
  // Saat mengerem beban pindah ke depan dan belakang ringan: sudut roda penuh ikut mengecil supaya depan tidak menyeret ekor berputar
  const seimbang = st.handbrake || st.bebas > 0 ? 1 : Math.min(1, GRIP_BELAKANG * FzR * f.b / (FzF * f.a));
  const kunci = Math.min(0.46, (f.Lw * ayM / (v2 * v2) + PUNCAK_F * 0.62) * seimbang);
  const cepat = Math.sign(minta) !== Math.sign(st.steerInput) || Math.abs(minta) < Math.abs(st.steerInput) ? 7.2 : 3.5 - Math.min(1.4, au / 58);
  st.steerInput += clamp(minta - st.steerInput, -cepat * dt, cepat * dt);
  let delta = Math.sign(st.steerInput) * Math.pow(Math.abs(st.steerInput), 1.25) * kunci;
  const aR = au > 3 ? Math.atan2(v + f.b * r, au) : 0;
  if (bantuan > 0 && au > 8) delta -= (1 - 0.55 * Math.min(1, st.bebas || 0)) * clamp(aR - Math.sign(aR) * Math.min(Math.abs(aR), PUNCAK_R * 0.55), -0.5, 0.5) * 0.85 * bantuan;
  st.wheelSteerRad += (clamp(delta, -0.5, 0.5) - st.wheelSteerRad) * Math.min(1, dt * 28);
  const d = st.wheelSteerRad, cd = Math.cos(d), sd = Math.sin(d);

  // --- Mesin dan kopling ---
  const tikung = Math.min(1, Math.abs(aR) / PUNCAK_R); // 0 lurus, 1 ban belakang di puncak slip samping
  const rasio = st.gear > 0 ? f.gigi[st.gear] : -f.gigi[1], we = Math.abs((st.wR * (1 - f.depan) + st.wF * f.depan) * rasio), wl = f.w.langsam * Math.PI / 30, wLaunch = f.wr * 0.62;
  let wm = we, terkunci = !st.handbrake, gas = st.shiftCutTimer > 0 || st.handbrake ? 0 : st.throttle; // rem tangan memutus kopling
  if (st.handbrake) wm = f.wr * (0.35 + 0.45 * st.throttle);
  if (Math.abs(st.gear) === 1) { const target = wl + (wLaunch - wl) * st.throttle; if (we < target) { wm = target; terkunci = false; } }
  wm = Math.max(wl, wm); st.kopling = terkunci ? 1 : 0;
  const x = wm / f.wr; st.onLimiter = x > 0.995 && gas > 0.2; if (st.onLimiter) gas = 0;
  if (st.gear < 0) gas = st.brake > 0 ? 0 : gas;
  let T = f.torsiMaks * interp(f.w.torsi, x) * gas * (st.boost ? 1.16 : 1);
  const seret = st.shiftCutTimer > 0 ? 0 : (1 - gas) * f.torsiMaks * (0.05 + 0.17 * x) * (1 - 0.8 * tikung) * (terkunci ? 1 : 0); // rem mesin
  st.rpm += (wm * 30 / Math.PI - st.rpm) * Math.min(1, dt * (terkunci ? 60 : 9)); st.bebanMesin = gas;

  // --- Rem ---
  let rem = st.brake * f.rem * (1 + tekan / (f.m * G) * 0.7), remF = rem * f.remDepan * f.R, remR = rem * (1 - f.remDepan) * f.R * (1 - 0.7 * tikung); // rem belakang mengendur saat menikung
  if (st.handbrake) remR += 5200 * f.R * 0.9;
  const vF = (u * cd - (v - f.a * r) * sd), vFl = (v - f.a * r) * cd + u * sd, vR = u, vRl = v + f.b * r; // kecepatan titik kontak dalam sumbu roda
  const nF = Math.max(Math.abs(vF), 3.2), nR = Math.max(Math.abs(vR), 3.2);
  let kF = (st.wF * f.R - vF) / nF, kR = (st.wR * f.R - vR) / nR;
  st.abs = 0; st.tc = 0;
  if (au > 4) {
    if (kF < -PUNCAK_K * 0.9) { const c = clamp((-kF / PUNCAK_K - 0.9) * 1.6, 0, 0.96); remF *= 1 - c; st.abs = c; }
    const amb = 0.8 - 0.7 * tikung; // sambil menikung, ABS menyisakan cengkeraman samping di belakang
    if (!st.handbrake && kR < -PUNCAK_K * amb) { const c = clamp((-kR / PUNCAK_K - amb) * 1.8, 0, 0.96); remR *= 1 - c; st.abs = Math.max(st.abs, c); }
  }
  const batasTC = 1.62 - 0.5 * bantuan - f.jagaTC * tikung; // sambil menikung, TC menyisakan cengkeraman samping
  const kT = f.depan >= 1 ? kF : f.depan > 0 ? Math.max(kF, kR) : kR; // slip roda penggerak
  if (kT > PUNCAK_K * batasTC) { const c = clamp((kT / PUNCAK_K - batasTC) * 1.1, 0, 0.93); T *= 1 - c; st.tc = c; }

  // --- Ban ---
  // Poros yang terbebani lebih punya koefisien gesek lebih kecil, yang ringan lebih besar
  const peka = (Fz, F0) => Math.pow(Fz / F0, -PEKA_BEBAN), pF = peka(FzF, Ft * f.b / f.Lw), pR = st.handbrake || st.bebas > 0 ? 1 : peka(FzR, Ft * f.a / f.Lw);
  const gaya = (k, vl, n, Fz, pa) => { const kk = k / PUNCAK_K, aa = (vl / n) / pa, rho = Math.hypot(kk, aa) + 1e-6, F = mu * kepekaan * Fz * kurva(rho) / rho; return [F * kk, -F * aa, rho]; };
  // Percepatan memindahkan jatah grip: poros belakang yang menarik gas penuh lebih mudah lepas
  const [FxF, FyF, rF] = gaya(kF, vFl, nF, FzF * pF, PUNCAK_F), [FxR, FyR, rR] = gaya(kR, vRl, nR, FzR * pR * (st.handbrake ? GRIP_REM_TANGAN : GRIP_BELAKANG), PUNCAK_R);
  st.slipF = rF; st.slipR = rR;
  // Putaran roda diselesaikan implisit supaya stabil saat roda hampir berhenti
  const putar = (w, M, rem2, Fx, n, Fz, I) => { const K = mu * Fz * 2.82 / PUNCAK_K * f.R * f.R / n, q = w + dt * (M - Fx * f.R) / I / (1 + dt * K / I), b = rem2 * dt / I / (1 + dt * K / I); return Math.abs(q) <= b ? 0 : q - Math.sign(q) * b; };
  // Torsi dibagi ke poros depan dan belakang; inersia mesin menempel ke poros yang digerakkan
  const kd = f.depan, kb = 1 - kd, Im = terkunci && st.shiftCutTimer <= 0 ? f.w.inersia * rasio * rasio : 0, Mp = T * rasio * 0.91, sr = seret * Math.abs(rasio);
  st.wF = putar(st.wF, Mp * kd, remF + sr * kd, FxF, nF, FzF, f.Iroda + Im * kd);
  st.wR = putar(st.wR, Mp * kb, remR + sr * kb, FxR, nR, FzR, f.Iroda + Im * kb);

  // --- Jumlah gaya ---
  const udara = f.cd * (st.slipstream ? 0.72 : 1) * u * au, guling = 230 * clamp(u, -1, 1) * (bahu ? 2.2 : 1);
  const FxB = FxF * cd + FyF * sd, FyB = FyF * cd - FxF * sd;
  const Fx = FxB + FxR - udara - guling - f.m * G * Math.sin(st.lereng);
  const Fy = FyB + FyR + f.m * G * Math.sin(st.miring);
  const ax = Fx / f.m, ay = Fy / f.m;
  st.vel.x += (fx * ax + rx * ay) * dt; st.vel.z += (fz * ax + rz * ay) * dt;
  let Mz = -f.a * FyB + f.b * FyR;
  if (bantuan && au > 8) Mz -= f.Iz * clamp(r - Math.sign(d) * Math.min(Math.abs(u * d / f.Lw), ayM / au), -2, 2) * (1.7 - 1.45 * Math.min(1, st.bebas || 0)) * bantuan; // peredam oleng ringan
  // Kontrol stabilitas: menahan ekor yang mulai lepas. Rem tangan mematikannya sebentar supaya drift tetap bisa disengaja.
  st.bebas = st.handbrake ? 1.15 : Math.max(0, (st.bebas || 0) - dt);
  if (bantuan && au > 8) { const lebih = Math.min(0.4, Math.abs(aR) - PUNCAK_R * 1.05); if (lebih > 0) Mz -= f.Iz * Math.sign(aR) * lebih * 34 * bantuan * bantuan * (1 - Math.min(1, st.bebas)); }
  st.yawRate = r + Mz / f.Iz * dt; if (au < 1.2 && st.throttle < 0.05) st.yawRate *= 1 - dt * 8;
  st.yaw += st.yawRate * dt; st.pos.x += st.vel.x * dt; st.pos.z += st.vel.z * dt;
  if (st.brake > 0.05 && st.gear > 0 && au < 0.35 && st.throttle < 0.05) st.vel.multiplyScalar(1 - Math.min(1, dt * 20));
  st.axHalus += (ax - st.axHalus) * Math.min(1, dt * 12); st.ayHalus += (ay - st.ayHalus) * Math.min(1, dt * 12);

  // --- Jalan dan dinding ---
  track.proyeksi(st.pos.x, st.pos.z, st.trackS, p); st.trackS = p.s; st.lateral = p.lateral; dinding(st, track, p);
}

/** Setengah lebar dan setengah panjang bodi, untuk dinding dan tumbukan. */
const UKURAN = [0.98, 2.28], ukuran = (c) => c.spec?.physics.setengah || UKURAN;
function dinding(st, track, p) {
  if (p.lateral > track.wallLeft + 2.6 && p.lateral < track.wallRight - 2.6) return;
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), kx = -fz, kz = fx, f = siapkan(st.spec), [SW, SL] = ukuran(st);
  for (const sf of [1, -1]) for (const sk of [1, -1]) {
    const ox = fx * SL * sf + kx * SW * sk, oz = fz * SL * sf + kz * SW * sk, lat = p.lateral + ox * p.rx + oz * p.rz;
    const sisi = lat < track.wallLeft ? -1 : lat > track.wallRight ? 1 : 0; if (!sisi) continue;
    const dalam = sisi < 0 ? track.wallLeft - lat : lat - track.wallRight, nx = -p.rx * sisi, nz = -p.rz * sisi;
    st.pos.x += nx * dalam; st.pos.z += nz * dalam; p.lateral += -sisi * dalam;
    const vx = st.vel.x + st.yawRate * oz, vz = st.vel.z - st.yawRate * ox, vn = vx * nx + vz * nz; if (vn >= 0) continue;
    const rn = oz * nx - ox * nz, J = -(1.12 * vn) / (1 / f.m + rn * rn / f.Iz), tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = oz * tx - ox * tz, Jt = clamp(-vt / (1 / f.m + rt * rt / f.Iz), -0.22 * J, 0.22 * J);
    impuls(st, nx * J + tx * Jt, nz * J + tz * Jt, ox, oz);
    st.wallHitIntensity = Math.max(st.wallHitIntensity, Math.min(1, -vn / 9)); st.wallScrape = Math.min(1, st.wallScrape + 0.12); st.wallSide = sisi;
  }
  st.lateral = p.lateral;
}

export function stepCarPhysics(st, input, track, dt, { raceTime, totalLaps, canMove, allCars, bantuan = 1 }) {
  const f = siapkan(st.spec), ps = st.spec.physics;
  st.wallHitIntensity = 0; st.wallScrape = Math.max(0, st.wallScrape - dt * 5); st.carHitIntensity = 0; st.kerbIntensity = 0;
  st.shiftPopTimer = Math.max(0, st.shiftPopTimer - dt); st.shiftCutTimer = Math.max(0, st.shiftCutTimer - dt); st.waktuGigi += dt;
  let gas = clamp(input.throttle || 0, 0, 1), rem = clamp(input.brake || 0, 0, 1);
  if (st.gear < 0) [gas, rem] = [rem, gas]; // mundur: pedal rem menjadi gas
  st.throttle += clamp(gas - st.throttle, -9 * dt, 6.5 * dt); st.brake += clamp(rem - st.brake, -12 * dt, 7.5 * dt); st.handbrake = Boolean(input.handbrake);

  if (!canMove) {
    const rd = f.w.langsam + st.throttle * (ps.redlineRpm * 0.62 - f.w.langsam), goyang = st.throttle > 0.9 ? Math.sin(raceTime * 0 + performance.now() * 0.045) * 260 : 0;
    st.rpm += (rd + goyang - st.rpm) * Math.min(1, dt * 7); st.bebanMesin = st.throttle * 0.6; st.onLimiter = false; st.steerInput += ((input.steer || 0) - st.steerInput) * Math.min(1, dt * 5); st.wheelSteerRad = st.steerInput * 0.36; st.pitch = -st.throttle * 0.004; return null;
  }

  // Angin belakang mobil lain
  const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw); st.slipstream = false;
  if (st.speed > 34 && allCars) for (const o of allCars) { if (o === st) continue; const dx = o.pos.x - st.pos.x, dz = o.pos.z - st.pos.z, dp = dx * fx + dz * fz; if (dp > 4.5 && dp < 32 && Math.abs(-dx * fz + dz * fx) < 1.9) { st.slipstream = true; break; } }
  st.boost = Boolean(input.boost) && st.speed > 12 && st.ers > 0.02 && st.throttle > 0.3;
  st.ers = clamp(st.ers + dt * (st.boost ? -0.2 : 0.022 + (st.brake > 0.2 && st.speed > 15 ? 0.13 : 0) + (st.slipstream ? 0.03 : 0)), 0, 1);

  // Girboks
  const lama = st.gear;
  if (st.gear > 0) {
    const rpmRoda = Math.abs(st.wR * (1 - f.depan) + st.wF * f.depan) * f.gigi[st.gear] * 30 / Math.PI, lantai = Math.max(0, st.speed) * f.gigi[st.gear] / f.R * 30 / Math.PI;
    if (input.manual) { if (input.shiftUp && st.gear < f.nGigi) st.gear++; if (input.shiftDown && st.gear > 1 && st.speed < f.vGigi[st.gear - 1] * 1.02) st.gear--; }
    else if (st.shiftCutTimer <= 0) {
      if (st.gear < f.nGigi && lantai > ps.redlineRpm * (0.80 + 0.165 * st.throttle) && rpmRoda > ps.redlineRpm * 0.78 && st.waktuGigi > 0.28 && st.throttle > 0.05) st.gear++;
      else if (st.gear > 1 && st.speed < f.vGigi[st.gear - 1] * (st.brake > 0.2 ? 0.86 : st.throttle > 0.8 ? 0.80 : 0.62) && st.waktuGigi > (st.brake > 0.2 ? 0.16 : 0.45)) st.gear--;
    }
    if (st.speed < 0.6 && rem > 0.5 && gas < 0.1) { st.mundur = (st.mundur || 0) + dt; if (st.mundur > 0.25) st.gear = -1; } else st.mundur = 0;
  } else if (st.speed > -0.8 && gas < 0.1 && rem > 0.5) st.gear = 1;
  if (st.gear !== lama) { st.waktuGigi = 0; st.shiftDir = st.gear > lama ? 1 : -1; if (st.speed > 6) { st.shiftPopTimer = 0.22; st.shiftCutTimer = st.shiftDir > 0 ? 0.055 : 0.07; } if (st.gear < 0 || lama < 0) st.throttle = st.brake = 0; }

  const vSebelum = st.vel.x * fx + st.vel.z * fz; let s0 = st.trackS;
  st.sisa = Math.min(0.06, st.sisa + dt); while (st.sisa >= H) { langkah(st, input, track, H, f, bantuan); st.sisa -= H; }
  ikutiJalan(st, st.pr);

  const nx = -Math.sin(st.yaw), nz = -Math.cos(st.yaw);
  st.speed = st.vel.x * nx + st.vel.z * nz; st.lateralSpeed = -st.vel.x * nz + st.vel.z * nx; st.spin += st.wR * dt;
  st.topSpeedKmh = Math.max(st.topSpeedKmh, Math.abs(st.speed) * 3.6); st.latG = st.ayHalus / G; st.longG = st.axHalus / G;
  const al = Math.abs(st.lateral); st.surface = al > 6.0 ? 'BAHU JALAN' : 'ASPAL';
  // Marka getar di garis tepi, terasa di kamera dan terdengar
  if (Math.abs(st.speed) > 8) { const tepi = Math.min(Math.abs(al + 0.82 - 5.72), Math.abs(al - 0.82 - 5.72)); if (tepi < 0.24) st.kerbIntensity = Math.min(1, Math.abs(st.speed) / 45); }
  st.slipRatio = clamp((Math.max(st.slipF * 0.9, st.slipR) - 0.75) / 1.1, 0, 1) * (Math.abs(st.speed) > 4 || Math.abs(st.wR * f.R - st.speed) > 3 ? 1 : 0);
  st.drifting = Math.abs(st.speed) > 11 && Math.abs(Math.atan2(st.lateralSpeed, Math.abs(st.speed))) > 0.14;

  // Suspensi: badan mobil bergerak di atas roda
  const kasar = (Math.random() - 0.5) * Math.min(1, Math.abs(st.speed) / 60) * (al > 6 ? 0.9 : 0.34) + st.kerbIntensity * (Math.random() - 0.5) * 2.2;
  const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
  for (let i = 0; i < n; i++) {
    st.pitchVel += ((clamp(-st.axHalus * 0.00165, -0.022, 0.032) - st.pitch) * 230 - st.pitchVel * 17) * h + kasar * 0.012 * h * 60; st.pitch += st.pitchVel * h;
    st.rollVel += ((clamp(-st.ayHalus * 0.0016, -0.034, 0.034) - st.roll) * 210 - st.rollVel * 16) * h; st.roll += st.rollVel * h;
    st.heaveVel += (-(st.heave + 0.012 * Math.min(1, (st.speed / 75) ** 2)) * 420 - st.heaveVel * 22) * h + kasar * 0.10 * h * 60 * 0.3; st.heave += st.heaveVel * h;
  }
  const diKota = track.apakahKota ? track.apakahKota(st.trackS) : false;
  const ji = Math.floor((st.trackS + 17.5) / 35); if (ji !== st.lastJointIdx) { st.lastJointIdx = ji; if (!diKota && Math.abs(st.speed) > 12) { st.heaveVel -= 0.12; st.sambungan = 1; } }

  // Garis finis, putaran sirkuit tertutup, arah salah
  const newS = st.trackS, maju = nx * st.pr.tx + nz * st.pr.tz;
  if (maju < -0.35 && st.speed > 3) { st.wrongWayTimer += dt; if (st.wrongWayTimer > 0.8) st.wrongWay = true; } else { st.wrongWayTimer = 0; st.wrongWay = false; }
  let kejadian = null;
  if (track.tutup) {
    const fLap = newS / track.length;
    if (fLap > 0.20 && fLap < 0.45) st.checkpointMask |= 1;
    if (fLap > 0.45 && fLap < 0.72) st.checkpointMask |= 2;
    if (fLap > 0.72 && fLap < 0.96) st.checkpointMask |= 4;
    if (s0 > track.length * 0.78 && newS < track.length * 0.22 && (st.checkpointMask & 6) === 6) {
      const lapTime = raceTime - st.lapStartTime;
      st.lastLapTime = lapTime;
      const isBest = lapTime < st.bestLapTime;
      if (isBest) st.bestLapTime = lapTime;
      st.lapStartTime = raceTime;
      st.checkpointMask = 0;
      st.lap++;
      if (totalLaps > 0 && st.lap > totalLaps && !st.finished) {
        st.finished = true; st.finishTime = raceTime;
        kejadian = { type: 'FINISH', lapTime: raceTime, isBest: true };
      } else {
        kejadian = { type: 'LAP', lap: st.lap - 1, lapTime, isBest };
      }
    }
    const progLap = (st.lap === 1 && !(st.checkpointMask & 2) && newS > track.length * 0.82) ? (newS - track.length) : newS;
    const targetProg = totalLaps > 0 ? totalLaps * track.length : track.length;
    st.totalProgress = st.finished ? targetProg + 10000 - st.finishTime : (st.lap - 1) * track.length + progLap;
  } else {
    if (newS >= track.finis && !st.finished) { st.finished = true; st.finishTime = st.bestLapTime = st.lastLapTime = raceTime; kejadian = { type: 'FINISH', lapTime: raceTime, isBest: true }; }
    st.totalProgress = st.finished ? track.finis - track.mulai + 10000 - st.finishTime : newS - track.mulai;
  }
  return kejadian;
}

/** Tumbukan dua kotak berorientasi (SAT). b boleh kendaraan lalu lintas yang bermassa besar. */
const _sudut = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
export function tabrakKotak(a, b, A = ukuran(a), B = ukuran(b)) {
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z; if (dx * dx + dz * dz > (A[1] + B[1] + 0.6) ** 2) return null;
  const sb = (y) => [[Math.cos(y), -Math.sin(y)], [-Math.sin(y), -Math.cos(y)]], X = sb(a.yaw), Y = sb(b.yaw); let min = Infinity, n = null;
  for (const [ax, az] of [...X, ...Y]) { const d = dx * ax + dz * az, ra = A[0] * Math.abs(X[0][0] * ax + X[0][1] * az) + A[1] * Math.abs(X[1][0] * ax + X[1][1] * az), rb = B[0] * Math.abs(Y[0][0] * ax + Y[0][1] * az) + B[1] * Math.abs(Y[1][0] * ax + Y[1][1] * az), o = ra + rb - Math.abs(d); if (o <= 0) return null; if (o < min) { min = o; n = d < 0 ? [-ax, -az] : [ax, az]; } }
  // titik sentuh: rata-rata sudut yang masuk ke kotak lawan
  let px = 0, pz = 0, c = 0; const masuk = (P, p, K, q, k) => { for (const [i, j] of _sudut) { const x = P.pos.x + p[0][0] * K[0] * i + p[1][0] * K[1] * j, z = P.pos.z + p[0][1] * K[0] * i + p[1][1] * K[1] * j, Q = P === a ? b : a, ex = x - Q.pos.x, ez = z - Q.pos.z; if (Math.abs(ex * q[0][0] + ez * q[0][1]) < k[0] + 0.05 && Math.abs(ex * q[1][0] + ez * q[1][1]) < k[1] + 0.05) { px += x; pz += z; c++; } } };
  masuk(a, X, A, Y, B); masuk(b, Y, B, X, A); if (!c) { px = (a.pos.x + b.pos.x) / 2; pz = (a.pos.z + b.pos.z) / 2; c = 1; }
  return { nx: n[0], nz: n[1], dalam: min, px: px / c, pz: pz / c };
}
export function pantulkan(a, b, k, mb = null, Ib = null) {
  const fa = siapkan(a.spec), fb = mb ? { m: mb, Iz: Ib } : siapkan(b.spec), { nx, nz } = k, ra = [k.px - a.pos.x, k.pz - a.pos.z], rb = [k.px - b.pos.x, k.pz - b.pos.z], bag = fb.m / (fa.m + fb.m);
  a.pos.x -= nx * k.dalam * bag; a.pos.z -= nz * k.dalam * bag; b.pos.x += nx * k.dalam * (1 - bag); b.pos.z += nz * k.dalam * (1 - bag);
  const vx = b.vel.x + b.yawRate * rb[1] - a.vel.x - a.yawRate * ra[1], vz = b.vel.z - b.yawRate * rb[0] - a.vel.z + a.yawRate * ra[0], vn = vx * nx + vz * nz; if (vn >= 0) return 0;
  const ca = ra[1] * nx - ra[0] * nz, cb = rb[1] * nx - rb[0] * nz, J = -1.18 * vn / (1 / fa.m + 1 / fb.m + ca * ca / fa.Iz + cb * cb / fb.Iz), tx = -nz, tz = nx, Jt = clamp(-(vx * tx + vz * tz) * fa.m * 0.3, -0.25 * J, 0.25 * J), jx = nx * J + tx * Jt, jz = nz * J + tz * Jt;
  a.vel.x -= jx / fa.m; a.vel.z -= jz / fa.m; a.yawRate -= clamp((ra[1] * jx - ra[0] * jz) / fa.Iz, -1.3, 1.3); b.vel.x += jx / fb.m; b.vel.z += jz / fb.m; b.yawRate += clamp((rb[1] * jx - rb[0] * jz) / fb.Iz, -1.3, 1.3);
  return Math.min(1, -vn / 11);
}
export function resolveCarCollisions(cars) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const k = tabrakKotak(cars[i], cars[j]); if (!k) continue; const h = pantulkan(cars[i], cars[j], k); for (const c of [cars[i], cars[j]]) c.carHitIntensity = Math.max(c.carHitIntensity, h); }
}
