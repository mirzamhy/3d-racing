import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Pemuat bersama. Model kota digabung menjadi satu geometri berwarna per titik: satu panggilan gambar per kelas bahan. */

const TEKSTUR = ['aspal', 'rumput', 'tanah', 'beton', 'paving'];
/** Larik lapisan tekstur gedung, dipakai bahan_gedung.js */
export const GEDUNG = { warna: null, sifat: null };
const LAPIS_WARNA = 24, LAPIS_SIFAT = 16, LAPIS_KACA = 8;
async function muatGedung(an) {
  if (GEDUNG.warna) return; const P = new THREE.ImageLoader(), c = document.createElement('canvas'), k = c.getContext('2d', { willReadFrequently: true }), dua = (i) => String(i).padStart(2, '0');
  const isi = (im, n, tujuan, awal, tulis) => { c.width = c.height = n; k.setTransform(1, 0, 0, -1, 0, n); k.drawImage(im, 0, 0, n, n); tulis(k.getImageData(0, 0, n, n).data, tujuan, awal); };
  const larik = (data, n, l, ruang) => { const t = new THREE.DataArrayTexture(data, n, n, l); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = ruang; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.userData.awet = true; t.needsUpdate = true; return t; };
  const W = new Uint8Array(1024 * 1024 * 4 * LAPIS_WARNA), S = new Uint8Array(512 * 512 * 4 * LAPIS_SIFAT), semua = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
  await semua(LAPIS_WARNA, async (i) => isi(await ambil(P, `./assets/gedung/w${dua(i)}.jpg`), 1024, W, i * 4194304, (d, t, a) => t.set(d, a)));
  await Promise.all([
    semua(LAPIS_KACA, async (i) => isi(await ambil(P, `./assets/gedung/m${dua(i)}.png`), 1024, W, i * 4194304, (d, t, a) => { for (let j = 0; j < d.length; j += 4) t[a + j + 3] = d[j]; })),
    semua(LAPIS_SIFAT, async (i) => isi(await ambil(P, `./assets/gedung/n${dua(i)}.jpg`), 512, S, i * 1048576, (d, t, a) => t.set(d, a))),
  ]);
  GEDUNG.warna = larik(W, 1024, LAPIS_WARNA, THREE.SRGBColorSpace); GEDUNG.sifat = larik(S, 512, LAPIS_SIFAT, THREE.NoColorSpace);
}
/** Atlas daun, alfa, kulit batang, dan letak gugus daun; dipakai pohon.js */
export const POHON = { atlas: null, alfa: null, kulit: {}, data: null };
async function muatPohon(L, an) {
  if (POHON.data) return; const t = async (f, srgb) => { const x = await ambil(L, `./assets/pohon/${f}`); x.anisotropy = Math.min(6, an); x.userData.awet = true; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const [a, b, d] = await Promise.all([t('atlas.jpg', true), t('atlas_a.png', false), ambil(new THREE.FileLoader().setResponseType('json'), './assets/pohon/pohon.json')]); POHON.atlas = a; POHON.alfa = b;
  await Promise.all(['mahoni', 'angsana', 'trembesi'].map(async (n) => { const k = await t(`kulit_${n}.jpg`, true); k.wrapS = k.wrapT = THREE.RepeatWrapping; k.flipY = true; POHON.kulit[n] = k; })); POHON.data = d;
}
/** Perabot jalan hasil pindai yang disederhanakan: satu atlas, satu GLB, satu simpul per benda. */
export const PERABOT = { atlas: null, geo: null };
async function muatPerabot(L, an) {
  if (PERABOT.geo) return; const [t, g] = await Promise.all([ambil(L, './assets/perabot/perabot.jpg'), loader.loadAsync('./assets/perabot/perabot.glb')]);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, an); t.userData.awet = true; t.needsUpdate = true; PERABOT.atlas = t;
  const G = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const s = o.geometry, k = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) k.setAttribute(a, s.attributes[a]); k.setIndex(s.index); k.applyMatrix4(o.matrixWorld); G[o.name] = k; }); PERABOT.geo = G;
}
const gltf = new GLTFLoader();
/** Server bawaan Python menolak sebagian koneksi bila diminta serentak: paling banyak 3 berkas sekaligus, gagal dicoba lagi. */
let jalan = 0; const antre = [];
export async function ambil(pemuat, url) {
  if (jalan >= 3) await new Promise((r) => antre.push(r)); else jalan++;
  try {
    for (let i = 0; ; i++) try { return await pemuat.loadAsync(url); } catch (e) { if (i >= 4) throw e; await new Promise((r) => setTimeout(r, 200 * 2 ** i)); }
  } finally { const n = antre.shift(); if (n) n(); else jalan--; }
}
export const loader = { loadAsync: (url) => ambil(gltf, url) };

