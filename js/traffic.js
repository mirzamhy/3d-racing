import * as THREE from 'three';
import { loader, rampingkan } from './aset.js';
import { alasCahaya } from './cars.js';
import { tabrakKotak, pantulkan } from './physics.js';

/**
 * Lalu lintas tol Surabaya yang hidup:
 *  - Tiap jenis kendaraan digambar sebagai instance (3 tingkat LOD): badan, kaca, dan roda.
 *  - Lampu depan, lampu rem dinamis (`aRem`), serta lampu sein kuning berkedip saat pindah lajur (`aSein`).
 *  - Mobil penumpang (MPV/SUV/Sedan) bisa menyalip truk/bus lambat ke lajur tengah saat aman dari pembalap GT3.
 *  - Daur ulang dinamis di sekitar pemain menjaga tol tetap hidup sepanjang 35+ km Tur & Mode Jelajah Bebas.
 */
const JENIS = [
  { id: 'mobil_mpv', kelas: 'sedang', v: 27, m: 1500, cat: ['#c9ced2', '#7d1b1f', '#23262b'] },
  { id: 'mobil_suv', kelas: 'sedang', v: 29, m: 2000, cat: ['#0f1114', '#e4e5e3', '#4a5a52'] },
  { id: 'mobil_sedan', kelas: 'sedang', v: 31, m: 1450, cat: ['#1c2d46', '#b9bdc0', '#5a1518'] },
  { id: 'mobil_city', kelas: 'sedang', v: 27, m: 1200, cat: ['#d4322a', '#edf0f2', '#267bc4', '#22262b'] },
  { id: 'mobil_taksi', kelas: 'sedang', v: 28, m: 1450, cat: ['#1959b5', '#2167c7'] },
  { id: 'mobil_polisi', kelas: 'sedang', v: 31, m: 1650, cat: ['#eef0f2'] },
  { id: 'mobil_pikap', kelas: 'lambat', v: 23, m: 1700, cat: ['#d9dad6', '#20232a'] },
  { id: 'truk_boks', kelas: 'lambat', v: 20, m: 6500, cat: ['#c89220', '#b8bcbf'] },
  { id: 'bus_kota', kelas: 'lambat', v: 23, m: 12000, cat: ['#1a3c86', '#8f1d1d'] },
  { id: 'truk_kontainer', kelas: 'lambat', v: 19, m: 24000, cat: ['#a9afb4', '#a33a1c'] },
  { id: 'bus_gandeng', kelas: 'kota_bus', v: 19, m: 15000, kotaOnly: true, cat: ['#c91f24', '#b0181d'] },
  { id: 'angkot', kelas: 'kota_angkot', v: 18, m: 1400, kotaOnly: true, cat: ['#d98b1e', '#1c7a56', '#2464a8'] },
  { id: 'motor_matik', kelas: 'motor', v: 16, m: 220, kotaOnly: true, motor: true, cat: ['#1b1e23', '#b82020', '#eaecef', '#1c4f94'] },
];
const model = new Map();
/** Model yang sudah dimuat, dipakai juga untuk kendaraan parkir (halaman.js). */
export const modelLalin = model;
const lampu = (n) => (/Lampu_Merah/.test(n) ? 3 : /KT_LED/.test(n) ? 1.5 : /KT_Lampu$/.test(n) ? 1 : /KT_Cat|KT_Kaca/.test(n) ? -1 : 0); // -1 = permukaan berpernis: cat dan kaca

