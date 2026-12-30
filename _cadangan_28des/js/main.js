import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pasangCahayaBersama } from './cahaya.js';
import { Pasca } from './pasca.js';
import { muatTekstur, muatDunia } from './aset.js';
import { CAR_CATALOG, preloadAllCars, createCarInstance } from './cars.js';
import { TRACK_CATALOG, TIME_PRESETS, buildTrack } from './track.js';
import { preloadTrafficModels, TollTrafficManager } from './traffic.js';
import { createCarPhysicsState, placeCarOnGrid, resetCarToTrack, stepCarPhysics, resolveCarCollisions, setirBantu } from './physics.js';
import { createAIController, computeAIInput } from './ai.js';
import { RacingAudio } from './audio.js';
import { RacingVFX } from './vfx.js';
import { Hud, formatWaktu } from './hud.js';

/**
 * Menu dan balapan memakai dunia yang sama: keempat mobil sudah berdiri di grid gerbang tol,
 * memilih mobil menggeser kamera ke mobil itu, dan balapan dimulai dari tempat yang sama.
 */
pasangCahayaBersama(); // harus sebelum material pertama dikompilasi

const $ = (id) => document.getElementById(id), kanvas = $('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('uji');
const pasca = new Pasca(renderer), audio = new RacingAudio(), hud = new Hud();
const camera = new THREE.PerspectiveCamera(40, 1, 0.12, 9000), scene = new THREE.Scene();

const simpanan = (() => { try { return JSON.parse(localStorage.getItem('apex_gt3_pilihan')) || {}; } catch { return {}; } })();
const config = { carId: CAR_CATALOG[0].id, trackId: TRACK_CATALOG[0].id, timeId: 'sunset', laps: 2, difficulty: 'pro', manual: false, bantuan: true, kualitas: 'auto', kamera: 0, ...simpanan };
for (const [k, v] of new URLSearchParams(location.search)) if (k in config) config[k] = typeof config[k] === 'number' ? +v : v; // mis. ?trackId=salatiga&timeId=day
if (!CAR_CATALOG.some((c) => c.id === config.carId)) config.carId = CAR_CATALOG[0].id;
if (!TRACK_CATALOG.some((t) => t.id === config.trackId)) config.trackId = TRACK_CATALOG[0].id;
if (!TIME_PRESETS[config.timeId]) config.timeId = 'sunset';
const simpan = () => { try { localStorage.setItem('apex_gt3_pilihan', JSON.stringify(config)); } catch { /* mode privat */ } };
const kunciRekor = (id) => `apex_gt3_tol_v2_${id}`; // fisika berubah, jadi rekor lama tidak dapat dibandingkan
const rekor = (id) => { try { const v = parseFloat(localStorage.getItem(kunciRekor(id))); return v > 8 ? v : Infinity; } catch { return Infinity; } };

let mode = 'muat', jeda = false, aset = null, track = null, lalin = null, vfx = null, racers = [], pemain = null, dunia = '', sibuk = false;
let waktu = 0, hitung = 0, tahapLampu = -1, mulai = false, selesai = false, gelap = 1, gelapTuju = 0, waktuNyata = 0;

/* ---------- Ukuran dan kualitas ---------- */
const TINGKAT = {
  rendah: { skala: 0.62, ao: false, blur: 1, msaa: 2, padat: 0.7 }, sedang: { skala: 0.8, ao: true, blur: 1, msaa: 2, padat: 1 }, tinggi: { skala: 1, ao: true, blur: 1, msaa: 4, padat: 1 },
};
let skalaAuto = 0.85, msKumpul = 0, nKumpul = 0, tahanNaik = 0, tahanTurun = 0, msLalu = 0;
function terapkanKualitas() { const k = TINGKAT[config.kualitas] || TINGKAT.sedang; pasca.setKualitas({ ao: k.ao, blur: k.blur, msaa: k.msaa }); pasca.skala = config.kualitas === 'auto' ? skalaAuto : k.skala; }
function ukuran() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', ukuran);
/** Resolusi turun bila gambar tersendat dan naik kembali bila longgar; 60 fps lebih penting daripada piksel. */
function aturSkala(dtNyata) {
  if (config.kualitas !== 'auto' || document.hidden || dtNyata > 0.2) return; msKumpul += dtNyata; nKumpul++; if (msKumpul < 0.8) return;
  const ms = msKumpul / nKumpul * 1000; msKumpul = nKumpul = 0; const lama = skalaAuto;
  tahanNaik -= 0.8; if (ms > 17.8) {
    // Bila penurunan sebelumnya tidak menolong, hambatannya prosesor: jangan korbankan ketajaman gambar
    if (msLalu && ms > msLalu * 0.97) { skalaAuto = Math.min(1, Math.max(skalaAuto, 0.8)); tahanTurun = 12; msLalu = 0; } else if ((tahanTurun -= 0.8) <= 0) { msLalu = ms; skalaAuto = Math.max(0.66, skalaAuto - (ms > 24 ? 0.08 : 0.05)); } tahanNaik = 10;
  } else msLalu = 0;
  if (ms < 17.1 && tahanNaik <= 0) skalaAuto = Math.min(1, skalaAuto + 0.025); if (skalaAuto !== lama) pasca.skala = skalaAuto;
}

/* ---------- Dunia ---------- */
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
async function bangunDuniaBalap() {
  const kunci = `${config.trackId}|${config.timeId}`; if (kunci === dunia) return; sibuk = true; gelapTuju = 1; if (track) await tidur(260);
  for (const x of [lalin, vfx]) x?.dispose(); for (const r of racers) r.mobil.dispose(); racers = []; lampuDepan.removeFromParent(); lampuDepan.target.removeFromParent(); track?.dispose(); track = null;
  await tidur(20); track = await buildTrack(renderer, scene, config.trackId, config.timeId, aset); pasca.setSuasana(track.time);
  lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat); vfx = new RacingVFX(scene, track); dunia = kunci; susunGrid(CAR_CATALOG.map((c) => c.id), config.carId);
  renderer.compile(scene, camera); sibuk = false; gelapTuju = 0;
}