export async function muatTekstur(renderer) {
  const L = new THREE.TextureLoader(), T = {}, an = Math.min(12, renderer.capabilities.getMaxAnisotropy());
  const gedung = Promise.all([muatGedung(an), muatPohon(L, an), muatPerabot(L, an)]);
  await Promise.all(TEKSTUR.flatMap((n) => ['d', 'n'].map(async (k) => {
    const t = await ambil(L, `./assets/tekstur/${n}_${k}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.userData.awet = true;
    if (k === 'd') t.colorSpace = THREE.SRGBColorSpace; T[`${n}_${k}`] = t;
  })));
  // aspal_d: R butir halus, G aspal retak, B aspal gelap (semua rata .5). aspal_m: R noda & bekas ban 30 m, G kekasarannya, B kekasaran aspal retak
  T.aspal_d.colorSpace = THREE.NoColorSpace; T.aspal_m = await ambil(L, './assets/tekstur/aspal_m.jpg'); T.aspal_m.wrapS = T.aspal_m.wrapT = THREE.RepeatWrapping; T.aspal_m.anisotropy = an; T.aspal_m.userData.awet = true;
  await gedung; T.beton_ulang = T.beton_d.clone(); T.beton_ulang.repeat.set(1, 1); T.beton_ulang.userData.awet = true;
  return T;
}

const bahanBersama = {};
/** Bahan dengan kekasaran, logam, dan cahaya per titik (atribut aSifat). */
export function bahanSifat(kunci, opsi = {}) {
  if (bahanBersama[kunci]) return bahanBersama[kunci];
  const { nyala = { value: 0 }, jendela = false, ...o } = opsi;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o }); m.userData.awet = true; m.userData.nyala = nyala;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNyala = nyala;
    sh.vertexShader = 'attribute vec3 aSifat; varying vec3 vSifat; varying vec3 vPd;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSifat = aSifat; vPd = position;\n #ifdef USE_INSTANCING\n vPd += instanceMatrix[3].xyz;\n #endif');
    sh.fragmentShader = 'varying vec3 vSifat; varying vec3 vPd; uniform float uNyala;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vSifat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSifat.y;')
      .replace('#include <emissivemap_fragment>', jendela
        ? `vec3 sel = floor(vPd / vec3(2.9, 3.3, 2.9)); float acak = fract(sin(dot(sel, vec3(12.98, 78.23, 37.7))) * 43758.5);
           totalEmissiveRadiance += (vSifat.z * 0.6 + step(0.66, acak) * (0.35 + 0.65 * fract(acak * 7.3))) * uNyala * mix(vec3(1.0, 0.72, 0.42), vec3(0.8, 0.9, 1.0), step(0.93, acak));`
        : 'totalEmissiveRadiance += diffuseColor.rgb * vSifat.z * uNyala;');
  };
  m.customProgramCacheKey = () => 'sifat' + (jendela ? 'J' : '');
  return (bahanBersama[kunci] = m);
}

const kaca = (n) => /Kaca|Lensa/.test(n) && !/Lampu/.test(n);

/** Menggabung satu pohon model. pilih(namaNode) = false untuk bagian yang tidak ikut (roda). */
export function rampingkan(akar, { warna = (c) => c, lewati = () => false, acuan = akar, lampuNilai = (n) => (/Lampu|LED|Suar/.test(n) ? 1 : 0), kacaUji = kaca } = {}) {
  acuan.updateMatrixWorld(true); const balik = acuan.matrixWorld.clone().invert(), wadah = { opak: [], kaca: [] };
  const jalan = (o) => {
    if (o !== akar && lewati(o)) return;
    if (o.isMesh) {
      for (const m of [o.material].flat()) {
        const g = new THREE.BufferGeometry(), s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        g.setAttribute('position', s.attributes.position.clone()); g.setAttribute('normal', s.attributes.normal.clone());
        const M = balik.clone().multiply(o.matrixWorld); g.applyMatrix4(M);
        if (M.determinant() < 0) { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { [p[i + k], p[i + 3 + k]] = [p[i + 3 + k], p[i + k]]; [n[i + k], n[i + 3 + k]] = [n[i + 3 + k], n[i + k]]; } }
        const n = g.attributes.position.count, C = new Float32Array(n * 3), S = new Float32Array(n * 3), c = warna(m.color.clone(), m.name);
        const lampu = lampuNilai(m.name);
        for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); S.set([Math.max(0.06, m.roughness ?? 0.8), m.metalness ?? 0, lampu], i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSifat', new THREE.BufferAttribute(S, 3));
        wadah[kacaUji(m.name) ? 'kaca' : 'opak'].push(g);
      }
    }
    o.children.forEach(jalan);
  };
  jalan(akar);
  const jadi = {}; for (const k of ['opak', 'kaca']) if (wadah[k].length) { jadi[k] = mergeGeometries(wadah[k]); jadi[k].userData.awet = true; }
  return jadi;
}

/** Versi ringan untuk jarak jauh: titik yang jatuh di sel kisi yang sama dilebur, segitiga yang menciut dibuang. */
export function sederhanakan(g, sel) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, S = g.attributes.aSifat.array, n = P.length / 3, peta = new Map(), id = new Uint32Array(n), jml = [], p = [], nn = [], c = [], s = [];
  for (let i = 0; i < n; i++) {
    const a = i * 3, k = (((Math.round(P[a] / sel) + 2048) * 4096 + Math.round(P[a + 1] / sel) + 2048) * 4096 + Math.round(P[a + 2] / sel) + 2048) * 27 + (Math.round(N[a] * 1.2) + 1) * 9 + (Math.round(N[a + 1] * 1.2) + 1) * 3 + Math.round(N[a + 2] * 1.2) + 1; let j = peta.get(k);
    if (j === undefined) { j = jml.length; peta.set(k, j); jml.push(0); p.push(0, 0, 0); nn.push(0, 0, 0); c.push(C[a], C[a + 1], C[a + 2]); s.push(S[a], S[a + 1], S[a + 2]); }
    jml[j]++; for (let q = 0; q < 3; q++) { p[j * 3 + q] += P[a + q]; nn[j * 3 + q] += N[a + q]; } id[i] = j;
  }
  for (let j = 0; j < jml.length; j++) { const l = Math.hypot(nn[j * 3], nn[j * 3 + 1], nn[j * 3 + 2]) || 1; for (let q = 0; q < 3; q++) { p[j * 3 + q] /= jml[j]; nn[j * 3 + q] /= l; } }
  const I = [], ada = new Set(), X = g.index?.array, m = X ? X.length : n; for (let i = 0; i < m; i += 3) { const a = id[X ? X[i] : i], b = id[X ? X[i + 1] : i + 1], d = id[X ? X[i + 2] : i + 2]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = (lo * 131072 + a + b + d - lo - hi) * 131072 + hi; if (ada.has(k)) continue; ada.add(k); I.push(a, b, d); }
  const o = new THREE.BufferGeometry(), at = (k, v) => o.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); at('position', p); at('normal', nn); at('color', c); at('aSifat', s); o.setIndex(I); o.userData.awet = true; return o;
}

const DUNIA = [
  'masjid_sederhana', 'spbu_semi', 'papan_iklan_semi', 'tiang_listrik_semi',
  'ruko_semi', 'minimarket_semi', 'gedung_kolonial_semi', 'jpo_semi', 'halte_semi', 'warung_semi',
];

const KHUSUS_DUNIA = ['rumah_sakit_semi', 'stasiun_semi', 'mal_semi', 'gapura_semi'];
const KAPAL_DUNIA = ['perahu_nelayan_semi', 'kapal_feri_semi', 'kapal_kontainer_semi', 'mercusuar_semi', 'derek_sts_semi', 'pinisi_semi'];
const UNAIR_FILES = {
  rektorat: 'rektorat_unair',
  masjid_ulul_azmi: 'masjid_ulul_azmi',
  gkb_nano: 'gkb_nano_ftmm',
  acc: 'acc_unair',
  rsua: 'rsua_unair',
  itd: 'itd_unair',
};

// Warna model dibuat untuk maket cerah; di luar ruang ia dikusamkan sedikit agar sejalan dengan tanah dan daun.
const luar = (c, nama) => {
  const h = {}; c.getHSL(h);
  const daun = /Daun|Pisang|Rumput|Palem/.test(nama), atap = /Genteng|Bubungan/.test(nama);
  c.setHSL(h.h, h.s * (daun ? 0.72 : atap ? 0.70 : 0.78), h.l * (daun ? 0.50 : atap ? 0.62 : h.l > 0.75 ? 0.80 : 0.86)); return c;
};

export async function muatDunia() {
  const H = {};
  await Promise.all(DUNIA.map(async (n) => {
    const g = await loader.loadAsync(`./assets/dunia/${n}.glb`);
    H[n.replace(/_(semi|sederhana)$/, '')] = rampingkan(g.scene, { warna: luar });
  }));
  return H;
}

/** Muat aset 3D khusus peta (UNAIR Kampus C, fasilitas besar, & armada maritim Selat Madura) secara malas & ter-cache. */
export async function muatTambahanPeta(aset, peta) {
  if (!aset?.dunia || !peta) return;
  const tugas = [];
  const tambahDunia = (namaFile) => {
    const kunci = namaFile.replace(/_(semi|sederhana)$/, '');
    if (aset.dunia[kunci]) return;
    tugas.push((async () => {
      const g = await loader.loadAsync(`./assets/dunia/${namaFile}.glb`);
      aset.dunia[kunci] = rampingkan(g.scene, { warna: luar });
    })());
  };
  // Cek jenis fasilitas besar (4=rumah_sakit, 5=stasiun, 6=mal, 7=gapura) di peta.ruko
  if (peta.ruko?.length) {
    const perlu = new Set();
    for (let i = 4; i < peta.ruko.length; i += 5) if (peta.ruko[i] >= 4 && peta.ruko[i] <= 7) perlu.add(peta.ruko[i] - 4);
    for (const idx of perlu) tambahDunia(KHUSUS_DUNIA[idx]);
  }
  // Cek armada kapal & pelabuhan di peta.kapal
  if (peta.kapal?.length) {
    const perluK = new Set();
    for (let i = 4; i < peta.kapal.length; i += 5) if (peta.kapal[i] >= 0 && peta.kapal[i] < KAPAL_DUNIA.length) perluK.add(peta.kapal[i]);
    for (const idx of perluK) tambahDunia(KAPAL_DUNIA[idx]);
  }
  // Cek gedung kampus UNAIR Kampus C di peta.unair
  if (peta.unair?.length) {
    aset.unair ||= {};
    for (const [uid] of peta.unair) {
      const fn = UNAIR_FILES[uid];
      if (!fn || aset.unair[uid]) continue;
      tugas.push((async () => {
        const g = await loader.loadAsync(`./assets/unair/${fn}.glb`);
        aset.unair[uid] = rampingkan(g.scene, { warna: luar });
      })());
    }
  }
  if (tugas.length) await Promise.all(tugas);
}
