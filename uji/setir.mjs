// Rasa setir papan ketik memakai setelan pemain (bukan AI): node --import ./uji/three-node.mjs uji/setir.mjs
// Jalan uji lurus, datar, tanpa dinding. Setir tidak boleh membaca bentuk jalan: tanpa tombol, mobil harus tetap lurus.
import { TRACK_CATALOG, buatLintasan } from '../js/track.js';
import { CAR_CATALOG as KATALOG, specBalap } from '../js/katalog.js';
import { createCarPhysicsState, stepCarPhysics, setirBantu } from '../js/physics.js';
globalThis.performance ??= { now: () => 0 };
const lurus = { ...TRACK_CATALOG[0], halfWidth: 9e3, wallLeft: -9e3, wallRight: 9e3 }, jalur = []; for (let z = 4000; z >= -8000; z -= 6) jalur.push(0, 0, z);
const L = { ...buatLintasan(lurus, { jalur, gerbang: [], awal: 300, akhir: 1e6, atas: [], layang: [] }), basah: 0 }; L.bank.fill(0);
const dt = 1 / 60, der = 57.3, CAR_CATALOG = KATALOG.map((c) => specBalap({ id: c.id })), cukup = (spec, v) => v / 3.6 < spec.physics.topSpeed;
const jalan = (spec, kmh, stabil, tekan, total, gas = 1, rem = 0) => {
  const v = kmh / 3.6, s = createCarPhysicsState(spec, { isPlayer: true }); s.pos.set(0, 0, 3500); L.proyeksi(0, 3500, null, s.pr); s.trackS = s.pr.s; s.vel.z = -v; s.wF = s.wR = v / 0.35; s.speed = v; s.gear = v > 60 ? 5 : v > 45 ? 4 : v > 30 ? 3 : 2;
  let slip = 0, g = 0, slipAkhir = 0; for (let t = 0; t < total; t += dt) { let st = t < tekan ? 1 : 0; if (stabil) st = setirBantu(s, L, st, dt); stepCarPhysics(s, { steer: st, throttle: gas, brake: rem }, L, dt, { raceTime: t, totalLaps: 9, canMove: true, allCars: null, bantuan: stabil ? 0.35 : 0 }); slipAkhir = Math.abs(Math.atan2(s.lateralSpeed, Math.max(1, Math.abs(s.speed)))) * der; slip = Math.max(slip, slipAkhir); if (t < tekan) g = Math.max(g, Math.abs(s.latG)); }
  return { slip, slipAkhir, putar: Math.abs(s.yaw) * der, geser: Math.abs(s.pos.x), g, laju: s.speed * 3.6 };
};
const f = (x, n = 0) => +x.toFixed(n); let gagal = 0;
for (const stabil of [false, true]) {
  const baris = [];
  for (const spec of process.argv[2] === 'semua' ? CAR_CATALOG : [CAR_CATALOG[0], CAR_CATALOG[3]]) for (const v of [60, 100, 150, 200, 250].filter((v) => cukup(spec, v))) {
    const ketuk = jalan(spec, v, stabil, 0.12, 1.2), sedang = jalan(spec, v, stabil, 0.4, 2), tahan = jalan(spec, v, stabil, 1.5, 3), diam = jalan(spec, v, stabil, 0, 2);
    const buruk = [tahan.slip > 14 && 'selip', tahan.slipAkhir > 3 && 'tidak pulih', diam.putar > 0.1 && 'tidak lurus'].filter(Boolean); gagal += buruk.length;
    baris.push({ mobil: spec.shortName, kmh: v, 'ketuk 0,12s putar°': f(ketuk.putar, 1), 'geser m': f(ketuk.geser, 1), 'tekan 0,4s putar°': f(sedang.putar, 1), 'tahan 1,5s selip°': f(tahan.slip, 1), 'g maks': f(tahan.g, 2), 'selip sisa°': f(tahan.slipAkhir, 1), 'laju akhir': f(tahan.laju), nilai: buruk.join(', ') || 'ok' });
  }
  console.log(stabil ? 'STABIL' : 'MURNI'); console.table(baris);
}
// Lepas gas, gas separuh, atau rem sambil berbelok: mobil tidak boleh berputar sendiri, di mode apa pun
const lepas = []; for (const spec of CAR_CATALOG) for (const stabil of [false, true]) for (const [gas, rem] of [[0, 0], [0.4, 0], [1, 0], [0, 0.4], [0, 1]]) { let slip = 0, sisa = 0; for (const v of [60, 100, 150, 200, 250].filter((v) => cukup(spec, v))) for (const tekan of [0.4, 1.5]) { const r = jalan(spec, v, stabil, tekan, tekan + (rem ? 0.8 : 1.5), gas, rem); slip = Math.max(slip, r.slip); sisa = Math.max(sisa, r.slipAkhir); } if (slip > (rem ? 20 : 14) || sisa > (rem ? 8 : 3)) { gagal++; console.log('GAGAL PADA', spec.shortName, stabil, gas, rem, slip, sisa); } lepas.push({ mobil: spec.shortName, mode: stabil ? 'stabil' : 'murni', gas, rem, 'selip maks°': f(slip, 1), 'sisa°': f(sisa, 1) }); }
console.table(lepas);
console.log(gagal ? `GAGAL ${gagal}` : 'LULUS'); process.exit(gagal ? 1 : 0);
