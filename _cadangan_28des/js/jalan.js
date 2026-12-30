import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Permukaan jalan, pembatas, lampu, rambu, gerbang, jembatan. Semua mengikuti garis tengah L (lihat track.js). */

const LAMPU_AWAL = 34, LAMPU_JARAK = 44, KUAT_LAMPU = 250;
export const FONT = 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif';

export function kanvas(w, h, gambar, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; gambar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Penampang (lat, tinggi) ditarik sepanjang jalan. uv = (keliling, s) meter. */
export function tarik(L, profil, { s0 = 0, s1 = L.length, langkah = 3, tutup = false } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / langkah)), m = profil.length, P = [], U = [], R = [], I = [], v = new THREE.Vector3();
  let kel = 0; const kl = profil.map((p, i) => (i ? (kel += Math.hypot(p[0] - profil[i - 1][0], p[1] - profil[i - 1][1])) : 0));
  for (let k = 0; k <= n; k++) {
    const s = s0 + (s1 - s0) * k / n, a = L.sampleTrack(s);
    profil.forEach((p, i) => { L.titik(s, p[0], p[1], v); P.push(v.x, v.y, v.z); U.push(kl[i], s); R.push(a.right.x, -a.bank, a.right.z); });
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < m - 1; i++) { const a = k * m + i, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aKanan', new THREE.Float32BufferAttribute(R, 3));
  g.setIndex(I); if (profil.keras) g = g.toNonIndexed();
  g.computeVertexNormals(); return g;
}
const keras = (p) => { p.keras = true; return p; };

const GLSL_ACAK = /* glsl */ `
  float a21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
  float ngf(vec2 p){ return ng(p) * 0.55 + ng(p * 2.13 + 7.0) * 0.28 + ng(p * 4.7 + 3.0) * 0.17; }`;

