/**
 * Tangan pengemudi di kamera kokpit. Bentuknya dari pahatan anatomi (3d-studio-lab/models/gt_jalan/tangan): satu tangan kiri dalam pose menggenggam
 * gelang, tangan kanan cerminannya. Empat tulang: tangan, ujung lengan bawah, pangkal lengan bawah, dan lengan atas.
 * Kerangka setir: x kanan, y atas, z ke pengemudi, titik asal di pusat setir.
 */
import * as THREE from 'three';
import { loader } from './aset.js';

/** Kamera kokpit duduk sejauh ini di belakang letak mata di katalog, supaya setir, pilar, pintu, dan atap masuk bingkai. */
export const MUNDUR = 0.15;
/** Putaran setir yang terlihat (radian). Dibatasi sekitar 88 derajat supaya kedua tangan tidak perlu berpindah pegangan. */
export const putaranSetir = (roda) => 1.55 * Math.tanh(roda * 5.2 / 1.55);

let isi = null, janji = null;
const Z = new THREE.Vector3(0, 0, 1), SATU = new THREE.Vector3(1, 1, 1);

/** Kulit: cahaya menembus sedikit melewati batas terang-gelap dan memerah di sana. */
function bahanKulit(m0) {
  const m = new THREE.MeshStandardMaterial({ name: 'Kulit_Tangan', map: m0.map, normalMap: m0.normalMap, roughnessMap: m0.roughnessMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1, 1) });
  for (const t of [m.map, m.normalMap, m.roughnessMap]) { t.anisotropy = 8; t.userData.awet = true; }
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `vec3 tembus = vec3( 0.34, 0.13, 0.07 ); vec3 lembut = clamp( ( vec3( dot( geometryNormal, directLight.direction ) ) + tembus ) / ( 1.0 + tembus ), 0.0, 1.0 );
 reflectedLight.directDiffuse += directLight.color * mix( lembut, lembut * lembut, tembus ) * BRDF_Lambert( material.diffuseColor );`));
  };
  m.customProgramCacheKey = () => 'kulitTangan'; m.userData.awet = true; return m;
}
function cermin(g) {
  const h = g.clone(); for (const k of ['position', 'normal']) { const a = h.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const I = h.index.array; for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; h.userData.awet = true; return h;
}
/** Gelang karet di pergelangan kanan, mengikuti penampang lengan 40-54 mm dari pergelangan. */
function gelangKaret(g, wr, el) {
  const P = g.attributes.position, d = el.clone().sub(wr).normalize(), a = new THREE.Vector3(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a), v = new THREE.Vector3(), N = 40, baris = [[0.0400, 0.0002], [0.0406, 0.0021], [0.0440, 0.0026], [0.0505, 0.0026], [0.0539, 0.0021], [0.0545, 0.0002]];
  const R = baris.map(() => new Float32Array(N)), pusat = new THREE.Vector3(); let n = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(wr); const s = v.dot(d); if (s > 0.035 && s < 0.06) { pusat.add(v.addScaledVector(d, -s)); n++; } } pusat.divideScalar(n).add(wr);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(pusat); const s = v.dot(d); if (s < 0.025 || s > 0.07) continue; const x = v.dot(a), y = v.dot(b), t = (Math.atan2(y, x) / (2 * Math.PI) + 1) * N, r = Math.hypot(x, y); baris.forEach(([s0], j) => { if (Math.abs(s - s0) < 0.007) for (const q of [Math.floor(t) % N, Math.ceil(t) % N]) R[j][q] = Math.max(R[j][q], r); }); }
  for (const r of R) { for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) if (!r[i]) r[i] = Math.max(r[(i + 1) % N], r[(i + N - 1) % N]); for (let k = 0; k < 2; k++) { const s = r.slice(); for (let i = 0; i < N; i++) r[i] = (s[(i + N - 1) % N] + 2 * s[i] + s[(i + 1) % N]) / 4; } }
  const pos = [], idx = []; baris.forEach(([s, t], j) => { for (let i = 0; i <= N; i++) { const w = i / N * 2 * Math.PI, r = R[j][i % N] + t; v.copy(pusat).addScaledVector(d, s).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r); pos.push(v.x, v.y, v.z); } });
  for (let j = 0; j < baris.length - 1; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals(); h.userData.awet = true; return h;
}
export function muatTangan() {
  return (janji ||= (async () => {
    const akar = (await loader.loadAsync('./assets/models/tangan.glb')).scene; let m = null; akar.traverse((o) => { if (o.isMesh) m = o; }); const u = m.userData.siku ? m.userData : m.parent.userData, balik = (v) => new THREE.Vector3(-v.x, v.y, v.z);
    const wr = new THREE.Vector3().fromArray(u.pergelangan), el = new THREE.Vector3().fromArray(u.siku), sh = new THREE.Vector3().fromArray(u.bahu), g = m.geometry; g.userData.awet = true; const gk = cermin(g);
    isi = { bahan: bahanKulit(m.material), sisi: [{ k: -1, g, wr, el, sh }, { k: 1, g: gk, wr: balik(wr), el: balik(el), sh: balik(sh) }] }; isi.karet = gelangKaret(gk, isi.sisi[1].wr, isi.sisi[1].el); return isi;
  })());
}

