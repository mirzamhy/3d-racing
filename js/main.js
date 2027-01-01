import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pasangCahayaBersama } from './cahaya.js';
import { Pasca } from './pasca.js';
import { muatTekstur, muatDunia } from './aset.js';
import { CAR_CATALOG, preloadAllCars, createCarInstance } from './cars.js';
import { TRACK_CATALOG, TIME_PRESETS, ETAPE_TUR, URUT_WAKTU, buildTrack } from './track.js';
import { preloadTrafficModels, TollTrafficManager } from './traffic.js';
import { createCarPhysicsState, placeCarOnGrid, resetCarToTrack, stepCarPhysics, resolveCarCollisions, setirBantu } from './physics.js';
import { createAIController, computeAIInput } from './ai.js';
import { RacingAudio } from './audio.js';
import { RacingVFX } from './vfx.js';
import { Hud, formatWaktu } from './hud.js';

/**
 * Menu dan balapan memakai dunia yang sama: keempat mobil sudah berdiri di grid gerbang tol,
 * memilih mobil menggeser kamera ke mobil itu, dan balapan dimulai dari tempat yang sama.
 * Mendukung Sprint (4/8/Penuh), Tur Trans Surabaya 35,1 km (3 etape beruntun), dan Jelajah Bebas tanpa batas.
 */
pasangCahayaBersama();

const $ = (id) => document.getElementById(id), kanvas = $('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('uji');
const pasca = new Pasca(renderer), audio = new RacingAudio(), hud = new Hud();
const camera = new THREE.PerspectiveCamera(40, 1, 0.12, 9000), scene = new THREE.Scene();
// Real-time Dynamic Car-Paint Reflections (CubeCamera 64px mipmapped, di-update bertahap setiap 18 frame agar 60 FPS mulus)
const cubeRT = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType });
const cubeCam = new THREE.CubeCamera(0.8, 240, cubeRT);
let cubeTick = 0, cubeSiap = false;
const _remPos = new THREE.Vector3();

const simpanan = (() => { try { return JSON.parse(localStorage.getItem('apex_gt3_pilihan_v2')) || {}; } catch { return {}; } })();
const config = { carId: CAR_CATALOG[0].id, trackId: TRACK_CATALOG[0].id, timeId: 'sunset', laps: 1, difficulty: 'pro', manual: false, bantuan: false, kualitas: 'auto', kamera: 0, ...simpanan };
for (const [k, v] of new URLSearchParams(location.search)) if (k in config) config[k] = typeof config[k] === 'number' ? +v : typeof config[k] === 'boolean' ? v === 'true' : v;
if (!CAR_CATALOG.some((c) => c.id === config.carId)) config.carId = CAR_CATALOG[0].id;
if (!TRACK_CATALOG.some((t) => t.id === config.trackId)) config.trackId = TRACK_CATALOG[0].id;
if (![0, 1, 2, 3].includes(config.laps)) config.laps = 1;
if (!TIME_PRESETS[config.timeId]) config.timeId = 'sunset';
const simpan = () => { try { localStorage.setItem('apex_gt3_pilihan_v2', JSON.stringify(config)); } catch { /* mode privat */ } };
const kunciRekor = (id) => (config.laps === 0 ? `apex_gt3_sby_free_v2_${id}` : `apex_gt3_sby_v4_${id}_${config.laps}`);
const rekor = (id) => { try { const v = parseFloat(localStorage.getItem(kunciRekor(id))); return config.laps === 0 ? (v > 0 ? v : 0) : (v > 8 ? v : Infinity); } catch { return config.laps === 0 ? 0 : Infinity; } };

const PANJANG_ETAPE = { warugunung_krian: 22970, waru_dupak: 28660, waru_juanda: 18100 };
const sesi = { mode: 'sprint', etapeIdx: 0, etapeDaftar: [], waktuAwal: 'day', jarakLalu: 0, totalJarakTur: 35180, skor: 0, kombo: 1, komboSisa: 0, komboMaks: 1, salip: 0, ruasDilalui: 1, pindah: false, puncakKmh: 0, mulaiSekarang: 0, durasi: 0, diKotaLalu: false, jedaPindah: 0 };

let mode = 'muat', jeda = false, aset = null, track = null, lalin = null, vfx = null, racers = [], pemain = null, dunia = '', sibuk = false, portalAktif = null;
let waktu = 0, hitung = 0, tahapLampu = -1, mulai = false, selesai = false, gelap = 1, gelapTuju = 0, waktuNyata = 0;

/* ---------- Ukuran dan kualitas ---------- */
const TINGKAT = {
  rendah: { skala: 0.6, ao: false, blur: 1, msaa: 0, padat: 0.7 }, sedang: { skala: 0.8, ao: true, blur: 1, msaa: 0, padat: 1 }, tinggi: { skala: 1, ao: true, blur: 1, msaa: 2, padat: 1 },
};
let skalaAuto = 0.85, msKumpul = 0, nKumpul = 0, tahanNaik = 0, tahanTurun = 0, msLalu = 0;
function terapkanKualitas() { const k = TINGKAT[config.kualitas] || TINGKAT.sedang; pasca.setKualitas({ ao: k.ao, blur: k.blur, msaa: k.msaa }); pasca.skala = config.kualitas === 'auto' ? skalaAuto : k.skala; }
function ukuran() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', ukuran);
function aturSkala(dtNyata) {
  if (config.kualitas !== 'auto' || document.hidden || dtNyata > 0.2) return; msKumpul += dtNyata; nKumpul++; if (msKumpul < 0.8) return;
  const ms = msKumpul / nKumpul * 1000; msKumpul = nKumpul = 0; const lama = skalaAuto;
  tahanNaik -= 0.8; if (ms > 17.8) {
    if (msLalu && ms > msLalu * 0.97) { skalaAuto = Math.min(1, Math.max(skalaAuto, 0.8)); tahanTurun = 12; msLalu = 0; } else if ((tahanTurun -= 0.8) <= 0) { msLalu = ms; skalaAuto = Math.max(0.66, skalaAuto - (ms > 24 ? 0.08 : 0.05)); } tahanNaik = 10;
  } else msLalu = 0;
  if (ms < 17.1 && tahanNaik <= 0) skalaAuto = Math.min(1, skalaAuto + 0.025); if (skalaAuto !== lama) pasca.skala = skalaAuto;
}

