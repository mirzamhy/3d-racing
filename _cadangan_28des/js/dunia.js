import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLSL_LANGIT } from './cahaya.js';
import { bahanSifat } from './aset.js';
import { kanvas } from './jalan.js';

/** Medan, air, gunung, vegetasi, dan bangunan di sekitar tol. */

function acakBenih(b) { let s = b >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hh(i, j) * (1 - a) + hh(i + 1, j) * a) * (1 - b) + (hh(i, j + 1) * (1 - a) + hh(i + 1, j + 1) * a) * b; };
const fbm = (x, y, n = 5) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * ns(x, y); const t = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = t; a *= 0.5; } return s; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const uWaktu = { value: 0 };
const TEMA = {
  transjawa: { bukit: 7, sawah: 1, pohon: 1, dasar: -2.2 },
  mountain: { bukit: 34, sawah: 0.55, pohon: 1.35, dasar: -1.0 },
  urban_wet: { bukit: 1.5, sawah: 0, pohon: 0.55, dasar: -1.4 },
};
const AIR = -5.2;

// ---------- Medan ----------
function bidangTinggi(L, tema, jembatan) {
  const S = 6, R = 230; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity, rata = 0;
  for (const p of L.pos) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); rata += p.y / L.N; }
  const x0 = a - 520, z0 = c - 520, nx = Math.ceil((b - a + 1040) / S) + 1, nz = Math.ceil((d - c + 1040) / S) + 1;
  const wy = new Float32Array(nx * nz), w = new Float32Array(nx * nz), dk = new Float32Array(nx * nz).fill(1e9), sl = new Float32Array(nx * nz);
  const jl = Math.ceil(R / S), q = new THREE.Vector3();
  for (let i = 0; i < L.N; i += 4) for (const lat of [-6, 8, 22]) {
    L.titik(i * L.langkah, lat, 0, q); const ci = Math.round((q.x - x0) / S), cj = Math.round((q.z - z0) / S), jr = lat === 8 ? jl : 12;
    for (let v = -jr; v <= jr; v++) for (let u = -jr; u <= jr; u++) {
      const gi = ci + u, gj = cj + v; if (gi < 0 || gj < 0 || gi >= nx || gj >= nz) continue;
      const dx = x0 + gi * S - q.x, dz = z0 + gj * S - q.z, dd = dx * dx + dz * dz; if (dd > R * R) continue;
      const k = gj * nx + gi, f = 1 - dd / (R * R), ww = f * f / Math.pow(dd + 40, 1.6); wy[k] += q.y * ww; w[k] += ww;
      if (lat === 8 && dd < dk[k]) { dk[k] = dd; sl[k] = i * L.langkah; }
    }
  }
  const o = {}, jr = new Float32Array(nx * nz), y = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; y[k] = (wy[k] + rata * 1e-6) / (w[k] + 1e-6); if (dk[k] < 1e8) { L.proyeksi(x0 + i * S, z0 + j * S, sl[k], o); jr[k] = Math.max(-8.6 - o.lateral, o.lateral - 24.8, 0); } else jr[k] = 260; }
  const bil = (A, x, z) => { let fi = (x - x0) / S, fj = (z - z0) / S; fi = Math.max(0, Math.min(nx - 1.001, fi)); fj = Math.max(0, Math.min(nz - 1.001, fj)); const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, k = j * nx + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + nx] * (1 - u) + A[k + nx + 1] * u) * v; };
  const jarak = (x, z) => bil(jr, x, z);

  const T = TEMA[L.def.theme], bn = L.def.benih, dn = L.def.danau; let jb = null;
  if (jembatan) { const s = L.sampleTrack(jembatan.s); jb = { p: L.titik(jembatan.s, 8, 0), t: s.tangent, r: s.right, l: jembatan.panjang }; }
  const basah = (x, z) => { // 1 = danau atau sungai
    let k = 0; if (dn) { const e = Math.hypot((x - dn[0]) / dn[2], (z - dn[1]) / dn[3]) + (fbm(x * 0.012, z * 0.012, 3) - 0.45) * 0.5; k = sm(1.12, 0.82, e); }
    if (jb) { const dx = x - jb.p.x, dz = z - jb.p.z, al = dx * jb.r.x + dz * jb.r.z, liuk = Math.sin(al * 0.011) * 26 * sm(30, 180, Math.abs(al)); const ac = Math.abs(dx * jb.t.x + dz * jb.t.z + liuk); if (al > -430) k = Math.max(k, sm(jb.l * 0.46, jb.l * 0.24, ac)); }
    return k;
  };
  function tinggi(x, z) {
    const dc = jarak(x, z), yr = bil(y, x, z), jauh = sm(60, 380, dc);
    let alam = yr * (1 - jauh * 0.6) + T.dasar + (fbm(x * 0.0042 + bn, z * 0.0042, 5) - 0.47) * T.bukit * 2.2 * (0.35 + 0.65 * sm(10, 160, dc));
    if (T.sawah && T.bukit < 15) alam = Math.max(alam, -4.2);
    const k = basah(x, z); alam = alam * (1 - k) + (AIR - 4.5) * k;
    const dekat = sm(46, 2.5, dc) * (1 - k);
    let h = alam * (1 - dekat) + (yr - 0.55) * dekat; if (dc < 3.5) h = Math.min(h, yr - 0.75 - (3.5 - dc) * 0.12); if (jb && k > 0 && dc < 3.5) h = Math.min(h, yr - 3.4);
    return h;
  }
  return { tinggi, jarak, basah, x0, z0, x1: x0 + (nx - 1) * S, z1: z0 + (nz - 1) * S, T };
}