export async function preloadTrafficModels() {
  if (model.size) return;
  await Promise.all(JENIS.map(async (j) => {
    const [akar, lod1, lod2] = (await Promise.all([`${j.id}_semi`, `lod/${j.id}_1`, `lod/${j.id}_2`].map((n) => loader.loadAsync(`./assets/traffic/${n}.glb`)))).map((g) => g.scene); akar.updateMatrixWorld(true);
    const lewati = (o) => /^(Wheel_)/.test(o.name), roda = []; akar.traverse((o) => { if (/^Wheel_/.test(o.name)) roda.push(o); });
    const gelap = (c, n, cat) => { if (n === 'KT_Cat' && cat) return new THREE.Color(cat); const h = {}; c.getHSL(h); return c.setHSL(h.h, h.s * 0.9, h.l * (h.l > 0.7 ? 0.82 : 0.95)); };
    const kacaUji = (n) => /Lensa/.test(n), badan = j.cat.map((c) => rampingkan(akar, { warna: (w, n) => gelap(w, n, c), lewati, lampuNilai: lampu, kacaUji }));
    // Tingkat sedang dan jauh sudah termasuk roda, disederhanakan di Blender per bahan supaya batas kaca dan cat tetap rapi
    j.cat.forEach((c, i) => { const r = (a) => rampingkan(a, { warna: (w, n) => gelap(w, n, c), lampuNilai: lampu, kacaUji: () => false }).opak; badan[i].sedang = r(lod1); badan[i].jauh = r(lod2); });
    const g = badan[0].opak; g.computeBoundingBox(); const bb = g.boundingBox;
    const posRoda = roda.map((r) => { const p = r.getWorldPosition(new THREE.Vector3()); return { p, balik: r.matrixWorld.determinant() < 0 }; });
    const rr = rampingkan(roda[0], { acuan: roda[0], kacaUji, warna: (w, n) => gelap(w, n) }).opak; rr.computeBoundingBox();
    const jari = Math.max(0.24, Math.min(0.58, (rr.boundingBox.max.y - rr.boundingBox.min.y) * 0.5));
    const kiri = posRoda[0].p.x < 0 ? 1 : -1;
    model.set(j.id, { ...j, badan, roda: rr, jari, posRoda: posRoda.map((q) => ({ p: q.p, sisi: Math.abs(q.p.x) < 0.08 ? 1 : (q.p.x < 0 ? 1 : -1) * kiri })), W: Math.max(0.38, Math.min(1.32, (bb.max.x - bb.min.x) / 2)), L: (bb.max.z - bb.min.z) / 2, tz: (bb.max.z + bb.min.z) / 2, T: bb.max.y });
  }));
}