/* ---------- Dunia ---------- */
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const ruteAktif = (trackId = config.trackId) => (trackId === 'tur_surabaya' ? ETAPE_TUR[0] : trackId);
const waktuEtape = (awal, idx) => URUT_WAKTU[(URUT_WAKTU.indexOf(awal) + idx) % URUT_WAKTU.length];

/**
 * Menyiapkan semua shader tanpa membekukan layar. Tiga hal yang harus tetap begitu:
 * - dikompilasi dengan target gambar terpasang; tanpa itu three.js membuat varian sRGB yang tidak pernah dipakai;
 * - dipanggil sesudah mobil dan lampu depan masuk adegan, karena jumlah lampu ikut menentukan varian;
 * - program ditahan (usedTimes) supaya tidak dibuang saat dunia lama dihapus, jadi suasana yang pernah dibuka tidak dikompilasi ulang.
 */
let tundaGambar = false; const programTertahan = new Set();
async function siapkanShader() {
  tundaGambar = true; const muat = $('loading'), sudahTampil = muat.classList.contains('tampil'), t0 = performance.now(); let tampil = false;
  try {
    const lama = renderer.getRenderTarget(); renderer.setRenderTarget(pasca.rt); renderer.compile(scene, camera); renderer.setRenderTarget(lama);
    const semua = renderer.info.programs.slice();
    for (;;) {
      const siap = semua.filter((p) => p.isReady()).length, lewat = performance.now() - t0; if (siap === semua.length || lewat > 90000) break;
      if (!sudahTampil && !tampil && lewat > 220) { tampil = true; muat.classList.add('tampil'); }
      if (tampil) hud.muat(siap / semua.length * 0.99, 'Menyiapkan cahaya dan bayangan'); await tidur(40);
    }
  } finally { if (tampil) hud.muat(1, ''); tundaGambar = false; lalu = performance.now(); }
}
function tahanProgram() { for (const p of renderer.info.programs) if (!programTertahan.has(p)) { programTertahan.add(p); p.usedTimes++; } }

async function bangunDuniaBalap(paksaId = null, paksaWaktu = null, susun = true) {
  const idNyata = paksaId || ruteAktif(), wkt = paksaWaktu || config.timeId;
  const kunci = `${idNyata}|${wkt}`; if (kunci === dunia) return; sibuk = true; gelapTuju = 1; if (track) await tidur(260);
  for (const x of [lalin, vfx]) x?.dispose(); for (const r of racers) r.mobil.dispose(); racers = []; lampuDepan.removeFromParent(); lampuDepan.target.removeFromParent(); track?.dispose(); track = null;
  await tidur(20); track = await buildTrack(renderer, scene, idNyata, wkt, aset); pasca.setSuasana(track.time, track.basah); cubeSiap = false;
  lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat); vfx = new RacingVFX(scene, track); dunia = kunci;
  if (susun) { susunGrid(CAR_CATALOG.map((c) => c.id), config.carId); await siapkanShader(); }
  sibuk = false; gelapTuju = 0;
}

const lampuDepan = new THREE.SpotLight(0xfff1dc, 0, 150, 0.52, 0.75, 1.15); lampuDepan.position.set(0, 0.72, -1.9); lampuDepan.target.position.set(0, -0.26, -30);
lampuDepan.map = (() => {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n), f = Math.tan(0.52) / (n / 2), der = 57.2958;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = Math.atan((i - n / 2 + 0.5) * f) * der, b = Math.atan((j - n / 2 + 0.5) * f) * der, bawah = b > 0 ? Math.exp(-b / 4.2) : Math.exp(b / 0.55) * 0.94 + 0.03;
    const k = (Math.exp(-(((a - 4) / 11) ** 2)) + Math.exp(-(((a + 4) / 11) ** 2)) + 0.35 * Math.exp(-((a / 21) ** 2))) / 2.1 * bawah; d.data.set([255 * k, 255 * k, 255 * k, 255], (j * n + i) * 4);
  }
  x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c);
})();
function susunGrid(urut, idPemain) {
  for (const r of racers) r.mobil.dispose(); const t = track.time;
  racers = urut.map((id, i) => {
    const spec = CAR_CATALOG.find((c) => c.id === id), isPlayer = id === idPemain, state = createCarPhysicsState(spec, { isPlayer }); placeCarOnGrid(state, track, i);
    const mobil = createCarInstance(id, { sorotAlas: t.headlights && !isPlayer ? (t.isNight ? 0.42 : 0.10) : 0, layarHidup: isPlayer }); mobil.setHeadlights(t.isNight ? 7 : t.headlights ? 5 : 1.2); scene.add(mobil.root); return { state, mobil, ai: isPlayer ? null : createAIController(i, config.difficulty), pos: state.pos.clone(), i };
  });
  pemain = racers.find((r) => r.state.isPlayer);
  if (t.headlights) { lampuDepan.intensity = t.isNight ? (t.hujan ? 155 : 130) : 45; pemain.mobil.sasis.add(lampuDepan, lampuDepan.target); }
  pemain.mobil.setEnvMap(cubeRT.texture, t.isNight ? t.envInt * 1.48 : t.envInt * 1.34);
  cubeSiap = false;
  pasca.potongKamera();
}

/** Memulai etape atau map tersambung sambil melaju (rolling entry) agar perpindahan antar-map Surabaya mulus tanpa kembali ke menu. */
function taruhLajuEtape(urutId, jarakRelatif, vMulai = 44, sMasuk = null) {
  susunGrid(urutId, config.carId);
  const sDasar = sMasuk !== null ? sMasuk : track.mulai + 120;
  racers.forEach((r, idx) => {
    const s = r.state, geser = Math.max(-220, Math.min(260, jarakRelatif[idx] ?? (-idx * 18)));
    const st = track.wrapS(sDasar + geser), lat = idx % 2 === 0 ? -1.9 : 2.1;
    const sm = track.sampleTrack(st); track.titik(st, lat, 0, s.pos); s.yaw = sm.yaw; s.trackS = st; s.lateral = lat;
    s.vel.set(-Math.sin(s.yaw) * vMulai, 0, -Math.cos(s.yaw) * vMulai); s.speed = vMulai; s.wF = s.wR = vMulai / 0.35; s.gear = vMulai > 52 ? 5 : vMulai > 38 ? 4 : 3;
    s.rpm = s.spec.physics.redlineRpm * 0.68; s.ers = Math.max(0.5, s.ers); s.totalProgress = sMasuk !== null ? 0 : (st - track.mulai);
    track.proyeksi(s.pos.x, s.pos.z, st, s.pr); r.pos.copy(s.pos);
    if (r.ai) r.ai.sasaran = lat;
  });
  Object.assign(kam, { yaw: pemain.state.yaw, jarak: 5.9, tinggi: 0, getar: 0, awal: 0 });
  pasca.potongKamera();
}

