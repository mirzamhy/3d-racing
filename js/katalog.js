/**
 * Katalog mobil. Semua mobil versi jalan raya; bodinya dibongkar pasang per panel di garasi.
 * Tenaga, bobot, laju puncak, garis merah, jarak sumbu, dan ukuran bodi memakai angka pabrik. Cengkeram dan rem dibuat setara ban semi-slick.
 * paket: berkas model + letak mata, kamera kap, knalpot, dan jari-jari roda.
 * kokpit di dalam paket: setir dan speedometer balap khusus merek (js/setir.js, js/spido.js). Paket tanpa itu memakai setir dan dasbor dari modelnya sendiri.
 */
const PS = 735.5, M = './assets/models/';
export const CAR_CATALOG = [
  {
    id: 'bmw_m4', kelas: 'Super', brand: 'BMW', name: 'M4 Competition', shortName: 'BMW M4', color: '#1567ad', soundProfile: 'i6',
    desc: 'Jarak sumbu panjang membuatnya paling tenang di laju tinggi. Enam silinder segaris, dua turbo.',
    physics: { mass: 1725, peakPowerW: 510 * PS, topSpeed: 80.6, brakeDecel: 12.6, gripG: 1.34, aeroDownforce: 0.0008, wheelbase: 2.857, redlineRpm: 7200, setengah: [0.94, 2.40] },
    paket: { standar: { nama: 'Standar', glb: M + 'bmw_m4.glb', part: M + 'part/bmw_m4.glb', roda: [0.3375, 0.3395], mata: [0.365, 1.11, 0.27], kap: [0, 1.18, -0.72], knalpot: [[0.33, 0.30, 2.42], [-0.33, 0.30, 2.42]] }, },
  },
  {
    id: 'ferrari_296', kelas: 'Super', brand: 'Ferrari', name: '296 GTB', shortName: 'Ferrari 296', color: '#c4121b', soundProfile: 'v6',
    desc: 'V6 di tengah dibantu motor listrik. Paling bertenaga, paling kuat menikung.',
    physics: { mass: 1550, peakPowerW: 830 * PS, topSpeed: 91.6, brakeDecel: 13.6, gripG: 1.44, aeroDownforce: 0.0011, wheelbase: 2.600, redlineRpm: 8500, setengah: [0.98, 2.28] },
    paket: { standar: { nama: 'Standar', glb: M + 'ferrari_296.glb', part: M + 'part/ferrari_296.glb', roda: [0.3365, 0.354], mata: [0.355, 1.00, 0.25], kap: [0, 1.02, -0.66], knalpot: [[0.06, 0.61, 2.14], [-0.06, 0.61, 2.14]] }, },
  },
  {
    id: 'lamborghini_huracan', kelas: 'Super', brand: 'Lamborghini', name: 'Huracán EVO', shortName: 'Huracán', color: '#70c416', soundProfile: 'v10',
    desc: 'V10 tanpa turbo dengan tenaga puncak di putaran atas. Jaga putarannya tetap tinggi.',
    physics: { mass: 1480, peakPowerW: 640 * PS, topSpeed: 90.3, gerakDepan: 0.3, brakeDecel: 13.4, gripG: 1.42, aeroDownforce: 0.0010, wheelbase: 2.620, redlineRpm: 8500, setengah: [0.97, 2.26] },
    paket: { standar: { nama: 'Standar', glb: M + 'lamborghini_huracan.glb', part: M + 'part/lamborghini_huracan.glb', roda: [0.3275, 0.3455], mata: [0.355, 0.94, 0.12], kap: [0, 1.00, -0.66], knalpot: [[0.352, 0.556, 2.06], [-0.352, 0.556, 2.06]] }, },
  },
  {
    id: 'mercedes_amg_gt', kelas: 'Super', brand: 'Mercedes-AMG', name: 'GT R', shortName: 'AMG GT R', color: '#d9a90a', soundProfile: 'v8',
    desc: 'V8 dua turbo dengan torsi besar sejak putaran rendah. Hidung panjang, pengemudi duduk dekat roda belakang.',
    physics: { mass: 1630, peakPowerW: 585 * PS, topSpeed: 88.3, brakeDecel: 13.2, gripG: 1.38, aeroDownforce: 0.0011, wheelbase: 2.630, redlineRpm: 7000, setengah: [1.00, 2.28] },
    paket: { standar: { nama: 'Standar', catKatalog: true, glb: M + 'mercedes_amg_gt.glb', part: M + 'part/mercedes_amg_gt.glb', roda: [0.3375, 0.3515], mata: [0.355, 1.02, 0.64], kap: [0, 1.06, -0.80], knalpot: [[0.09, 0.31, 2.28], [-0.09, 0.31, 2.28]] }, },
  },
  {
    id: 'nissan_skyline_r34', kelas: 'Sport', brand: 'Nissan', name: 'Skyline GT-R R34', shortName: 'Skyline R34', color: '#1559c9', soundProfile: 'rb26',
    desc: 'RB26 dua turbo, penggerak empat roda. Berat, tetapi stabil dan kuat ditambah tenaga.',
    physics: { mass: 1560, peakPowerW: 280 * PS, topSpeed: 71.0, gerakDepan: 0.28, brakeDecel: 11.6, gripG: 1.20, aeroDownforce: 0.0005, wheelbase: 2.665, redlineRpm: 8000, setengah: [0.90, 2.30] },
    paket: { standar: { nama: 'Standar', glb: M + 'nissan_skyline_r34.glb', part: M + 'part/nissan_skyline_r34.glb', roda: [0.320, 0.320], mata: [0.37, 1.06, 0.36], kap: [0, 1.16, -0.62], knalpot: [[-0.55, 0.28, 2.30]] } },
  },
  {
    id: 'toyota_gr86', kelas: 'Sport', brand: 'Toyota', name: 'GT86 Turbo', shortName: 'GT86', color: '#8d949b', soundProfile: 'flat4',
    desc: 'Flat-4 2,0 liter yang sudah diberi turbo. Ringan dan mudah digeser.',
    physics: { mass: 1290, peakPowerW: 300 * PS, topSpeed: 69.5, brakeDecel: 12.0, gripG: 1.26, aeroDownforce: 0.0009, wheelbase: 2.575, redlineRpm: 7400, setengah: [0.97, 2.20] },
    paket: { standar: { nama: 'Standar', glb: M + 'toyota_gr86.glb', part: M + 'part/toyota_gr86.glb', roda: [0.317, 0.317], mata: [0.355, 1.03, 0.24], kap: [0, 1.12, -0.66], knalpot: [[0.55, 0.28, 2.15], [-0.55, 0.28, 2.15]] } },
  },
  {
    id: 'bmw_m3_e30', kelas: 'Sport', brand: 'BMW', name: 'M3 E30 Sport Evolution', shortName: 'M3 E30', color: '#b01414', soundProfile: 'i4s',
    desc: 'Empat silinder 2,5 liter tanpa turbo. Tenaganya paling kecil di kelasnya, tetapi paling ringan dan lincah.',
    physics: { mass: 1200, peakPowerW: 238 * PS, topSpeed: 68.9, gigi: 5, brakeDecel: 11.6, gripG: 1.22, aeroDownforce: 0.0005, wheelbase: 2.562, redlineRpm: 7000, setengah: [0.85, 2.18] },
    paket: { standar: { nama: 'Standar', glb: M + 'bmw_m3_e30.glb', part: M + 'part/bmw_m3_e30.glb', roda: [0.297, 0.297], mata: [-0.36, 1.07, 0.30], kap: [0, 1.14, -0.62], knalpot: [[-0.5, 0.25, 2.14]] } },
  },
  {
    id: 'honda_brio_rs', kelas: 'Harian', brand: 'Honda', name: 'Brio RS', shortName: 'Brio RS', color: '#e2571c', soundProfile: 'i4',
    desc: 'Mesin 1,2 liter 90 PS, penggerak roda depan. Lawannya sesama Brio, jadi yang menentukan jalur dan pengereman.',
    physics: { mass: 975, peakPowerW: 90 * PS, topSpeed: 47.5, gigi: 5, gerakDepan: 1, brakeDecel: 10.4, gripG: 1.06, aeroDownforce: 0.0002, wheelbase: 2.405, redlineRpm: 6500, setengah: [0.84, 1.90] },
    paket: { standar: { nama: 'Standar', glb: M + 'honda_brio_rs.glb', part: M + 'part/honda_brio_rs.glb', roda: [0.292, 0.292], mata: [0.335, 1.19, 0.14], kap: [0, 1.28, -0.66], knalpot: [[-0.5, 0.22, 1.9]] } },
  },
];
export const KELAS = ['Super', 'Sport', 'Harian'];
export const cariMobil = (id) => CAR_CATALOG.find((c) => c.id === id);
/** Nama lama sebelum mobilnya berubah menjadi versi jalan raya, supaya pilihan yang tersimpan tetap terbaca. */
export const ID_LAMA = { bmw_m4_gt3: 'bmw_m4', ferrari_296_gt3: 'ferrari_296', lamborghini_huracan_gt3: 'lamborghini_huracan', mercedes_amg_gt3: 'mercedes_amg_gt' };