const lampuDepan = new THREE.SpotLight(0xfff1dc, 0, 150, 0.52, 0.75, 1.15); lampuDepan.position.set(0, 0.72, -1.9); lampuDepan.target.position.set(0, -0.26, -30);
lampuDepan.map = (() => { // pola lampu rendah: terang tepat di bawah garis potong, meredup ke dekat bemper supaya aspal merata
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
  if (t.headlights) { lampuDepan.intensity = t.isNight ? 130 : 45; pemain.mobil.sasis.add(lampuDepan, lampuDepan.target); }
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
  mode = 'menu'; jeda = false; selesai = false; audio.silenceEngine(); if (track && racers.length) { vfx.clear(); susunGrid(CAR_CATALOG.map((c) => c.id), config.carId); } await bangunDuniaBalap(); audio.setProfile(pemain.state.spec.soundProfile);
  orbit.enabled = true; fokusMenu(true); track.setGantryLights(0, false); hud.layar('menu'); hud.pilihan(config, rekor(config.trackId));
}
function pilihMobil(id) {
  config.carId = id; simpan(); for (const r of racers) r.state.isPlayer = r.state.spec.id === id; const dulu = pemain; pemain = racers.find((r) => r.state.isPlayer);
  if (dulu !== pemain && track.time.headlights) pemain.mobil.sasis.add(lampuDepan, lampuDepan.target); audio.setProfile(pemain.state.spec.soundProfile); fokusMenu(false); hud.pilihan(config, rekor(config.trackId));
}
async function ubah(k, v) {
  if (sibuk) return; config[k] = v; if (k === 'trackId') config.timeId = TRACK_CATALOG.find((t) => t.id === v).defaultTime; simpan(); if (k === 'kualitas') terapkanKualitas(); hud.pilihan(config, rekor(config.trackId));
  if (k === 'trackId' || k === 'timeId') { await bangunDuniaBalap(); fokusMenu(true); }
}

/* ---------- Balapan ---------- */
async function mulaiBalapan() {
  if (sibuk) return; sibuk = true; audio.init(); gelapTuju = 1; await tidur(280);
  mode = 'balap'; jeda = false; mulai = false; selesai = false; waktu = 0; hitung = 5.2; tahapLampu = 0; orbit.enabled = false; vfx.clear();
  lalin.dispose(); lalin = new TollTrafficManager(scene, track, (TINGKAT[config.kualitas] || TINGKAT.sedang).padat);
  susunGrid([...CAR_CATALOG.filter((c) => c.id !== config.carId).map((c) => c.id), config.carId], config.carId); audio.setProfile(pemain.state.spec.soundProfile);
  Object.assign(kam, { yaw: pemain.state.yaw, jarak: 6.2, tinggi: 0, getar: 0, awal: 1 }); track.setGantryLights(0, false); hud.layar('balap'); hud.mulai(track, config, rekor(config.trackId)); sibuk = false; gelapTuju = 0;
}
function hitungMundur(dt) {
  if (mulai) return; hitung -= dt; const n = Math.max(0, Math.min(5, Math.floor((4.6 - hitung) / 0.8)));
  if (n !== tahapLampu) { tahapLampu = n; if (n > 0) { audio.playBeep(470, 0.12, 0.16); track.setGantryLights(n, false); hud.lampu(n, false); } }
  if (hitung <= 0) { mulai = true; audio.playBeep(940, 0.34, 0.2); track.setGantryLights(5, true); hud.lampu(5, true); }
}

const tombol = {}; let naik = false, turun = false, otomatis = null;
function masukan() {
  const o = { throttle: tombol.w || tombol.arrowup || tombol.gas ? 1 : 0, brake: tombol.s || tombol.arrowdown || tombol.brake ? 1 : 0, steer: (tombol.a || tombol.arrowleft || tombol.left ? 1 : 0) - (tombol.d || tombol.arrowright || tombol.right ? 1 : 0), handbrake: !!tombol[' '], boost: !!(tombol.shift || tombol.boost), manual: config.manual, shiftUp: naik, shiftDown: turun };
  const g = navigator.getGamepads?.().find?.((p) => p && p.mapping === 'standard'); // setir analog bila gamepad terpasang
  if (g) { const x = Math.abs(g.axes[0]) > 0.08 ? -g.axes[0] : 0, b = g.buttons; if (x) o.steer = Math.sign(x) * Math.abs(x) ** 1.4; o.throttle = Math.max(o.throttle, b[7].value); o.brake = Math.max(o.brake, b[6].value); o.handbrake ||= b[0].pressed; o.boost ||= b[2].pressed; const nk = b[5].pressed, tr = b[4].pressed; if (nk && !masukan.nk) o.shiftUp = true; if (tr && !masukan.tr) o.shiftDown = true; masukan.nk = nk; masukan.tr = tr; }
  naik = turun = false; o.analog = !!(g && Math.abs(g.axes[0]) > 0.08); return o;
}

function langkahBalap(dt) {
  hitungMundur(dt); if (mulai) waktu += dt; const semua = racers.map((r) => r.state), inp = masukan(); if (!inp.analog && mulai && !otomatis) inp.steer = setirBantu(pemain.state, track, inp.steer, dt, config.bantuan);
  for (const r of racers) {
    const s = r.state, ai = !s.isPlayer || otomatis; let q = ai ? computeAIInput(r.ai || (r.ai = otomatis), s, track, semua, lalin.vehicles, pemain.state, dt) : s.finished ? { throttle: 0, brake: 0.35, steer: 0 } : inp;
    if (!mulai && !s.isPlayer) q = { throttle: hitung < 2.4 ? 0.75 + 0.25 * Math.sin(waktuNyata * 7 + r.i * 2) : 0.08, brake: 0, steer: 0 }; if (q.macet && mulai) { resetCarToTrack(s, track); r.ai.macet = 0; }
    const letup = s.shiftPopTimer, ev = stepCarPhysics(s, q, track, dt, { raceTime: waktu, totalLaps: config.laps, canMove: mulai, allCars: semua, bantuan: ai || config.bantuan ? 1 : 0.6 });
    if (s.isPlayer) { if (s.shiftPopTimer > 0.2 && letup <= 0.2) audio.playShiftPop(s.shiftDir); if (ev) putaranSelesai(ev, s); }
  }
  lalin.update(dt, racers, (kmh, jarak, sisi) => { audio.playWhoosh(sisi, 1); hud.pesan(`Salip tipis ${kmh} km/j`, `${Math.max(0, jarak * 100).toFixed(0)} cm · ERS +14%`, 1.5); }, camera);
  resolveCarCollisions(semua); const p = pemain.state, pukul = Math.max(p.wallHitIntensity, p.carHitIntensity); if (pukul > 0.05) { audio.playImpact(pukul); kam.getar = Math.max(kam.getar, pukul); }
}
function putaranSelesai(ev, s) {
  let baru = false; if (ev.isBest && ev.lapTime < rekor(config.trackId)) { baru = true; try { localStorage.setItem(kunciRekor(config.trackId), ev.lapTime.toFixed(4)); } catch { /* mode privat */ } }
  if (ev.type === 'LAP') { audio.playBeep(760, 0.2, 0.15); hud.pesan(ev.lap === config.laps ? 'Putaran terakhir' : `Putaran ${ev.lap} dari ${config.laps}`, formatWaktu(ev.lapTime) + (baru ? ' · rekor baru' : ''), 3); }
  else if (!selesai) { selesai = true; audio.playBeep(880, 0.5, 0.18); const urut = [...racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress); setTimeout(() => { if (mode === 'balap' && selesai) hud.akhir(urut, pemain, config, baru); }, 1600); }
}

/* ---------- Kamera ---------- */
const KAM = ['KEJAR', 'DEKAT', 'KAP', 'KOKPIT'], kam = { yaw: 0, jarak: 6.2, tinggi: 0, getar: 0, awal: 0, roll: 0, pit: 0, t: 0, lama: new THREE.Vector3(), v: new THREE.Vector3() };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), balut = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const gelombang = (t, f) => Math.sin(t * f) * 0.5 + Math.sin(t * f * 1.73 + 1.3) * 0.3 + Math.sin(t * f * 2.61 + 4.1) * 0.2;
function kameraBalap(dt) {
  const s = pemain.state, P = pemain.pos, u = Math.min(1.1, Math.abs(s.speed) / 78), m = KAM[config.kamera]; kam.t += dt; kam.getar *= Math.exp(-dt * 4.5);
  const g = 0.0035 * u * u + s.kerbIntensity * 0.012 + kam.getar * 0.10 + (s.surface === 'ASPAL' ? 0 : 0.006 * u), gx = gelombang(kam.t, 41) * g, gy = gelombang(kam.t + 7, 53) * g; let fov;
  if (m === 'KEJAR' || m === 'DEKAT') {
    // Kamera membaca arah gerak, bukan hanya arah hidung, sehingga geser belakang terlihat
    const vv = Math.hypot(s.vel.x, s.vel.z), gerak = vv > 6 && s.speed > 0 ? Math.atan2(-s.vel.x, -s.vel.z) : s.yaw, tuju = s.yaw + balut(gerak - s.yaw) * 0.55; kam.yaw += balut(tuju - kam.yaw) * (1 - Math.exp(-dt * (m === 'KEJAR' ? 7.5 : 9)));
    const dekat = m === 'DEKAT', dj = (dekat ? 4.75 : 5.7) + 0.55 * u + Math.max(-0.45, Math.min(0.55, s.longG * 0.34)); kam.jarak += (dj - kam.jarak) * (1 - Math.exp(-dt * 4)); kam.awal = Math.max(0, kam.awal - dt * 0.35); kam.pit += (s.lereng - kam.pit) * (1 - Math.exp(-dt * 5));
    const fx = -Math.sin(kam.yaw), fz = -Math.cos(kam.yaw), h = (dekat ? 1.35 : 1.72) + kam.awal * kam.awal * 0.8, jr = kam.jarak + kam.awal * kam.awal * 3, sp = Math.sin(kam.pit);
    camera.position.set(P.x - fx * jr + gx * -fz, P.y + h - sp * jr + s.heave * 0.35 + gy, P.z - fz * jr + gx * fx); _a.set(P.x + fx * 7, P.y + (dekat ? 0.95 : 1.02) + sp * 7, P.z + fz * 7); camera.up.set(0, 1, 0); camera.lookAt(_a);
    kam.roll += (Math.max(-0.035, Math.min(0.035, -s.latG * 0.013)) - s.miring * 0.5 - kam.roll) * (1 - Math.exp(-dt * 4)); camera.rotateZ(kam.roll + gx * 0.15); fov = (dekat ? 50 : 47) + 17 * u ** 1.4 + (s.boost ? 4 : 0);
  } else {
    const c = m === 'KAP' ? s.spec.physics.hoodCam : s.spec.physics.cockpitCam; pemain.mobil.root.updateMatrixWorld(true); _a.set(c[0] + gx * 0.4, c[1] + gy * 0.6, c[2] + Math.max(-0.03, Math.min(0.05, -s.longG * 0.02))); pemain.mobil.badan.localToWorld(_a); camera.position.copy(_a);
    pemain.mobil.root.getWorldQuaternion(_q); camera.quaternion.copy(_q); kam.pit += (s.pitch - kam.pit) * (1 - Math.exp(-dt * 9)); _e.set(-kam.pit * 0.7 - 0.028 + gy * 0.1, s.wheelSteerRad * (m === 'KAP' ? 0.12 : 0.28), -s.roll * 0.6 + gx * 0.1); camera.quaternion.multiply(_q.setFromEuler(_e)); fov = (m === 'KAP' ? 56 : 58) + 11 * u ** 1.4 + (s.boost ? 2.5 : 0);
  }
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  _b.copy(camera.position).sub(kam.lama).divideScalar(Math.max(dt, 1e-3)); if (_b.lengthSq() < 140 * 140) kam.v.lerp(_b, 1 - Math.exp(-dt * 20)); kam.lama.copy(camera.position);
}