/* ---------- Menu ---------- */
const orbit = new OrbitControls(camera, kanvas); Object.assign(orbit, { enableDamping: true, dampingFactor: 0.07, enablePan: false, minDistance: 4.4, maxDistance: 9.5, minPolarAngle: 0.9, maxPolarAngle: 1.535, rotateSpeed: 0.6, autoRotate: true, autoRotateSpeed: 0.35 });
const sasaranMenu = new THREE.Vector3(); let revTahan = false, revGas = 0, geserMenu = 1;
function fokusMenu(langsung) {
  const p = pemain.state, c = Math.cos(p.yaw), s = Math.sin(p.yaw), v = (x, y, z) => new THREE.Vector3(p.pos.x + c * x + s * z, p.pos.y + y, p.pos.z - s * x + c * z); sasaranMenu.copy(v(0, 0.62, 0));
  if (langsung) { orbit.target.copy(sasaranMenu); camera.position.copy(v(-4.3, 1.45, -5.4)); camera.fov = 38; camera.updateProjectionMatrix(); pasca.potongKamera(); orbit.update(); } geserMenu = langsung ? 1 : 0;
}
async function masukMenu() {
  mode = 'menu'; jeda = false; selesai = false; sesi.pindah = false; audio.silenceEngine();
  await bangunDuniaBalap(ruteAktif(), config.timeId, true);
  if (track && racers.length) { vfx.clear(); susunGrid(CAR_CATALOG.map((c) => c.id), config.carId); }
  audio.setProfile(pemain.state.spec.soundProfile);
  orbit.enabled = true; fokusMenu(true); track.setGantryLights(0, false); hud.layar('menu'); hud.pilihan(config, rekor(config.trackId));
}
function pilihMobil(id) {
  config.carId = id; simpan();
  if (track && racers.length) susunGrid(CAR_CATALOG.map((c) => c.id), id);
  audio.setProfile(pemain.state.spec.soundProfile); fokusMenu(false); hud.pilihan(config, rekor(config.trackId));
}
async function ubah(k, v) {
  if (sibuk) return; config[k] = v;
  if (k === 'trackId') {
    const def = TRACK_CATALOG.find((t) => t.id === v);
    config.timeId = def.defaultTime;
    if (def.isTour && config.laps !== 0) config.laps = 3;
  }
  simpan(); if (k === 'kualitas') terapkanKualitas(); hud.pilihan(config, rekor(config.trackId));
  if (k === 'trackId' || k === 'timeId') { await bangunDuniaBalap(ruteAktif(), config.timeId, true); fokusMenu(true); }
}

/* ---------- Balapan ---------- */
let sudahBalap = false;
async function mulaiBalapan() {
  if (sibuk) return; sibuk = true; audio.init(); gelapTuju = 1; await tidur(280);
  const def = TRACK_CATALOG.find((t) => t.id === config.trackId) || TRACK_CATALOG[0];
  const isBebas = config.laps === 0, isTur = Boolean(def.isTour) && !isBebas;
  const rotasi = [ruteAktif(), ...ETAPE_TUR.filter((id) => id !== ruteAktif())];
  Object.assign(sesi, {
    mode: isBebas ? 'bebas' : isTur ? 'tur' : 'sprint',
    etapeIdx: 0,
    etapeDaftar: isTur ? [...ETAPE_TUR] : isBebas ? rotasi : [ruteAktif()],
    waktuAwal: config.timeId,
    jarakLalu: 0,
    totalJarakTur: ETAPE_TUR.reduce((a, id) => a + (PANJANG_ETAPE[id] || 12000), 0),
    skor: 0, kombo: 1, komboSisa: 0, komboMaks: 1, salip: 0, ruasDilalui: 1, pindah: false, puncakKmh: 0, durasi: 0, diKotaLalu: false, jedaPindah: 0,
  });
  portalAktif = null;
  await bangunDuniaBalap(sesi.etapeDaftar[0], sesi.waktuAwal, false);
  sibuk = true;
  mode = 'balap'; jeda = false; mulai = false; selesai = false; waktu = 0; hitung = 5.2; tahapLampu = 0; orbit.enabled = false; vfx.clear();
  track.aturFinis(isBebas ? 0 : isTur ? 1 : config.laps);
  sesi.mulaiSekarang = track.mulai; sesi.tutup = Boolean(track.tutup); sesi.diKotaLalu = track.apakahKota(track.mulai);
  lalin.dispose(); lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat);
  susunGrid([...CAR_CATALOG.filter((c) => c.id !== config.carId).map((c) => c.id), config.carId], config.carId); audio.setProfile(pemain.state.spec.soundProfile);
  Object.assign(kam, { yaw: pemain.state.yaw, jarak: 6.2, tinggi: 0, getar: 0, awal: 1 }); track.setGantryLights(0, false);
  hud.layar('balap'); hud.mulai(track, config, rekor(config.trackId), sesi);
  if (isBebas) hud.pesan(track.tutup ? `Jelajah · ${track.def.name}` : 'Mode Jelajah Bebas', 'Tekan [F] di simpang biru-emas untuk pindah map Surabaya tanpa jeda!', 3.4);
  else if (isTur) hud.pesan('Tur Trans Surabaya · 35,1 km', 'Etape 1/3: Tol Warugunung – Krian · Bisa pindah map di tiap simpang!', 3.2);
  else if (track.tutup) hud.pesan(`${track.def.name} · ${track.def.lengthLabel}`, 'Tekan [F] di simpang penghubung untuk nyambung ke map Surabaya lain', 3.4);
  // Balapan pertama: kartu grafis baru menyiapkan bahan saat pertama kali digambar (tersendat 3 x 0,35 detik); tunggu di balik layar gelap, lalu ulangi hitung mundur
  if (!sudahBalap && !manualFrame) { sudahBalap = true; const h0 = hitung; hitung = 99; await new Promise((ok) => { const t0 = performance.now(); let l = t0, lancar = 0; const f = () => { const n = performance.now(); lancar = n - l < 60 ? lancar + 1 : 0; l = n; if (lancar >= 30 || n - t0 > 3500) ok(); else requestAnimationFrame(f); }; f(); }); hitung = h0; tahapLampu = -1; }
  sibuk = false; gelapTuju = 0;
}