export const WARNA = [
  ['Putih Mutiara', '#eaeced'], ['Abu Kapur', '#c2c5c8'], ['Perak Metalik', '#9aa2a9'], ['Abu Baja', '#4a5058'], ['Grafit Doff', '#25292e'], ['Hitam Obsidian', '#08090b'], ['Merah Corsa', '#c2121b'],
  ['Oranye Papaya', '#e86214'], ['Kuning Giallo', '#eab60c'], ['Hijau British', '#144d2e'], ['Toska Laguna', '#0f8a92'], ['Biru Marina', '#1559c9'], ['Biru Malam', '#0c1f4d'], ['Ungu Amethyst', '#56238f'],
];
export const UPGRADE_SPECS = {
  mesin: [
    { id: 0, nama: 'Standar', ket: 'Setelan pabrik', power: 1.0, top: 1.0 },
    { id: 1, nama: 'Stage 1 ECU', ket: '+12% tenaga, +4% top speed', power: 1.12, top: 1.04 },
    { id: 2, nama: 'Stage 2 Twin-Scroll', ket: '+24% tenaga, +8% top speed', power: 1.24, top: 1.08 },
    { id: 3, nama: 'Race Spec', ket: '+36% tenaga, +12% top speed', power: 1.36, top: 1.12 },
  ],
  ban: [
    { id: 0, nama: 'Semi-Slick', ket: 'Ban jalan raya performa', grip: 1.0 },
    { id: 1, nama: 'Sport Cup', ket: '+6% cengkeram tikungan', grip: 1.06 },
    { id: 2, nama: 'Race Slick', ket: '+12% cengkeram balap', grip: 1.12 },
  ],
  rem: [
    { id: 0, nama: 'Standar', ket: 'Kaliper pabrik', brake: 1.0 },
    { id: 1, nama: 'Carbon Ceramic', ket: '+10% daya rem', brake: 1.10 },
    { id: 2, nama: 'Endurance Race', ket: '+18% daya rem', brake: 1.18 },
  ],
  bobot: [
    { id: 0, nama: 'Standar', ket: 'Bobot asli pabrikan', mass: 1.0 },
    { id: 1, nama: 'Street Light', ket: '−6% bobot bodi', mass: 0.94 },
    { id: 2, nama: 'Race Strip', ket: '−12% bobot balap', mass: 0.88 },
  ],
};
/**
 * Mobil tersusun dari panel: bumper, kap, spatbor, pintu, samping, atap, bagasi, ditambah part aero yang menempel. Nilai null di garasi = bawaan pabrik.
 * bobot dalam kg, tekan menambah aeroDownforce, laju mengalikan laju puncak, cengkeram mengalikan gripG (tapak ban lebih lebar).
 * Akhiran karbon memakai bentuk yang sama dari serat karbon; lebar dan xlebar adalah panel aslinya yang dilebarkan (js/lebar.js); nilai lain berasal dari alat/part.py.
 */
