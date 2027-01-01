/**
 * Katalog mobil. Semua mobil versi jalan raya; gaya GT3 adalah salah satu paket bodi yang dipasang di garasi.
 * Tenaga, bobot, laju puncak, garis merah, jarak sumbu, dan ukuran bodi memakai angka pabrik. Cengkeram dan rem dibuat setara ban semi-slick.
 * paket: berkas model + letak mata, kamera kap, knalpot, dan jari-jari roda, karena ukuran itu berbeda antara bodi standar dan bodi GT3.
 * kokpit di dalam paket: setir dan speedometer balap khusus merek (js/setir.js, js/spido.js). Paket tanpa itu memakai setir dan dasbor dari modelnya sendiri.
 */
const PS = 735.5, M = './assets/models/';
export const CAR_CATALOG = [
  {
    id: 'bmw_m4', kelas: 'Super', brand: 'BMW', name: 'M4 Competition', shortName: 'BMW M4', color: '#1567ad', soundProfile: 'i6',
    desc: 'Jarak sumbu panjang membuatnya paling tenang di laju tinggi. Enam silinder segaris, dua turbo.',
    physics: { mass: 1725, peakPowerW: 510 * PS, topSpeed: 80.6, brakeDecel: 12.6, gripG: 1.34, aeroDownforce: 0.0008, wheelbase: 2.857, redlineRpm: 7200, setengah: [0.94, 2.40] },
    paket: { standar: { nama: 'Standar', glb: M + 'bmw_m4.glb', roda: [0.3375, 0.3395], mata: [0.365, 1.11, 0.27], kap: [0, 1.18, -0.72], knalpot: [[0.33, 0.30, 2.42], [-0.33, 0.30, 2.42]] },
      gt3: { nama: 'Paket GT3', kokpit: 'bmw_m4_gt3', glb: M + 'bmw_m4_gt3_balap.glb', roda: [0.345, 0.350], mata: [-0.36, 1.00, 0.36], kap: [0, 1.16, -0.75], knalpot: [[0.55, 0.30, 2.35], [-0.55, 0.30, 2.35]] } },
  },
  {
    id: 'ferrari_296', kelas: 'Super', brand: 'Ferrari', name: '296 GTB', shortName: 'Ferrari 296', color: '#c4121b', soundProfile: 'v6',
    desc: 'V6 di tengah dibantu motor listrik. Paling bertenaga, paling kuat menikung.',
    physics: { mass: 1550, peakPowerW: 830 * PS, topSpeed: 91.6, brakeDecel: 13.6, gripG: 1.44, aeroDownforce: 0.0011, wheelbase: 2.600, redlineRpm: 8500, setengah: [0.98, 2.28] },
    paket: { standar: { nama: 'Standar', glb: M + 'ferrari_296.glb', roda: [0.3365, 0.354], mata: [0.355, 1.00, 0.25], kap: [0, 1.02, -0.66], knalpot: [[0.06, 0.61, 2.14], [-0.06, 0.61, 2.14]] },
      gt3: { nama: 'Paket GT3', kokpit: 'ferrari_296_gt3', glb: M + 'ferrari_296_gt3_balap.glb', roda: [0.340, 0.355], mata: [-0.335, 0.90, 0.06], kap: [0, 1.04, -0.82], knalpot: [[0.24, 0.42, 2.22], [-0.24, 0.42, 2.22]] } },
  },
  {
    id: 'lamborghini_huracan', kelas: 'Super', brand: 'Lamborghini', name: 'Huracán EVO', shortName: 'Huracán', color: '#70c416', soundProfile: 'v10',
    desc: 'V10 tanpa turbo dengan tenaga puncak di putaran atas. Jaga putarannya tetap tinggi.',
    physics: { mass: 1480, peakPowerW: 640 * PS, topSpeed: 90.3, gerakDepan: 0.3, brakeDecel: 13.4, gripG: 1.42, aeroDownforce: 0.0010, wheelbase: 2.620, redlineRpm: 8500, setengah: [0.97, 2.26] },
    paket: { standar: { nama: 'Standar', glb: M + 'lamborghini_huracan.glb', roda: [0.3275, 0.3455], mata: [0.355, 0.94, 0.12], kap: [0, 1.00, -0.66], knalpot: [[0.352, 0.556, 2.06], [-0.352, 0.556, 2.06]] },
      gt3: { nama: 'Paket GT3', kokpit: 'lamborghini_huracan_gt3', glb: M + 'lamborghini_huracan_gt3_balap.glb', roda: [0.340, 0.352], mata: [-0.324, 0.91, -0.05], kap: [0, 1.02, -0.84], knalpot: [[0.34, 0.48, 2.20], [-0.34, 0.48, 2.20]] } },
  },
  {
    id: 'mercedes_amg_gt', kelas: 'Super', brand: 'Mercedes-AMG', name: 'GT R', shortName: 'AMG GT R', color: '#d9a90a', soundProfile: 'v8',
    desc: 'V8 dua turbo dengan torsi besar sejak putaran rendah. Hidung panjang, pengemudi duduk dekat roda belakang.',
    physics: { mass: 1630, peakPowerW: 585 * PS, topSpeed: 88.3, brakeDecel: 13.2, gripG: 1.38, aeroDownforce: 0.0011, wheelbase: 2.630, redlineRpm: 7000, setengah: [1.00, 2.28] },
    paket: { standar: { nama: 'Standar', catKatalog: true, glb: M + 'mercedes_amg_gt.glb', roda: [0.3375, 0.3515], mata: [0.355, 1.02, 0.64], kap: [0, 1.06, -0.80], knalpot: [[0.09, 0.31, 2.28], [-0.09, 0.31, 2.28]] },
      gt3: { nama: 'Paket GT3', kokpit: 'mercedes_amg_gt3', glb: M + 'mercedes_amg_gt3_balap.glb', roda: [0.340, 0.352], mata: [-0.36, 0.93, 0.76], kap: [0, 1.09, -0.78], knalpot: [[0.92, 0.24, 0.65], [-0.92, 0.24, 0.65]] } },
  },
  {
    id: 'nissan_skyline_r34', kelas: 'Sport', brand: 'Nissan', name: 'Skyline GT-R R34', shortName: 'Skyline R34', color: '#1559c9', soundProfile: 'rb26',
    desc: 'RB26 dua turbo, penggerak empat roda. Berat, tetapi stabil dan kuat ditambah tenaga.',
    physics: { mass: 1560, peakPowerW: 280 * PS, topSpeed: 71.0, gerakDepan: 0.28, brakeDecel: 11.6, gripG: 1.20, aeroDownforce: 0.0005, wheelbase: 2.665, redlineRpm: 8000, setengah: [0.90, 2.30] },
    paket: { standar: { nama: 'Standar', glb: M + 'nissan_skyline_r34.glb', roda: [0.320, 0.320], mata: [0.37, 1.06, 0.36], kap: [0, 1.16, -0.62], knalpot: [[-0.55, 0.28, 2.30]] } },
  },
  {
    id: 'toyota_gr86', kelas: 'Sport', brand: 'Toyota', name: 'GR86 Turbo', shortName: 'GR86', color: '#8d949b', soundProfile: 'flat4',
    desc: 'Flat-4 2,4 liter yang sudah diberi turbo. Ringan dan mudah digeser.',
    physics: { mass: 1290, peakPowerW: 300 * PS, topSpeed: 69.5, brakeDecel: 12.0, gripG: 1.26, aeroDownforce: 0.0009, wheelbase: 2.575, redlineRpm: 7400, setengah: [0.97, 2.20] },
    paket: { standar: { nama: 'Standar', glb: M + 'toyota_gr86.glb', roda: [0.317, 0.317], mata: [0.355, 1.03, 0.24], kap: [0, 1.12, -0.66], knalpot: [[0.55, 0.28, 2.15], [-0.55, 0.28, 2.15]] } },
  },
  {
    id: 'bmw_m3_e30', kelas: 'Sport', brand: 'BMW', name: 'M3 E30 Sport Evolution', shortName: 'M3 E30', color: '#b01414', soundProfile: 'i4s',
    desc: 'Empat silinder 2,5 liter tanpa turbo. Tenaganya paling kecil di kelasnya, tetapi paling ringan dan lincah.',
    physics: { mass: 1200, peakPowerW: 238 * PS, topSpeed: 68.9, gigi: 5, brakeDecel: 11.6, gripG: 1.22, aeroDownforce: 0.0005, wheelbase: 2.562, redlineRpm: 7000, setengah: [0.85, 2.18] },
    paket: { standar: { nama: 'Standar', glb: M + 'bmw_m3_e30.glb', roda: [0.297, 0.297], mata: [-0.36, 1.07, 0.30], kap: [0, 1.14, -0.62], knalpot: [[-0.5, 0.25, 2.14]] } },
  },
  {
    id: 'honda_brio_rs', kelas: 'Harian', brand: 'Honda', name: 'Brio RS', shortName: 'Brio RS', color: '#e2571c', soundProfile: 'i4',
    desc: 'Mesin 1,2 liter 90 PS, penggerak roda depan. Lawannya sesama Brio, jadi yang menentukan jalur dan pengereman.',
    physics: { mass: 975, peakPowerW: 90 * PS, topSpeed: 47.5, gigi: 5, gerakDepan: 1, brakeDecel: 10.4, gripG: 1.06, aeroDownforce: 0.0002, wheelbase: 2.405, redlineRpm: 6500, setengah: [0.84, 1.90] },
    paket: { standar: { nama: 'Standar', glb: M + 'honda_brio_rs.glb', roda: [0.292, 0.292], mata: [0.335, 1.19, 0.14], kap: [0, 1.28, -0.66], knalpot: [[-0.5, 0.22, 1.9]] } },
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
    { id: 2, nama: 'GT3 Slick', ket: '+12% cengkeram balap', grip: 1.12 },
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
export function terapkanUpgradeFisik(fisik, dandan = {}) {
  const m = UPGRADE_SPECS.mesin[dandan.upMesin | 0] || UPGRADE_SPECS.mesin[0];
  const b = UPGRADE_SPECS.ban[dandan.upBan | 0] || UPGRADE_SPECS.ban[0];
  const r = UPGRADE_SPECS.rem[dandan.upRem | 0] || UPGRADE_SPECS.rem[0];
  const w = UPGRADE_SPECS.bobot[dandan.upBobot | 0] || UPGRADE_SPECS.bobot[0];
  return { ...fisik, peakPowerW: fisik.peakPowerW * m.power, topSpeed: fisik.topSpeed * m.top, gripG: fisik.gripG * b.grip, brakeDecel: fisik.brakeDecel * r.brake, mass: Math.round(fisik.mass * w.mass) };
}
export function hitungRating(spec, dandan = {}) {
  const p = terapkanUpgradeFisik(spec.physics, dandan);
  const pwr = (p.peakPowerW / p.mass) / 395;
  const spd = (p.topSpeed - 44) / 56;
  const grp = (p.gripG - 1.0) / 0.56;
  const brk = (p.brakeDecel - 10.0) / 5.4;
  const score = Math.max(320, Math.min(999, Math.round(320 + (pwr * 0.42 + spd * 0.24 + grp * 0.22 + brk * 0.12) * 655)));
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
  if (pemain && pemain.id !== undefined && !entri.pemain) { const q = terapkanUpgradeFisik(cariMobil(pemain.id).physics, pemain.dandan || {}), k = RASIO[urutan % 3]; fisik.peakPowerW = q.peakPowerW / q.mass * p.mass * k; fisik.topSpeed = q.topSpeed * (0.985 + 0.01 * (urutan % 3)); fisik.gripG = q.gripG * (0.5 + 0.5 * p.gripG / q.gripG); fisik.brakeDecel = q.brakeDecel; }
  return { ...s, _f: undefined, dial: paket.kokpit, physics: fisik, color: entri.dandan?.cat || s.color };
}