/** Pindah langsung ke map Surabaya lain melalui simpang penghubung nyata (`peta.koneksi`) sambil terus melaju! */
async function pindahKeMapTersambung(kn) {
  if (!kn || sesi.pindah || sibuk || mode !== 'balap' || selesai) return;
  sesi.pindah = true; sibuk = true; portalAktif = null; hud.portal(null);
  const p = pemain.state;
  const jarakSesiIni = track.tutup ? Math.max(0, p.totalProgress) : Math.max(0, p.trackS - track.mulai);
  sesi.jarakLalu += jarakSesiIni;
  sesi.puncakKmh = Math.max(sesi.puncakKmh, p.topSpeedKmh);
  sesi.ruasDilalui++;
  if (sesi.mode !== 'bebas') sesi.mode = 'bebas';
  const vMasuk = Math.max(34, Math.min(62, Math.abs(p.speed)));
  const urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
  const urutId = urut.map((r) => r.state.spec.id);
  const rel = urut.map((r) => (r.state.isPlayer ? 0 : (urut.indexOf(r) - 1) * 28));
  const wktAktif = Object.entries(TIME_PRESETS).find(([, v]) => v === track.time)?.[0] || config.timeId;

  audio.playBeep(880, 0.22, 0.16);
  hud.pesan(`Pindah Map · ${kn.nama}`, `Via ${kn.hub} · Kecepatan terjaga`, 2.6);
  gelapTuju = 1; await tidur(260);

  await bangunDuniaBalap(kn.ke, wktAktif, false);
  sibuk = true;
  track.aturFinis(0);
  sesi.mulaiSekarang = track.mulai;
  sesi.tutup = Boolean(track.tutup);
  sesi.diKotaLalu = track.apakahKota(kn.keS);
  sesi.jedaPindah = 4.5;
  lalin.dispose(); lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat);
  const sTiba = track.tutup ? track.wrapS(kn.keS + 42) : Math.min(track.akhir - 300, Math.max(track.mulai + 60, kn.keS + 42));
  taruhLajuEtape(urutId, rel, vMasuk, sTiba); await siapkanShader();
  audio.setProfile(pemain.state.spec.soundProfile);
  track.setGantryLights(5, true);
  hud.gantiEtape(track, sesi);
  hud.pesan(`Memasuki ${track.def.name}`, `${kn.hub} · Semua map Surabaya tersambung!`, 3.0);
  sesi.pindah = false; sibuk = false; gelapTuju = 0;
}

/** Perpindahan mulus antar koridor tol pada Tur 35 km dan Mode Jelajah Bebas. */
async function lanjutKoridorBerikutnya() {
  if (sesi.pindah || sibuk) return;
  sesi.pindah = true; sibuk = true;
  const p = pemain.state;
  sesi.jarakLalu += Math.max(0, p.trackS - track.mulai);
  sesi.puncakKmh = Math.max(sesi.puncakKmh, p.topSpeedKmh);
  const vMasuk = Math.max(40, Math.min(62, p.speed));
  const urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
  const urutId = urut.map((r) => r.state.spec.id);
  const refProg = p.totalProgress;
  const rel = urut.map((r) => (sesi.mode === 'bebas' ? (r.state.isPlayer ? 0 : (urut.indexOf(r) - 1) * 35) : (r.state.totalProgress - refProg)));

  sesi.etapeIdx++;
  sesi.ruasDilalui++;
  const nextId = sesi.etapeDaftar[sesi.etapeIdx % sesi.etapeDaftar.length];
  const nextTime = waktuEtape(sesi.waktuAwal, sesi.etapeIdx);
  const labelWaktu = TIME_PRESETS[nextTime]?.label || '';
  const namaNext = TRACK_CATALOG.find((t) => t.id === nextId)?.name || nextId;
  audio.playBeep(820, 0.25, 0.16);
  hud.pesan(sesi.mode === 'tur' ? `Etape ${sesi.etapeIdx}/${sesi.etapeDaftar.length} selesai!` : 'Koridor selesai!', `Memasuki ${namaNext} · ${labelWaktu}`, 2.5);
  gelapTuju = 1; await tidur(360);

  await bangunDuniaBalap(nextId, nextTime, false);
  sibuk = true;
  track.aturFinis(sesi.mode === 'bebas' ? 0 : 1);
  sesi.mulaiSekarang = track.mulai;
  lalin.dispose(); lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat);
  taruhLajuEtape(urutId, rel, vMasuk); await siapkanShader();
  audio.setProfile(pemain.state.spec.soundProfile);
  track.setGantryLights(5, true);
  hud.gantiEtape(track, sesi);
  hud.pesan(sesi.mode === 'tur' ? `Etape ${sesi.etapeIdx + 1}/${sesi.etapeDaftar.length} · ${namaNext}` : `Jelajah · ${namaNext}`, `${labelWaktu} · Terus gas!`, 2.8);
  sesi.pindah = false; sibuk = false; gelapTuju = 0;
}

function akhiriJelajah() {
  if (mode !== 'balap' || sesi.mode !== 'bebas' || selesai) return;
  jeda = false; hud.jeda(false, false); selesai = true; sesi.durasi = waktu;
  let baru = false;
  if (sesi.skor > rekor(config.trackId)) {
    baru = true;
    try { localStorage.setItem(kunciRekor(config.trackId), String(Math.floor(sesi.skor))); } catch { /* mode privat */ }
  }
  const urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
  hud.akhir(urut, pemain, config, baru, sesi);
}

function hitungMundur(dt) {
  if (mulai) return; hitung -= dt; const n = Math.max(0, Math.min(5, Math.floor((4.6 - hitung) / 0.8)));
  if (n !== tahapLampu) { tahapLampu = n; if (n > 0) { audio.playBeep(470, 0.12, 0.16); track.setGantryLights(n, false); hud.lampu(n, false); } }
  if (hitung <= 0) { mulai = true; audio.playBeep(940, 0.34, 0.2); track.setGantryLights(5, true); hud.lampu(5, true); }
}

