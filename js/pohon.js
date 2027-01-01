import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { POHON } from './aset.js';

/**
 * Pohon hasil pindai. Model aslinya jutaan segitiga, jadi di Blender daunnya dipotret jadi kartu ranting,
 * letak gugus daunnya dicatat, dan batangnya disederhanakan. Di sini disusun lagi: batang + tiga kartu per gugus
 * untuk jarak dekat, dua siluet bersilang untuk jarak jauh.
 * Atlas 4 x 6 petak: 0-3 mahoni, 4-7 angsana, 8-11 trembesi, 12-17 siluet, 18-19 siluet berbunga, 20-21 ranting berbunga, 23 daun lebar.
 */
const KOL = 4, BAR = 6;
const acak = (b) => { let s = b >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function bahanDaunPindai(uWaktu, goyang, tembus, kunci = '') {
  const m = new THREE.MeshStandardMaterial({ map: POHON.atlas, alphaMap: POHON.alfa, vertexColors: true, alphaTest: 0.40, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.9 }); m.userData.awet = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaktu = uWaktu;
    sh.vertexShader = 'uniform float uWaktu;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float fs = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17; transformed.xz += vec2(sin(uWaktu * 1.3 + fs + position.y * 0.35), cos(uWaktu * 1.1 + fs * 1.3 + position.x * 0.5)) * ${goyang.toFixed(3)} * max(position.y, 0.0);
      transformed += vec3(sin(uWaktu * 3.1 + position.x * 2.3 + fs), sin(uWaktu * 2.7 + position.z * 2.1), cos(uWaktu * 3.3 + position.y * 1.9)) * ${(goyang * 2.2).toFixed(3)};
      #endif`);
    sh.fragmentShader = sh.fragmentShader
      // Tutupan daun dijaga menurut tingkat mip supaya tajuk jauh tidak menipis
      .replace('#include <alphamap_fragment>', `{ vec2 uk = vMapUv * vec2(textureSize(map, 0)), a = dFdx(uk), b = dFdy(uk); diffuseColor.a = texture2D(alphaMap, vMapUv).g * (1.0 + 0.17 * max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))));
        // kartu yang nyaris sejajar pandangan dihapus: dari samping ia hanya tampak sebagai coretan
        vec3 nk = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(0.14, 0.48, abs(dot(nk, normalize(vViewPosition)))); }`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      // normal daun berpusat di tajuk, jadi kilau Fresnel di tepinya palsu dan memutihkan daun
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = 0.0; material.specularColor = vec3(0.018);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { // cahaya matahari tembus daun: tajuk yang dilihat melawan matahari menyala hijau kekuningan
          vec3 kA = normalize(vKabut); float bk = pow(max(dot(kA, uLangit[4]), 0.0), 2.0) * 0.75 + 0.25; float bl = max(-dot(geometryNormal, directionalLights[0].direction) * 0.5 + 0.5, 0.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.25, 0.55) * directionalLights[0].color * bk * bl * ${tembus.toFixed(3)} * vColor.g; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'daun_pindai3' + goyang + tembus + kunci; return m;
}

/** Penampung kartu segi empat dengan uv petak atlas. */
class Kartu {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
  tambah(pusat, kanan, atas, petak, normal, teduh, balik = false) {
    const k = petak % KOL, b = Math.floor(petak / KOL), e = 0.006, n = this.P.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = pusat.clone().addScaledVector(kanan, x).addScaledVector(atas, y), nr = typeof normal === 'function' ? normal(q) : normal, s = (balik ? -x : x) * 0.5 + 0.5, t = y * 0.5 + 0.5;
      this.P.push(q.x, q.y, q.z); this.N.push(nr.x, nr.y, nr.z); this.U.push((k + e + s * (1 - 2 * e)) / KOL, 1 - (b + 1 - e - t * (1 - 2 * e)) / BAR); const w = typeof teduh === 'function' ? teduh(q) : teduh; this.C.push(w, w, w);
    }
    this.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  jadi() { const g = new THREE.BufferGeometry(); for (const [k, a, l] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.U, 2], ['color', this.C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, l)); g.setIndex(this.I); g.userData.awet = true; return g; }
}

/** Batang hasil sederhana dari Blender (sumbu z ke atas) menjadi geometri y ke atas. */
function batang(d, skala) {
  const n = d.bp.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (const [a, t, k] of [[d.bp, P, skala], [d.bn, N, 1]]) { t[i * 3] = a[i * 3] * k; t[i * 3 + 1] = a[i * 3 + 2] * k; t[i * 3 + 2] = -a[i * 3 + 1] * k; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.bu, 2)); g.userData.awet = true; return g;
}

/**
 * Satu jenis pohon. petak = kartu ranting yang dipakai, siluet = dua petak jauh.
 * lebar: kartu diperbesar sedikit supaya tajuk rapat walau gugusnya cuma tiga lembar.
 */
function satuPohon(d, { petak, siluet, skala = 1, lebar = 1.25, benih = 1 }, mDaun, mBatang) {
  const R = acak(benih), K = new Kartu(), n = d.rad.length, C = []; for (let i = 0; i < n; i++) C.push(V(d.C[i * 3] * skala, d.C[i * 3 + 2] * skala, -d.C[i * 3 + 1] * skala));
  const pusat = C.reduce((a, c) => a.add(c), V(0, 0, 0)).multiplyScalar(1 / n); let yb = Infinity, ya = -Infinity, rm = 0; for (const c of C) { yb = Math.min(yb, c.y); ya = Math.max(ya, c.y); rm = Math.max(rm, c.distanceTo(pusat)); }
  const inti = pusat.clone(); inti.y -= (ya - yb) * 0.30;
  const nrm = (q) => q.clone().sub(inti).normalize().add(V(0, 0.22, 0)).normalize(), tdh = (q) => { const r = Math.min(1, q.distanceTo(pusat) / rm), h = Math.max(0, Math.min(1, (q.y - yb) / Math.max(0.5, ya - yb))); return Math.min(1, 0.34 + 0.46 * r * r + 0.36 * h); };
  C.forEach((c, i) => {
    const r = d.rad[i] * skala * lebar, a0 = Math.atan2(c.z - pusat.z, c.x - pusat.x) + (R() - 0.5) * 0.9;
    for (let j = 0; j < 3; j++) { // dua tegak bersilang, satu rebah supaya tajuk terlihat penuh dari bawah
      const a = a0 + (j === 1 ? 1.45 : 0), rebah = j === 2 ? 1.15 + R() * 0.3 : 0.12 + R() * 0.35, arah = V(Math.cos(a) * Math.cos(rebah), Math.sin(rebah), Math.sin(a) * Math.cos(rebah)), kn = V(-Math.sin(a), 0, Math.cos(a)).negate(), at = V(0, 0, 0).crossVectors(arah, kn).normalize(); if (at.y < 0) at.negate();
      const s = r * (0.92 + R() * 0.24), g = (R() - 0.5) * 0.7, k2 = kn.clone().multiplyScalar(Math.cos(g)).addScaledVector(at, Math.sin(g)), a2 = at.clone().multiplyScalar(Math.cos(g)).addScaledVector(kn, -Math.sin(g));
      K.tambah(c.clone().add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(r * 0.35)), k2.multiplyScalar(s), a2.multiplyScalar(s), petak[Math.floor(R() * petak.length)], nrm, tdh, R() > 0.5);
    }
  });
  const L = d.L * skala / 2, ty = V(0, L * 0.96, 0), J = new Kartu();
  J.tambah(ty, V(L, 0, 0), V(0, L, 0), siluet[0], nrm, 0.92); J.tambah(ty, V(0, 0, -L), V(0, L, 0), siluet[1], nrm, 0.92);
  return { dekat: [[batang(d, skala), mBatang], [K.jadi(), mDaun]], jauh: [[J.jadi(), mDaun]] };
}