const KARBON = (bobot) => ({ karbon: { nama: 'Carbon', bobot } });
const LEBAR = (kg) => ({ lebar: { nama: 'Wide', bobot: kg, laju: 0.998, cengkeram: 1.008 }, lebar_karbon: { nama: 'Wide Carbon', bobot: -kg, laju: 0.998, cengkeram: 1.008 }, xlebar: { nama: 'Extra Wide', bobot: kg * 2, laju: 0.996, cengkeram: 1.016 }, xlebar_karbon: { nama: 'Extra Wide Carbon', bobot: -kg * 0.5, laju: 0.996, cengkeram: 1.016 } });
const BUMPER = { lebar: { nama: 'Wide', bobot: 2, tekan: 0.00004, laju: 0.998 }, lebar_karbon: { nama: 'Wide Carbon', bobot: -4, tekan: 0.00004, laju: 0.998 }, xlebar: { nama: 'Extra Wide', bobot: 4, tekan: 0.00007, laju: 0.996 } };
export const PART = {
  bemper: { nama: 'Front Bumper', isi: { ...KARBON(-5), ...BUMPER } },
  bibir: { nama: 'Front Splitter', isi: { gt3: { nama: 'Splitter', bobot: 4, tekan: 0.00018, laju: 0.997 }, tanpa: { nama: 'Tanpa', bobot: -1, tekan: -0.00003 } } },
  kanard: { nama: 'Canards', isi: { gt3: { nama: 'Canards', bobot: 1, tekan: 0.00006, laju: 0.998 } } },
  kap: { nama: 'Hood', isi: { ...KARBON(-7), gt3: { nama: 'Vented', bobot: -1, tekan: 0.00002 }, gt3_karbon: { nama: 'Vented Carbon', bobot: -8, tekan: 0.00002 } } },
  spatbor: { nama: 'Front Fenders', isi: { ...KARBON(-4), ...LEBAR(3) } },
  pintu: { nama: 'Doors', isi: KARBON(-12) },
  spion: { nama: 'Mirrors', isi: KARBON(-1) },
  skirt: { nama: 'Side Skirts', isi: { gt3: { nama: 'Blade Skirts', bobot: 4, tekan: 0.00005 } } },
  samping: { nama: 'Rear Quarters', isi: { ...KARBON(-6), ...LEBAR(4) } },
  atap: { nama: 'Roof', isi: KARBON(-5) },
  bagasi: { nama: 'Trunk', isi: KARBON(-5) },
  sayap: { nama: 'Rear Wing', isi: { ducktail: { nama: 'Ducktail', bobot: 2, tekan: 0.00009, laju: 0.998 }, ducktail_karbon: { nama: 'Ducktail Carbon', bobot: 1, tekan: 0.00009, laju: 0.998 }, gt: { nama: 'Street Wing', bobot: 6, tekan: 0.00022, laju: 0.990 }, gt3: { nama: 'Swan-Neck Wing', bobot: 8, tekan: 0.00035, laju: 0.985 }, tanpa: { nama: 'Tanpa', bobot: -4, tekan: -0.00006, laju: 1.003 } } },
  buritan: { nama: 'Rear Bumper', isi: { ...KARBON(-5), ...BUMPER } },
  difuser: { nama: 'Diffuser', isi: { gt3: { nama: 'Race Diffuser', bobot: 4, tekan: 0.00014 }, tanpa: { nama: 'Tanpa', bobot: -2, tekan: -0.00004 } } },
};
/** Satu set lengkap untuk tombol Full Kit. */
export const KIT = { bemper: 'lebar', bibir: 'gt3', kanard: 'gt3', kap: 'gt3', spatbor: 'xlebar', skirt: 'gt3', samping: 'xlebar', atap: 'karbon', sayap: 'gt3', buritan: 'lebar', difuser: 'gt3' };
/** Simpanan dari versi sebelumnya: paket bodi balap menjadi set lengkap, overfender menjadi spatbor dan samping lebar. */
export function pindahkanDandan(d = {}) {
  const { paket, lebar, ...baru } = d; if (paket === 'gt3') Object.assign(baru, KIT); if (/^gt3/.test(lebar || '')) { const v = /karbon$/.test(lebar) ? 'xlebar_karbon' : 'xlebar'; baru.spatbor ||= v; baru.samping ||= v; } if (baru.skirt === 'tanpa') delete baru.skirt; return baru;
}
/** Jumlah efek semua part yang terpasang. */
export function efekPart(dandan = {}) {
  const E = { bobot: 0, tekan: 0, laju: 1, cengkeram: 1 }, D = dandan;
  for (const k in PART) { const p = PART[k].isi[D[k]]; if (!p) continue; E.bobot += p.bobot || 0; E.tekan += p.tekan || 0; E.laju *= p.laju || 1; E.cengkeram *= p.cengkeram || 1; }
  return E;
}
/** Gaya tekan (N) per kuadrat laju; rumus yang sama dipakai js/physics.js. */
export const gayaTekan = (fisik) => 1.75 + (fisik.aeroDownforce - 0.0022) * 700;
export function terapkanUpgradeFisik(fisik, dandan = {}) {
  const m = UPGRADE_SPECS.mesin[dandan.upMesin | 0] || UPGRADE_SPECS.mesin[0];
  const b = UPGRADE_SPECS.ban[dandan.upBan | 0] || UPGRADE_SPECS.ban[0];
  const r = UPGRADE_SPECS.rem[dandan.upRem | 0] || UPGRADE_SPECS.rem[0];
  const w = UPGRADE_SPECS.bobot[dandan.upBobot | 0] || UPGRADE_SPECS.bobot[0];
  const e = efekPart(dandan);
  return { ...fisik, peakPowerW: fisik.peakPowerW * m.power, topSpeed: fisik.topSpeed * m.top * e.laju, gripG: fisik.gripG * b.grip * e.cengkeram, brakeDecel: fisik.brakeDecel * r.brake, mass: Math.round(fisik.mass * w.mass + e.bobot), aeroDownforce: fisik.aeroDownforce + e.tekan };
}
export function hitungRating(spec, dandan = {}) {
  const p = terapkanUpgradeFisik(spec.physics, dandan);
  const pwr = (p.peakPowerW / p.mass) / 395;
  const spd = (p.topSpeed - 44) / 56;
  const grp = (p.gripG - 1.0) / 0.56;
  const brk = (p.brakeDecel - 10.0) / 5.4;
  const score = Math.max(320, Math.min(999, Math.round(320 + (pwr * 0.42 + spd * 0.24 + grp * 0.22 + brk * 0.12 + (p.aeroDownforce - spec.physics.aeroDownforce) * 80) * 655)));
  const tier = score >= 820 ? 'TRACK' : score >= 680 ? 'SUPER' : score >= 520 ? 'SPORT' : 'STREET';
  return { score, tier };
}
export const paketBaku = (spec) => Object.keys(spec.paket)[0];