const tombol = {}; let naik = false, turun = false, otomatis = null;
function masukan() {
  const o = { throttle: tombol.w || tombol.arrowup || tombol.gas ? 1 : 0, brake: tombol.s || tombol.arrowdown || tombol.brake ? 1 : 0, steer: (tombol.a || tombol.arrowleft || tombol.left ? 1 : 0) - (tombol.d || tombol.arrowright || tombol.right ? 1 : 0), handbrake: !!tombol[' '], boost: !!(tombol.shift || tombol.boost), manual: config.manual, shiftUp: naik, shiftDown: turun };
  const g = navigator.getGamepads?.().find?.((p) => p && p.mapping === 'standard');
  if (g) { const x = Math.abs(g.axes[0]) > 0.08 ? -g.axes[0] : 0, b = g.buttons; if (x) o.steer = Math.sign(x) * Math.abs(x) ** 1.4; o.throttle = Math.max(o.throttle, b[7].value); o.brake = Math.max(o.brake, b[6].value); o.handbrake ||= b[0].pressed; o.boost ||= b[2].pressed; const nk = b[5].pressed, tr = b[4].pressed; if (nk && !masukan.nk) o.shiftUp = true; if (tr && !masukan.tr) o.shiftDown = true; masukan.nk = nk; masukan.tr = tr; }
  naik = turun = false; o.analog = !!(g && Math.abs(g.axes[0]) > 0.08); return o;
}

function langkahBalap(dt) {
  if (sesi.pindah) return;
  hitungMundur(dt); if (mulai) waktu += dt; const semua = racers.map((r) => r.state), inp = masukan();
  // Mode Murni (default): setir 100% langsung tanpa assist mengikuti lengkung jalan!
  if (!inp.analog && mulai && !otomatis && config.bantuan) inp.steer = setirBantu(pemain.state, track, inp.steer, dt);
  const targetLap = sesi.mode === 'bebas' ? 0 : sesi.mode === 'tur' ? 1 : config.laps;
  for (const r of racers) {
    const s = r.state, ai = !s.isPlayer || otomatis; let q = ai ? computeAIInput(r.ai || (r.ai = otomatis), s, track, semua, lalin.vehicles, pemain.state, dt) : s.finished ? { throttle: 0, brake: 0.35, steer: 0 } : inp;
    if (!mulai && !s.isPlayer) q = { throttle: hitung < 2.4 ? 0.75 + 0.25 * Math.sin(waktuNyata * 7 + r.i * 2) : 0.08, brake: 0, steer: 0 }; if (q.macet && mulai) { resetCarToTrack(s, track); r.ai.macet = 0; }
    const letup = s.shiftPopTimer, ev = stepCarPhysics(s, q, track, dt, { raceTime: waktu, totalLaps: targetLap, canMove: mulai, allCars: semua, bantuan: ai ? 1 : (config.bantuan ? 0.35 : 0) });
    if (s.isPlayer) { if (s.shiftPopTimer > 0.2 && letup <= 0.2) audio.playShiftPop(s.shiftDir); if (ev) putaranSelesai(ev, s); }
  }
  lalin.update(dt, racers, (kmh, jarak, sisi) => {
    audio.playWhoosh(sisi, 1);
    if (sesi.mode === 'bebas') {
      sesi.salip++; sesi.kombo = Math.min(8, sesi.kombo + 1); sesi.komboMaks = Math.max(sesi.komboMaks, sesi.kombo); sesi.komboSisa = 7.5;
      const bonus = 500 * sesi.kombo; sesi.skor += bonus;
      hud.pesan(`Salip tipis ${kmh} km/j · ×${sesi.kombo}`, `+${bonus.toLocaleString('id-ID')} pts · ${Math.max(0, jarak * 100).toFixed(0)} cm · ERS +14%`, 1.7);
    } else {
      hud.pesan(`Salip tipis ${kmh} km/j`, `${Math.max(0, jarak * 100).toFixed(0)} cm · ERS +14%`, 1.5);
    }
  }, camera);
  resolveCarCollisions(semua);
  const p = pemain.state, pukul = Math.max(p.wallHitIntensity, p.carHitIntensity);
  if (pukul > 0.05) { audio.playImpact(pukul); kam.getar = Math.max(kam.getar, pukul); }

  // Notifikasi mulus saat keluar tol ke jalanan kota Surabaya atau naik tol kembali
  if (mulai && track.peta.kota?.length && track.peta.kota[0][1] < track.length - 100) {
    const kiniKota = track.apakahKota(p.trackS);
    if (kiniKota !== sesi.diKotaLalu) {
      sesi.diKotaLalu = kiniKota;
      const z = track.zonaDi(p.trackS);
      if (kiniKota) hud.pesan('Turun Tol · Jalan Kota Surabaya', z.nama, 3.0);
      else hud.pesan('Masuk Jalan Tol Surabaya', z.nama, 3.0);
    }
  }

  // Deteksi simpang penghubung antar-map (`peta.koneksi`) untuk pindah map langsung sambil melaju (`[F]`)
  if (sesi.jedaPindah > 0) sesi.jedaPindah -= dt;
  if (mulai && !selesai && sesi.jedaPindah <= 0 && track.peta.koneksi?.length) {
    let dekatKn = null, dekatDs = Infinity;
    for (const kn of track.peta.koneksi) {
      const ds = track.deltaS(kn.s, p.trackS);
      if (ds >= -55 && ds <= 290 && Math.abs(ds) < Math.abs(dekatDs)) {
        dekatKn = kn; dekatDs = ds;
      }
    }
    portalAktif = dekatKn;
    hud.portal(portalAktif, Math.max(0, dekatDs));
  } else if (portalAktif) {
    portalAktif = null;
    hud.portal(null);
  }

  if (sesi.mode === 'bebas' && mulai) {
    const kmh = Math.abs(p.speed) * 3.6;
    if (kmh > 140) sesi.skor += (kmh - 135) * dt * 1.4 * sesi.kombo * (p.slipstream ? 1.5 : 1);
    if (sesi.kombo > 1 && (sesi.komboSisa -= dt) <= 0) { sesi.kombo = 1; }
    if (pukul > 0.18 && sesi.kombo > 1) { sesi.kombo = 1; sesi.komboSisa = 0; hud.pesan('Kombo terputus', 'Hindari tabrakan untuk jaga pengganda', 1.4); }
    for (const r of racers) {
      if (r.state.isPlayer) continue;
      const ds = track.deltaS ? track.deltaS(r.state.trackS, p.trackS) : (r.state.trackS - p.trackS);
      if (ds < -380 || ds > 520) {
        const targetS = track.wrapS(p.trackS + (ds < 0 ? 280 + r.i * 40 : -140 - r.i * 35));
        if (track.tutup || targetS < track.akhir - 200) {
          const sm = track.sampleTrack(targetS), lat = r.i % 2 === 0 ? 3.5 : -0.2, v = Math.max(42, p.speed * 0.96);
          track.titik(targetS, lat, 0, r.state.pos); r.state.yaw = sm.yaw; r.state.trackS = targetS; r.state.lateral = lat;
          r.state.vel.set(-Math.sin(sm.yaw) * v, 0, -Math.cos(sm.yaw) * v); r.state.speed = v; r.state.wF = r.state.wR = v / 0.35;
          track.proyeksi(r.state.pos.x, r.state.pos.z, targetS, r.state.pr);
        }
      }
    }
    if (!track.tutup && p.trackS >= track.akhir - 30) lanjutKoridorBerikutnya();
  }
}