function bahanTanah(aset, time, sawah, kota) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tR: { value: aset.tekstur.rumput_d }, tT: { value: aset.tekstur.tanah_d }, uSawah: { value: sawah }, uKota: { value: kota } });
    sh.vertexShader = 'attribute vec2 aMedan; varying vec2 vMd; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMd = aMedan; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vMd; varying vec3 vWp; uniform sampler2D tR, tT; uniform float uSawah, uKota; float gKasar; float gRata;
      float a21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
      float ngf(vec2 p){ return ng(p) * 0.5 + ng(p * 2.13 + 7.0) * 0.3 + ng(p * 4.7 + 3.0) * 0.2; }`)
      .replace('#include <map_fragment>', `
        vec2 w = vWp.xz; float m1 = ngf(w * 0.011), m2 = ngf(w * 0.07 + 20.0);
        float gR = dot(texture2D(tR, w / 7.0).rgb, vec3(0.33)), gR2 = dot(texture2D(tR, w / 41.0).rgb, vec3(0.33)); float gT = dot(texture2D(tT, w / 6.0).rgb, vec3(0.33));
        vec3 rumput = mix(vec3(0.060, 0.092, 0.024), vec3(0.150, 0.150, 0.048), clamp(m1 * 0.9 + m2 * 0.5 - 0.28, 0.0, 1.0)) * (0.45 + 2.6 * mix(gR, gR2, 0.4));
        vec3 tanah = vec3(0.19, 0.125, 0.072) * (0.5 + 1.7 * gT);
        vec3 c = mix(rumput, tanah, smoothstep(0.60, 0.78, m2 * 0.7 + m1 * 0.45)); gKasar = 0.96; gRata = 0.0;
        // bahu tanah tepat di sisi beton
        c = mix(c, tanah * 0.9, smoothstep(3.2, 1.0, vMd.x + m2 * 2.2) * 0.7);
        float sr = smoothstep(26.0, 34.0, vMd.x + m2 * 10.0) * smoothstep(0.55, 0.40, m1 + (1.0 - uSawah) * 0.5) * uSawah * step(vMd.y, 0.5);
        if (sr > 0.01) {
          float pt = floor(ng(w * 0.0032) * 5.0) * 0.35; float cs = cos(pt), sn = sin(pt); vec2 p = mat2(cs, sn, -sn, cs) * w + (ng(w * 0.02) - 0.5) * 9.0;
          float br = floor(p.y / 17.0); p.x += a21(vec2(br, 4.0)) * 40.0; float pj = 26.0 + 22.0 * a21(vec2(br, 9.0)); vec2 id = vec2(floor(p.x / pj), br); vec2 f = vec2(fract(p.x / pj) * pj, fract(p.y / 17.0) * 17.0);
          float ga = min(min(f.x, pj - f.x), min(f.y, 17.0 - f.y)); float jr0 = length(vKabut); float gl = smoothstep(0.75 + jr0 * 0.0015, 0.35, ga);
          float j = a21(id + 0.5); float jj = a21(id * 1.7 + 3.0); float brs = 0.86 + 0.14 * sin(p.y * 22.0 * 0.95) * exp(-jr0 * 0.02);
          vec3 muda = vec3(0.105, 0.185, 0.028), tua = vec3(0.060, 0.105, 0.022), kuning = vec3(0.330, 0.235, 0.060), air = vec3(0.030, 0.034, 0.028);
          vec3 s = j < 0.36 ? muda : j < 0.62 ? tua : j < 0.80 ? kuning : air; s *= (0.72 + 0.5 * jj) * brs * (0.75 + 0.5 * m2);
          float ark = step(0.80, j); s = mix(s, muda * 0.7, ark * step(0.72, fract(p.x * 1.4)) * step(0.6, fract(p.y * 1.4)) * exp(-jr0 * 0.02) * 0.8);
          s = mix(s, rumput * 0.8, gl); c = mix(c, s, sr); gKasar = mix(gKasar, mix(0.94, mix(0.07, 0.94, gl), ark), sr); gRata = sr * ark * (1.0 - gl);
        }
        if (vMd.y > 0.5) { // lereng gunung: hutan di bawah, batu di atas
          float hg = vMd.x; vec3 hutan = vec3(0.028, 0.046, 0.018) * (0.7 + 0.7 * ngf(w * 0.006)); vec3 batu = vec3(0.11, 0.095, 0.082) * (0.7 + 0.6 * ngf(w * 0.004)); c = mix(hutan, batu, smoothstep(0.52, 0.86, hg + (ngf(w * 0.003) - 0.5) * 0.35)); }
        c = mix(c, mix(vec3(0.085, 0.083, 0.078), vec3(0.055, 0.075, 0.03), smoothstep(0.45, 0.6, m2)) * (0.7 + gT), uKota * smoothstep(10.0, 24.0, vMd.x));
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gKasar;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, gRata));');
  };
  return m;
}