function bahanAspal(time, basah, aset) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.defines = { ...m.defines, TANPA_LAMPU: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tAspal: { value: aset.tekstur.aspal_d }, tAspalN: { value: aset.tekstur.aspal_n }, uBasah: { value: basah }, uLampuJalan: { value: time.isNight ? KUAT_LAMPU : time.pjuOn ? KUAT_LAMPU * 0.10 : 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aKanan; varying vec2 vJ; varying vec3 vKn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vJ = uv; vKn = aKanan;');
    sh.vertexShader = 'attribute vec2 aJalan;\n' + sh.vertexShader.replace('vJ = uv;', 'vJ = aJalan;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vJ; varying vec3 vKn; uniform sampler2D tAspal, tAspalN; uniform float uBasah, uLampuJalan;
      ${GLSL_ACAK}
      float garis(float x, float c, float l){ float w = fwidth(x) + 1e-5; return smoothstep(l + w, l - w * 0.2, abs(x - c)) * min(1.0, l * 2.0 / w); }
      float gAspalKilap; float gMarka; vec2 gMiring;`)
      .replace('#include <map_fragment>', `
        float lat = vJ.x, S = vJ.y; bool utama = lat < 8.0; float la = utama ? lat : 16.2 - lat; // jalur seberang dicerminkan
        vec2 uvA = vec2(lat, S) / 3.2;
        vec3 t1 = texture2D(tAspal, uvA).rgb, t2 = texture2D(tAspal, uvA * 0.173 + 0.37).rgb;
        float makro = ngf(vec2(lat * 0.35, S * 0.045)), tambal = ngf(vec2(lat * 0.9 + 40.0, S * 0.012));
        float butir = t1.r * 0.62 + t2.r * 0.38;
        vec3 as = vec3(0.118, 0.119, 0.123) * (0.62 + butir * 0.62) * (0.80 + makro * 0.42);
        // jejak ban per lajur: lebih gelap dan lebih licin
        float dl = abs(fract((la + 5.7) / 3.8) - 0.5) * 3.8; float jejak = exp(-pow((dl - 0.82) / 0.34, 2.0)) * step(abs(la), 5.7);
        as *= 1.0 - jejak * (0.20 + 0.10 * makro);
        // tambalan persegi dan sambungan tiap 35 m
        float seg = floor(S / 35.0); float tb = step(0.80, a21(vec2(seg, floor((la + 5.7) / 3.8)))) * step(abs(la), 5.7);
        as *= mix(1.0, 0.74, tb); float samb = garis(mod(S + 17.5, 35.0), 17.5, 0.07); as *= 1.0 - 0.55 * samb;
        // retak rambut yang ditutup aspal cair
        // memanjang mengikuti arah jalan, hanya di beberapa ruas
        float jl = floor((la + 5.7) / 3.8), rx = -3.9 + jl * 3.8 + (ngf(vec2(S * 0.09, jl * 7.3 + step(8.1, lat) * 3.0)) - 0.5) * 2.2 + (ngf(vec2(S * 0.9, jl)) - 0.5) * 0.16;
        float retak = smoothstep(0.034, 0.014, abs(la - rx)) * smoothstep(0.60, 0.68, ngf(vec2(S * 0.021 + jl * 5.1, 4.0))); as *= 1.0 - 0.42 * retak;
        // rumpon karet sebelum garis start
        float mulai = utama ? smoothstep(-70.0, -4.0, S > 2000.0 ? S - uPanjang : S) * smoothstep(40.0, 0.0, S > 2000.0 ? S - uPanjang : S) : 0.0; as *= 1.0 - 0.35 * mulai * jejak;
        // Marka
        float aus = 0.62 + 0.38 * smoothstep(0.30, 0.62, ngf(vec2(lat * 5.0, S * 1.3))) ; aus *= 0.80 + 0.20 * butir;
        float putus = step(mod(S, 12.0), 5.0);
        float mk = garis(la, -5.72, 0.085); mk = max(mk, max(garis(la, -1.9, 0.065), garis(la, 1.9, 0.065)) * putus);
        float kn = garis(la, 5.72, 0.085);
        float S0 = S > 2000.0 ? S - uPanjang : S;
        if (utama && S0 > -60.0 && S0 < 4.0) {
          // kotak grid: selang-seling kiri kanan sejarak 9,5 m, cocok dengan placeCarOnGrid
          float g = (-S0 - 11.4) / 9.5; float ig = floor(g); if (ig >= 0.0 && ig < 5.0) { float lg = mod(ig, 2.0) < 0.5 ? -2.2 : 2.6; float ds = fract(g) * 9.5;
            float kot = garis(ds, 0.1, 0.07) * step(abs(lat - lg), 1.25); kot = max(kot, garis(abs(lat - lg), 1.25, 0.06) * step(ds, 1.6)); mk = max(mk, kot); }
          if (abs(S0) < 1.2) { float ct = mod(floor(S0 / 0.6) + floor((lat + 20.0) / 0.6), 2.0); as = mix(as, vec3(mix(0.03, 0.62, ct)), step(abs(lat), 7.3) * 0.92); mk = 0.0; kn = 0.0; }
        }
        as = mix(as, vec3(0.60, 0.60, 0.575) , mk * aus); as = mix(as, vec3(0.62, 0.36, 0.035), kn * aus);
        gMarka = max(mk, kn) * aus;
        // Debu dan pasir di tepi
        float tepi = smoothstep(6.1, 7.4, abs(la)) * (0.35 + 0.65 * makro); as = mix(as, vec3(0.17, 0.135, 0.095), tepi * 0.55 * (1.0 - uBasah * 0.6));
        // Air: lapisan tipis merata + genangan pada cekungan
        float gen = smoothstep(0.50, 0.68, ngf(vec2(lat * 0.42 + 9.0, S * 0.075))) ; gen = max(gen, jejak * 0.55); 
        float air = uBasah * mix(0.45, 1.0, gen); as *= mix(1.0, 0.52, air);
        gAspalKilap = mix(mix(0.93, 0.72, jejak * 0.7) - 0.12 * gMarka - 0.10 * butir, mix(0.34, 0.075, gen), air); gMiring = vec2(1.0 - air * 0.93);
        diffuseColor.rgb = as;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gAspalKilap, 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `
        vec3 kn3 = normalize(vKn), tg3 = normalize(cross(vec3(0.0, 1.0, 0.0), kn3)); vec3 nm = texture2D(tAspalN, uvA * 2.0).xyz * 2.0 - 1.0;
        float jr = length(vKabut); nm.xy *= gMiring * 0.85 * exp(-jr * 0.035);
        vec3 nW = normalize(vec3(0.0, 1.0, 0.0) * 1.0 + vec3(kn3.x, kn3.y, kn3.z) * nm.x + tg3 * nm.y + vec3(0.0, 0.0, 0.0)); nW = normalize(nW + vec3(-kn3.x * kn3.y, 0.0, -kn3.z * kn3.y));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (uLampuJalan > 0.0) {
          // Deret lampu PJU dihitung langsung di ruang jalan: kolam cahaya sampai cakrawala tanpa lampu tambahan.
          vec3 Vw = -vKabut / max(jr, 1e-3); vec3 vJl = vec3(dot(Vw, kn3), max(Vw.y, 0.02), dot(Vw, vec3(kn3.z, 0.0, -kn3.x)));
          float a = roughnessFactor * roughnessFactor; float a2 = a * a; vec3 sp = vec3(0.0); float df = 0.0;
          for (int i = -2; i <= 2; i++) for (int j = 0; j < 2; j++) {
            float sl = ${LAMPU_AWAL}.0 + (floor((S - ${LAMPU_AWAL}.0) / ${LAMPU_JARAK}.0 + 0.5) + float(i)) * ${LAMPU_JARAK}.0;
            vec3 l = vec3((j == 0 ? 5.55 : 10.65) - lat, 11.0, sl - S); float d2 = dot(l, l); l /= sqrt(d2);
            float e = uLampuJalan * smoothstep(0.10, 0.62, l.y) / (d2 + 6.0); df += e * l.y;
            float e2 = uLampuJalan * smoothstep(0.02, 0.4, l.y) / (d2 + 6.0);
            vec3 hh = normalize(l + vJl); float nh = hh.y; float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
            float F = 0.03 + 0.97 * pow(1.0 - max(dot(hh, vJl), 0.0), 5.0); sp += e2 * l.y * D * F * 0.25 / max(mix(max(vJl.y, l.y), 1.0, 0.15), 0.06);
          }
          vec3 wl = vec3(1.0, 0.70, 0.40); reflectedLight.directDiffuse += diffuseColor.rgb * 0.31831 * df * wl; reflectedLight.directSpecular += min(sp, vec3(24.0)) * wl;
        }`);
    sh.uniforms.uPanjang = { value: bahanAspal.panjang };
    sh.fragmentShader = sh.fragmentShader.replace('uniform float uBasah, uLampuJalan;', 'uniform float uBasah, uLampuJalan, uPanjang;');
  };
  return m;
}

