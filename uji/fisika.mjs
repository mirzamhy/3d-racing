// Uji angka fisika: node --import ./uji/three-node.mjs uji/fisika.mjs
import { TRACK_CATALOG, buatLintasan } from '../js/track.js';
import { CAR_CATALOG as KATALOG, specBalap } from '../js/katalog.js';
import { createCarPhysicsState, placeCarOnGrid, stepCarPhysics, resolveCarCollisions } from '../js/physics.js';
globalThis.performance ??= { now: () => 0 };
const lurus = { ...TRACK_CATALOG[0], halfWidth: 9e3, wallLeft: -9e3, wallRight: 9e3 }, jalur = []; for (let z = 4000; z >= -8000; z -= 6) jalur.push(0, 0, z);
const L = { ...buatLintasan(lurus, { jalur, gerbang: [], awal: 300, akhir: 1e6, atas: [], layang: [] }), basah: 0 };
L.bank.fill(0); // jalan uji dibuat datar supaya tarikan ke samping yang terukur murni dari mobil
const dt = 1 / 60, opsi = (t) => ({ raceTime: t, totalLaps: 9, canMove: true, allCars: null });
const baru = (spec, v = 0) => { const s = createCarPhysicsState(spec); s.pos.set(0, 0, 3500); L.proyeksi(0, 3500, null, s.pr); s.trackS = s.pr.s; s.yaw = 0; if (v) { s.vel.z = -v; s.wF = s.wR = v / 0.35; s.speed = v; s.gear = v > 60 ? 5 : v > 45 ? 4 : v > 30 ? 3 : 2; } return s; };
const CAR_CATALOG = KATALOG.map((c) => specBalap({ id: c.id })), hasil = [];
for (const spec of CAR_CATALOG) {
  const r = { mobil: spec.shortName };
  let s = baru(spec), t = 0, gigi = '', geserMaks = 0; while (t < 60) { stepCarPhysics(s, { throttle: 1 }, L, dt, opsi(t)); t += dt; const k = s.speed * 3.6; if (!r.t100 && k >= 100) r.t100 = +t.toFixed(2); if (!r.t200 && k >= 200) r.t200 = +t.toFixed(2); geserMaks = Math.max(geserMaks, Math.abs(s.pos.x)); if (t < 25 && !gigi.endsWith(s.gear + '')) gigi += s.gear; }
  r.maks = Math.round(s.speed * 3.6); r.gigi = gigi; r.lari = +geserMaks.toFixed(2);
  for (const v0 of [200, 100].filter((v) => v / 3.6 < spec.physics.topSpeed)) { s = baru(spec, v0 / 3.6); const z = s.pos.z; t = 0; while (s.speed > 0.5 && t < 15) { stepCarPhysics(s, { brake: 1 }, L, dt, opsi(t)); t += dt; } r['rem' + v0] = +(z - s.pos.z).toFixed(1); }
  for (const v0 of [80, 160, 240].filter((v) => v / 3.6 < spec.physics.topSpeed)) { s = baru(spec, v0 / 3.6); t = 0; let g = 0, beta = 0, n = 0; while (t < 5) { stepCarPhysics(s, { steer: 1, throttle: s.speed * 3.6 < v0 ? 0.6 : 0 }, L, dt, opsi(t)); t += dt; if (t > 2) { g += Math.abs(s.latG); n++; } beta = Math.max(beta, Math.abs(Math.atan2(s.lateralSpeed, Math.abs(s.speed)))); } r['g' + v0] = +(g / n).toFixed(2); r['b' + v0] = +(beta * 57.3).toFixed(1); if (!Number.isFinite(s.pos.x)) r.galat = 'NaN'; }
  // Rem tangan di tikungan: harus meluncur lalu pulih, bukan berputar terus
  s = baru(spec, 25); t = 0; let bm = 0; while (t < 3.5) { stepCarPhysics(s, { steer: t < 1.1 ? 1 : 0, handbrake: t > 0.3 && t < 0.9, throttle: t > 0.9 ? 0.6 : 0 }, L, dt, opsi(t)); t += dt; bm = Math.max(bm, Math.abs(Math.atan2(s.lateralSpeed, Math.abs(s.speed)))); } r.drift = +(bm * 57.3).toFixed(0); r.pulih = +(Math.abs(Math.atan2(s.lateralSpeed, s.speed)) * 57.3).toFixed(1);
  hasil.push(r);
}
console.table(hasil);