function putaranSelesai(ev, s) {
  if (ev.type === 'LAP') {
    sesi.ruasDilalui++;
    sesi.skor += 2500 * sesi.kombo;
    audio.playBeep(860, 0.28, 0.18);
    const lblLap = sesi.mode === 'bebas' ? `Putaran ${ev.lap} selesai!` : `Putaran ${ev.lap}/${config.laps} selesai!`;
    hud.pesan(lblLap, `Waktu lap ${formatWaktu(ev.lapTime)} · Lanjut gas!`, 3.4);
    return;
  }
  if (sesi.mode === 'tur' && sesi.etapeIdx < sesi.etapeDaftar.length - 1) {
    s.finished = false;
    lanjutKoridorBerikutnya();
    return;
  }
  let baru = false; if (ev.isBest && ev.lapTime < rekor(config.trackId)) { baru = true; try { localStorage.setItem(kunciRekor(config.trackId), ev.lapTime.toFixed(4)); } catch { /* mode privat */ } }
  if (!selesai) { selesai = true; audio.playBeep(880, 0.5, 0.18); const urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress); setTimeout(() => { if (mode === 'balap' && selesai) hud.akhir(urut, pemain, config, baru, sesi); }, 1600); }
}

/* ---------- Kamera ---------- */
const KAM = ['KEJAR', 'DEKAT', 'KAP', 'KOKPIT'], kam = { yaw: 0, jarak: 6.2, tinggi: 0, getar: 0, awal: 0, roll: 0, pit: 0, t: 0, lama: new THREE.Vector3(), v: new THREE.Vector3() };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), balut = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const gelombang = (t, f) => Math.sin(t * f) * 0.5 + Math.sin(t * f * 1.73 + 1.3) * 0.3 + Math.sin(t * f * 2.61 + 4.1) * 0.2;
function kameraBalap(dt) {
  const s = pemain.state, P = pemain.pos, u = Math.min(1.1, Math.abs(s.speed) / 78), m = KAM[config.kamera]; kam.t += dt; kam.getar *= Math.exp(-dt * 4.5);
  const g = 0.0035 * u * u + s.kerbIntensity * 0.012 + kam.getar * 0.10 + (s.surface === 'ASPAL' ? 0 : 0.006 * u), gx = gelombang(kam.t, 41) * g, gy = gelombang(kam.t + 7, 53) * g; let fov;
  if (m === 'KEJAR' || m === 'DEKAT') {
    // Framing Hero Sinematik ala Soundergames & Oversteer: lebih dekat, sudut sedikit menukik ke atap mengilap & jalur depan, ayunan drift alami!
    const vv = Math.hypot(s.vel.x, s.vel.z), gerak = vv > 6 && s.speed > 0 ? Math.atan2(-s.vel.x, -s.vel.z) : s.yaw;
    const driftF = Math.min(1, Math.max(0, (s.slipR - 1.08) * 1.4));
    const tuju = s.yaw + balut(gerak - s.yaw) * (0.58 + driftF * 0.20);
    kam.yaw += balut(tuju - kam.yaw) * (1 - Math.exp(-dt * (m === 'KEJAR' ? 6.8 : 8.5)));
    const dekat = m === 'DEKAT', dj = (dekat ? 4.15 : 4.78) + 0.48 * u + Math.max(-0.40, Math.min(0.55, s.longG * 0.38));
    kam.jarak += (dj - kam.jarak) * (1 - Math.exp(-dt * 4.5)); kam.awal = Math.max(0, kam.awal - dt * 0.35); kam.pit += (s.lereng - kam.pit) * (1 - Math.exp(-dt * 5));
    const fx = -Math.sin(kam.yaw), fz = -Math.cos(kam.yaw), h = (dekat ? 1.48 : 1.88) + kam.awal * kam.awal * 0.75, jr = kam.jarak + kam.awal * kam.awal * 2.6, sp = Math.sin(kam.pit);
    camera.position.set(P.x - fx * jr + gx * -fz, P.y + h - sp * jr + s.heave * 0.32 + gy, P.z - fz * jr + gx * fx);
    _a.set(P.x + fx * 7.5, P.y + (dekat ? 0.78 : 0.84) + sp * 7.5, P.z + fz * 7.5); camera.up.set(0, 1, 0); camera.lookAt(_a);
    kam.roll += (Math.max(-0.042, Math.min(0.042, -s.latG * 0.015)) - s.miring * 0.5 - kam.roll) * (1 - Math.exp(-dt * 4.2)); camera.rotateZ(kam.roll + gx * 0.15);
    fov = (dekat ? 49 : 46) + 16 * u ** 1.35 + (s.boost ? 4.5 : 0);
  } else {
    const c = m === 'KAP' ? s.spec.physics.hoodCam : s.spec.physics.cockpitCam; pemain.mobil.root.updateMatrixWorld(true); _a.set(c[0] + gx * 0.4, c[1] + gy * 0.6, c[2] + Math.max(-0.03, Math.min(0.05, -s.longG * 0.02))); pemain.mobil.badan.localToWorld(_a); camera.position.copy(_a);
    pemain.mobil.root.getWorldQuaternion(_q); camera.quaternion.copy(_q); kam.pit += (s.pitch - kam.pit) * (1 - Math.exp(-dt * 9)); _e.set(-kam.pit * 0.7 - (m === 'KAP' ? 0.028 : 0.062) + gy * 0.1, s.wheelSteerRad * (m === 'KAP' ? 0.12 : 0.28), -s.roll * 0.6 + gx * 0.1); camera.quaternion.multiply(_q.setFromEuler(_e)); fov = (m === 'KAP' ? 56 : 58) + 11 * u ** 1.4 + (s.boost ? 2.5 : 0);
  }
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  _b.copy(camera.position).sub(kam.lama).divideScalar(Math.max(dt, 1e-3)); if (_b.lengthSq() < 140 * 140) kam.v.lerp(_b, 1 - Math.exp(-dt * 20)); kam.lama.copy(camera.position);
}