/* ---------- Gambar ---------- */
function gambar(dt) {
  for (const r of racers) {
    const s = r.state; r.pos.copy(s.pos).addScaledVector(s.vel, s.sisa); // ratakan sisa langkah fisika ke waktu gambar
    r.mobil.update(s, r.pos, dt, { remKuat: s.brake > 0.05 && s.gear > 0 ? 1 : s.handbrake ? 0.8 : 0, malam: track.time.isNight ? 1 : track.time.headlights ? 0.6 : 0.2 });
  }
  if (mode === 'balap') kameraBalap(jeda ? 0.0001 : dt);
  if (mode === 'balap' && KAM[config.kamera] === 'KOKPIT') { const s = pemain.state, L = Math.max(0, waktu - s.lapStartTime), j = s.lastLapTime > 0 && s.bestLapTime < Infinity ? s.lastLapTime - s.bestLapTime : 0; pemain.mobil.gambarLayar(s, formatWaktu(L).slice(0, -2), j > 0 ? '+' + j.toFixed(2) : s.bestLapTime < Infinity ? formatWaktu(s.bestLapTime).slice(0, -2) : ''); }
  const p = pemain.state, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); track.update(jeda ? 0 : dt, pemain.pos, fx, fz, camera, p.trackS); vfx.update(jeda ? 0 : dt);
  // Benda bergerak untuk motion blur: pemain, lawan, lalu kendaraan tol terdekat
  const D = [pemain, ...racers.filter((r) => r !== pemain)].map((r) => { r.mobil.root.updateMatrixWorld(true); return { matriks: r.mobil.root.matrixWorld, kotak: r.mobil.kotak, kunci: r.state }; });
  for (const v of lalin.terdekat(camera.position, 6)) D.push({ matriks: v.matriks, kotak: [v.jenis.W + 0.06, v.jenis.T + 0.05, v.jenis.L + 0.15], kunci: v }); pasca.setBenda(D);
  const U = pasca.mVel.uniforms, k = pemain.mobil.kapsul; U.uRodaF.value.set(...k.F); U.uRodaR.value.set(...k.R); U.uPutar.value = jeda ? 0 : pemain.mobil.putar;
  pasca.laju = mode === 'balap' ? Math.min(1, Math.abs(p.speed) / 80) : 0; pasca.kejut = mode === 'balap' ? kam.getar * 0.7 : 0; gelap += Math.sign(gelapTuju - gelap) * Math.min(Math.abs(gelapTuju - gelap), dt * 4.5); pasca.mAkhir.uniforms.uGelapkan.value = gelap;
  renderer.info.reset(); pasca.render(scene, camera, jeda ? 1 / 60 : dt);
}

