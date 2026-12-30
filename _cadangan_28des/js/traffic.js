import * as THREE from 'three';
import { loader, rampingkan, sederhanakan } from './aset.js';
import { alasCahaya } from './cars.js';
import { tabrakKotak, pantulkan } from './physics.js';

/**
 * Lalu lintas tol. Tiap jenis kendaraan digambar sebagai instance: badan, kaca, dan roda.
 * Lampu adalah bagian model yang menyala (bukan stiker cahaya), jadi silaunya datang dari bloom yang sama dengan lampu lain.
 * Kendaraan menjaga jarak, bisa pindah lajur, terdorong saat ditabrak, lalu kembali ke lajurnya.
 */
const JENIS = [
  { id: 'mobil_mpv', kelas: 'sedang', v: 27, m: 1500, cat: ['#c9ced2', '#7d1b1f', '#23262b'] },
  { id: 'mobil_suv', kelas: 'sedang', v: 29, m: 2000, cat: ['#0f1114', '#e4e5e3', '#4a5a52'] },
  { id: 'mobil_sedan', kelas: 'sedang', v: 31, m: 1450, cat: ['#1c2d46', '#b9bdc0', '#5a1518'] },
  { id: 'mobil_pikap', kelas: 'lambat', v: 23, m: 1700, cat: ['#d9dad6', '#20232a'] },
  { id: 'truk_boks', kelas: 'lambat', v: 20, m: 6500, cat: ['#c89220', '#b8bcbf'] },
  { id: 'bus_kota', kelas: 'lambat', v: 23, m: 12000, cat: ['#1a3c86', '#8f1d1d'] },
  { id: 'truk_kontainer', kelas: 'lambat', v: 19, m: 24000, cat: ['#a9afb4', '#a33a1c'] },
];
const model = new Map();
const lampu = (n) => (/Lampu_Merah/.test(n) ? 3 : /KT_LED/.test(n) ? 1.5 : /KT_Lampu$/.test(n) ? 1 : 0);

export async function preloadTrafficModels() {
  if (model.size) return;
  await Promise.all(JENIS.map(async (j) => {
    const akar = (await loader.loadAsync(`./assets/traffic/${j.id}_semi.glb`)).scene; akar.updateMatrixWorld(true);
    const lewati = (o) => /^(Wheel_)/.test(o.name), roda = []; akar.traverse((o) => { if (/^Wheel_/.test(o.name)) roda.push(o); });
    const gelap = (c, n, cat) => { if (n === 'KT_Cat' && cat) return new THREE.Color(cat); const h = {}; c.getHSL(h); return c.setHSL(h.h, h.s * 0.9, h.l * (h.l > 0.7 ? 0.82 : 0.95)); };
    const kacaUji = (n) => /Lensa/.test(n), badan = j.cat.map((c) => rampingkan(akar, { warna: (w, n) => gelap(w, n, c), lewati, lampuNilai: lampu, kacaUji }));
    j.cat.forEach((c, i) => { const penuh = rampingkan(akar, { warna: (w, n) => gelap(w, n, c), lampuNilai: lampu, kacaUji }).opak, k = j.m > 5000 ? 1.5 : 1; badan[i].sedang = sederhanakan(badan[i].opak, 0.075 * k); badan[i].jauh = sederhanakan(penuh, 0.2 * k); });
    const g = badan[0].opak; g.computeBoundingBox(); const bb = g.boundingBox;
    const posRoda = roda.map((r) => { const p = r.getWorldPosition(new THREE.Vector3()); return { p, balik: r.matrixWorld.determinant() < 0 }; });
    const rr = rampingkan(roda[0], { acuan: roda[0], kacaUji, warna: (w, n) => gelap(w, n) }).opak; rr.computeBoundingBox(); const jari = rr.boundingBox.max.y;
    const kiri = posRoda[0].p.x < 0 ? 1 : -1; // roda contoh diambil dari sisi kiri
    model.set(j.id, { ...j, badan, roda: rr, jari, posRoda: posRoda.map((q) => ({ p: q.p, sisi: (q.p.x < 0 ? 1 : -1) * kiri })), W: Math.min(1.32, (bb.max.x - bb.min.x) / 2), L: (bb.max.z - bb.min.z) / 2, tz: (bb.max.z + bb.min.z) / 2, T: bb.max.y });
  }));
}