let SIAP = null;
export function pohonPindai(uWaktu) {
  if (SIAP) return SIAP; const D = POHON.data, mDaun = bahanDaunPindai(uWaktu, 0.005, 0.20), kulit = (n, c = 0xffffff) => { const m = new THREE.MeshStandardMaterial({ map: POHON.kulit[n], color: c, roughness: 0.94 }); m.userData.awet = true; return m; };
  const mh = kulit('mahoni'), an = kulit('angsana', 0xb9b4a8), tr = kulit('trembesi'), P = {
    mahoni: satuPohon(D.mahoni, { petak: [0, 1, 2, 3], siluet: [12, 13], lebar: 1.45, benih: 11 }, mDaun, mh),
    angsana: satuPohon(D.angsana, { petak: [4, 5, 6, 7], siluet: [14, 15], skala: 1.05, lebar: 1.22, benih: 12 }, mDaun, an),
    trembesi: satuPohon(D.trembesi, { petak: [8, 9, 10, 11], siluet: [16, 17], lebar: 1.55, benih: 13 }, mDaun, tr),
    tabebuya: satuPohon(D.mahoni, { petak: [20, 21], siluet: [18, 19], skala: 0.88, lebar: 1.55, benih: 14 }, mDaun, mh),
  };
  // Semak: gumpalan kartu ranting kecil, dipangkas rendah seperti pagar tanaman median
  const semak = (gumpal, petak, r, benih) => { const R = acak(benih), K = new Kartu(); for (const [x, y, z, s] of gumpal) for (let j = 0; j < 5; j++) { const a = R() * 6.283, rb = j === 4 ? 1.3 : 0.1 + R() * 0.5, kn = V(-Math.sin(a), 0, Math.cos(a)), ar = V(Math.cos(a) * Math.cos(rb), Math.sin(rb), Math.sin(a) * Math.cos(rb)), at = V(0, 0, 0).crossVectors(ar, kn).normalize(); if (at.y < 0) at.negate(); const c = V(x + (R() - 0.5) * 0.3 * s, y, z + (R() - 0.5) * 0.3 * s), e = r * s * (0.85 + R() * 0.3); K.tambah(c, kn.multiplyScalar(e), at.multiplyScalar(e), petak[Math.floor(R() * petak.length)], (q) => V(q.x - x, 0.35 + Math.max(0, q.y), q.z - z).normalize(), (q) => Math.min(1, 0.42 + q.y * 0.75), R() > 0.5); } return [[K.jadi(), mDaun]]; };
  SIAP = { ...P, semak: semak([[0, 0.5, 0, 1.2], [0.9, 0.38, 0.4, 0.85], [-0.8, 0.42, -0.3, 0.95]], [0, 2, 4, 6], 0.72, 21), pagarDaun: semak([[-0.75, 0.34, 0, 0.9], [0, 0.36, 0, 0.95], [0.75, 0.34, 0, 0.9]], [0, 2, 4], 0.56, 22), semakBunga: semak([[-0.55, 0.36, 0, 0.9], [0, 0.44, 0, 1], [0.55, 0.36, 0, 0.9]], [20, 21], 0.50, 23), tropis: semak([[0, 0.52, 0, 1]], [23], 0.62, 24) };
  return SIAP;
}