function petak(bt, x0, z0, x1, z1, n, m, f, luar) {
  const P = [], M = [], I = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * j / m; P.push(x, f(x, z), z); M.push(luar ? 260 : bt.jarak(x, z), 0); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMedan', new THREE.Float32BufferAttribute(M, 2)); g.setIndex(I);
  // Normal dari fungsi tinggi, bukan dari segitiga, supaya sambungan petak tidak terlihat
  const N = new Float32Array(P.length), e = (x1 - x0) / n * 0.75; for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2], a = f(x - e, z) - f(x + e, z), b = f(x, z - e) - f(x, z + e), l = Math.hypot(a, 2 * e, b); N[i] = a / l; N[i + 1] = 2 * e / l; N[i + 2] = b / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}

function gunung(cx, cz, H, R, benih) {
  const na = 168, nr = 54, P = [], M = [], I = [];
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
    const a = i / na * Math.PI * 2, u = j / nr, r = Math.pow(u, 1.35), ca = Math.cos(a), sa = Math.sin(a);
    const pr = (Math.exp(-r * 3.3) - Math.exp(-3.3)) / (1 - Math.exp(-3.3)); // lereng cekung gunung api
    const lb = 0.5 + 0.5 * Math.sin(a * 2 + benih) * 0.6 + 0.25 * Math.sin(a * 5 + benih * 2);
    const w = fbm(ca * 2.2 + benih, sa * 2.2 + r * 1.2, 4) - 0.45, al = 1 - Math.abs(2 * ns((a + w * 0.9) * 9.5 * (1 + 0) + benih, r * 2.2 + benih) - 1), al2 = 1 - Math.abs(2 * ns((a + w) * 24 + benih, r * 4) - 1);
    let h = pr * H * (0.93 + 0.16 * lb * Math.min(1, r * 5)) - (al * 0.105 + al2 * 0.035) * H * sm(0.02, 0.16, r) * (1 - r) * 1.15 + w * H * 0.10 * sm(0.03, 0.2, r) * (1 - r);
    h -= Math.exp(-r * r * 2600) * H * 0.055; h = h * 1 - 14;
    P.push(cx + ca * r * R, h, cz + sa * r * R); M.push(h / H, 1);
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMedan', new THREE.Float32BufferAttribute(M, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// ---------- Tumbuhan ----------
let TUMBUHAN = null;
function teksturDaun(gambar, w = 512, h = 512) { const t = kanvas(w, h, gambar); t.userData.awet = true; t.generateMipmaps = true; t.anisotropy = 4; return t; }
function bahanDaun(map, goyang, tembus) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72, metalness: 0, envMapIntensity: 0.75 }); m.userData.awet = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaktu = uWaktu;
    sh.vertexShader = 'uniform float uWaktu;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float fs = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17; transformed.xz += vec2(sin(uWaktu * 1.3 + fs + position.y * 0.35), cos(uWaktu * 1.1 + fs * 1.3 + position.x * 0.5)) * ${goyang.toFixed(3)} * max(position.y, 0.0);
      #endif`);
    // Daun jauh tidak boleh menipis: tutupan alfa dijaga menurut tingkat mip
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 uk = vMapUv * vec2(textureSize(map, 0)); vec2 a = dFdx(uk), b = dFdy(uk); diffuseColor.a *= 1.0 + 0.30 * max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))); }`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 kA = normalize(vKabut); float bk = pow(max(dot(kA, uLangit[4]), 0.0), 3.0); reflectedLight.directDiffuse += diffuseColor.rgb * uLangit[5] * bk * ${tembus.toFixed(2)} * vColor.g; }`);
  };
  m.customProgramCacheKey = () => 'daun' + goyang + tembus; return m;
}
function kartu(P, ukuran, normal, arah, warna, G) { // satu lembar segi empat
  const u = new THREE.Vector3().crossVectors(arah, Math.abs(arah.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(u, arah).normalize(), a = G.sudut || 0, c = Math.cos(a), s = Math.sin(a), U = u.clone().multiplyScalar(c).addScaledVector(v, s), V = v.clone().multiplyScalar(c).addScaledVector(u, -s), b = G.P.length / 3;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.P.push(P.x + (U.x * x + V.x * y) * ukuran, P.y + (U.y * x + V.y * y) * ukuran, P.z + (U.z * x + V.z * y) * ukuran); G.N.push(normal.x, normal.y, normal.z); G.U.push(x * 0.5 + 0.5, y * 0.5 + 0.5); G.C.push(...warna); }
  G.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
const jadiGeo = (G) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.C, 3)); g.setIndex(G.I); g.userData.awet = true; return g; };
const kosong = () => ({ P: [], N: [], U: [], C: [], I: [] });