let bahan;
function buatBahan() {
  if (bahan) return bahan; const nyala = { value: 0.25 };
  const s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }); s.userData.awet = true;
  s.onBeforeCompile = (sh) => {
    sh.uniforms.uNyala = nyala;
    sh.vertexShader = 'attribute vec3 aSifat; attribute float aRem; varying vec4 vSifat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSifat = vec4(aSifat, aRem);');
    sh.fragmentShader = 'varying vec4 vSifat; uniform float uNyala;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * max(vSifat.x, 0.16);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vSifat.z > 2.5 ? diffuseColor.rgb * (uNyala * 4.0 + vSifat.w * 14.0) : diffuseColor.rgb * vSifat.z * uNyala * 11.0;');
  };
  s.customProgramCacheKey = () => 'lalin';
  const k = new THREE.MeshStandardMaterial({ color: 0xbfd0da, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false }); k.userData.awet = true;
  return (bahan = { opak: s, kaca: k, nyala });
}

const acak = (b) => () => { b |= 0; b = (b + 0x6d2b79f5) | 0; let t = Math.imul(b ^ (b >>> 15), 1 | b); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LAJUR = [-3.8, 0], JAUH_GAMBAR = 1500;
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1), _f = new THREE.Frustum(), _bola = new THREE.Sphere();

export class TollTrafficManager {
  constructor(scene, track, kepadatan = 1) {
    this.scene = scene; this.track = track; this.group = new THREE.Group(); scene.add(this.group); this.vehicles = []; this.kelompok = [];
    const B = buatBahan(), t = track.time, R = acak(2026 + track.def.benih); B.nyala.value = t.isNight ? 1 : t.headlights ? 0.7 : 0.10;
    const nSama = Math.round(track.length / 175 * kepadatan), nLawan = Math.round(track.length / 125 * kepadatan);
    const pilih = (k) => { const a = JENIS.filter((j) => j.kelas === k && !(j.id === 'bus_kota' && R() < 0.4)); return a[(R() * a.length) | 0]; };
    for (let i = 0; i < nSama; i++) { const lj = R() < 0.56 ? 0 : 1, j = pilih(lj ? 'sedang' : R() < 0.25 ? 'sedang' : 'lambat'); this.tambah(j, 190 + (i + R() * 0.6) / nSama * (track.length - 330), LAJUR[lj], 1, j.v * (0.92 + R() * 0.16), R); }
    for (let i = 0; i < nLawan; i++) { const lj = (R() * 3) | 0, j = pilih(lj === 2 ? 'lambat' : 'sedang'); this.tambah(j, (i + R() * 0.7) / nLawan * track.length, 12.1 + lj * 3.75, -1, j.v * (0.95 + R() * 0.2) * (lj === 0 ? 1.18 : 1), R); }
    for (const v of this.vehicles) { const k = v.jenis.id + v.warna; let g = this.kelompok.find((x) => x.k === k); if (!g) { g = { k, jenis: v.jenis, warna: v.warna, isi: [] }; this.kelompok.push(g); } g.isi.push(v); }
    for (const g of this.kelompok) {
      const n = g.isi.length, b = g.jenis.badan[g.warna];
      const im = (gg, m, c, bayang) => { const geo = gg.clone(); if (m === B.opak) geo.setAttribute('aRem', new THREE.InstancedBufferAttribute(new Float32Array(c), 1)); const o = new THREE.InstancedMesh(geo, m, c); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = bayang; o.receiveShadow = true; this.group.add(o); return o; };
      g.lod = [im(b.opak, B.opak, n, true), im(b.sedang, B.opak, n, true), im(b.jauh, B.opak, n, false)]; if (b.kaca) g.kaca = im(b.kaca, B.kaca, n, false); g.roda = im(g.jenis.roda, B.opak, n * g.jenis.posRoda.length, true);
    }
    // Kolam sorot dan bayangan bawah badan
    this.bayang = this._alas('bayang', 0x000000, 0.6); if (t.headlights) this.sorot = this._alas('sorot', new THREE.Color(1, 0.93, 0.8).multiplyScalar(t.isNight ? 0.30 : 0.10), 1);
    this.update(0, null, null, null);
  }

  _alas(jenis, warna, opacity) { const c = alasCahaya(jenis, 1, 1, warna, 0); c.material.opacity = opacity; const o = new THREE.InstancedMesh(c.geometry, c.material, this.vehicles.length); o.renderOrder = c.renderOrder; o.frustumCulled = false; this.group.add(o); return o; }