function suara() {
  if (!audio.ready || !track) return; const c = camera, e = c.matrixWorld.elements, K = { x: c.position.x, z: c.position.z, vx: kam.v.x, vz: kam.v.z, kx: e[0], kz: e[2] };
  const dekat = (r) => r.state.pos.distanceToSquared(c.position), lawan = racers.filter((r) => r !== pemain).sort((a, b) => dekat(a) - dekat(b)).map((r) => r.state);
  audio.updateRaceSound(pemain.state, { track, mode: mode === 'balap' ? KAM[config.kamera] : 'KEJAR', kamera: K, lawan: mode === 'balap' ? lawan : [], lalin: lalin.terdekat(c.position, 3) });
}

function satuFrame(dt) {
  waktuNyata += dt; if (!track || sibuk && !racers.length) return;
  if (mode === 'menu') {
    const s = pemain.state; revGas += ((revTahan ? 1 : 0) - revGas) * Math.min(1, dt * 9); for (const r of racers) stepCarPhysics(r.state, { throttle: r === pemain ? revGas : 0, steer: r === pemain ? 0.55 : 0 }, track, dt, { raceTime: 0, totalLaps: 1, canMove: false });
    s.brake = 0.3; lalin.update(dt, null, null, camera); geserMenu = Math.min(1, geserMenu + dt * 1.3);
    if (geserMenu < 1) { const k = 1 - Math.exp(-dt * 6); _a.copy(sasaranMenu).sub(orbit.target).multiplyScalar(k); orbit.target.add(_a); camera.position.add(_a); } orbit.update(dt); camera.position.y = Math.max(camera.position.y, s.pos.y + 0.42); camera.updateMatrixWorld(); kam.v.set(0, 0, 0);
  } else if (mode === 'balap' && !jeda) { langkahBalap(dt); for (const r of racers) vfx.emitForCar(r.state, r.mobil, dt, r.i); hud.perbarui(dt, { racers, pemain, waktu, track, config, mulai, lalin }); }
  gambar(dt); if (!jeda && !(mode === 'balap' && selesai && hud.akhirTampil)) suara();
}
let lalu = performance.now(), manualFrame = false;
function putaran(t) { requestAnimationFrame(putaran); if (manualFrame) return; const nyata = (t - lalu) / 1000; lalu = t; aturSkala(nyata); satuFrame(Math.min(0.04, Math.max(0.001, nyata))); }