/* ---------- Gambar ---------- */
function gambar(dt) {
  const hujan = track.time.hujan || 0, malam = track.time.isNight ? 1 : track.time.headlights ? 0.6 : 0.2;
  for (const r of racers) {
    const s = r.state; r.pos.copy(s.pos).addScaledVector(s.vel, s.sisa);
    r.mobil.update(s, r.pos, dt, { remKuat: s.brake > 0.05 && s.gear > 0 ? 1 : s.handbrake ? 0.8 : 0, malam, hujan, jarak: r.pos.distanceTo(camera.position) });
  }
  if (mode === 'balap') kameraBalap(jeda ? 0.0001 : dt);
  if (mode === 'balap' && KAM[config.kamera] === 'KOKPIT') {
    const s = pemain.state, L = Math.max(0, waktu - s.lapStartTime);
    const info = sesi.mode === 'bebas' ? `${((sesi.jarakLalu + Math.max(0, track.tutup ? s.totalProgress : s.trackS - track.mulai)) / 1000).toFixed(1)} km` : `${Math.max(0, ((track.tutup ? track.finis - Math.max(0, s.totalProgress) : track.finis - s.trackS)) / 1000).toFixed(1)} km`;
    pemain.mobil.gambarLayar(s, { waktu: formatWaktu(L).slice(0, -2), sisa: info, manual: config.manual });
  }
  const p = pemain.state, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); track.update(jeda ? 0 : dt, pemain.pos, fx, fz, camera, p.trackS);
  const remPemain = p.brake > 0.05 && p.gear > 0 ? 1 : p.handbrake ? 0.8 : (malam > 0.5 ? 0.35 : 0);
  _remPos.set(pemain.pos.x - fx * 2.35, pemain.pos.y + 0.72, pemain.pos.z - fz * 2.35);
  vfx.update(jeda ? 0 : dt, camera, p.vel, _remPos, remPemain);

  // Update real-time pantulan CubeCamera di bodi cat mobil pemain (tiap 18 frame, bebas spike & tetap 60 FPS!)
  if (pasca.kualitas.ao && (!cubeSiap || (++cubeTick % 18 === 0))) {
    cubeSiap = true;
    const oldTarget = renderer.getRenderTarget(), oldShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    // Lampu depan menempel di sasis dan harus tetap menyala: bila jumlah lampu berubah, semua shader dikompilasi sekali lagi.
    const sembunyi = [...pemain.mobil.root.children, ...pemain.mobil.sasis.children].filter((o) => o.visible && o !== pemain.mobil.sasis && o !== lampuDepan && o !== lampuDepan.target); for (const o of sembunyi) o.visible = false;
    cubeCam.position.set(pemain.pos.x, pemain.pos.y + 0.95, pemain.pos.z);
    cubeCam.update(renderer, scene);
    for (const o of sembunyi) o.visible = true;
    renderer.shadowMap.autoUpdate = oldShadow;
    renderer.setRenderTarget(oldTarget);
  }

  const D = [pemain, ...racers.filter((r) => r !== pemain)].map((r) => { r.mobil.root.updateMatrixWorld(true); return { matriks: r.mobil.root.matrixWorld, kotak: r.mobil.kotak, kunci: r.state }; });
  for (const v of lalin.terdekat(camera.position, 6)) D.push({ matriks: v.matriks, kotak: [v.jenis.W + 0.06, v.jenis.T + 0.05, v.jenis.L + 0.15], kunci: v }); pasca.setBenda(D);
  const U = pasca.mVel.uniforms, k = pemain.mobil.kapsul; U.uRodaF.value.set(...k.F); U.uRodaR.value.set(...k.R); U.uPutar.value = jeda ? 0 : pemain.mobil.putar;
  pasca.laju = mode === 'balap' ? Math.min(1, Math.abs(p.speed) / 80) : 0; pasca.kejut = mode === 'balap' ? kam.getar * 0.7 : 0;
  pasca.dof = mode === 'menu' ? 0.78 : (KAM[config.kamera] === 'KOKPIT' ? 0 : 0.16);
  pasca.fokus = mode === 'menu' ? camera.position.distanceTo(pemain.pos) : 18;
  gelap += Math.sign(gelapTuju - gelap) * Math.min(Math.abs(gelapTuju - gelap), dt * 4.5); pasca.mAkhir.uniforms.uGelapkan.value = gelap;
  renderer.info.reset(); pasca.render(scene, camera, jeda ? 1 / 60 : dt);
  if (renderer.info.programs.length !== programTertahan.size) tahanProgram();
}

function suara() {
  if (!audio.ready || !track) return; const c = camera, e = c.matrixWorld.elements, K = { x: c.position.x, z: c.position.z, vx: kam.v.x, vz: kam.v.z, kx: e[0], kz: e[2] };
  const dekat = (r) => r.state.pos.distanceToSquared(c.position), lawan = racers.filter((r) => r !== pemain).sort((a, b) => dekat(a) - dekat(b)).map((r) => r.state);
  audio.updateRaceSound(pemain.state, { track, mode: mode === 'balap' ? KAM[config.kamera] : 'KEJAR', kamera: K, lawan: mode === 'balap' ? lawan : [], lalin: lalin.terdekat(c.position, 3) });
}