  tambah(j, s, lat, arah, v, R) {
    const jenis = model.get(j.id); if (!jenis) return;
    this.vehicles.push({ jenis, warna: (R() * jenis.badan.length) | 0, s: this.track.wrapS(s), lat, lajur: lat, arah, v, v0: v, vLat: 0, belok: 0, vBelok: 0, rem: 0, putar: R() * 6, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, yawRate: 0, dekatTunggu: 0, terguncang: 0, matriks: new THREE.Matrix4() });
  }

  update(dt, racers, kejadian, kam) {
    const T = this.track, putar = (d) => (d < -T.length / 2 ? d + T.length : d > T.length / 2 ? d - T.length : d);
    for (const v of this.vehicles) {
      // Jaga jarak dari kendaraan di depan pada lajur yang sama
      let target = v.v0 * (v.terguncang > 0 ? 0.72 : 1), dekat = 1e9, vd = 0;
      for (const o of this.vehicles) { if (o === v || o.arah !== v.arah || Math.abs(o.lat - v.lat) > 1.9) continue; const d = putar(o.s - v.s) * v.arah - o.jenis.L - v.jenis.L; if (d > -2 && d < dekat) { dekat = d; vd = o.v; } }
      if (racers && v.arah > 0) for (const r of racers) { const s = r.state; if (Math.abs(s.lateral - v.lat) > v.jenis.W + 0.9) continue; const d = putar(s.trackS - v.s) - v.jenis.L - 2.3; if (d > -1 && d < dekat) { dekat = d; vd = Math.max(0, s.speed); } }
      if (dekat < 60) target = Math.min(target, Math.sqrt(Math.max(0, vd * vd + 2 * 3.2 * (dekat - 7))) || 0);
      const a = Math.max(-6.5, Math.min(1.2, (target - v.v) * 0.9)); v.v = Math.max(0, v.v + a * dt); v.rem += ((a < -1.1 || (v.terguncang > 0 && v.v < 3) ? 1 : 0) - v.rem) * Math.min(1, dt * 12);
      v.terguncang = Math.max(0, v.terguncang - dt); v.dekatTunggu -= dt;
      // Kembali ke lajur dengan setir yang wajar
      const kaku = v.terguncang > 1.2 ? 0.25 : 1; v.vLat += (Math.max(-1.1, Math.min(1.1, (v.lajur - v.lat) * 0.55)) - v.vLat) * Math.min(1, dt * 1.8 * kaku); v.lat += v.vLat * dt;
      if (v.arah > 0) { const kn = T.wallRight - v.jenis.W - 0.15, kr = T.wallLeft + v.jenis.W + 0.15; if (v.lat > kn) { v.lat = kn; v.vLat *= -0.25; } if (v.lat < kr) { v.lat = kr; v.vLat *= -0.25; } }
      const arahSetir = v.v > 2 ? -Math.atan2(v.vLat * v.arah, v.v) : 0; v.vBelok += ((arahSetir - v.belok) * 9 - v.vBelok * 4.5) * dt; v.belok += v.vBelok * dt;
      v.s = T.wrapS(v.s + v.arah * v.v * dt); this._tempat(v); v.putar += v.v * dt / v.jenis.jari;

      if (!racers || v.arah < 0) continue;
      for (const r of racers) {
        const s = r.state, dx = s.pos.x - v.pos.x, dz = s.pos.z - v.pos.z, jr = v.jenis.L + 4.5; if (dx * dx + dz * dz > jr * jr) continue;
        const k = tabrakKotak(s, v, undefined, [v.jenis.W, v.jenis.L]);
        if (k) {
          v.vel.set(-Math.sin(v.yaw) * v.v, 0, -Math.cos(v.yaw) * v.v); const c = Math.cos(v.yaw), q = Math.sin(v.yaw); v.vel.x += c * v.vLat; v.vel.z -= q * v.vLat; v.yawRate = v.vBelok;
          const px = v.pos.x, pz = v.pos.z, h = pantulkan(s, v, k, v.jenis.m, v.jenis.m * (v.jenis.L * v.jenis.L * 4 + 4) / 12);
          v.lat += (v.pos.x - px) * c - (v.pos.z - pz) * q; v.v = Math.max(0, -v.vel.x * q - v.vel.z * c); v.vLat = v.vel.x * c - v.vel.z * q; v.vBelok = v.yawRate; if (h > 0.02) v.terguncang = 1.2 + h * 5;
          s.carHitIntensity = Math.max(s.carHitIntensity, h);
        } else if (s.isPlayer && v.dekatTunggu <= 0 && s.speed > 44 && s.speed - v.v > 14) {
          const lok = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw), maju = -dx * Math.sin(v.yaw) - dz * Math.cos(v.yaw);
          if (Math.abs(maju) < 1.6 && Math.abs(lok) < v.jenis.W + 0.98 + 0.95) { v.dekatTunggu = 4; s.ers = Math.min(1, s.ers + 0.14); kejadian?.(Math.round(s.speed * 3.6), Math.abs(lok) - v.jenis.W - 0.98, Math.sign(-lok), v); }
        }
      }
    }
    this._gambar(kam);
  }

  _tempat(v) {
    const T = this.track; T.titik(v.s, v.lat, 0, v.pos); const sm = T.sampleTrack(v.s);
    v.yaw = (v.arah > 0 ? sm.yaw : sm.yaw + Math.PI) + v.belok; _e.set(Math.atan(sm.tangent.y) * v.arah, v.yaw, -Math.atan(sm.bank) * v.arah - Math.max(-0.03, Math.min(0.03, v.vLat * 0.006))); v.matriks.compose(v.pos, _q.setFromEuler(_e), _s.set(1, 1, 1));
  }

  /** Hanya yang terlihat (atau cukup dekat untuk menjatuhkan bayangan) yang dikirim ke GPU, dengan tiga tingkat rincian. */
  _gambar(kam) {
    let ib = 0; if (kam) { kam.updateMatrixWorld(); _f.setFromProjectionMatrix(_w.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); }
    const alas = (o, v, x, z, tz) => { if (!o) return; _m.makeScale(x, 1, z); _m.setPosition(0, 0.03, tz); o.setMatrixAt(ib, _m.premultiply(v.matriks)); };
    for (const g of this.kelompok) {
      const n = [0, 0, 0]; let nk = 0, nr = 0;
      for (const v of g.isi) {
        const d = kam ? v.pos.distanceTo(kam.position) : 0; if (d > JAUH_GAMBAR) continue; _bola.center.copy(v.pos); _bola.center.y += 1.5; _bola.radius = v.jenis.L + 1; const tampak = !kam || _f.intersectsSphere(_bola); if (!tampak && d > 45) continue;
        const l = d < 26 ? 0 : d < 85 ? 1 : 2, o = g.lod[l]; o.setMatrixAt(n[l], v.matriks); o.geometry.attributes.aRem.array[n[l]++] = v.rem;
        if (l < 2) { if (g.kaca && l === 0) g.kaca.setMatrixAt(nk++, v.matriks); for (const r of g.jenis.posRoda) { _q.setFromEuler(_e.set(-v.putar * r.sisi, r.sisi < 0 ? Math.PI : 0, 0, 'YXZ')); _m.compose(r.p, _q, _s.set(1, 1, 1)); g.roda.setMatrixAt(nr++, _m.premultiply(v.matriks)); } }
        if (d < 420) { alas(this.bayang, v, v.jenis.W * 2.35, v.jenis.L * 2.12, v.jenis.tz); alas(this.sorot, v, 8, 26, -v.jenis.L - 12.6 + v.jenis.tz); ib++; }
      }
      const isi = (o, c) => { if (!o) return; o.count = c; o.visible = c > 0; o.instanceMatrix.needsUpdate = true; if (o.geometry.attributes.aRem) o.geometry.attributes.aRem.needsUpdate = true; }; g.lod.forEach((o, i) => isi(o, n[i])); isi(g.kaca, nk); isi(g.roda, nr);
    }
    for (const o of [this.bayang, this.sorot]) if (o) { o.count = ib; o.visible = ib > 0; o.instanceMatrix.needsUpdate = true; }
  }

  /** Kendaraan terdekat ke titik p, untuk motion blur dan suara. */
  terdekat(p, n) { return this.vehicles.map((v) => [v.pos.distanceToSquared(p), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]); }

  dispose() { this.scene.remove(this.group); for (const g of this.kelompok) for (const o of [...g.lod, g.kaca, g.roda]) if (o) { o.geometry.dispose(); o.dispose(); } for (const o of [this.bayang, this.sorot]) if (o) { o.material.dispose(); o.dispose(); } this.vehicles = []; }
}