/* ---------- Tombol ---------- */
function gantiKamera() { config.kamera = (config.kamera + 1) % KAM.length; simpan(); pasca.potongKamera(); hud.kamera(KAM[config.kamera]); }
function setJeda(j) { if (mode !== 'balap' || selesai || sibuk) return; jeda = j; hud.jeda(j); if (j) audio.silenceEngine(); }
async function bisu() { await audio.init(); audio.setMuted(!audio.muted); hud.bisu(audio.muted); }
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); tombol[k] = true; if (e.repeat) return;
  if (k === 'm') bisu(); if (k === 'escape' || k === 'p') setJeda(!jeda); if (mode === 'menu' && k === 'enter') mulaiBalapan(); if (mode !== 'balap' || jeda) return;
  if (k === 'c') gantiKamera(); if (k === 'e') naik = true; if (k === 'q') turun = true; if (k === 'r' && mulai && !selesai) { resetCarToTrack(pemain.state, track); kam.yaw = pemain.state.yaw; pasca.potongKamera(); }
});
addEventListener('keyup', (e) => { tombol[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in tombol) tombol[k] = false; revTahan = false; if (mode === 'balap' && mulai && !otomatis) setJeda(true); });
document.querySelectorAll('[data-key]').forEach((b) => { const s = (v) => (e) => { e.preventDefault(); tombol[b.dataset.key] = v; }; b.addEventListener('pointerdown', s(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, s(false)); });
const rev = $('btn-rev'); rev.addEventListener('pointerdown', async () => { revTahan = true; await audio.init(); }); for (const n of ['pointerup', 'pointerleave']) rev.addEventListener(n, () => { revTahan = false; });
$('btn-start').onclick = mulaiBalapan; $('btn-sound').onclick = bisu; $('btn-mute').onclick = bisu; $('btn-pause').onclick = () => setJeda(true); $('btn-cam').onclick = gantiKamera; $('btn-resume').onclick = () => setJeda(false);
for (const id of ['btn-restart', 'btn-again']) $(id).onclick = mulaiBalapan; for (const id of ['btn-menu', 'btn-menu2']) $(id).onclick = async () => { gelapTuju = 1; await tidur(260); masukMenu().then(() => { gelapTuju = 0; }); };
hud.bangunMenu({ mobil: CAR_CATALOG, rute: TRACK_CATALOG, suasana: TIME_PRESETS, pilihMobil, ubah });

/* ---------- Mulai ---------- */
(async () => {
  try {
    const t0 = performance.now(), catat = window.__muat = {}, tandai = (n) => { catat[n] = Math.round(performance.now() - t0); }; ukuran(); terapkanKualitas(); hud.muat(0.04, 'Memuat tekstur jalan'); const tekstur = await muatTekstur(renderer); hud.muat(0.14, 'Memuat bangunan dan pepohonan'); tandai('tekstur'); aset = { tekstur, dunia: await muatDunia() }; tandai('dunia');
    await preloadAllCars(renderer, (k, n) => hud.muat(0.3 + k * 0.42, `Memuat ${n}`)); tandai('mobil'); hud.muat(0.78, 'Memuat kendaraan tol'); await preloadTrafficModels(); tandai('lalin'); hud.muat(0.88, 'Menyusun jalan tol'); await tidur(30); await masukMenu(); tandai('jalan'); hud.muat(1, ''); lalu = performance.now(); requestAnimationFrame(putaran);
  } catch (e) { console.error(e); hud.muat(1, `Gagal memuat: ${e.message}. Jalankan lewat play.bat.`); }
})();

// Pengait untuk skrip uji di folder uji/
window.__apex = {
  get s() { return { mode, waktu, mulai, selesai, fps: 0, sibuk, skala: pasca.skala, draw: renderer.info.render.calls, tri: renderer.info.render.triangles, pemain: pemain?.state, racers, track, lalin, config }; }, pasca, audio, camera, renderer, scene, kam, tombol, hud,
  ubah, pilihMobil, mulaiBalapan, masukMenu, setKualitas(k) { config.kualitas = k; terapkanKualitas(); }, setSkala(k) { config.kualitas = 'x'; pasca.skala = k; }, otomatis(t = 'pro') { otomatis = t ? createAIController(1, t) : null; }, lewati() { hitung = 0.01; kam.awal = 0; }, manual(v) { manualFrame = v; lalu = performance.now(); }, langkah(n, dt = 1 / 60, g = true) { for (let i = 0; i < n; i++) { if (g || i === n - 1) satuFrame(dt); else langkahBalap(dt); } }, simulasi(n, dt = 1 / 60) { for (let i = 0; i < n; i++) langkahBalap(dt); },
  pindah(s, v = 0, lat = 0) { const p = pemain.state; p.trackS = s; resetCarToTrack(p, track); track.titik(s, lat, 0, p.pos); p.lateral = lat; p.vel.set(-Math.sin(p.yaw) * v, 0, -Math.cos(p.yaw) * v); p.speed = v; p.wF = p.wR = v / 0.35; p.gear = v > 60 ? 5 : v > 45 ? 4 : v > 30 ? 3 : 2; kam.yaw = p.yaw; pasca.potongKamera(); if (p.ai) p.ai.sasaran = lat; if (otomatis) otomatis.sasaran = lat; },
};