function tajuk(R, gumpal, perGumpal, ukuran) { // gumpal: [x,y,z,rx,ry]
  const G = kosong(), pusat = new THREE.Vector3(); let yb = Infinity, ya = -Infinity; gumpal.forEach((g) => { pusat.add(new THREE.Vector3(g[0], g[1], g[2])); yb = Math.min(yb, g[1] - g[4]); ya = Math.max(ya, g[1] + g[4]); }); pusat.multiplyScalar(1 / gumpal.length); pusat.y -= (ya - yb) * 0.25;
  for (const g of gumpal) for (let i = 0; i < perGumpal; i++) {
    const a = R() * 6.283, y = R() * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), k = 0.72 + R() * 0.3, p = new THREE.Vector3(g[0] + d.x * g[3] * k, g[1] + d.y * g[4] * k, g[2] + d.z * g[3] * k);
    const n = p.clone().sub(pusat).normalize().addScaledVector(d, 0.8).add(new THREE.Vector3(0, 0.25, 0)).normalize(), h = (p.y - yb) / (ya - yb), t = (0.42 + 0.58 * h) * (0.82 + 0.3 * R()); G.sudut = R() * 6.283;
    kartu(p, ukuran * (0.8 + R() * 0.45), n, d.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5)).normalize(), [t, t, t * 0.92], G);
  }
  return jadiGeo(G);
}
function tabung(titik, r0, r1, seg = 7, n = 5) { const c = new THREE.CatmullRomCurve3(titik), g = new THREE.TubeGeometry(c, n, 1, seg), p = g.attributes.position; for (let j = 0; j <= n; j++) { const q = c.getPointAt(j / n), r = r0 + (r1 - r0) * Math.pow(j / n, 0.8); for (let i = 0; i <= seg; i++) { const k = j * (seg + 1) + i; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.computeVertexNormals(); return g; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function siapkanTumbuhan() {
  if (TUMBUHAN) return TUMBUHAN; const R = acakBenih(77);
  const tDaun = teksturDaun((c, w, h) => { // satu ranting penuh daun
    c.clearRect(0, 0, w, h); for (let i = 0; i < 330; i++) { const a = R() * 6.283, r = Math.pow(R(), 0.62) * w * 0.44, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, u = 14 + R() * 17, g = 84 + i * 0.16 + R() * 46; c.save(); c.translate(x, y); c.rotate(a + (R() - 0.5) * 1.8); c.fillStyle = `rgb(${g * 0.66 | 0},${g * 0.94 | 0},${g * 0.30 | 0})`; c.beginPath(); c.moveTo(-u, 0); c.quadraticCurveTo(0, -u * 0.55, u, 0); c.quadraticCurveTo(0, u * 0.55, -u, 0); c.fill(); c.strokeStyle = `rgba(200,215,130,0.25)`; c.lineWidth = 1; c.beginPath(); c.moveTo(-u, 0); c.lineTo(u, 0); c.stroke(); c.restore(); } });
  const tPelepah = teksturDaun((c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 74; i++) { const x = 8 + i / 74 * (w - 20), l = h * 0.47 * Math.sin(Math.min(1, 0.25 + i / 74 * 1.5) * Math.PI * 0.5) * (i > 60 ? 1 - (i - 60) / 20 : 1); for (const s of [-1, 1]) { const g = 92 + R() * 40; c.strokeStyle = `rgb(${g * 0.70 | 0},${g * 0.92 | 0},${g * 0.33 | 0})`; c.lineWidth = 8; c.beginPath(); c.moveTo(x, h / 2); c.quadraticCurveTo(x + 16, h / 2 + s * l * 0.5, x + 30 + R() * 10, h / 2 + s * l * (0.88 + R() * 0.12)); c.stroke(); } } c.strokeStyle = '#8d9148'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w - 12, h / 2); c.stroke(); }, 1024, 256);
  const tRumput = teksturDaun((c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 120; i++) { const x = w * (0.08 + R() * 0.84), t = h * (0.35 + R() * 0.6), b = (R() - 0.5) * 90, g = 88 + R() * 62; c.strokeStyle = `rgb(${g * (0.72 + R() * 0.35) | 0},${g * 0.95 | 0},${g * 0.34 | 0})`; c.lineWidth = 2 + R() * 3; c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x, h - t * 0.6, x + b, h - t); c.stroke(); } }, 256, 256);
  const mBatang = new THREE.MeshStandardMaterial({ color: 0x4d4034, roughness: 0.95 }), mKelapa = new THREE.MeshStandardMaterial({ color: 0x80705a, roughness: 0.95 }); mBatang.userData.awet = mKelapa.userData.awet = true;
  const mDaun = bahanDaun(tDaun, 0.006, 0.34), mPelepah = bahanDaun(tPelepah, 0.006, 0.40), mRumput = bahanDaun(tRumput, 0.10, 0.30);
  const batang = (...g) => { const x = mergeGeometries(g); x.userData.awet = true; return x; };
  // Trembesi: payung lebar. Mahoni: tegak. Ketapang: bertingkat.
  const trembesi = [[batang(tabung([V(0, -1, 0), V(0.1, 2, 0), V(0, 4.2, 0.1)], 0.42, 0.30), tabung([V(0, 3.8, 0), V(1.6, 6, 0.6), V(3.6, 7.6, 1)], 0.24, 0.08, 5), tabung([V(0, 3.8, 0), V(-1.8, 6, -0.4), V(-3.7, 7.7, -1)], 0.24, 0.08, 5), tabung([V(0, 4, 0), V(0.2, 6.2, -1.5), V(0.8, 7.9, -3.2)], 0.2, 0.07, 5), tabung([V(0, 4, 0), V(-0.4, 6.2, 1.5), V(-0.8, 7.9, 3.1)], 0.2, 0.07, 5)), mBatang], [tajuk(R, [[3.4, 8.2, 0.8, 2.7, 1.5], [-3.4, 8.3, -0.9, 2.8, 1.5], [0.8, 8.6, -3.2, 2.6, 1.4], [-0.8, 8.5, 3.1, 2.6, 1.4], [0, 9.5, 0, 3.2, 1.5]], 26, 1.25), mDaun]];
  const mahoni = [[batang(tabung([V(0, -1, 0), V(0.05, 3, 0), V(0, 6.8, 0)], 0.26, 0.12), tabung([V(0, 3.4, 0), V(0.9, 4.8, 0.3), V(1.5, 6, 0.6)], 0.10, 0.04, 5), tabung([V(0, 3.9, 0), V(-0.8, 5.2, -0.4), V(-1.4, 6.5, -0.7)], 0.10, 0.04, 5)), mBatang], [tajuk(R, [[0, 5.6, 0, 2.1, 1.7], [0.5, 7.5, 0.3, 1.9, 1.6], [-0.4, 9.2, -0.2, 1.3, 1.3]], 28, 1.0), mDaun]];
  const semak = [[tajuk(R, [[0, 0.55, 0, 1.0, 0.7], [0.9, 0.4, 0.4, 0.7, 0.5], [-0.8, 0.45, -0.3, 0.75, 0.55]], 11, 0.62), mDaun]];
  const kelapa = (() => {
    const tr = [V(0, -1, 0), V(0.35, 3, 0.1), V(0.9, 7, 0.2), V(1.7, 10.6, 0.3)], G = kosong(), puncak = V(1.7, 10.6, 0.3);
    for (let i = 0; i < 17; i++) { const a = i * 2.39996, naik = 0.95 - i * 0.092, pj = 4.0 + R() * 0.7, ar = V(Math.cos(a), 0, Math.sin(a)), ss = V(-ar.z, 0, ar.x), n = 6, b = G.P.length / 3; let p = puncak.clone(), th = naik; const t0 = 0.75 + R() * 0.35;
      for (let k = 0; k <= n; k++) { const d = ar.clone().multiplyScalar(Math.cos(th)).add(V(0, Math.sin(th), 0)), nr = ar.clone().multiplyScalar(-Math.sin(th)).add(V(0, Math.cos(th), 0)); for (const s of [-1, 1]) { const q = p.clone().addScaledVector(ss, s * 0.95).addScaledVector(nr, -0.22); G.P.push(q.x, q.y, q.z); const nn = nr.clone().addScaledVector(ss, s * 0.35).normalize(); G.N.push(nn.x, Math.abs(nn.y), nn.z); G.U.push(k / n, s * 0.5 + 0.5); const t = t0 * (0.8 + 0.2 * k / n) * (i > 13 ? 0.75 : 1); G.C.push(t * (i > 14 ? 1.35 : 1), t, t * 0.9); } p.addScaledVector(d, pj / n); th -= 0.12 + k * 0.045; }
      for (let k = 0; k < n; k++) { const q = b + k * 2; G.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const buah = Array.from({ length: 6 }, (_, i) => new THREE.IcosahedronGeometry(0.17, 1).translate(1.7 + Math.cos(i) * 0.3, 10.35, 0.3 + Math.sin(i) * 0.3)); const x = tabung(tr, 0.19, 0.11, 7, 8), nk = (g) => { const h = g.index ? g.toNonIndexed() : g; return h; };
    return [[batang(nk(x), ...buah.map(nk)), mKelapa], [jadiGeo(G), mPelepah]];
  })();
  const rumput = (() => { const G = kosong(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + 0.3; G.sudut = 0; const d = V(Math.cos(a), 0, Math.sin(a)); kartu(V(0, 0.42, 0), 0.46, V(0, 1, 0), d, [0.9, 0.9, 0.85], G); } return [[jadiGeo(G), mRumput]]; })();
  // kartu(): sumbu v harus ke atas
  { const p = rumput[0][0].attributes, y = p.position; let atas = 0; for (let i = 0; i < y.count; i++) atas += (p.uv.getY(i) - 0.5) * (y.getY(i) - 0.42); if (atas < 0) for (let i = 0; i < y.count; i++) p.uv.setY(i, 1 - p.uv.getY(i)); }
  return (TUMBUHAN = { trembesi, mahoni, semak, kelapa, rumput });
}

export function bangunDunia(L, time, aset, jalan) {
  const group = new THREE.Group(), R = acakBenih(L.def.benih * 991), bt = bidangTinggi(L, L.def.theme, jalan.jembatan), T = bt.T, kota = L.def.theme === 'urban_wet';
  const mTanah = bahanTanah(aset, time, T.sawah, kota ? 1 : 0);
  // Petak dalam, 8 m per kisi, dibagi agar bisa dibuang di luar pandangan
  const sel = 256, nx = Math.ceil((bt.x1 - bt.x0) / sel), nz = Math.ceil((bt.z1 - bt.z0) / sel);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = bt.x0 + i * sel, z = bt.z0 + j * sel; const o = new THREE.Mesh(petak(bt, x, z, x + sel, z + sel, 36, 36, bt.tinggi), mTanah); o.receiveShadow = true; group.add(o); }
  // Dataran luar dan perbukitan rendah
  const X1 = bt.x0 + nx * sel, Z1 = bt.z0 + nz * sel, cx = (bt.x0 + X1) / 2, cz = (bt.z0 + Z1) / 2;
  const luar = (x, z) => { const d = Math.max(bt.x0 - x, x - X1, bt.z0 - z, z - Z1); if (d < -40) return -30; const e = Math.max(0, d); return bt.tinggi(Math.max(bt.x0, Math.min(X1, x)), Math.max(bt.z0, Math.min(Z1, z))) * (1 - sm(0, 400, e)) - 0.6 - sm(-40, 0, -d) * 0 + (fbm(x * 0.0011 + 5, z * 0.0011, 4) - 0.42) * (kota ? 14 : 130) * sm(150, 1900, e) - 3 * sm(0, 300, e); };
  const oL = new THREE.Mesh(petak(bt, cx - 5200, cz - 5200, cx + 5200, cz + 5200, 170, 170, luar, true), mTanah); group.add(oL);
  // Gunung api
  const gn = kota ? [[-4200, -5200, 1500, 3600, 3]] : L.def.theme === 'mountain' ? [[1900, -3600, 1750, 3500, 1], [-2900, -2700, 1250, 2700, 5], [4300, 700, 900, 2500, 9]] : [[2300, -4600, 1700, 3700, 2], [4500, -2500, 1250, 3000, 6], [-3900, -3900, 1150, 2900, 4], [3300, 3600, 900, 2600, 8]];
  for (const g of gn) { const o = new THREE.Mesh(gunung(...g), mTanah); group.add(o); }

  // Air: danau dan sungai, memantulkan langit yang sama
  if (L.def.danau || jalan.jembatan) {
    const m = new THREE.MeshStandardMaterial({ color: kota ? 0x0b1210 : 0x14201a, roughness: 0.09, metalness: 0 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uWaktu = uWaktu; sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vWp; uniform float uWaktu;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `vec2 q = vWp.xz; float t = uWaktu; vec2 r = vec2(0.0); r += cos(dot(q, vec2(0.9, 0.5)) * 1.7 + t * 1.5) * vec2(0.9, 0.5) * 0.020; r += cos(dot(q, vec2(-0.4, 1.0)) * 2.9 + t * 2.1) * vec2(-0.4, 1.0) * 0.014; r += cos(dot(q, vec2(0.2, -0.9)) * 0.45 + t * 0.7) * vec2(0.2, -0.9) * 0.016; r *= exp(-length(vKabut) * 0.004);
        normal = normalize((viewMatrix * vec4(normalize(vec3(r.x, 1.0, r.y)), 0.0)).xyz);`); };
    const o = new THREE.Mesh(new THREE.PlaneGeometry(X1 - bt.x0, Z1 - bt.z0).rotateX(-Math.PI / 2), m); o.position.set(cx, AIR, cz); o.receiveShadow = true; group.add(o);
  }

  // ---------- Penyebaran ----------
  const D = new THREE.Object3D(), petakIsi = [], warna = new THREE.Color();
  function sebar(bagian, daftar, { bayang = true, jauh = 1e9, selUkur = 230, warnai = null } = {}) {
    const per = new Map(); for (const d of daftar) { const k = Math.floor(d.x / selUkur) + ',' + Math.floor(d.z / selUkur); if (!per.has(k)) per.set(k, []); per.get(k).push(d); }
    for (const isi of per.values()) for (const [geo, mat] of bagian) {
      const im = new THREE.InstancedMesh(geo, mat, isi.length);
      isi.forEach((d, i) => { D.position.set(d.x, d.y, d.z); D.rotation.set(d.mx || 0, d.putar || 0, d.mz || 0); D.scale.set(d.k || 1, (d.k || 1) * (d.ky || 1), d.k || 1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); if (warnai) im.setColorAt(i, warnai(d, warna)); });
      im.castShadow = bayang; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); if (jauh < 1e8) petakIsi.push({ im, c: im.boundingSphere.center, r: im.boundingSphere.radius, jauh });
    }
  }
  const tb = siapkanTumbuhan(), pakai = []; // [x,z,r] yang sudah ditempati bangunan
  const bebas = (x, z, r) => pakai.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 > (p[2] + r) ** 2), diAtas = (s, r) => jalan.lintasAtas.some((q) => Math.abs(((s - q + L.length * 1.5) % L.length) - L.length / 2) < r), q = V(0, 0, 0);
  const hijau = (d, c) => { const a = d.w ?? 0.5; return c.setRGB(0.62 + a * 0.55, 0.74 + a * 0.30, 0.55 + a * 0.25); };

  // Bangunan
  const uB = { value: time.isNight ? 1.9 : time.pjuOn ? 0.5 : 0 }, mO = bahanSifat('opakDunia', { nyala: { value: 0 } }), mK = bahanSifat('kacaDunia', { jendela: true, nyala: { value: 0 } });
  mK.userData.nyala.value = uB.value; mO.userData.nyala.value = uB.value * 2.5; const bg = {};
  const taruh = (nama, s, lat, putar, r, k = 1) => { L.titik(s, lat, 0, q); if (bt.jarak(q.x, q.z) < r * 0.8 || bt.basah(q.x, q.z) > 0.02 || !bebas(q.x, q.z, r) || diAtas(s, 40)) return false; let y = 1e9; for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) y = Math.min(y, bt.tinggi(q.x + a * r * 0.55, q.z + b * r * 0.55)); (bg[nama] ||= []).push({ x: q.x, y: y + 0.12, z: q.z, putar: L.sampleTrack(s).yaw + putar, k }); pakai.push([q.x, q.z, r]); return true; };
  const kiri = -Math.PI / 2, kanan = Math.PI / 2;
  if (!kota) {
    // Rest area di sisi kiri
    const sr = L.length * 0.68; taruh('spbu', sr, -46, kiri, 24); taruh('minimarket', sr + 48, -42, kiri, 14); taruh('masjid', sr + 88, -56, kiri, 22);
    // Kampung bergerombol
    for (let i = 0; i < 15; i++) { const s = R() * L.length, sisi = R() < 0.6 ? -1 : 1, d = 58 + R() * 90, n = 5 + (R() * 6 | 0); for (let k = 0; k < n; k++) taruh(['rumah_kampung', 'rumah_kampung', 'rumah_tipe36', 'rumah_joglo'][R() * 4 | 0], s + (R() - 0.5) * 120, sisi < 0 ? -8 - d - R() * 60 : 24 + d + R() * 60, (R() * 4 | 0) * Math.PI / 2 + (R() - 0.5) * 0.3, 11); if (i % 5 === 1) taruh('masjid', s, sisi < 0 ? -d - 80 : d + 100, kiri, 22); }
    for (let i = 0; i < 26; i++) { const s = R() * L.length, d = 45 + R() * 130; taruh('gubuk', s, R() < 0.6 ? -8 - d : 24 + d, R() * 6, 4); }
    for (const f of [0.12, 0.34, 0.9]) taruh('gudang', f * L.length, -62, kiri, 24);
  } else {
    const M = ['menara_kaca', 'menara_setback', 'gedung_kantor', 'apartemen', 'hotel', 'gedung_kantor', 'ruko', 'ruko', 'gudang'];
    for (let i = 0; i < 230; i++) { const s = R() * L.length, n = M[R() * M.length | 0], tinggi = /menara|apart|hotel/.test(n), d = (tinggi ? 85 : 46) + R() * R() * 300; taruh(n, s, R() < 0.5 ? -8 - d : 24 + d, (R() * 4 | 0) * Math.PI / 2, tinggi ? 27 : 23); }
  }
  for (const f of kota ? [0.05, 0.2, 0.33, 0.47, 0.6, 0.8, 0.93] : [0.055, 0.21, 0.36, 0.57, 0.77, 0.93]) taruh('papan_iklan', f * L.length, -17.5, 0.28, 3, 1.15);
  for (const [n, d] of Object.entries(bg)) { const a = aset.dunia[n]; if (!a) continue; const b = []; if (a.opak) b.push([a.opak, mO]); if (a.kaca) b.push([a.kaca, mK]); sebar(b, d, { jauh: kota ? 1500 : 1300, selUkur: 300 }); }

  // Pohon: deret tepi tol, lalu gerombolan makin jauh
  const ph = { trembesi: [], mahoni: [], kelapa: [], semak: [], pisang: [] }, tp = T.pohon;
  const tanam = (jenis, x, z, k) => { const dc = bt.jarak(x, z); if (dc < (jenis === 'semak' ? 2.2 : jenis === 'trembesi' ? 9 : 5.5) || bt.basah(x, z) > 0.12 || !bebas(x, z, jenis === 'semak' ? 1 : 4)) return; ph[jenis].push({ x, y: bt.tinggi(x, z) - 0.15, z, putar: R() * 6.283, k, ky: 0.88 + R() * 0.3, mx: (R() - 0.5) * 0.08, mz: (R() - 0.5) * 0.08, w: R() }); };
  for (let s = 0; s < L.length; s += 9.5) for (const sisi of [-1, 1]) {
    const g = fbm(s * 0.006 + sisi * 40, L.def.benih, 3); if (diAtas(s, 16)) continue;
    if (g > 0.40 && R() < 0.85 * tp) { L.titik(s + R() * 6, sisi < 0 ? -17 - R() * 7 : 33 + R() * 7, 0, q); tanam(g > 0.56 ? 'trembesi' : g > 0.47 ? 'mahoni' : 'kelapa', q.x, q.z, 0.8 + R() * 0.5); }
    if (R() < 0.55) { L.titik(s + R() * 9, sisi < 0 ? -11.8 - R() * 9 : 27.8 + R() * 9, 0, q); tanam('semak', q.x, q.z, 0.7 + R() * 0.9); }
  }
  const lb = X1 - bt.x0, lz = Z1 - bt.z0;
  for (let i = 0; i < 9000 * tp; i++) { const x = bt.x0 + R() * lb, z = bt.z0 + R() * lz, dc = bt.jarak(x, z), hutan = fbm(x * 0.007 + 60, z * 0.007 + 9, 4); if (dc < 26) continue; if (hutan > (T.bukit > 20 ? 0.45 : 0.53)) tanam(R() < 0.45 ? 'trembesi' : R() < 0.75 ? 'mahoni' : 'kelapa', x, z, 0.75 + R() * 0.7); else if (R() < 0.07) tanam(R() < 0.6 ? 'kelapa' : 'semak', x, z, 0.8 + R() * 0.5); }
  for (const p of pakai) if (!kota && p[2] < 30) for (let k = 0; k < 5; k++) { const a = R() * 6.283, d = p[2] + 4.5 + R() * 7; tanam(['mahoni', 'kelapa', 'pisang', 'semak', 'trembesi'][k], p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, 0.8 + R() * 0.35); }
  for (const j of ['trembesi', 'mahoni', 'kelapa', 'semak']) sebar(tb[j], ph[j], { jauh: j === 'semak' ? 330 : 1100, warnai: hijau });
  if (aset.dunia.pisang?.opak) sebar([[aset.dunia.pisang.opak, mO]], ph.pisang, { jauh: 450 });
  // Rumput tepi jalan: memberi rasa laju di tepi pandangan
  const rp = []; for (let s = 0; s < L.length; s += 0.62) for (const sisi of [-1, 1]) { if (R() > (kota ? 0.35 : 0.85)) continue; const d = R() * R() * 8; L.titik(s, sisi < 0 ? -10.0 - d : 26.2 + d, 0, q); if (bt.basah(q.x, q.z) > 0.3) continue; rp.push({ x: q.x, y: Math.max(bt.tinggi(q.x, q.z), d < 0.9 ? L.titik(s, sisi < 0 ? -10 : 26.2, -1.55).y : -99), z: q.z, putar: R() * 6.283, k: 0.7 + R() * 0.8, w: R() }); }
  sebar(tb.rumput, rp, { bayang: false, jauh: 170, selUkur: 90, warnai: hijau });
  // Tiang listrik desa beserta kabel lendut
  if (!kota && aset.dunia.tiang_listrik) { const d = []; for (let s = L.length * 0.02; s < L.length * 0.4; s += 46) { L.titik(s, -35, 0, q); if (bt.basah(q.x, q.z) > 0.05 || bt.jarak(q.x, q.z) < 12 || diAtas(s, 30)) continue; d.push({ x: q.x, y: bt.tinggi(q.x, q.z) - 0.1, z: q.z, putar: L.sampleTrack(s).yaw, s }); } sebar([[aset.dunia.tiang_listrik.opak, mO]], d, { jauh: 600 });
    const P = []; for (let i = 1; i < d.length; i++) { if (d[i].s - d[i - 1].s > 60) continue; for (const o of [-0.8, 0, 0.8]) for (let k = 0; k < 8; k++) for (const u of [k / 8, (k + 1) / 8]) P.push(d[i - 1].x + (d[i].x - d[i - 1].x) * u + o, d[i - 1].y + (d[i].y - d[i - 1].y) * u + 10.2 - 4 * 0.9 * u * (1 - u), d[i - 1].z + (d[i].z - d[i - 1].z) * u); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x15171a }))); }

  return {
    group, tinggi: bt.tinggi, jarak: bt.jarak,
    update(dt, kam) { uWaktu.value += dt; for (const p of petakIsi) { const d = Math.hypot(p.c.x - kam.position.x, p.c.z - kam.position.z) - p.r; p.im.visible = d < p.jauh; } },
  };
}