/** Bahan dengan tekstur yang dihitung dari uv meter (keliling, s). */
function bahanMeter(aset, nama, opsi) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...opsi.bahan });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tD = { value: aset.tekstur[nama + '_d'] };
    sh.vertexShader = 'varying vec2 vJ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vJ = uv;').replace('#include <common>', '#include <common>\n #ifndef USE_UV\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vJ; uniform sampler2D tD; ${GLSL_ACAK}`)
      .replace('#include <map_fragment>', `vec3 tx = texture2D(tD, vJ / ${opsi.ubin.toFixed(2)}).rgb; float mk = ngf(vec2(vJ.x * 0.7, vJ.y * 0.11)); diffuseColor.rgb *= tx * (0.72 + 0.5 * mk);\n${opsi.glsl || ''}`);
  };
  return m;
}

export function bangunJalan(L, time, basah, aset) {
  const group = new THREE.Group(); bahanAspal.panjang = L.length;
  const tambah = (g, m, { terima = true, bayang = false } = {}) => { const o = new THREE.Mesh(g, m); o.receiveShadow = terima; o.castShadow = bayang; group.add(o); return o; };
  const ruas = (profil, mat, o = {}) => { // dipotong per 400 m agar yang di belakang kamera tidak digambar
    const n = Math.ceil(L.length / 400);
    for (let i = 0; i < n; i++) { const g = tarik(L, profil, { s0: L.length * i / n, s1: L.length * (i + 1) / n, langkah: o.langkah || 3 }); if (o.ubah) o.ubah(g); tambah(g, mat, o); }
  };

  // --- Aspal ---
  const mAspal = bahanAspal(time, basah, aset);
  const pakaiJalan = (g) => { const p = g.attributes.uv, a = new Float32Array(p.count * 2); const m = g.userData.lat; for (let i = 0; i < p.count; i++) { a[i * 2] = m[i % m.length]; a[i * 2 + 1] = p.getY(i); } g.setAttribute('aJalan', new THREE.BufferAttribute(a, 2)); };
  for (const [a, b] of [[-7.7, 7.6], [8.6, 23.9]]) ruas([[a, 0], [(a + b) / 2, 0], [b, 0]], mAspal, { ubah: (g) => { g.userData.lat = [a, (a + b) / 2, b]; pakaiJalan(g); } });

  // --- Beton: median New Jersey dan bibir jalan ---
  const mBeton = bahanMeter(aset, 'beton', {
    ubin: 2.4, bahan: { color: 0xb9b3a8, roughness: 0.86 },
    glsl: `float sb = mod(vJ.y, 6.0); diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.035, 0.012, abs(sb - 3.0));
      diffuseColor.rgb *= 0.66 + 0.34 * smoothstep(0.0, 0.55, min(vJ.x, 2.62 - vJ.x)); diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.45, 0.8, ng(vec2(vJ.y * 2.2, 3.0))) * smoothstep(1.5, 0.6, vJ.x);`,
  });
  ruas(keras([[7.55, 0], [7.60, 0.08], [7.78, 0.33], [7.93, 1.02], [7.96, 1.06], [8.24, 1.06], [8.27, 1.02], [8.42, 0.33], [8.60, 0.08], [8.65, 0]]), mBeton, { bayang: true });
  const mTepi = bahanMeter(aset, 'beton', { ubin: 3, bahan: { color: 0x9d978b, roughness: 0.92 } });
  ruas(keras([[-9.9, -1.6], [-8.75, -0.22], [-8.35, -0.16], [-8.3, 0.02], [-7.7, 0.0]]), mTepi); // selokan dan bahu kiri
  ruas(keras([[23.9, 0.0], [24.5, 0.02], [24.55, -0.16], [24.95, -0.22], [26.1, -1.6]]), mTepi);

  // --- Pagar besi W-beam ---
  const mBaja = new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.85, roughness: 0.46, side: THREE.DoubleSide });
  const W = [[0, 0.80], [0.045, 0.77], [0.05, 0.71], [0.0, 0.66], [0.0, 0.61], [0.05, 0.56], [0.045, 0.50], [0, 0.47]];
  ruas(W.map(([x, y]) => [-7.90 + x, y]), mBaja, { bayang: true }); ruas(W.map(([x, y]) => [24.10 - x, y]), mBaja);

  // Benda berulang per ruas
  const D = new THREE.Object3D(), v = new THREE.Vector3();
  function deret(geo, mat, daftar, { bayang = false, terima = true } = {}) {
    const per = new Map(); for (const d of daftar) { const k = Math.floor(L.wrapS(d.s) / 400); if (!per.has(k)) per.set(k, []); per.get(k).push(d); }
    for (const isi of per.values()) {
      const im = new THREE.InstancedMesh(geo, mat, isi.length);
      isi.forEach((d, i) => { L.titik(d.s, d.lat, d.h || 0, D.position); D.rotation.set(0, L.sampleTrack(d.s).yaw + (d.putar || 0), 0); D.scale.setScalar(1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); });
      im.castShadow = bayang; im.receiveShadow = terima; im.computeBoundingSphere(); group.add(im);
    }
  }
  const setiap = (jarak, awal, f) => { const n = Math.floor((L.length - awal) / jarak); return Array.from({ length: n }, (_, i) => f(awal + i * jarak, i)).flat(); };
  const kotak = (x, y, z, a = 0, b = 0, c = 0) => new THREE.BoxGeometry(x, y, z).translate(a, b, c);

  deret(mergeGeometries([kotak(0.09, 1.0, 0.13, 0, 0.32, 0), kotak(0.10, 0.28, 0.10, 0.08, 0.64, 0)]), mBaja, setiap(4, 1, (s) => [{ s, lat: -8.04 }, { s, lat: 24.24 }]), { bayang: true });
  // Mata kucing dan reflektor pagar: memantul terang saat lampu menyala
  const pantul = (r, g, b) => new THREE.MeshStandardMaterial({ color: new THREE.Color(r, g, b), roughness: 0.35, emissive: new THREE.Color(r, g, b), emissiveIntensity: time.isNight ? 2.2 : time.pjuOn ? 0.5 : 0.05 });
  const gMata = kotak(0.11, 0.022, 0.09, 0, 0.011, 0);
  deret(gMata, pantul(1, 0.82, 0.6), setiap(12, 8.5, (s) => [{ s, lat: -1.9 }, { s, lat: 1.9 }]));
  deret(gMata, pantul(1, 0.45, 0.05), setiap(12, 8.5, (s) => ({ s, lat: 5.95 }))); deret(gMata, pantul(0.9, 0.06, 0.04), setiap(12, 8.5, (s) => ({ s, lat: -5.95 })));
  deret(kotak(0.03, 0.12, 0.10, 0.06, 0.63, 0), pantul(1, 0.35, 0.05), setiap(16, 3, (s) => ({ s, lat: -7.88 })));
  // Cat hitam-kuning hanya di kepala median dekat gerbang
  // Lampu jalan ganda di median
  const bengkok = (arah) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 10.2, 0), new THREE.Vector3(0.35 * arah, 10.9, 0), new THREE.Vector3(1.3 * arah, 11.2, 0), new THREE.Vector3(2.2 * arah, 11.25, 0)]), 8, 0.05, 6).toNonIndexed();
  const nk = (g) => { const h = g.index ? g.toNonIndexed() : g; return h; };
  const gTiang = mergeGeometries([nk(new THREE.CylinderGeometry(0.075, 0.13, 9.3, 8).translate(0, 5.65, 0)), nk(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 8).translate(0, 1.25, 0)), bengkok(1), bengkok(-1), nk(kotak(0.75, 0.10, 0.26, 2.5, 11.24, 0)), nk(kotak(0.75, 0.10, 0.26, -2.5, 11.24, 0))]);
  const mTiang = new THREE.MeshStandardMaterial({ color: 0x8b9092, metalness: 0.6, roughness: 0.5 });
  const tiang = setiap(LAMPU_JARAK, LAMPU_AWAL, (s) => ({ s, lat: 8.1 })); deret(gTiang, mTiang, tiang, { bayang: true });
  const mBohlam = new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(1.0, 0.68, 0.36).multiplyScalar(time.isNight ? 26 : 9) : new THREE.Color(0.45, 0.46, 0.47) });
  deret(mergeGeometries([kotak(0.5, 0.025, 0.2, 2.5, 11.18, 0), kotak(0.5, 0.025, 0.2, -2.5, 11.18, 0)]), mBohlam, tiang);

  // --- Patok kilometer ---
  setiap(200, 100, (s, i) => {
    const t = kanvas(128, 256, (c, w, h) => { c.fillStyle = '#0b5a36'; c.fillRect(0, 0, w, h); c.strokeStyle = '#eef2ee'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#eef2ee'; c.textAlign = 'center'; c.font = `600 44px ${FONT}`; c.fillText('KM', w / 2, 66); c.font = `700 62px ${FONT}`; c.fillText(String(725 + Math.floor(i / 5)), w / 2, 138); c.font = `600 48px ${FONT}`; c.fillText(String((i % 5) * 200), w / 2, 212); });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.9), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: time.isNight ? 0.5 : 0.0 }));
    L.titik(s, 8.1, 1.62, o.position); o.rotation.y = L.sampleTrack(s).yaw; group.add(o); return [];
  });

  // --- Rambu gantung ---
  const mRangka = new THREE.MeshStandardMaterial({ color: 0x9ba1a4, metalness: 0.7, roughness: 0.42 });
  const batang = (a, b, r) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  function rangka(x0, x1, y, z = 0) { // rangka segitiga ruang
    const g = []; const n = Math.round((x1 - x0) / 1.3), dx = (x1 - x0) / n, t = 0.7, q = 0.35;
    for (const [yy, zz] of [[y, -q], [y, q], [y + t, 0]]) g.push(batang(P(x0, yy, z + zz), P(x1, yy, z + zz), 0.055));
    for (let i = 0; i < n; i++) { const a = x0 + i * dx, b = a + dx; g.push(batang(P(a, y, z - q), P(b, y + t, z), 0.028), batang(P(a, y, z + q), P(b, y + t, z), 0.028), batang(P(b, y, z - q), P(b, y, z + q), 0.028)); }
    return g;
  }
  function rambu(w, h, isi, warna = ['#0c6b40', '#085231']) {
    const t = kanvas(1024, Math.round(1024 * h / w), (c, W, H) => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, warna[0]); g.addColorStop(1, warna[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#eef3ee'; c.lineWidth = 7; c.beginPath(); c.roundRect(12, 12, W - 24, H - 24, 22); c.stroke(); c.fillStyle = '#f3f6f2'; c.textBaseline = 'middle'; isi(c, W, H);
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: time.isNight ? 0.75 : time.pjuOn ? 0.18 : 0 });
  }
  const panah = (c, x, y, u, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.moveTo(0, -u); c.lineTo(u * 0.62, -u * 0.25); c.lineTo(u * 0.2, -u * 0.25); c.lineTo(u * 0.2, u); c.lineTo(-u * 0.2, u); c.lineTo(-u * 0.2, -u * 0.25); c.lineTo(-u * 0.62, -u * 0.25); c.closePath(); c.fill(); c.restore(); };
  const tujuan = { transjawa: [['Semarang', 'Solo'], ['Mojokerto', 'Jombang'], ['Kali Kuto', 'Semarang'], ['Rest Area 575', 'Salatiga'], ['Gerbang Tol', 'Surabaya']], mountain: [['Salatiga', 'Solo'], ['Bawen', 'Ambarawa'], ['Merbabu', 'Boyolali'], ['Tengaran', 'Salatiga'], ['Gerbang Tol', 'Semarang']], urban_wet: [['Juanda', 'Sidoarjo'], ['Waru', 'Malang'], ['Bandara', 'T1 · T2'], ['Tambak Sumur', 'Rungkut'], ['Gerbang Tol', 'Surabaya']] }[L.def.theme];
  [0.075, 0.25, 0.415, 0.63, 0.86].forEach((f, i) => {
    const s = L.length * f, a = L.sampleTrack(s), g = new THREE.Group(); L.titik(s, 0, 0, g.position); g.rotation.set(0, a.yaw, 0);
    const r = new THREE.Mesh(mergeGeometries([...rangka(-9.2, 8.1, 6.6), new THREE.CylinderGeometry(0.16, 0.2, 9.0, 10).translate(-9.2, 2.9, 0), new THREE.CylinderGeometry(0.16, 0.2, 6.4, 10).translate(8.1, 4.1, 0)].map(nk)), mRangka); r.castShadow = true; g.add(r);
    const kiri = rambu(5.2, 2.6, (c, W, H) => { panah(c, 120, H / 2, 95, i % 2 ? -0.6 : 0); c.textAlign = 'left'; c.font = `600 128px ${FONT}`; c.fillText(tujuan[i][1], 250, H / 2 + 8, W - 300); });
    const kanan = rambu(6.6, 2.6, (c, W, H) => { panah(c, 110, H / 2, 80); panah(c, W - 110, H / 2, 80); c.textAlign = 'center'; c.font = `600 118px ${FONT}`; c.fillText(tujuan[i][0], W / 2, H * 0.40, W - 400); c.font = `400 62px ${FONT}`; c.fillStyle = '#cfe6d6'; c.fillText(`${(i + 1) * 12 + 6} km`, W / 2, H * 0.74); });
    for (const [m, w, x] of [[kiri, 5.2, -5.0], [kanan, 6.6, 2.6]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, 0.08), [mRangka, mRangka, mRangka, mRangka, m, mRangka]); p.position.set(x, 7.0, 0.5); p.castShadow = true; g.add(p); }
    group.add(g);
  });
  // Rambu chevron di luar tikungan
  const tC = kanvas(128, 160, (c, w, h) => { c.fillStyle = '#e8a90c'; c.fillRect(0, 0, w, h); c.fillStyle = '#15171a'; c.beginPath(); c.moveTo(24, 14); c.lineTo(62, 14); c.lineTo(112, 80); c.lineTo(62, 146); c.lineTo(24, 146); c.lineTo(74, 80); c.closePath(); c.fill(); });
  const mC = new THREE.MeshStandardMaterial({ map: tC, roughness: 0.5, emissive: 0xffffff, emissiveMap: tC, emissiveIntensity: time.isNight ? 0.6 : 0.03 });
  const tC2 = tC.clone(); tC2.wrapS = THREE.RepeatWrapping; tC2.repeat.x = -1; tC2.needsUpdate = true; const mC2 = mC.clone(); mC2.map = tC2; mC2.emissiveMap = tC2;
  const kn = [], kr = []; for (let s = 0; s < L.length; s += 18) { const k = L.curvAt(s); if (k > 1 / 430) kn.push({ s, lat: -8.5, h: 1.55 }); else if (k < -1 / 430) kr.push({ s, lat: 8.1, h: 1.72 }); }
  const gC = new THREE.PlaneGeometry(0.72, 0.9); if (kn.length) deret(gC, mC, kn); if (kr.length) deret(gC, mC2, kr);
  if (kn.length) deret(kotak(0.06, 2.2, 0.06, 0, -0.75, -0.05), mRangka, kn);

  // --- Gerbang tol = garis start ---
  const lampuStart = [];
  {
    const g = new THREE.Group(), a = L.sampleTrack(0); L.titik(0, 0, 0, g.position); g.rotation.y = a.yaw;
    const mPutih = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.55 }), mBiru = new THREE.MeshStandardMaterial({ color: 0x0d3f74, roughness: 0.42, metalness: 0.2 }), mGelap = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.6 });
    // Atap lengkung tipis di atas rangka
    const kv = []; for (let i = 0; i <= 28; i++) { const u = i / 28; kv.push([-11.5 + u * 39.2, 8.1 + Math.sin(u * Math.PI) * 2.7]); }
    const atap = (z0, z1, tebal, geser) => { const sh = new THREE.Shape(); kv.forEach(([x, y], i) => (i ? sh.lineTo(x, y + geser) : sh.moveTo(x, y + geser))); [...kv].reverse().forEach(([x, y]) => sh.lineTo(x, y + geser - tebal)); return new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0); };
    const A = new THREE.Mesh(atap(-7, 7, 0.22, 0), mPutih); A.castShadow = true; A.receiveShadow = true; g.add(A);
    for (const z of [-7.12, 6.9]) g.add(new THREE.Mesh(atap(z, z + 0.22, 0.62, 0.12), mBiru));
    const rg = []; for (const z of [-5, 0, 5]) { for (let i = 0; i < 28; i++) { const [x0, y0] = kv[i], [x1, y1] = kv[i + 1]; rg.push(batang(P(x0, y0 - 0.25, z), P(x1, y1 - 0.25, z), 0.09), batang(P(x0, y0 - 1.05, z), P(x1, y1 - 1.05, z), 0.07), batang(P(x0, y0 - 0.25, z), P(x1, y1 - 1.05, z), 0.04)); } }
    for (const x of [-8.9, 8.1, 25.1]) for (const z of [-5, 5]) { const y = 8.1 + Math.sin((x + 11.5) / 39.2 * Math.PI) * 2.7; rg.push(new THREE.CylinderGeometry(0.24, 0.28, y + 0.3, 14).translate(x, y / 2 - 0.65, z)); for (const d of [-2.4, 2.4]) rg.push(batang(P(x, y - 3.1, z), P(x + d, y - 0.8, z), 0.08)); }
    const R = new THREE.Mesh(mergeGeometries(rg.map(nk)), mPutih); R.castShadow = true; g.add(R);
    // Papan nama
    const nama = { transjawa: 'GERBANG TOL WARUGUNUNG', mountain: 'GERBANG TOL SALATIGA', urban_wet: 'GERBANG TOL WARU' }[L.def.theme];
    const mN = rambu(15, 1.5, (c, W, H) => { c.textAlign = 'center'; c.font = `600 62px ${FONT}`; c.fillText(nama, W / 2, H / 2 + 4); }, ['#0f4a86', '#0b3766']); mN.emissiveIntensity = time.isNight ? 1.4 : time.pjuOn ? 0.35 : 0;
    for (const [z, r] of [[7.2, 0], [-7.2, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.5), mN); p.position.set(8.1, 9.75, z); p.rotation.y = r; g.add(p); }
    // Lampu bawah atap
    const mLed = new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(1, 0.93, 0.8).multiplyScalar(time.isNight ? 11 : 5) : new THREE.Color(0.8, 0.8, 0.8) });
    for (const x of [-5.6, -1.9, 1.9, 5.6, 12, 16, 20]) for (const z of [-3, 3]) { const y = 8.1 + Math.sin((x + 11.5) / 39.2 * Math.PI) * 2.7 - 0.34; const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.22), mLed); b.position.set(x, y, z); g.add(b); }
    if (time.isNight) for (const x of [-3, 16]) { const pl = new THREE.PointLight(0xffe9c8, 180, 34, 1.8); pl.position.set(x, 7.2, 0); g.add(pl); }
    // Lampu start: satu balok menggantung di rangka
    const y = 7.1, bl = new THREE.Mesh(mergeGeometries([kotak(5.6, 0.95, 0.3, 0, y, 6.4), kotak(0.1, 2.2, 0.1, -2.2, y + 1.4, 6.4), kotak(0.1, 2.2, 0.1, 2.2, y + 1.4, 6.4)]), mGelap); bl.castShadow = true; g.add(bl);
    for (let k = 0; k < 5; k++) { const m = new THREE.MeshBasicMaterial({ color: 0x1a1c1f }); const b = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), m); b.position.set((k - 2) * 1.05, y, 6.56); g.add(b); lampuStart.push(m); }
    group.add(g);
  }

  // --- Jembatan Kali Kuto: busur merah ---
  let jembatan = null;
  if (L.def.jembatan) {
    const pj = 120, sm = L.length * L.def.jembatan, s0 = sm - pj / 2; jembatan = { s: sm, panjang: pj };
    const mMerah = new THREE.MeshStandardMaterial({ color: 0xa31a17, roughness: 0.48, metalness: 0.25 }), mKabel = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.4, metalness: 0.6 });
    const f = (u) => Math.sin(u * Math.PI) * 23, G = [], H = [], q = new THREE.Vector3(), q2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = 30;
    for (const lat of [-9.1, 25.3]) {
      for (let i = 0; i < n; i++) { // kotak baja mengikuti busur, sedikit condong ke dalam
        const u0 = i / n, u1 = (i + 1) / n, c = lat < 0 ? 1 : -1; L.titik(s0 + u0 * pj, lat + c * f(u0) * 0.10, f(u0) - 1, q); L.titik(s0 + u1 * pj, lat + c * f(u1) * 0.10, f(u1) - 1, q2);
        const d = q2.clone().sub(q), g = new THREE.BoxGeometry(1.0, 1.5, d.length() + 0.18), M = new THREE.Matrix4().lookAt(q, q2, up); g.applyMatrix4(M); g.translate((q.x + q2.x) / 2, (q.y + q2.y) / 2, (q.z + q2.z) / 2); G.push(g);
      }
      for (let i = 2; i <= n - 2; i += 2) { const u = i / n, c = lat < 0 ? 1 : -1; L.titik(s0 + u * pj, lat, 0, q); L.titik(s0 + u * pj, lat + c * f(u) * 0.10, f(u) - 1.6, q2); H.push(batang(q.clone(), q2.clone(), 0.055)); }
    }
    for (let i = 7; i <= n - 7; i += 4) { const u = i / n; L.titik(s0 + u * pj, -9.1 + f(u) * 0.1, f(u) - 1, q); L.titik(s0 + u * pj, 25.3 - f(u) * 0.1, f(u) - 1, q2); G.push(batang(q.clone(), q2.clone(), 0.42)); }
    const a = tambah(mergeGeometries(G.map((x) => { x.deleteAttribute('uv'); return nk(x); })), mMerah, { bayang: true }); a.geometry.computeVertexNormals(); tambah(mergeGeometries(H), mKabel, { bayang: true });
    // Gelagar, pilar
    tambah(tarik(L, keras([[-8.6, -0.1], [-8.6, -1.9], [-3, -2.6], [19.2, -2.6], [24.8, -1.9], [24.8, -0.1]]), { s0: s0 - 14, s1: s0 + pj + 14 }), mTepi, { bayang: true });
    for (const u of [-0.02, 1.02]) { const s = s0 + u * pj, o = new THREE.Mesh(new THREE.BoxGeometry(35, 16, 3.2), mTepi); L.titik(s, 8.1, -10.4, o.position); o.rotation.y = L.sampleTrack(s).yaw; group.add(o); }
  }

  // --- Jalan layang yang menyilang di atas: bayangan dan gema ---
  const lintasAtas = (L.def.theme === 'urban_wet' ? [0.17, 0.52, 0.74] : [0.17, 0.80]).map((f) => f * L.length);
  for (const s of lintasAtas) {
    const g = new THREE.Group(), a = L.sampleTrack(s); L.titik(s, 8.1, 0, g.position); g.rotation.y = a.yaw;
    const mB = new THREE.MeshStandardMaterial({ map: aset.tekstur.beton_ulang, color: 0xa8a297, roughness: 0.9 });
    const b = [kotak(150, 0.35, 10.4, 0, 7.6, 0), kotak(150, 0.9, 0.25, 0, 8.1, 5.1), kotak(150, 0.9, 0.25, 0, 8.1, -5.1)];
    for (const z of [-3.6, -1.2, 1.2, 3.6]) b.push(kotak(150, 1.25, 0.6, 0, 6.85, z));
    for (const x of [-20.5, 0, 20.5]) { b.push(kotak(x ? 1.5 : 0.85, 9.5, x ? 1.5 : 1.0, x, 1.5, -2.8), kotak(x ? 1.5 : 0.85, 9.5, x ? 1.5 : 1.0, x, 1.5, 2.8), kotak(1.7, 0.9, 9.4, x, 5.9, 0)); }
    const o = new THREE.Mesh(mergeGeometries(b), mB); o.castShadow = true; o.receiveShadow = true; g.add(o); group.add(g);
  }

  return {
    group, LAMPU_AWAL, LAMPU_JARAK, KUAT_LAMPU, jembatan, lintasAtas,
    setLampuStart(n, hijau) { lampuStart.forEach((m, i) => (hijau ? m.color.setRGB(0.3, 9, 2.0) : i < n ? m.color.setRGB(12, 0.5, 0.3) : m.color.setRGB(0.012, 0.012, 0.014))); },
  };
}