const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), qa = new THREE.Quaternion(), vec = () => new THREE.Vector3(), p = vec(), W = vec(), B = vec(), E = vec(), a = vec(), b = vec(), c = vec();
/**
 * induk = simpul dengan kerangka setir yang tidak ikut berputar; R = jari-jari garis tengah gelang di jam 9 dan 3; mata = letak mata pengemudi pada badan mobil.
 * Lengan dihitung dari bahu: siku dicari dari panjang lengan atas dan bawah, lalu menggantung ke bawah dan sedikit ke luar.
 */
export function buatTangan(induk, { R, z = 0, warna = '#39d353', mata, badan }) {
  if (!isi) return null; const akar = new THREE.Group(); akar.name = 'Tangan'; induk.add(akar); const karet = new THREE.MeshStandardMaterial({ color: warna, roughness: 0.62, metalness: 0 });
  badan.updateWorldMatrix(true, true); const T = isi.sisi.map((s) => {
    const tulang = [0, 1, 2, 3].map(() => { const o = new THREE.Bone(); o.matrixAutoUpdate = false; akar.add(o); return o; }), m = new THREE.SkinnedMesh(s.g, isi.bahan); m.bind(new THREE.Skeleton(tulang, tulang.map(() => new THREE.Matrix4())), new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; akar.add(m);
    if (s.k > 0) { const o = new THREE.Mesh(isi.karet, karet); o.castShadow = o.receiveShadow = true; tulang[1].add(o); }
    const bahu = new THREE.Vector3(mata[0] + s.k * 0.195, mata[1] - 0.235, mata[2] + MUNDUR + 0.03); induk.worldToLocal(badan.localToWorld(bahu));
    return { ...s, tulang, m, bahu, bawah: s.el.clone().sub(s.wr).normalize(), atas: s.sh.clone().sub(s.el).normalize(), Lb: s.el.distanceTo(s.wr), La: s.sh.distanceTo(s.el) };
  });
  const susun = (o, ke, q, dari) => { o.matrix.compose(ke, q, SATU).multiply(M2.makeTranslation(-dari.x, -dari.y, -dari.z)); o.matrixWorldNeedsUpdate = true; };
  return {
    akar,
    /** w = putaran setir (radian, positif ke kiri). */
    update(w) {
      q0.setFromAxisAngle(Z, w); qa.setFromAxisAngle(Z, w * 0.12);
      for (const t of T) {
        p.set(t.k * R, 0, 0).applyQuaternion(q0); p.z = z; t.tulang[0].matrix.compose(p, q0, SATU); t.tulang[0].matrixWorldNeedsUpdate = true; W.copy(t.wr).applyQuaternion(q0).add(p);
        // Siku dari dua panjang tulang; bila setir terlalu jauh, bahu ikut maju
        B.copy(t.bahu); a.copy(W).sub(B); let d = a.length(); const batas = (t.La + t.Lb) * 0.985; if (d > batas) { B.addScaledVector(a, 1 - batas / d); d = batas; } a.normalize(); const x = (t.La ** 2 - t.Lb ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, t.La ** 2 - x * x));
        b.set(t.k * 0.55, -1, 0.1); b.addScaledVector(a, -b.dot(a)).normalize(); E.copy(B).addScaledVector(a, x).addScaledVector(b, h);
        // Ujung lengan bawah berpuntir bersama tangan, pangkalnya hampir tidak: kulit di antaranya berpuntir sedikit demi sedikit
        b.copy(E).sub(W).normalize(); q1.setFromUnitVectors(c.copy(t.bawah).applyQuaternion(q0), b).multiply(q0); q2.setFromUnitVectors(c.copy(t.bawah).applyQuaternion(qa), b).multiply(qa); susun(t.tulang[1], W, q1, t.wr); susun(t.tulang[2], W, q2, t.wr);
        q3.setFromUnitVectors(c.copy(t.atas).applyQuaternion(q2), b.copy(B).sub(E).normalize()).multiply(q2); susun(t.tulang[3], E, q3, t.el);
      }
    },
    dispose() { akar.removeFromParent(); karet.dispose(); for (const t of T) t.m.skeleton.dispose(); },
  };
}

/** Mengukur gelang setir dari geometri model: pusat bidang gelang sepanjang poros dan jari-jari garis tengah di jam 9 dan 3. Sumbu poros = Y setempat. */
export function ukurGelang(bagian, q, s) {
  const A = new THREE.Vector3(0, 1, 0).applyQuaternion(q), tanda = A.z < 0 ? -1 : 1; A.multiplyScalar(tanda); const U = new THREE.Vector3(0, 1, 0).addScaledVector(A, -A.y).normalize(), K = U.clone().cross(A), v = new THREE.Vector3(), P = []; let r1 = 0;
  for (const [g] of bagian) { const a_ = g.attributes.position; for (let i = 0; i < a_.count; i++) { v.fromBufferAttribute(a_, i).multiply(s).applyQuaternion(q); const x = v.dot(K), y = v.dot(U); if (Math.abs(y) < Math.abs(x) * 0.30) { const r = Math.hypot(x, y); P.push(r, v.dot(A)); r1 = Math.max(r1, r); } } }
  let z0 = 9, z1 = -9; for (let i = 0; i < P.length; i += 2) if (P[i] > r1 - 0.016) { z0 = Math.min(z0, P[i + 1]); z1 = Math.max(z1, P[i + 1]); }
  return { R: r1 - (z1 - z0) / 2, r: (z1 - z0) / 2, z: (z0 + z1) / 2, tanda, putar: new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(K, U, A)) };
}