let bahan, parkir;
/** Bahan kendaraan diam: sama dengan lalu lintas, lampunya mati. */
export const bahanKendaraan = () => (parkir ||= bahanBadan({ value: 0 }));
function bahanBadan(nyala) {
  const s = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.04 }); s.userData.awet = true;
  s.onBeforeCompile = (sh) => {
    sh.uniforms.uNyala = nyala;
    sh.vertexShader = 'attribute vec3 aSifat; attribute vec2 aLampu; varying vec4 vSifat; varying vec2 vSein;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSifat = vec4(aSifat, aLampu.x); vSein = vec2(aLampu.y, position.x);');
    sh.fragmentShader = 'varying vec4 vSifat; varying vec2 vSein; uniform float uNyala;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * max(vSifat.x, 0.27);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.y;')
      .replace('#include <emissivemap_fragment>', `
        if (vSifat.z > 2.5) {
          float seinAktif = step(0.1, abs(vSein.x)) * step(0.15, vSein.y * sign(vSein.x));
          totalEmissiveRadiance += mix(diffuseColor.rgb * (uNyala * 4.0 + vSifat.w * 14.0), vec3(14.0, 5.8, 0.2), seinAktif);
        } else {
          totalEmissiveRadiance += diffuseColor.rgb * max(vSifat.z, 0.0) * uNyala * 11.0;
        }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= step(vSifat.z, -0.5);');
  };
  s.customProgramCacheKey = () => 'lalin3'; return s;
}
function buatBahan() {
  if (bahan) return bahan; const nyala = { value: 0.25 }, s = bahanBadan(nyala);
  const k = new THREE.MeshStandardMaterial({ color: 0xbfd0da, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false }); k.userData.awet = true;
  return (bahan = { opak: s, kaca: k, nyala });
}

const acak = (b) => () => { b |= 0; b = (b + 0x6d2b79f5) | 0; let t = Math.imul(b ^ (b >>> 15), 1 | b); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LAJUR = [-3.8, 0], JAUH_GAMBAR = 1400;
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), _f = new THREE.Frustum(), _bola = new THREE.Sphere();
/** Mengunggah hanya instance yang dipakai, bukan seluruh larik. */
const kirim = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; };

export class TollTrafficManager {
  constructor(scene, track, kepadatan = 1) {
    this.scene = scene; this.track = track; this.group = new THREE.Group(); scene.add(this.group); this.vehicles = []; this.kelompok = []; this.jam = 0;
    const B = buatBahan(), t = track.time, R = acak(2026 + track.def.benih); this.rng = R; B.nyala.value = t.isNight ? 1 : t.headlights ? 0.7 : 0.10;
    const mulaiSama = track.mulai + 185, rentangSama = Math.max(400, (track.tutup ? track.length - 360 : track.length - mulaiSama - 140));
    // Lintasan melingkar: kendaraan dipusatkan di sekitar pemain (lihat daur ulang), jadi jalan ramai tanpa menghitung ratusan mobil yang tak terlihat
    const pusat = track.tutup, nSama = pusat ? Math.round(38 * kepadatan) : Math.min(110, Math.round(rentangSama / 185 * kepadatan)), nLawan = pusat ? Math.round(60 * kepadatan) : Math.min(115, Math.round(track.length / 150 * kepadatan)), jarakSama = pusat ? Math.min(rentangSama, 1650) : rentangSama;
    const pilih = (k) => { const a = JENIS.filter((j) => j.kelas === k && !(j.id === 'bus_kota' && R() < 0.4) && !(j.id === 'mobil_polisi' && R() < 0.65)); return a[(R() * a.length) | 0]; };
    for (let i = 0; i < nSama; i++) { const lj = R() < 0.56 ? 0 : 1, j = pilih(lj ? 'sedang' : R() < 0.25 ? 'sedang' : 'lambat'); this.tambah(j, mulaiSama + (i + R() * 0.6) / nSama * jarakSama, LAJUR[lj], 1, j.v * (0.92 + R() * 0.16), R); }
    for (let i = 0; i < nLawan; i++) { const lj = (R() * 3) | 0, j = pilih(lj === 2 ? 'lambat' : 'sedang'); this.tambah(j, pusat ? track.mulai - 300 + (i + R() * 0.7) / nLawan * 2000 : 60 + (i + R() * 0.7) / nLawan * (track.length - 120), 12.1 + lj * 3.75, -1, j.v * (0.95 + R() * 0.2) * (lj === 0 ? 1.18 : 1), R); }
    // Lalu lintas khas jalan kota Surabaya: Suroboyo Bus merah, Angkot/Lyn, dan Sepeda Motor di lajur kiri (KHUSUS ruas kota!)
    const zonaKota = track.peta?.kota || [];
    if (zonaKota.length) {
      const sKotaList = [];
      for (const [ka, kb] of zonaKota) for (let s = ka + 80; s < kb - 80; s += 260) sKotaList.push(s);
      const busJ = JENIS.find((j) => j.id === 'bus_gandeng');
      const angkotJ = JENIS.find((j) => j.id === 'angkot');
      const motorJ = JENIS.find((j) => j.id === 'motor_matik');
      const nKota = Math.min(26, Math.max(8, Math.round(sKotaList.length * 0.45 * kepadatan)));
      for (let i = 0; i < nKota && sKotaList.length; i++) {
        const sPick = sKotaList[(i * 7 + ((R() * sKotaList.length) | 0)) % sKotaList.length] + (R() - 0.5) * 90;
        if (Math.abs(track.deltaS ? track.deltaS(sPick, track.mulai) : sPick - track.mulai) < 160) continue;
        const r = R();
        const j = r < 0.24 ? busJ : r < 0.52 ? angkotJ : motorJ;
        const lat = j.motor ? -4.75 + (R() - 0.5) * 0.7 : -3.8;
        this.tambah(j, sPick, lat, 1, j.v * (0.9 + R() * 0.22), R);
      }
    }
    for (const v of this.vehicles) { const k = v.jenis.id + v.warna; let g = this.kelompok.find((x) => x.k === k); if (!g) { g = { k, jenis: v.jenis, warna: v.warna, isi: [] }; this.kelompok.push(g); } g.isi.push(v); }
    for (const g of this.kelompok) {
      const n = g.isi.length, b = g.jenis.badan[g.warna];
      if (!n) continue;
      const im = (gg, m, c, bayang) => { const geo = gg.clone(); if (m === B.opak) geo.setAttribute('aLampu', new THREE.InstancedBufferAttribute(new Float32Array(c * 2), 2)); const o = new THREE.InstancedMesh(geo, m, c); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = bayang; o.receiveShadow = true; this.group.add(o); return o; };
      g.lod = [im(b.opak, B.opak, n, true), im(b.sedang, B.opak, n, true), im(b.jauh, B.opak, n, false)]; if (b.kaca) g.kaca = im(b.kaca, B.kaca, n, false); g.roda = im(g.jenis.roda, B.opak, n * g.jenis.posRoda.length, true);
    }
    this.bayang = this.vehicles.length ? this._alas('bayang', 0x000000, 0.6) : null;
    if (t.headlights && this.vehicles.length) this.sorot = this._alas('sorot', new THREE.Color(1, 0.93, 0.8).multiplyScalar(t.isNight ? 0.30 : 0.10), 1);
    this.update(0, null, null, null);
  }

  _alas(jenis, warna, opacity) { const c = alasCahaya(jenis, 1, 1, warna, 0); c.material.opacity = opacity; const o = new THREE.InstancedMesh(c.geometry, c.material, this.vehicles.length); o.renderOrder = c.renderOrder; o.frustumCulled = false; this.group.add(o); return o; }

  tambah(j, s, lat, arah, v, R) {
    const jenis = model.get(j.id); if (!jenis) return;
    this.vehicles.push({ jenis, warna: (R() * jenis.badan.length) | 0, s: this.track.wrapS(s), lat, lajur: lat, arah, v, v0: v, vLat: 0, belok: 0, vBelok: 0, rem: 0, sein: 0, salipTunggu: 1.5 + R() * 4, putar: R() * 6, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, yawRate: 0, dekatTunggu: 0, terguncang: 0, matriks: new THREE.Matrix4() });
  }

  _aktif(v) {
    const T = this.track;
    if (v.arah < 0 && T.apakahSatuArah?.(v.s)) return false;
    if (v.jenis.kotaOnly && !(T.apakahKota?.(v.s))) return false;
    return true;
  }

  _lajurAman(v, targetLat, racers) {
    const dS = (a, b) => (this.track.deltaS ? this.track.deltaS(a, b) : a - b);
    for (const o of this.vehicles) {
      if (o === v || o.arah !== v.arah) continue;
      if (Math.abs(o.lat - targetLat) < 2.2 && Math.abs(dS(o.s, v.s)) < 42 + o.jenis.L + v.jenis.L) return false;
    }
    if (racers && v.arah > 0) {
      for (const r of racers) {
        const ds = dS(v.s, r.state.trackS);
        if (ds > -35 && ds < 195 && Math.abs(r.state.lateral - targetLat) < 3.2) return false;
      }
    }
    return true;
  }

  update(dt, racers, kejadian, kam) {
    const T = this.track, sAwalSama = T.mulai + 185, sAkhir = T.length - 50;
    const dS = (a, b) => (T.deltaS ? T.deltaS(a, b) : a - b);
    const diKota = (s) => (T.apakahKota ? T.apakahKota(s) : false);
    this.jam += dt;
    const kedip = ((this.jam * 3.0) | 0) % 2 === 0;
    const refPemain = racers ? (racers.find((r) => r.state.isPlayer)?.state || racers[0].state) : null;
    let sPemainMin = Infinity, sPemainMax = -Infinity;
    if (racers && !T.tutup) for (const r of racers) { sPemainMin = Math.min(sPemainMin, r.state.trackS); sPemainMax = Math.max(sPemainMax, r.state.trackS); }

    for (const v of this.vehicles) v.aktif = this._aktif(v); // dihitung sekali per bingkai, dipakai semua pasangan di bawah
    for (const v of this.vehicles) {
      // Di jalan kota Surabaya, laju lalu lintas otomatis lebih tenang (~68% kecepatan tol)
      const skalaKota = v.jenis.kotaOnly ? 1.0 : (diKota(v.s) ? 0.68 : 1.0);
      let target = v.v0 * skalaKota * (v.terguncang > 0 ? 0.72 : 1), dekat = 1e9, vd = 0;
      const akt = v.aktif;
      for (const o of this.vehicles) { if (o === v || o.arah !== v.arah || !o.aktif || Math.abs(o.lat - v.lat) > 1.9) continue; const d = dS(o.s, v.s) * v.arah - o.jenis.L - v.jenis.L; if (d > -2 && d < dekat) { dekat = d; vd = o.v; } }
      if (racers && v.arah > 0 && akt) for (const r of racers) { const s = r.state; if (Math.abs(s.lateral - v.lat) > v.jenis.W + 0.9) continue; const d = dS(s.trackS, v.s) - v.jenis.L - 2.3; if (d > -1 && d < dekat) { dekat = d; vd = Math.max(0, s.speed); } }

      // Pindah lajur otonom + sein berkedip saat kendaraan penumpang terhalang truk/bus lambat
      v.salipTunggu -= dt;
      if (v.arah > 0 && v.terguncang <= 0 && v.jenis.kelas === 'sedang' && v.salipTunggu <= 0) {
        if (dekat < 42 && v.v0 * skalaKota > vd + 2.8) {
          const tujuan = v.lajur < -1.5 ? 0 : -3.8;
          if (this._lajurAman(v, tujuan, racers)) { v.lajur = tujuan; v.salipTunggu = 7 + this.rng() * 6; }
          else v.salipTunggu = 1.6;
        } else {
          v.salipTunggu = 1.8;
        }
      }
      const selisihLajur = v.lajur - v.lat;
      v.sein = kedip && Math.abs(selisihLajur) > 0.32 ? Math.sign(selisihLajur) : 0;

      if (dekat < 60) target = Math.min(target, Math.sqrt(Math.max(0, vd * vd + 2 * 3.2 * (dekat - 7))) || 0);
      const a = Math.max(-6.5, Math.min(1.2, (target - v.v) * 0.9)); v.v = Math.max(0, v.v + a * dt); v.rem += ((a < -1.1 || (v.terguncang > 0 && v.v < 3) ? 1 : 0) - v.rem) * Math.min(1, dt * 12);
      v.terguncang = Math.max(0, v.terguncang - dt); v.dekatTunggu -= dt;
      const kaku = v.terguncang > 1.2 ? 0.25 : 1; v.vLat += (Math.max(-1.1, Math.min(1.1, selisihLajur * 0.55)) - v.vLat) * Math.min(1, dt * 1.8 * kaku); v.lat += v.vLat * dt;
      if (v.arah > 0) { const kn = T.wallRight - v.jenis.W - 0.15, kr = T.wallLeft + v.jenis.W + 0.15; if (v.lat > kn) { v.lat = kn; v.vLat *= -0.25; } if (v.lat < kr) { v.lat = kr; v.vLat *= -0.25; } }
      const arahSetir = v.v > 2 ? -Math.atan2(v.vLat * v.arah, v.v) : 0; v.vBelok += ((arahSetir - v.belok) * 9 - v.vBelok * 4.5) * dt; v.belok += v.vBelok * dt;
      v.s += v.arah * v.v * dt;

      if (T.tutup) {
        v.s = T.wrapS(v.s);
        // Kendaraan khusus kota (Suroboyo Bus, Angkot, Motor) tetap berada di zona kota, tidak masuk tol!
        if (v.jenis.kotaOnly && !diKota(v.s)) {
          const zk = T.peta?.kota;
          if (zk?.length) {
            const z0 = zk[((this.rng() * zk.length) | 0)];
            v.s = T.wrapS(z0[0] + 40 + this.rng() * Math.max(10, z0[1] - z0[0] - 80));
          }
        }
        // Daur ulang dinamis di sekitar pemain agar 39,8 km penuh selalu hidup dengan lalu lintas
        if (refPemain && !(v.jenis.kotaOnly && !diKota(refPemain.trackS))) {
          const rel = dS(v.s, refPemain.trackS), lawan = v.arah < 0;
          if (rel < (lawan ? -260 : -480) || rel > 1800) {
            const loncat = Math.abs(rel) > 2600, cand = T.wrapS(refPemain.trackS + (loncat ? 110 + this.rng() * 1500 : lawan ? 1380 + this.rng() * 330 : 900 + this.rng() * 600));
            if ((!v.jenis.kotaOnly || diKota(cand)) && this._lajurAman({ ...v, s: cand }, v.lajur, racers)) { v.s = cand; v.lat = v.lajur; v.terguncang = 0; v.v = v.v0 * (v.jenis.kotaOnly ? 1 : diKota(cand) ? 0.68 : 1); }
          }
        }
      } else if (v.arah > 0) {
        if (v.s > sAkhir) v.s = sAwalSama;
        else if (racers && v.s < sPemainMin - 460 && sPemainMax + 820 < sAkhir - 90) {
          const cand = sPemainMax + 780 + this.rng() * 340;
          if (cand < sAkhir - 60 && this._lajurAman({ ...v, s: cand }, v.lajur, null)) { v.s = cand; v.lat = v.lajur; v.terguncang = 0; v.v = v.v0; }
        }
      } else if (v.s < 40) {
        v.s = sAkhir;
      }

      this._tempat(v); v.putar += v.v * dt / v.jenis.jari;

      v.aktif = this._aktif(v); if (!racers || v.arah < 0 || !v.aktif) continue;
      for (const r of racers) {
        const s = r.state, dx = s.pos.x - v.pos.x, dz = s.pos.z - v.pos.z, jr = v.jenis.L + 4.5; if (dx * dx + dz * dz > jr * jr) continue;
        const k = tabrakKotak(s, v, undefined, [v.jenis.W, v.jenis.L]);
        if (k) {
          v.vel.set(-Math.sin(v.yaw) * v.v, 0, -Math.cos(v.yaw) * v.v); const c = Math.cos(v.yaw), q = Math.sin(v.yaw); v.vel.x += c * v.vLat; v.vel.z -= q * v.vLat; v.yawRate = v.vBelok;
          const px = v.pos.x, pz = v.pos.z, h = pantulkan(s, v, k, v.jenis.m, v.jenis.m * (v.jenis.L * v.jenis.L * 4 + 4) / 12);
          v.lat += (v.pos.x - px) * c - (v.pos.z - pz) * q; v.v = Math.max(0, -v.vel.x * q - v.vel.z * c); v.vLat = v.vel.x * c - v.vel.z * q; v.vBelok = v.yawRate; if (h > 0.02) v.terguncang = 1.2 + h * 5;
          s.carHitIntensity = Math.max(s.carHitIntensity, h);
        } else if (s.isPlayer && v.dekatTunggu <= 0 && s.speed > 44 && s.speed - v.v > 14) {
          const lebar = s.spec.physics.setengah[0], lok = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw), maju = -dx * Math.sin(v.yaw) - dz * Math.cos(v.yaw);
          if (Math.abs(maju) < 1.6 && Math.abs(lok) < v.jenis.W + lebar + 0.95) { v.dekatTunggu = 4; s.ers = Math.min(1, s.ers + 0.14); kejadian?.(Math.round(s.speed * 3.6), Math.abs(lok) - v.jenis.W - lebar, Math.sign(-lok), v); }
        }
      }
    }
    this._gambar(kam);
  }

  _tempat(v) {
    const T = this.track; T.titik(v.s, v.lat, 0, v.pos); const sm = T.sampleTrack(v.s);
    v.yaw = (v.arah > 0 ? sm.yaw : sm.yaw + Math.PI) + v.belok; _e.set(Math.atan(sm.tangent.y) * v.arah, v.yaw, -Math.atan(sm.bank) * v.arah - Math.max(-0.03, Math.min(0.03, v.vLat * 0.006))); v.matriks.compose(v.pos, _q.setFromEuler(_e), _s.set(1, 1, 1));
  }

  _gambar(kam) {
    let ib = 0; if (kam) { kam.updateMatrixWorld(); _f.setFromProjectionMatrix(_w.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); }
    const alas = (o, v, x, z, tz) => { if (!o) return; _m.makeScale(x, 1, z); _m.setPosition(0, 0.03, tz); o.setMatrixAt(ib, _m.premultiply(v.matriks)); };
    for (const g of this.kelompok) {
      const n = [0, 0, 0]; let nk = 0, nr = 0;
      for (const v of g.isi) {
        if (!v.aktif) continue;
        const d = kam ? v.pos.distanceTo(kam.position) : 0; if (d > JAUH_GAMBAR) continue; _bola.center.copy(v.pos); _bola.center.y += 1.5; _bola.radius = v.jenis.L + 1; const tampak = !kam || _f.intersectsSphere(_bola); if (!tampak && d > (kam.userData.spion ? 230 : 45)) continue;
        const l = d < 24 ? 0 : d < 90 ? 1 : 2, o = g.lod[l], idx = n[l]++; o.setMatrixAt(idx, v.matriks);
        const at = o.geometry.attributes.aLampu, arr = at.array, rem = v.rem < 0.02 ? 0 : v.rem > 0.98 ? 1 : v.rem; if (arr[idx * 2] !== Math.fround(rem) || arr[idx * 2 + 1] !== v.sein) { arr[idx * 2] = rem; arr[idx * 2 + 1] = v.sein; at.needsUpdate = true; }
        if (l === 0) { if (g.kaca) g.kaca.setMatrixAt(nk++, v.matriks); for (const r of g.jenis.posRoda) { _q.setFromEuler(_e.set(-v.putar * r.sisi, r.sisi < 0 ? Math.PI : 0, 0, 'YXZ')); _m.compose(r.p, _q, _s.set(1, 1, 1)); g.roda.setMatrixAt(nr++, _m.premultiply(v.matriks)); } }
        if (d < 420) { alas(this.bayang, v, v.jenis.W * 2.35, v.jenis.L * 2.12, v.jenis.tz); alas(this.sorot, v, 8, 26, -v.jenis.L - 12.6 + v.jenis.tz); ib++; }
      }
      const isi = (o, c) => { if (!o) return; o.count = c; o.visible = c > 0; if (c) kirim(o.instanceMatrix, c); }; g.lod.forEach((o, i) => isi(o, n[i])); isi(g.kaca, nk); isi(g.roda, nr);
    }
    for (const o of [this.bayang, this.sorot]) if (o) { o.count = ib; o.visible = ib > 0; if (ib) kirim(o.instanceMatrix, ib); }
  }

  terdekat(p, n) { return this.vehicles.map((v) => [v.pos.distanceToSquared(p), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]); }

  dispose() { this.scene.remove(this.group); for (const g of this.kelompok) for (const o of [...g.lod, g.kaca, g.roda]) if (o) { o.geometry.dispose(); o.dispose(); } for (const o of [this.bayang, this.sorot]) if (o) { o.material.dispose(); o.dispose(); } this.vehicles = []; }
}