/**
 * Tiga lawan: mobil lain sekelas, lalu mobil yang sama dengan warna lain bila kelasnya kurang dari empat.
 * Tenaga tiap lawan disetel supaya perbandingan tenaga dan bobotnya dekat dengan mobil pemain, jadi balapan tetap rapat; mobil pemain selalu memakai angka aslinya.
 */
export function susunLawan(id) { // [{ id, dandan }]
  const spec = cariMobil(id), lain = CAR_CATALOG.filter((c) => c.kelas === spec.kelas && c.id !== id), entri = lain.slice(0, 3).map((c) => ({ id: c.id }));
  const W = WARNA.filter(([, w]) => w !== spec.color); for (let i = 0; entri.length < 3; i++) entri.push({ id, dandan: { cat: W[[0, 9, 6][i]][1] } }); return entri;
}
const RASIO = [0.98, 1.03, 0.94];
export function specBalap(entri, pemain, urutan = 0) {
  const s = cariMobil(entri.id), p = s.physics, paket = s.paket[entri.dandan?.paket] || s.paket[paketBaku(s)];
  let fisik = { ...p, cockpitCam: paket.mata, hoodCam: paket.kap, exhaustPos: paket.knalpot, wheelRadiusF: paket.roda[0], wheelRadiusR: paket.roda[1] };
  if (entri.pemain || entri.terapkanUpgrade) fisik = terapkanUpgradeFisik(fisik, entri.dandan || {});
  if (pemain && pemain.id !== undefined && !entri.pemain) { const q = terapkanUpgradeFisik(cariMobil(pemain.id).physics, pemain.dandan || {}), k = RASIO[urutan % 3]; fisik.peakPowerW = q.peakPowerW / q.mass * p.mass * k; fisik.topSpeed = q.topSpeed * (0.985 + 0.01 * (urutan % 3)); fisik.gripG = q.gripG * (0.5 + 0.5 * p.gripG / q.gripG); fisik.brakeDecel = q.brakeDecel; fisik.aeroDownforce += q.aeroDownforce - cariMobil(pemain.id).physics.aeroDownforce; }
  return { ...s, _f: undefined, dial: paket.kokpit, physics: fisik, color: entri.dandan?.cat || s.color };
}