function satuFrame(dt) {
  waktuNyata += dt; if (!track || !racers.length) return;
  if (mode === 'menu') {
    const s = pemain.state; revGas += ((revTahan ? 1 : 0) - revGas) * Math.min(1, dt * 9); for (const r of racers) stepCarPhysics(r.state, { throttle: r === pemain ? revGas : 0, steer: r === pemain ? 0.55 : 0 }, track, dt, { raceTime: 0, totalLaps: 1, canMove: false });
    s.brake = 0.3; lalin.update(dt, null, null, camera); geserMenu = Math.min(1, geserMenu + dt * 1.3);
    if (geserMenu < 1) { const k = 1 - Math.exp(-dt * 6); _a.copy(sasaranMenu).sub(orbit.target).multiplyScalar(k); orbit.target.add(_a); camera.position.add(_a); } orbit.update(dt); camera.position.y = Math.max(camera.position.y, s.pos.y + 0.42); camera.updateMatrixWorld(); kam.v.set(0, 0, 0);
  } else if (mode === 'balap' && !jeda) { langkahBalap(dt); for (const r of racers) vfx.emitForCar(r.state, r.mobil, dt, r.i); hud.perbarui(dt, { racers, pemain, waktu, track, config, mulai, lalin, sesi }); }
  gambar(dt); if (!jeda && !(mode === 'balap' && selesai && hud.akhirTampil)) suara();
}
let lalu = performance.now(), manualFrame = false;
function putaran(t) { requestAnimationFrame(putaran); if (manualFrame || tundaGambar) return; const nyata = (t - lalu) / 1000; lalu = t; aturSkala(nyata); satuFrame(Math.min(0.04, Math.max(0.001, nyata))); }

/* ---------- Tombol ---------- */
function gantiKamera() { config.kamera = (config.kamera + 1) % KAM.length; simpan(); pasca.potongKamera(); hud.kamera(KAM[config.kamera]); }
function setJeda(j) { if (mode !== 'balap' || selesai || sibuk) return; jeda = j; hud.jeda(j, sesi.mode === 'bebas'); if (j) audio.silenceEngine(); }
async function bisu() { await audio.init(); audio.setMuted(!audio.muted); hud.bisu(audio.muted); }
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); tombol[k] = true; if (e.repeat) return;
  if (k === 'm') bisu(); if (k === 'escape' || k === 'p') setJeda(!jeda); if (mode === 'menu' && k === 'enter') mulaiBalapan(); if (mode !== 'balap' || jeda) return;
  if (k === 'f' && portalAktif && mulai && !selesai) pindahKeMapTersambung(portalAktif);
  if (k === 'c') gantiKamera(); if (k === 'e') naik = true; if (k === 'q') turun = true; if (k === 'r' && mulai && !selesai) { resetCarToTrack(pemain.state, track); kam.yaw = pemain.state.yaw; pasca.potongKamera(); }
});
addEventListener('keyup', (e) => { tombol[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in tombol) tombol[k] = false; revTahan = false; if (mode === 'balap' && mulai && !otomatis) setJeda(true); });
document.querySelectorAll('[data-key]').forEach((b) => { const s = (v) => (e) => { e.preventDefault(); tombol[b.dataset.key] = v; }; b.addEventListener('pointerdown', s(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, s(false)); });
const rev = $('btn-rev'); rev.addEventListener('pointerdown', async () => { revTahan = true; await audio.init(); }); for (const n of ['pointerup', 'pointerleave']) rev.addEventListener(n, () => { revTahan = false; });
$('btn-start').onclick = mulaiBalapan; $('btn-sound').onclick = bisu; $('btn-mute').onclick = bisu; $('btn-pause').onclick = () => setJeda(true); $('btn-cam').onclick = gantiKamera; $('btn-resume').onclick = () => setJeda(false);
$('btn-end-free').onclick = akhiriJelajah;
$('btn-portal').onclick = () => { if (portalAktif) pindahKeMapTersambung(portalAktif); };
for (const id of ['btn-restart', 'btn-again']) $(id).onclick = mulaiBalapan; for (const id of ['btn-menu', 'btn-menu2']) $(id).onclick = async () => { gelapTuju = 1; await tidur(260); masukMenu().then(() => { gelapTuju = 0; }); };
hud.bangunMenu({ mobil: CAR_CATALOG, rute: TRACK_CATALOG, suasana: TIME_PRESETS, pilihMobil, ubah });

/* ---------- Mulai ---------- */
(async () => {
  try {
    const t0 = performance.now(), catat = window.__muat = {}, tandai = (n) => { catat[n] = Math.round(performance.now() - t0); }; ukuran(); terapkanKualitas(); hud.muat(0.04, 'Memuat tekstur jalan'); const tekstur = await muatTekstur(renderer); hud.muat(0.14, 'Memuat bangunan dan pepohonan'); tandai('tekstur'); aset = { tekstur, dunia: await muatDunia() }; tandai('dunia');
    await preloadAllCars(renderer, (k, n) => hud.muat(0.3 + k * 0.42, `Memuat ${n}`)); tandai('mobil'); hud.muat(0.78, 'Memuat kendaraan tol'); await preloadTrafficModels(); tandai('lalin'); hud.muat(0.88, 'Menyusun jalan tol'); await tidur(30); await masukMenu(); tandai('jalan'); hud.muat(1, ''); lalu = performance.now(); requestAnimationFrame(putaran);
  } catch (e) { console.error(e); hud.muat(1, `Gagal memuat: ${e.message}. Jalankan lewat play.bat.`); }
})();

window.__apex = {
  get s() { return { mode, waktu, mulai, selesai, fps: 0, sibuk, skala: pasca.skala, draw: renderer.info.render.calls, tri: renderer.info.render.triangles, pemain: pemain?.state, racers, track, lalin, config, sesi, portalAktif }; }, pasca, audio, camera, renderer, scene, kam, tombol, hud,
  ubah, pilihMobil, mulaiBalapan, masukMenu, pindahKeMapTersambung, setKualitas(k) { config.kualitas = k; terapkanKualitas(); }, setSkala(k) { config.kualitas = 'x'; pasca.skala = k; }, otomatis(t = 'pro') { otomatis = t ? createAIController(1, t) : null; }, lewati() { hitung = 0.01; kam.awal = 0; }, manual(v) { manualFrame = v; lalu = performance.now(); }, langkah(n, dt = 1 / 60, g = true) { for (let i = 0; i < n; i++) { if (g || i === n - 1) satuFrame(dt); else langkahBalap(dt); } }, simulasi(n, dt = 1 / 60) { for (let i = 0; i < n; i++) langkahBalap(dt); },
  pindah(s, v = 0, lat = 0) { const p = pemain.state; p.trackS = s; resetCarToTrack(p, track); track.titik(s, lat, 0, p.pos); p.lateral = lat; p.vel.set(-Math.sin(p.yaw) * v, 0, -Math.cos(p.yaw) * v); p.speed = v; p.wF = p.wR = v / 0.35; p.gear = v > 60 ? 5 : v > 45 ? 4 : v > 30 ? 3 : 2; kam.yaw = p.yaw; pasca.potongKamera(); if (p.ai) p.ai.sasaran = lat; if (otomatis) otomatis.sasaran = lat; },
};
