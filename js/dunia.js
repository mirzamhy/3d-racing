import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLSL_LANGIT } from './cahaya.js';
import { bahanSifat } from './aset.js';
import { kanvas } from './jalan.js';
import { bangunKota } from './kota.js';

/** Medan, air, gunung, vegetasi, dan bangunan di sekitar tol. */

function acakBenih(b) { let s = b >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hh(i, j) * (1 - a) + hh(i + 1, j) * a) * (1 - b) + (hh(i, j + 1) * (1 - a) + hh(i + 1, j + 1) * a) * b; };
const fbm = (x, y, n = 5) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * ns(x, y); const t = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = t; a *= 0.5; } return s; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const uWaktu = { value: 0 };
function bahanTanah(aset) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tR: { value: aset.tekstur.rumput_d }, tT: { value: aset.tekstur.tanah_d } });
    sh.vertexShader = 'attribute vec4 aMedan; varying vec4 vMd; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMd = aMedan; vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vMd; varying vec3 vWp; uniform sampler2D tR, tT; float gKasar; float gRata;
      float a21(vec2 p){ p = mod(p, 509.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
      float ngf(vec2 p){ return ng(p) * 0.5 + ng(p * 2.13 + 7.0) * 0.3 + ng(p * 4.7 + 3.0) * 0.2; }`)
      .replace('#include <map_fragment>', `
        vec2 w = vWp.xz; float m1 = ngf(w * 0.011), m2 = ngf(w * 0.07 + 20.0);
        float gR = dot(texture2D(tR, w / 7.0).rgb, vec3(0.33)), gR2 = dot(texture2D(tR, w / 41.0).rgb, vec3(0.33)); float gT = dot(texture2D(tT, w / 6.0).rgb, vec3(0.33));
        vec3 rumput = mix(vec3(0.046, 0.088, 0.020), vec3(0.098, 0.122, 0.034), clamp(m1 * 0.9 + m2 * 0.5 - 0.28, 0.0, 1.0)) * (0.45 + 2.6 * mix(gR, gR2, 0.4));
        vec3 tanah = vec3(0.19, 0.125, 0.072) * (0.5 + 1.7 * gT);
        vec3 c = mix(rumput, tanah, smoothstep(0.70, 0.86, m2 * 0.7 + m1 * 0.45) * 0.8); gKasar = 0.96; gRata = 0.0;
        // bahu tanah -> kerikil -> rumput kering tepat di sisi beton (transisi berlapis gaya FH6)
        float bahu = smoothstep(3.8, 0.8, vMd.x + m2 * 2.0);
        c = mix(c, mix(vec3(0.145, 0.125, 0.095), tanah * 0.92, smoothstep(0.3, 0.8, m2)), bahu * 0.78);
        // kampung: tanah padat, semen, dan halaman kecil di antara rumah
        float kp = smoothstep(0.10, 0.55, vMd.z) * smoothstep(5.0, 12.0, vMd.x); c = mix(c, mix(vec3(0.098, 0.092, 0.084), vec3(0.052, 0.076, 0.026), smoothstep(0.44, 0.60, m2)) * (0.62 + gT), kp * 0.92);
        // pusat kota Surabaya (kepadatan tinggi vMd.z > 0.65): pelataran paving blok bersih & taman rumput kota terawat!
        float kotaPadat = smoothstep(0.65, 0.80, vMd.z) * smoothstep(0.0, 4.0, vMd.x);
        if (kotaPadat > 0.01) {
          vec2 pv = fract(w * 0.95);
          float nat = smoothstep(0.055, 0.0, min(min(pv.x, 1.0 - pv.x), min(pv.y, 1.0 - pv.y)));
          float vp = 0.90 + 0.16 * a21(floor(w * 0.95));
          vec3 paving = vec3(0.185, 0.186, 0.184) * vp * (0.86 + 0.22 * gT) * (1.0 - 0.14 * nat);
          vec3 tamanKota = mix(vec3(0.055, 0.108, 0.028), vec3(0.092, 0.132, 0.038), m2) * (0.82 + 0.34 * gR);
          c = mix(c, mix(paving, tamanKota, smoothstep(0.56, 0.74, m1) * 0.58), kotaPadat * 0.94);
          gKasar = mix(gKasar, 0.82, kotaPadat);
        }
        // hamparan kota di luar jangkauan bangunan: petak atap dan tajuk, melebur jadi rata di kejauhan
        if (vMd.y < 0.5 && vMd.x > 200.0) { vec2 pk = w / vec2(9.0, 11.0); float ak = a21(floor(pk)), hl = exp(-length(vKabut) * 0.0011); vec3 at = ak < 0.34 ? vec3(0.17, 0.085, 0.052) : ak < 0.52 ? vec3(0.20, 0.195, 0.18) : vec3(0.050, 0.080, 0.026); c = mix(c, mix(vec3(0.115, 0.100, 0.068), at, hl), smoothstep(200.0, 255.0, vMd.x) * clamp(vMd.z * 2.6, 0.0, 1.0)); }
        float sr = smoothstep(9.0, 16.0, vMd.x + m2 * 6.0) * smoothstep(0.35, 0.65, vMd.w) * step(vMd.y, 0.5);
        if (sr > 0.01) {
          float pt = floor(ng(w * 0.0032) * 5.0) * 0.35; float cs = cos(pt), sn = sin(pt); vec2 p = mat2(cs, sn, -sn, cs) * w + (ng(w * 0.02) - 0.5) * 9.0;
          float br = floor(p.y / 17.0); p.x += a21(vec2(br, 4.0)) * 40.0; float pj = 26.0 + 22.0 * a21(vec2(br, 9.0)); vec2 id = vec2(floor(p.x / pj), br); vec2 f = vec2(fract(p.x / pj) * pj, fract(p.y / 17.0) * 17.0);
          float ga = min(min(f.x, pj - f.x), min(f.y, 17.0 - f.y)); float jr0 = length(vKabut); float gl = smoothstep(0.75 + jr0 * 0.0015, 0.35, ga);
          float j = a21(id + 0.5); float jj = a21(id * 1.7 + 3.0); float brs = 0.86 + 0.14 * sin(p.y * 22.0 * 0.95) * exp(-jr0 * 0.02);
          vec3 muda = vec3(0.125, 0.205, 0.032), tua = vec3(0.062, 0.112, 0.022), kuning = vec3(0.365, 0.260, 0.058), air = vec3(0.052, 0.078, 0.092);
          vec3 s = j < 0.36 ? muda : j < 0.62 ? tua : j < 0.80 ? kuning : air; s *= (0.72 + 0.5 * jj) * brs * (0.75 + 0.5 * m2);
          float ark = step(0.80, j); s = mix(s, mix(muda * 0.7, vec3(0.24, 0.34, 0.48), 0.32), ark * step(0.72, fract(p.x * 1.4)) * step(0.6, fract(p.y * 1.4)) * exp(-jr0 * 0.02) * 0.8);
          s = mix(s, rumput * 0.8, gl); c = mix(c, s, sr); gKasar = mix(gKasar, mix(0.94, mix(0.055, 0.94, gl), ark), sr); gRata = sr * ark * (1.0 - gl);
        }
        if (vMd.y > 0.5) { // lereng gunung: hutan di bawah, batu di atas
          float hg = vMd.x; vec3 hutan = vec3(0.028, 0.046, 0.018) * (0.7 + 0.7 * ngf(w * 0.006)); vec3 batu = vec3(0.11, 0.095, 0.082) * (0.7 + 0.6 * ngf(w * 0.004)); c = mix(hutan, batu, smoothstep(0.52, 0.86, hg + (ngf(w * 0.003) - 0.5) * 0.35)); }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gKasar;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, gRata));');
  };
  m.customProgramCacheKey = () => 'tanah_sby_v2';
  return m;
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
    P.push(cx + ca * r * R, h, cz + sa * r * R); M.push(h / H, 1, 0, 0);
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMedan', new THREE.Float32BufferAttribute(M, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// ---------- Tumbuhan ----------
let TUMBUHAN = null;
function teksturDaun(gambar, w = 512, h = 512) { const t = kanvas(w, h, gambar); t.userData.awet = true; t.generateMipmaps = true; t.anisotropy = 4; return t; }
function bahanDaun(map, goyang, tembus) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72, metalness: 0, envMapIntensity: 0.75 }); m.userData.awet = true;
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

function tajuk(R, gumpal, perGumpal, ukuran, warna = [1, 1, 0.92]) { // gumpal: [x,y,z,rx,ry] dengan AO dalam kanopi kuat
  const G = kosong(), pusat = new THREE.Vector3(); let yb = Infinity, ya = -Infinity; gumpal.forEach((g) => { pusat.add(new THREE.Vector3(g[0], g[1], g[2])); yb = Math.min(yb, g[1] - g[4]); ya = Math.max(ya, g[1] + g[4]); }); pusat.multiplyScalar(1 / gumpal.length); pusat.y -= (ya - yb) * 0.25;
  for (const g of gumpal) for (let i = 0; i < perGumpal; i++) {
    const a = R() * 6.283, y = R() * 1.75 - 0.72, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), k = 0.56 + R() * 0.46, p = new THREE.Vector3(g[0] + d.x * g[3] * k, g[1] + d.y * g[4] * k, g[2] + d.z * g[3] * k);
    const n = p.clone().sub(pusat).normalize().addScaledVector(d, 0.85).add(new THREE.Vector3(0, 0.28, 0)).normalize(), h = Math.max(0, Math.min(1, (p.y - yb) / Math.max(0.1, ya - yb))), ao = 0.30 + 0.70 * Math.pow(k, 1.2) * (0.48 + 0.52 * h), t = ao * (0.86 + 0.28 * R()); G.sudut = R() * 6.283;
    kartu(p, ukuran * (0.78 + R() * 0.48), n, d.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5)).normalize(), [t * warna[0], t * warna[1], t * warna[2]], G);
  }
  return jadiGeo(G);
}
function tabung(titik, r0, r1, seg = 7, n = 5) { const c = new THREE.CatmullRomCurve3(titik), g = new THREE.TubeGeometry(c, n, 1, seg), p = g.attributes.position; for (let j = 0; j <= n; j++) { const q = c.getPointAt(j / n), r = r0 + (r1 - r0) * Math.pow(j / n, 0.8); for (let i = 0; i <= seg; i++) { const k = j * (seg + 1) + i; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.computeVertexNormals(); return g; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function siapkanTumbuhan() {
  if (TUMBUHAN) return TUMBUHAN; const R = acakBenih(77);
  // Tekstur ranting berdaun lebih organik dengan ruang negatif (tidak bulat padat seperti brokoli)
  const tDaun = teksturDaun((c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * 6.283 + (R() - 0.5) * 0.4, cx = w * 0.5 + Math.cos(ang) * w * 0.20, cy = h * 0.5 + Math.sin(ang) * h * 0.20;
      c.strokeStyle = 'rgba(56,44,32,0.72)'; c.lineWidth = 5; c.beginPath(); c.moveTo(w * 0.5, h * 0.5); c.lineTo(cx, cy); c.stroke();
      for (let i = 0; i < 48; i++) {
        const a = R() * 6.283, r = Math.pow(R(), 0.72) * w * 0.25, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, u = 13 + R() * 19, g = 74 + R() * 58;
        c.save(); c.translate(x, y); c.rotate(a + (R() - 0.5) * 1.9); c.fillStyle = `rgb(${g * 0.70 | 0},${g * 0.90 | 0},${g * 0.34 | 0})`;
        c.beginPath(); c.moveTo(-u, 0); c.quadraticCurveTo(0, -u * 0.48, u, 0); c.quadraticCurveTo(0, u * 0.48, -u, 0); c.fill();
        c.strokeStyle = 'rgba(185,198,120,0.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-u, 0); c.lineTo(u, 0); c.stroke(); c.restore();
      }
    }
  });
  // Tekstur kelopak bunga putih netral (diwarnai merah muda / kuning lewat instanceColor untuk tabebuya & bougenville!)
  const tBunga = teksturDaun((c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 210; i++) {
      const a = R() * 6.283, r = Math.pow(R(), 0.65) * w * 0.44, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r, u = 13 + R() * 18, v = 185 + R() * 65;
      c.save(); c.translate(x, y); c.rotate(a + (R() - 0.5) * 1.6); c.fillStyle = `rgb(${v | 0},${(v * 0.96) | 0},${(v * 0.95) | 0})`;
      c.beginPath(); c.moveTo(-u, 0); c.quadraticCurveTo(0, -u * 0.62, u, 0); c.quadraticCurveTo(0, u * 0.62, -u, 0); c.fill(); c.restore();
    }
  });
  const tBark = teksturDaun((c, w, h) => {
    c.fillStyle = '#473a2f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) { const x = R() * w, lw = 2 + R() * 7, s = 38 + R() * 44; c.fillStyle = `rgb(${s * 1.15 | 0},${s * 0.94 | 0},${s * 0.72 | 0})`; c.fillRect(x, 0, lw, h); }
  }, 256, 256); tBark.wrapS = tBark.wrapT = THREE.RepeatWrapping; tBark.repeat.set(2, 4);
  const tKelapaBark = teksturDaun((c, w, h) => {
    c.fillStyle = '#73634e'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) { c.fillStyle = 'rgba(42,34,26,0.45)'; c.fillRect(0, y, w, 5); c.fillStyle = 'rgba(155,140,115,0.25)'; c.fillRect(0, y + 6, w, 3); }
  }, 256, 256); tKelapaBark.wrapS = tKelapaBark.wrapT = THREE.RepeatWrapping; tKelapaBark.repeat.set(1, 6);
  const tPelepah = teksturDaun((c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 74; i++) { const x = 8 + i / 74 * (w - 20), l = h * 0.47 * Math.sin(Math.min(1, 0.25 + i / 74 * 1.5) * Math.PI * 0.5) * (i > 60 ? 1 - (i - 60) / 20 : 1); for (const s of [-1, 1]) { const g = 86 + R() * 40; c.strokeStyle = `rgb(${g * 0.72 | 0},${g * 0.88 | 0},${g * 0.34 | 0})`; c.lineWidth = 8; c.beginPath(); c.moveTo(x, h / 2); c.quadraticCurveTo(x + 16, h / 2 + s * l * 0.5, x + 30 + R() * 10, h / 2 + s * l * (0.88 + R() * 0.12)); c.stroke(); } } c.strokeStyle = '#8d9148'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w - 12, h / 2); c.stroke(); }, 1024, 256);
  const tRumput = teksturDaun((c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 120; i++) { const x = w * (0.08 + R() * 0.84), t = h * (0.35 + R() * 0.6), b = (R() - 0.5) * 90, g = 84 + R() * 54; c.strokeStyle = `rgb(${g * (0.84 + R() * 0.28) | 0},${g * 0.90 | 0},${g * 0.36 | 0})`; c.lineWidth = 2 + R() * 3; c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x, h - t * 0.6, x + b, h - t); c.stroke(); } }, 256, 256);
  const tDaunLebar = teksturDaun((c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      const a = -1.2 + i * 0.27, len = h * (0.48 + R() * 0.36), wid = 24 + R() * 18, g = 74 + R() * 52;
      c.save(); c.translate(w * 0.5, h * 0.96); c.rotate(a); c.fillStyle = `rgb(${g * 0.68 | 0},${g * 0.94 | 0},${g * 0.32 | 0})`;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-wid, -len * 0.55, 0, -len); c.quadraticCurveTo(wid, -len * 0.55, 0, 0); c.fill(); c.restore();
    }
  }, 256, 256);
  const mBatang = new THREE.MeshStandardMaterial({ map: tBark, roughness: 0.96 }), mKelapa = new THREE.MeshStandardMaterial({ map: tKelapaBark, roughness: 0.95 }); mBatang.userData.awet = mKelapa.userData.awet = true;
  const mDaun = bahanDaun(tDaun, 0.006, 0.34), mBunga = bahanDaun(tBunga, 0.008, 0.36), mPelepah = bahanDaun(tPelepah, 0.006, 0.40), mRumput = bahanDaun(tRumput, 0.10, 0.30), mLebar = bahanDaun(tDaunLebar, 0.04, 0.35);
  const batang = (...g) => { const x = mergeGeometries(g); x.userData.awet = true; return x; };
  // Trembesi: payung lebar. Mahoni: tegak. Tabebuya: bunga ikonik Surabaya. Semak kota: median & taman. Tropis: daun lebar.
  const trembesi = [[batang(tabung([V(0, -1, 0), V(0.1, 2, 0), V(0, 4.2, 0.1)], 0.42, 0.30), tabung([V(0, 3.8, 0), V(1.6, 6, 0.6), V(3.6, 7.6, 1)], 0.24, 0.08, 5), tabung([V(0, 3.8, 0), V(-1.8, 6, -0.4), V(-3.7, 7.7, -1)], 0.24, 0.08, 5), tabung([V(0, 4, 0), V(0.2, 6.2, -1.5), V(0.8, 7.9, -3.2)], 0.2, 0.07, 5), tabung([V(0, 4, 0), V(-0.4, 6.2, 1.5), V(-0.8, 7.9, 3.1)], 0.2, 0.07, 5)), mBatang], [tajuk(R, [[3.4, 8.2, 0.8, 2.7, 1.5], [-3.4, 8.3, -0.9, 2.8, 1.5], [0.8, 8.6, -3.2, 2.6, 1.4], [-0.8, 8.5, 3.1, 2.6, 1.4], [0, 9.5, 0, 3.2, 1.5]], 30, 1.25), mDaun]];
  const mahoni = [[batang(tabung([V(0, -1, 0), V(0.05, 3, 0), V(0, 6.8, 0)], 0.26, 0.12), tabung([V(0, 3.4, 0), V(0.9, 4.8, 0.3), V(1.5, 6, 0.6)], 0.10, 0.04, 5), tabung([V(0, 3.9, 0), V(-0.8, 5.2, -0.4), V(-1.4, 6.5, -0.7)], 0.10, 0.04, 5)), mBatang], [tajuk(R, [[0, 5.6, 0, 2.1, 1.7], [0.5, 7.5, 0.3, 1.9, 1.6], [-0.4, 9.2, -0.2, 1.3, 1.3]], 30, 1.02), mDaun]];
  const tabebuya = [[batang(tabung([V(0, -1, 0), V(-0.1, 2.2, 0.05), V(0.05, 4.6, 0)], 0.24, 0.15), tabung([V(0, 4.2, 0), V(1.5, 6.0, 0.4), V(2.7, 7.1, 0.9)], 0.14, 0.05, 5), tabung([V(0, 4.2, 0), V(-1.4, 5.9, -0.5), V(-2.8, 6.9, -1.0)], 0.14, 0.05, 5), tabung([V(0, 4.4, 0), V(0.2, 6.2, -1.3), V(0.4, 7.3, -2.5)], 0.12, 0.04, 5)), mBatang], [tajuk(R, [[2.5, 7.2, 0.8, 2.1, 1.2], [-2.5, 7.1, -0.8, 2.2, 1.2], [0.4, 7.4, -2.2, 2.0, 1.1], [0, 8.2, 0.2, 2.5, 1.3]], 24, 1.12, [1, 1, 1]), mBunga]];
  const semak = [[tajuk(R, [[0, 0.55, 0, 1.0, 0.7], [0.9, 0.4, 0.4, 0.7, 0.5], [-0.8, 0.45, -0.3, 0.75, 0.55]], 12, 0.62), mDaun]];
  const semakKota = [[tajuk(R, [[0, 0.50, 0, 0.72, 0.52], [0.55, 0.42, 0.15, 0.55, 0.44], [-0.55, 0.42, -0.15, 0.55, 0.44]], 10, 0.54, [1, 1, 1]), mBunga]];
  const kelapa = (() => {
    const tr = [V(0, -1, 0), V(0.35, 3, 0.1), V(0.9, 7, 0.2), V(1.7, 10.6, 0.3)], G = kosong(), puncak = V(1.7, 10.6, 0.3);
    for (let i = 0; i < 17; i++) { const a = i * 2.39996, naik = 0.95 - i * 0.092, pj = 4.0 + R() * 0.7, ar = V(Math.cos(a), 0, Math.sin(a)), ss = V(-ar.z, 0, ar.x), n = 6, b = G.P.length / 3; let p = puncak.clone(), th = naik; const t0 = 0.75 + R() * 0.35;
      for (let k = 0; k <= n; k++) { const d = ar.clone().multiplyScalar(Math.cos(th)).add(V(0, Math.sin(th), 0)), nr = ar.clone().multiplyScalar(-Math.sin(th)).add(V(0, Math.cos(th), 0)); for (const s of [-1, 1]) { const q = p.clone().addScaledVector(ss, s * 0.95).addScaledVector(nr, -0.22); G.P.push(q.x, q.y, q.z); const nn = nr.clone().addScaledVector(ss, s * 0.35).normalize(); G.N.push(nn.x, Math.abs(nn.y), nn.z); G.U.push(k / n, s * 0.5 + 0.5); const t = t0 * (0.8 + 0.2 * k / n) * (i > 13 ? 0.75 : 1); G.C.push(t * (i > 14 ? 1.35 : 1), t, t * 0.9); } p.addScaledVector(d, pj / n); th -= 0.12 + k * 0.045; }
      for (let k = 0; k < n; k++) { const q = b + k * 2; G.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const buah = Array.from({ length: 6 }, (_, i) => new THREE.IcosahedronGeometry(0.17, 1).translate(1.7 + Math.cos(i) * 0.3, 10.35, 0.3 + Math.sin(i) * 0.3)); const x = tabung(tr, 0.19, 0.11, 7, 8), nk = (g) => { const h = g.index ? g.toNonIndexed() : g; return h; };
    return [[batang(nk(x), ...buah.map(nk)), mKelapa], [jadiGeo(G), mPelepah]];
  })();
  const kartuTegak = (t, l) => { const G = kosong(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + 0.3; G.sudut = 0; kartu(V(0, t, 0), l, V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)), [0.92, 0.92, 0.86], G); } const g = jadiGeo(G), p = g.attributes, y = p.position; let atas = 0; for (let i = 0; i < y.count; i++) atas += (p.uv.getY(i) - 0.5) * (y.getY(i) - t); if (atas < 0) for (let i = 0; i < y.count; i++) p.uv.setY(i, 1 - p.uv.getY(i)); return g; };
  const rumput = [[kartuTegak(0.42, 0.46), mRumput]];
  const tropis = [[kartuTegak(0.95, 1.02), mLebar]];
  // Versi jauh: gumpal yang sama dengan lembar lebih sedikit dan lebih besar
  const jauh = {
    trembesi: [trembesi[0], [tajuk(R, [[3.4, 8.2, 0.8, 2.4, 1.3], [-3.4, 8.3, -0.9, 2.5, 1.3], [0.8, 8.6, -3.2, 2.3, 1.2], [-0.8, 8.5, 3.1, 2.3, 1.2], [0, 9.5, 0, 2.8, 1.3]], 6, 2.3), mDaun]],
    mahoni: [mahoni[0], [tajuk(R, [[0, 5.6, 0, 1.8, 1.5], [0.5, 7.5, 0.3, 1.6, 1.4], [-0.4, 9.2, -0.2, 1.1, 1.1]], 7, 1.8), mDaun]],
    tabebuya: [tabebuya[0], [tajuk(R, [[2.5, 7.2, 0.8, 2.0, 1.1], [-2.5, 7.1, -0.8, 2.0, 1.1], [0, 8.0, 0, 2.4, 1.2]], 6, 2.0, [1, 1, 1]), mBunga]],
    kelapa,
  };
  return (TUMBUHAN = { trembesi, mahoni, tabebuya, semak, semakKota, kelapa, rumput, tropis, jauh });
}

const buka64 = (t, J) => { const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new J(a.buffer); };

/** Medan dari berkas peta. Mengembalikan geometri tiap ubin dan pembaca tinggi. */
function bacaMedan(md) {
  const H = buka64(md.h, Int16Array), K = buka64(md.k, Uint8Array), ubin = new Map(), geo = new Map(); let p = 0;
  for (const [i, j, n] of md.ubin) {
    const jml = (n + 1) ** 2, u = { n, h: H.subarray(p, p + jml), x: md.x0 + i * 256, z: md.z0 + j * 256 }; ubin.set(i + ',' + j, u);
    const P = new Float32Array(jml * 3), N = new Float32Array(jml * 3), M = new Float32Array(jml * 4), I = [], e = 256 / n, at = (a, b) => u.h[Math.max(0, Math.min(n, b)) * (n + 1) + Math.max(0, Math.min(n, a))] / 20;
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const k = b * (n + 1) + a; P[k * 3] = u.x + a * e; P[k * 3 + 1] = u.h[k] / 20; P[k * 3 + 2] = u.z + b * e; const dx = (at(a - 1, b) - at(a + 1, b)) / (a === 0 || a === n ? 1 : 2), dz = (at(a, b - 1) - at(a, b + 1)) / (b === 0 || b === n ? 1 : 2), l = Math.hypot(dx, e, dz); N[k * 3] = dx / l; N[k * 3 + 1] = e / l; N[k * 3 + 2] = dz / l;
      const c = K[(p + k) * 3 + 2] / 60; M[k * 4] = K[(p + k) * 3]; M[k * 4 + 2] = K[(p + k) * 3 + 1] / 255; M[k * 4 + 3] = c > 1.5 && c < 2.5 ? 1 : 0; if (a < n && b < n) { const q = k + n + 1; I.push(k, q, k + 1, q, q + 1, k + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aMedan', new THREE.BufferAttribute(M, 4)); g.setIndex(I); const kg = Math.floor(i / 3) + ',' + Math.floor(j / 3); if (!geo.has(kg)) geo.set(kg, []); geo.get(kg).push(g); p += jml;
  }
  const tinggi = (x, z) => { const u = ubin.get(Math.floor((x - md.x0) / 256) + ',' + Math.floor((z - md.z0) / 256)); if (!u) return 0; const e = 256 / u.n, fx = (x - u.x) / e, fz = (z - u.z) / e, i = Math.min(u.n - 1, fx | 0), j = Math.min(u.n - 1, fz | 0), a = fx - i, b = fz - j, k = j * (u.n + 1) + i, h = u.h; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + u.n + 1] * (1 - a) + h[k + u.n + 2] * a) * b) / 20; };
  return { geo: [...geo.values()].map((a) => { const g = mergeGeometries(a); a.forEach((x) => x.dispose()); g.computeBoundingSphere(); return g; }), tinggi };
}

function bahanAir() {
  const m = new THREE.MeshStandardMaterial({ color: 0x162426, roughness: 0.08, metalness: 0.12 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaktu = uWaktu;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vWp; uniform float uWaktu;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `vec2 q = mod(vWp.xz, 1256.637); float t = uWaktu; vec2 r = vec2(0.0); r += cos(dot(q, vec2(0.9, 0.5)) * 1.7 + t * 1.5) * vec2(0.9, 0.5) * 0.022; r += cos(dot(q, vec2(-0.4, 1.0)) * 2.9 + t * 2.1) * vec2(-0.4, 1.0) * 0.015; r += cos(dot(q, vec2(0.2, -0.9)) * 0.45 + t * 0.7) * vec2(0.2, -0.9) * 0.018; r *= exp(-length(vKabut) * 0.0035);
      vec3 nAirW = normalize(vec3(r.x, 1.0, r.y));
      normal = normalize((viewMatrix * vec4(nAirW, 0.0)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 Vair = normalize(vWp - cameraPosition); vec3 Ref = reflect(Vair, nAirW); Ref.y = max(Ref.y, 0.02);
          float fres = 0.08 + 0.92 * pow(1.0 - max(dot(-Vair, nAirW), 0.0), 4.0);
          reflectedLight.indirectSpecular += langitPenuh(Ref) * fres * 0.78;
          reflectedLight.directSpecular += uLangit[5] * pow(max(dot(Ref, uLangit[4]), 0.0), 180.0) * 1.4; }`);
  };
  m.customProgramCacheKey = () => 'air_fresnel_v2';
  return m;
}
/** Jalan kampung, jalan raya, dan rel: satu bahan, marka dihitung dari lebar. */
function bahanJalanLain() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec4 aJl; varying vec4 vJl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vJl = aJl;');
    sh.fragmentShader = 'varying vec4 vJl;\n' + sh.fragmentShader.replace('#include <map_fragment>', `float a = vJl.x, s = vJl.y, w = vJl.z; float n = fract(sin(dot(floor(vec2(a * 1.3, s * 0.4)), vec2(12.98, 78.23))) * 43758.5); vec3 c = vec3(0.105, 0.105, 0.108) * (0.86 + 0.22 * n); float fa = fwidth(a) + 1e-4;
      if (vJl.w > 0.5) { c = vec3(0.15, 0.13, 0.11) * (0.7 + 0.5 * n); c = mix(c, vec3(0.20, 0.19, 0.18), step(abs(a), 1.0) * step(0.62, fract(s / 0.62)) * (1.0 - smoothstep(0.1, 0.4, fwidth(s)))); c = mix(c, vec3(0.30, 0.27, 0.25), smoothstep(0.05 + fa, 0.05, abs(abs(a) - 0.53))); }
      else { if (w > 3.6) c = mix(c, vec3(0.50), smoothstep(0.07 + fa, 0.07, abs(a)) * min(1.0, 0.14 / fa) * step(fract(s / 9.0), 0.5)); c = mix(c, vec3(0.16, 0.14, 0.11), smoothstep(w - 0.7, w, abs(a)) * 0.6); }
      diffuseColor.rgb = c;`); };
  return m;
}

export function bangunDunia(L, time, aset, jalan, season = 'normal') {
  const group = new THREE.Group(), R = acakBenih(L.def.benih * 991), peta = L.peta, daftar = [], mTanah = bahanTanah(aset), md = bacaMedan(peta.medan);
  /** Benda dengan bola batas didaftarkan agar hanya tampil dalam jangkauannya. */
  const tambah = (o, bola, jauh, dekat = -1) => { group.add(o); if (bola) daftar.push({ o, x: bola.center.x, z: bola.center.z, r: bola.radius, jauh, dekat }); return o; };
  for (const g of md.geo) { const o = new THREE.Mesh(g, mTanah); o.receiveShadow = true; tambah(o, g.boundingSphere, 2600); }
  { // Dataran di luar koridor
    const l = peta.luar, P = [], M = [], I = []; for (let j = 0; j <= l.nz; j++) for (let i = 0; i <= l.nx; i++) { P.push(l.x0 + (l.x1 - l.x0) * i / l.nx, l.h[j * (l.nx + 1) + i], l.z0 + (l.z1 - l.z0) * j / l.nz); M.push(260, 0, L.def.id === 'waru_dupak' ? 0.35 : 0.14, 0); if (i < l.nx && j < l.nz) { const a = j * (l.nx + 1) + i, b = a + l.nx + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMedan', new THREE.Float32BufferAttribute(M, 4)); g.setIndex(I); g.computeVertexNormals(); group.add(new THREE.Mesh(g, mTanah));
  }
  // Arjuno-Welirang dan Penanggungan di selatan, pada arah dan sudut tinggi yang sebenarnya, didekatkan agar masih terlihat menembus kabut
  const gn = new THREE.Group(); for (const [arah, jr, h, rj, b] of [[195.5, 7400, 520, 2300, 2], [191, 7400, 455, 2000, 6], [187.5, 6300, 330, 1150, 4]]) { const a = arah * Math.PI / 180; gn.add(new THREE.Mesh(gunung(Math.sin(a) * jr, -Math.cos(a) * jr, h, rj, b), mTanah)); } group.add(gn);

  // Air: tambak, waduk, sungai
  const mAir = bahanAir(), kel = new Map(), masuk = (x, z) => { const k = Math.floor(x / 500) + ',' + Math.floor(z / 500); if (!kel.has(k)) kel.set(k, { P: [], I: [] }); return kel.get(k); };
  for (const a of peta.air) { const V = []; for (let i = 0; i < a.length; i += 3) V.push(new THREE.Vector2(a[i] / 10, a[i + 2] / 10)); const G = masuk(V[0].x, V[0].y), k = G.P.length / 3; V.forEach((v, i) => G.P.push(v.x, a[i * 3 + 1] / 10, v.y)); for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const [p, q, s] = f.map((i) => V[i]), n = (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x); G.I.push(k + f[0], k + (n > 0 ? f[2] : f[1]), k + (n > 0 ? f[1] : f[2])); } }
  // Jalan lain dan rel
  const jl = new Map();
  for (const j of peta.jalan) {
    const jn = j[0], w = j[1] / 20, n = (j.length - 2) / 3, t = (i) => [j[2 + i * 3] / 10, j[3 + i * 3] / 100, j[4 + i * 3] / 10]; let G; if (jn === 2) G = masuk(...[t(0)[0], t(0)[2]]); else { const p = t(n >> 1), k = Math.floor(p[0] / 400) + ',' + Math.floor(p[2] / 400); if (!jl.has(k)) jl.set(k, { P: [], I: [], A: [] }); G = jl.get(k); }
    const k0 = G.P.length / 3; let s = 0; for (let i = 0; i < n; i++) { const p = t(i), a = t(Math.max(0, i - 1)), b = t(Math.min(n - 1, i + 1)), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(p[0] - a[0], p[2] - a[2]); G.P.push(p[0] - nx * w, p[1], p[2] - nz * w, p[0] + nx * w, p[1], p[2] + nz * w); G.A?.push(-w, s, w, jn, w, s, w, jn); if (i < n - 1) { const k = k0 + i * 2; G.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  }
  const rakit = (G, m, jauh) => { const g = new THREE.BufferGeometry(), N = new Float32Array(G.P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (G.A) g.setAttribute('aJl', new THREE.Float32BufferAttribute(G.A, 4)); g.setIndex(G.I); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; tambah(o, g.boundingSphere, jauh); };
  const mJl = bahanJalanLain(); for (const G of kel.values()) rakit(G, mAir, 2200); for (const G of jl.values()) rakit(G, mJl, 1300);

  const isiKotaRef = bangunKota(L, time, tambah, md.tinggi);

  // Model yang sudah ada: masjid kampung, SPBU, papan iklan, tiang listrik
  const D = new THREE.Object3D(), warna = new THREE.Color(), nyala = time.isNight ? 1.9 : time.pjuOn ? 0.5 : 0, mO = bahanSifat('opakDunia', { nyala: { value: 0 } }), mK = bahanSifat('kacaDunia', { jendela: true, nyala: { value: 0 } }); mK.userData.nyala.value = nyala; mO.userData.nyala.value = nyala * 2.5;
  function sebar(bagian, isi, { bayang = true, jauh = 1e9, dekat = -1, warnai = null } = {}) {
    for (const [geo, mat] of bagian) { const im = new THREE.InstancedMesh(geo, mat, isi.length); isi.forEach((d, i) => { D.position.set(d.x, d.y, d.z); D.rotation.set(d.mx || 0, d.putar || 0, d.mz || 0); D.scale.set(d.kx || d.k || 1, (d.ky || d.k || 1), d.kz || d.k || 1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); if (warnai) im.setColorAt(i, warnai(d, warna)); }); im.castShadow = bayang; im.receiveShadow = true; im.computeBoundingSphere(); tambah(im, im.boundingSphere, jauh, dekat); }
  }
  const model = (n, isi, jauh = 1200) => { const a = aset.dunia[n]; if (!a || !isi.length) return; const b = []; if (a.opak) b.push([a.opak, mO]); if (a.kaca) b.push([a.kaca, mK]); for (const d of isi) sebar(b, [d], { jauh }); };
  const modelInst = (a, isi, { bayang = false, jauh = 900, sel = 500 } = {}) => {
    if (!a || !isi.length) return;
    const b = [];
    if (a.opak) b.push([a.opak, mO]);
    if (a.kaca) b.push([a.kaca, mK]);
    if (!b.length) return;
    if (isi.length === 1 || sel <= 0) { sebar(b, isi, { bayang, jauh }); return; }
    // Pecah per petak spasial 500 m agar boundingSphere & distance culling akurat 100% dan tetap hemat draw call!
    const pet = new Map();
    for (const d of isi) {
      const k = Math.floor(d.x / sel) + ',' + Math.floor(d.z / sel);
      if (!pet.has(k)) pet.set(k, []);
      pet.get(k).push(d);
    }
    for (const sub of pet.values()) sebar(b, sub, { bayang, jauh });
  };
  model('masjid', peta.masjid.filter((m) => !/Akbar/.test(m[3])).map(([x, y, z]) => ({ x: x / 10, y: y / 10 + 0.1, z: z / 10, putar: 0.42, k: 0.8 }))); model('spbu', peta.spbu.map(([x, y, z]) => ({ x: x / 10, y: y / 10 + 0.1, z: z / 10, putar: L.sampleTrack(L.proyeksi(x / 10, z / 10, NaN, {}).s).yaw - Math.PI / 2 })));
  const q = V(0, 0, 0), layang = (s, r) => peta.layang.some(([a, b]) => s > a - r && s < b + r), atas = (s, r) => peta.atas.some((a) => Math.abs(a.s - s) < r), iklan = [], listrik = [];
  const diKota = (s) => (L.apakahKota ? L.apakahKota(s) : false);
  const diSatuArah = (s) => (L.apakahSatuArah ? L.apakahSatuArah(s) : false);
  for (let s = L.mulai + 260, i = 0; s < L.length - 60; s += 640 + (i % 3) * 170, i++) { if (diKota(s) || atas(s, 40) || layang(s, 6) || jalan.gerbang.some((g) => Math.abs(g - s) < 60)) continue; L.titik(s, -16.5, 0, q); iklan.push({ x: q.x, y: md.tinggi(q.x, q.z) - 0.2, z: q.z, putar: L.sampleTrack(s).yaw + 0.28, k: 1.15 }); } model('papan_iklan', iklan, 1300);
  // Tiang listrik beton tepi permukiman + kabel PLN menggantung (catenary) antar tiang berurutan!
  if (aset.dunia.tiang_listrik) {
    const posTiang = { '-1': [], '1': [] };
    for (let s = L.mulai + 120; s < L.length - 120; s += 96) {
      if (layang(s, 14) || atas(s, 28) || jalan.gerbang.some((g) => Math.abs(g - s) < 48)) continue;
      const yaw = L.sampleTrack(s).yaw;
      const lats = diKota(s) ? (diSatuArah(s) ? [-11.5, 11.5] : [-11.5, 27.7]) : [-22.5, 36.5];
      for (const lat of lats) {
        L.titik(s, lat, 0, q);
        const y = md.tinggi(q.x, q.z);
        if (Math.abs(y - q.y) > 9) continue;
        const pT = { x: q.x, y: y - 0.15, z: q.z, putar: yaw + (lat > 0 ? Math.PI : 0), k: 1.02, s };
        listrik.push(pT);
        posTiang[lat < 0 ? '-1' : '1'].push(pT);
      }
    }
    if (listrik.length) {
      const a = aset.dunia.tiang_listrik, b = [];
      if (a.opak) b.push([a.opak, mO]);
      if (b.length) sebar(b, listrik, { bayang: false, jauh: 620 });
      let tAtas = 8.2;
      if (a.opak) { if (!a.opak.boundingBox) a.opak.computeBoundingBox(); if (a.opak.boundingBox) tAtas = Math.max(5.5, a.opak.boundingBox.max.y * 1.02 - 0.45); }
      const kabelPet = new Map(), mKabel = new THREE.MeshBasicMaterial({ color: 0x16181c });
      const dorongKabel = (A, B, offs, hOff) => {
        const dist = Math.hypot(B.x - A.x, B.z - A.z);
        if (dist < 30 || dist > 135) return;
        const k = Math.floor((A.x + B.x) * 0.5 / 500) + ',' + Math.floor((A.z + B.z) * 0.5 / 500);
        if (!kabelPet.has(k)) kabelPet.set(k, []);
        const sag = 0.014 * dist, cA = Math.cos(A.putar), sA = Math.sin(A.putar), cB = Math.cos(B.putar), sB = Math.sin(B.putar);
        for (const ox of offs) {
          const p0 = V(A.x + cA * ox, A.y + hOff, A.z - sA * ox);
          const p2 = V(B.x + cB * ox, B.y + hOff, B.z - sB * ox);
          const p1 = V((p0.x + p2.x) * 0.5, (p0.y + p2.y) * 0.5 - sag, (p0.z + p2.z) * 0.5);
          const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 5, 0.026, 3, false);
          kabelPet.get(k).push(g.index ? g.toNonIndexed() : g);
        }
      };
      for (const side of ['-1', '1']) {
        const arr = posTiang[side];
        for (let i = 0; i < arr.length - 1; i++) {
          dorongKabel(arr[i], arr[i + 1], [-0.85, 0, 0.85], tAtas);
          dorongKabel(arr[i], arr[i + 1], [0], tAtas - 1.55);
        }
      }
      for (const arr of kabelPet.values()) {
        const g = mergeGeometries(arr); g.computeBoundingSphere(); arr.forEach((x) => x.dispose());
        tambah(new THREE.Mesh(g, mKabel), g.boundingSphere, 480);
      }
    }
  }

  // --- JPO (Jembatan Penyeberangan Orang) melintang jalan arteri kota Surabaya ---
  if (peta.jpo?.length && aset.dunia.jpo) {
    const jpoIsi = peta.jpo.map(([s, isOw]) => {
      const sm = L.sampleTrack(s);
      L.titik(s, isOw ? 0 : 8.1, 0, q);
      return {
        x: q.x, y: q.y, z: q.z, putar: sm.yaw,
        kx: isOw ? 0.84 : 1.48, ky: isOw ? 1.08 : 1.12, kz: isOw ? 0.85 : 0.92,
      };
    });
    modelInst(aset.dunia.jpo, jpoIsi, { bayang: true, jauh: 920, sel: 500 });
  }

  // --- Halte Suroboyo Bus di tepi trotoar kiri sepanjang koridor kota ---
  if (peta.halte?.length && aset.dunia.halte) {
    const halteIsi = peta.halte.map(([x10, y10, z10, yaw1000]) => ({
      x: x10 / 10, y: y10 / 10, z: z10 / 10, putar: yaw1000 / 1000, k: 0.92,
    }));
    modelInst(aset.dunia.halte, halteIsi, { bayang: false, jauh: 580 });
  }

  // --- Ruko, Minimarket, Gedung Kolonial Heritage, Warung, RS, Stasiun, Mal, Gapura (GLB lokal Surabaya!) ---
  if (peta.ruko?.length) {
    const RUKO_SPEK = [
      ['ruko', 0.62, 680, false],
      ['minimarket', 0.48, 620, false],
      ['gedung_kolonial', 0.50, 820, true],
      ['warung', 1.15, 480, false],
      ['rumah_sakit', 0.72, 1300, true],
      ['stasiun', 0.75, 1300, true],
      ['mal', 0.78, 1400, true],
      ['gapura', 1.0, 680, false],
    ];
    const grupRuko = RUKO_SPEK.map(() => []);
    for (let i = 0; i < peta.ruko.length; i += 5) {
      const jn = peta.ruko[i + 4];
      if (jn < 0 || jn >= RUKO_SPEK.length) continue;
      grupRuko[jn].push({
        x: peta.ruko[i] / 10, y: peta.ruko[i + 1] / 10, z: peta.ruko[i + 2] / 10,
        putar: peta.ruko[i + 3] / 1000, k: RUKO_SPEK[jn][1],
      });
    }
    RUKO_SPEK.forEach(([nama, , jauh, bay], idx) => {
      const isi = grupRuko[idx];
      if (!isi.length || !aset.dunia[nama]) return;
      if (idx >= 4) {
        for (const d of isi) modelInst(aset.dunia[nama], [d], { bayang: bay, jauh });
      } else {
        modelInst(aset.dunia[nama], isi, { bayang: bay, jauh });
      }
    });
  }

  // --- 6 Gedung Asli UNAIR Kampus C (Mulyorejo, sisi timur MERR Utara) ---
  if (peta.unair?.length && aset.unair) {
    for (const [uid, ux, uy, uz, uyaw] of peta.unair) {
      const a = aset.unair[uid];
      if (!a) continue;
      modelInst(a, [{ x: ux, y: uy, z: uz, putar: uyaw, k: 1.0 }], { bayang: true, jauh: 1850 });
    }
    // Papan identitas kampus menyala di depan Rektorat UNAIR menghadap MERR
    const [ , rx, ry, rz ] = peta.unair[0];
    const tUnair = kanvas(1024, 192, (c, W, H) => {
      c.fillStyle = '#09244d'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#f5c024'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 66px Bahnschrift, "Segoe UI", sans-serif'; c.fillText('UNIVERSITAS AIRLANGGA', W / 2, H * 0.40, W - 60);
      c.fillStyle = '#f5c024'; c.font = '600 38px Bahnschrift, "Segoe UI", sans-serif'; c.fillText('KAMPUS C · MULYOREJO SURABAYA', W / 2, H * 0.76, W - 60);
    });
    const mUnair = new THREE.MeshStandardMaterial({ map: tUnair, roughness: 0.35, emissive: 0xffffff, emissiveMap: tUnair, emissiveIntensity: time.isNight ? 3.0 : time.pjuOn ? 1.2 : 0.14 });
    const pUnair = new THREE.Mesh(new THREE.PlaneGeometry(34, 6.2), mUnair);
    pUnair.position.set(rx - 44, ry + 11, rz); pUnair.rotation.y = -Math.PI / 2;
    tambah(pUnair, new THREE.Sphere(pUnair.position.clone(), 22), 1400);
  }

  // --- Armada Perahu Nelayan Kenjeran, Kapal Feri, Kontainer, Mercusuar, Derek STS, & Pinisi di Selat Madura ---
  if (peta.kapal?.length) {
    const KAPAL_SPEK = [
      ['perahu_nelayan', 1.0, 1400],
      ['kapal_feri', 1.0, 2600],
      ['kapal_kontainer', 1.0, 2800],
      ['mercusuar', 1.0, 2400],
      ['derek_sts', 1.0, 2600],
      ['pinisi', 1.0, 2200],
    ];
    const grupKapal = KAPAL_SPEK.map(() => []);
    for (let i = 0; i < peta.kapal.length; i += 5) {
      const jn = peta.kapal[i + 4];
      if (jn < 0 || jn >= KAPAL_SPEK.length) continue;
      grupKapal[jn].push({
        x: peta.kapal[i] / 10, y: peta.kapal[i + 1] / 10, z: peta.kapal[i + 2] / 10,
        putar: peta.kapal[i + 3] / 1000, k: KAPAL_SPEK[jn][1],
      });
    }
    KAPAL_SPEK.forEach(([nama, , jauh], idx) => {
      const isi = grupKapal[idx];
      if (!isi.length || !aset.dunia[nama]) return;
      modelInst(aset.dunia[nama], isi, { bayang: false, jauh });
    });
    // Lampu suar berpendar di puncak mercusuar Kenjeran
    if (grupKapal[3].length && time.pjuOn) {
      const mSuar = new THREE.MeshBasicMaterial({ color: new THREE.Color(24, 21, 10) });
      for (const mc of grupKapal[3]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), mSuar);
        s.position.set(mc.x, mc.y + 32.5, mc.z);
        tambah(s, new THREE.Sphere(s.position.clone(), 4), 2600);
      }
    }
  }

  /** Matriks dan warna disusun sekali per sel; kolam() hanya menyalin sel yang sedang terlihat, jadi satu jenis tumbuhan cukup satu panggilan gambar. */
  const kolamIsi = [];
  function susun(isi, sel, warnai) {
    const S = new Map(); for (const d of isi) { const k = Math.floor(d.x / sel) + ',' + Math.floor(d.z / sel); if (!S.has(k)) S.set(k, []); S.get(k).push(d); }
    const M = new Float32Array(isi.length * 16), C = new Float32Array(isi.length * 3), petak = []; let i = 0;
    for (const [k, a] of S) { const [cx, cz] = k.split(',').map((v) => (+v + 0.5) * sel), a0 = i; for (const d of a) { D.position.set(d.x, d.y, d.z); D.rotation.set(d.mx || 0, d.putar, d.mz || 0); D.scale.set(d.k, d.k * (d.ky || 1), d.k); D.updateMatrix(); D.matrix.toArray(M, i * 16); warnai(d, warna).toArray(C, i * 3); i++; } petak.push({ x: cx, z: cz, a: a0, b: i }); }
    return { M, C, petak, sel };
  }
  function kolam(bagian, data, dekat, jauh, bayang) {
    const n = data.M.length / 16; let mtx = null, wrn = null; const o = bagian.map(([geo, mat]) => { const im = new THREE.InstancedMesh(geo, mat, 1); mtx ||= new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage); wrn ||= new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); im.instanceMatrix = mtx; im.instanceColor = wrn; im.count = 0; im.frustumCulled = false; im.castShadow = bayang; im.receiveShadow = true; group.add(im); return im; });
    kolamIsi.push({ ...data, o, mtx, wrn, dekat, jauh });
  }
  function isiKolam(x, z, fx, fz, spion) {
    for (const k of kolamIsi) {
      let n = 0; for (const p of k.petak) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= k.jauh || d < k.dekat || (d > 60 + k.sel && (dx * fx + dz * fz) < d * 0.30 && !(spion && d < 260 && (dx * fx + dz * fz) < -d * 0.6))) continue; k.mtx.array.set(k.M.subarray(p.a * 16, p.b * 16), n * 16); k.wrn.array.set(k.C.subarray(p.a * 3, p.b * 3), n * 3); n += p.b - p.a; }
      for (const o of k.o) { o.count = n; o.visible = n > 0; } if (n) for (const [b, l] of [[k.mtx, 16], [k.wrn, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * l); b.needsUpdate = true; }
    }
  }

  // Pohon di tempat kosong menurut peta, dua tingkat rincian + bak pohon trotoar kota (mendukung musim Kemarau / Hujan / Tabebuya!)
  const tb = siapkanTumbuhan(), NM = ['trembesi', 'mahoni', 'kelapa'], T = peta.pohon;
  const hijau = season === 'dry'
    ? (d, c) => c.setRGB(0.64 + d.w * 0.36, 0.62 + d.w * 0.28, 0.36 + d.w * 0.20)
    : (d, c) => c.setRGB(0.32 + d.w * 0.24, 0.50 + d.w * 0.24, 0.28 + d.w * 0.16);
  const bungaWarna = (d, c) => (d.bunga === 1 ? c.setRGB(0.96, 0.44, 0.66) : d.bunga === 2 ? c.setRGB(0.98, 0.78, 0.18) : d.bunga === 3 ? c.setRGB(0.86, 0.20, 0.30) : c.setRGB(0.14 + d.w * 0.12, 0.32 + d.w * 0.18, 0.10 + d.w * 0.08));
  const isiPohon = NM.map(() => []), bakPohon = [], proyP = {};
  for (let i = 0; i < T.length; i += 5) {
    const px = T[i] / 10, py = T[i + 1] / 10 - 0.15, pz = T[i + 2] / 10;
    isiPohon[T[i + 3]].push({ x: px, y: py, z: pz, putar: R() * 6.283, k: T[i + 4] / 100, ky: 0.88 + R() * 0.3, mx: (R() - 0.5) * 0.08, mz: (R() - 0.5) * 0.08, w: R() });
    if (T[i + 3] < 2 && peta.kota?.length && (i % 15 === 0)) {
      L.proyeksi(px, pz, NaN, proyP);
      if (diKota(proyP.s) && (Math.abs(proyP.lateral + 10.8) < 1.6 || (diSatuArah(proyP.s) ? Math.abs(proyP.lateral - 10.8) < 1.6 : Math.abs(proyP.lateral - 27.0) < 1.6))) {
        bakPohon.push({ x: px, y: py + 0.16, z: pz, putar: L.sampleTrack(proyP.s).yaw, k: 1 });
      }
    }
  }

  // Semak dan rumput tepi jalan tol (dilewati di segmen jalan kota bertrotoar) + vegetasi 4-tier kota (tabebuya, semak median, tropis)
  const sm2 = [], rp = [], tp2 = [], tbb = [], smK = [], taruh = (P, s, d) => P.push(d);
  const stepRumput = L.length > 20000 ? 1.85 : 1.05;
  for (let s = 20; s < L.length - 20; s += stepRumput) {
    if (diKota(s)) continue;
    for (const sisi of [-1, 1]) {
      if (layang(s, 8) || R() > 0.68) continue; const d = R() * R() * 7; L.titik(s, sisi < 0 ? -10.2 - d : 26.4 + d, 0, q); const y = md.tinggi(q.x, q.z); taruh(rp, s, { x: q.x, y: y - 0.03, z: q.z, putar: R() * 6.283, k: 0.7 + R() * 0.8, w: R() });
      if (R() < 0.075) { L.titik(s, sisi < 0 ? -11.4 - R() * 5.5 : 27.6 + R() * 5.5, 0, q); taruh(tp2, s, { x: q.x, y: md.tinggi(q.x, q.z) - 0.08, z: q.z, putar: R() * 6.283, k: 0.65 + R() * 0.65, w: R() }); }
      if (R() < 0.055) { L.titik(s, sisi < 0 ? -12.5 - R() * 6 : 28.7 + R() * 6, 0, q); taruh(sm2, s, { x: q.x, y: md.tinggi(q.x, q.z) - 0.1, z: q.z, putar: R() * 6.283, k: 0.7 + R() * 0.8, w: R() }); }
    }
  }
  const simpS = (peta.simpang || []).map((x) => x[0]);
  const dekatSimp = (s, rad) => simpS.some((x) => Math.abs(L.deltaS(x, s)) < rad);
  // Peta sel terisi 16x16 m (digabung dengan hasil infill dari bangunKota)
  const isiSel = new Set(isiKotaRef || []), tanda = (x, z, r = 0) => {
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), k = Math.ceil(r / 16);
    for (let dx = -k; dx <= k; dx++) for (let dz = -k; dz <= k; dz++) isiSel.add((cx + dx) + ',' + (cz + dz));
  };
  const adaIsi = (x, z) => { const cx = Math.floor(x / 16), cz = Math.floor(z / 16); return isiSel.has(cx + ',' + cz); };
  for (let i = 0; i < (peta.rumah || []).length; i += 9) tanda(peta.rumah[i] / 10, peta.rumah[i + 1] / 10, Math.max(peta.rumah[i + 3], peta.rumah[i + 4]) / 20 + 3);
  for (const b of (peta.blok || [])) for (let j = 4; j < b.length; j += 2) tanda(b[j] / 10, b[j + 1] / 10, 10);
  for (let i = 0; i < (peta.ruko || []).length; i += 5) tanda(peta.ruko[i] / 10, peta.ruko[i + 2] / 10, 14);
  for (const a of (peta.air || [])) for (let j = 0; j < a.length; j += 3) tanda(a[j] / 10, a[j + 2] / 10, 8);
  for (const m of (peta.masjid || [])) tanda(m[0] / 10, m[2] / 10, 18);
  for (const sp of (peta.spbu || [])) tanda(sp[0] / 10, sp[2] / 10, 18);
  for (const lm of Object.values(peta.landmarks || {})) if (lm) tanda(lm[0], lm[2], 32);

  // Median kota penuh rumpun semak berbunga ramping & deret pohon boulevard hijau zamrud rindang (gaya A_VUepzxwGA / Afterglow)!
  if (peta.kota?.length) {
    const halteS0 = (peta.halte || []).map((h) => L.proyeksi(h[0] / 10, h[2] / 10, NaN, {}).s);
    for (let s = 30; s < L.length - 30; s += 4.8) {
      if (!diKota(s) || diSatuArah(s) || layang(s, 10) || dekatSimp(s, 16) || jalan.gerbang.some((g) => Math.abs(g - s) < 18)) continue;
      L.titik(s, 8.1 + (R() - 0.5) * 0.12, 0.22, q);
      const rB = R();
      smK.push({ x: q.x, y: q.y, z: q.z, putar: R() * 6.283, k: 0.36 + R() * 0.16, w: R(), bunga: rB < 0.10 ? 1 : rB < 0.16 ? 3 : rB < 0.22 ? 2 : 0 });
    }
    for (let s = 42; s < L.length - 42; s += (season === 'tabebuya' ? 20 : 24)) {
      if (!diKota(s) || layang(s, 14) || dekatSimp(s, 20) || jalan.gerbang.some((g) => Math.abs(g - s) < 28) || halteS0.some((hs) => Math.abs(L.deltaS(hs, s)) < 12)) continue;
      const latR = diSatuArah(s) ? 9.95 : 26.15;
      const yawP = L.sampleTrack(s).yaw;
      for (const latSisi of [-9.95, latR]) {
        if (R() < 0.14) continue;
        L.titik(s + (R() - 0.5) * 3.0, latSisi, 0, q);
        if (Math.abs(md.tinggi(q.x, q.z) - q.y) > 3) continue;
        bakPohon.push({ x: q.x, y: q.y + 0.16, z: q.z, putar: yawP, k: 1 });
        const rBl = R();
        const isTab = season === 'tabebuya' ? rBl < 0.72 : (season === 'dry' ? rBl < 0.14 : rBl < 0.14);
        if (isTab) {
          tbb.push({ x: q.x, y: q.y + 0.12, z: q.z, putar: R() * 6.283, k: 0.78 + R() * 0.34, ky: 0.92 + R() * 0.24, w: R(), bunga: R() < 0.62 ? 1 : 2 });
        } else {
          isiPohon[R() < 0.58 ? 1 : 0].push({ x: q.x, y: q.y + 0.12, z: q.z, putar: R() * 6.283, k: 0.80 + R() * 0.28, ky: 0.92 + R() * 0.22, mx: (R() - 0.5) * 0.04, mz: (R() - 0.5) * 0.04, w: R() * 0.55 });
        }
      }
    }
  }
  // Pengisi celah kosong tepi tol (di kota tidak lagi memakai tembok abu 1,85 m karena sudah diisi gedung komersial wall-to-wall di kota.js!)
  const kontainer = [], batuTepi = [];
  for (let s = 40; s < L.length - 40; s += 22) {
    if (diKota(s) || layang(s, 12) || dekatSimp(s, 20) || jalan.gerbang.some((g) => Math.abs(g - s) < 30)) continue;
    const yaw = L.sampleTrack(s).yaw;
    const rK = R();
    const sisi = rK < 0.5 ? -1 : 1, latT = sisi < 0 ? -18.5 - R() * 7 : 34.5 + R() * 7;
    L.titik(s, latT, 0, q);
    if (adaIsi(q.x, q.z)) continue;
    const y = md.tinggi(q.x, q.z);
    if (Math.abs(y - q.y) > 4.5) continue;
    if (rK < 0.18 || (rK >= 0.5 && rK < 0.68)) {
      kontainer.push({ x: q.x, y: y + 1.25, z: q.z, putar: yaw + (R() < 0.5 ? 0 : Math.PI * 0.5), k: 1, w: R() });
    } else if (rK < 0.53) {
      batuTepi.push({ x: q.x, y: y + 0.15, z: q.z, putar: R() * 6.283, k: 0.9 + R() * 1.1, ky: 0.5 + R() * 0.45 });
      tp2.push({ x: q.x + 1.4, y: y - 0.05, z: q.z - 0.9, putar: R() * 6.283, k: 0.8 + R() * 0.6, w: R() });
    }
  }
  if (kontainer.length) {
    const tKon = kanvas(256, 128, (c, W, H) => {
      c.fillStyle = '#cfcfcf'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 12) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x, 0, 5, H); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 5, 0, 3, H); }
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8);
    });
    const mKon = new THREE.MeshStandardMaterial({ map: tKon, roughness: 0.72, metalness: 0.35 });
    const kColors = [0x3d5c78, 0x87433a, 0x5c6469, 0x3b6352];
    sebar([[new THREE.BoxGeometry(2.45, 2.55, 6.05), mKon]], kontainer, { bayang: false, jauh: 720, warnai: (d, c) => c.setHex(kColors[Math.floor(d.w * kColors.length)]) });
  }
  if (batuTepi.length) {
    const gBatu = new THREE.DodecahedronGeometry(0.95, 1);
    sebar([[gBatu, new THREE.MeshStandardMaterial({ color: 0x6b675f, roughness: 0.94 })]], batuTepi, { bayang: false, jauh: 420 });
  }
  // Susun pohon & bak pohon SESUDAH deret pohon boulevard kota ditambahkan!
  isiPohon.forEach((isi, i) => { const n = NM[i]; if (!isi.length) return; const data = susun(isi, 50, hijau); kolam(tb[n], data, 0, 80, true); kolam(tb.jauh[n], data, 80, 900, false); });
  if (bakPohon.length) {
    const mBak = new THREE.MeshStandardMaterial({ color: 0x7a7770, roughness: 0.9 });
    sebar([[new THREE.BoxGeometry(1.4, 0.24, 1.4), mBak]], bakPohon, { bayang: false, jauh: 360 });
  }
  if (tbb.length) { const dtbb = susun(tbb, 50, bungaWarna); kolam(tb.tabebuya, dtbb, 0, 80, true); kolam(tb.jauh.tabebuya, dtbb, 80, 900, false); }
  if (smK.length) kolam(tb.semakKota, susun(smK, 40, bungaWarna), 0, 260, false);
  if (rp.length) kolam(tb.rumput, susun(rp, 30, hijau), 0, 85, false);
  if (tp2.length) kolam(tb.tropis, susun(tp2, 40, hijau), 0, 150, false);
  if (sm2.length) kolam(tb.semak, susun(sm2, 50, hijau), 0, 240, false);

  // Menara kisi baja SUTET jauh di koridor non-kota (skala cakrawala gaya FH6 v6_c)
  const sutetPos = [];
  for (let i = 0; i < 8; i++) {
    const s = L.length * (0.06 + i * 0.115);
    if (diKota(s)) continue;
    const lat = (i % 2 === 0 ? -1 : 1) * (128 + R() * 44);
    L.titik(s, lat, 0, q);
    sutetPos.push({ x: q.x, y: md.tinggi(q.x, q.z) - 0.5, z: q.z, putar: L.sampleTrack(s).yaw, k: 1 });
  }
  if (sutetPos.length) {
    const nkS = (g) => (g.index ? g.toNonIndexed() : g), stg = [];
    const leg = (a, b, r = 0.22) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, d.length(), 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5); return nkS(g); };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) stg.push(leg([sx * 5.2, 0, sz * 5.2], [sx * 1.4, 34, sz * 1.4], 0.24));
    for (const [ya, yb] of [[24, 24], [30, 30]]) stg.push(leg([-10.5, ya, 0], [10.5, yb, 0], 0.22));
    for (const y of [8, 16, 24, 32]) stg.push(leg([-5.2 + y * 0.11, y, -5.2 + y * 0.11], [5.2 - y * 0.11, y, 5.2 - y * 0.11], 0.14));
    sebar([[mergeGeometries(stg), new THREE.MeshStandardMaterial({ color: 0x5c6368, metalness: 0.6, roughness: 0.55 })]], sutetPos, { bayang: false, jauh: 2200 });
  }

  // Kawanan burung langit jauh (1 draw call, kepak sayap di vertex shader memakai uWaktu)
  {
    const NB = 42, bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, -1.15, 0.15, -0.18, 0, 0, -0.15, 0, 0, 0.22, 0, 0, -0.15, 1.15, 0.15, -0.18], 3));
    const bm = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uWaktu },
      vertexShader: `uniform float uWaktu;
        void main(){
          float id = float(gl_InstanceID);
          vec3 p = position;
          float flap = sin(uWaktu * (5.2 + mod(id, 3.0)) + id * 1.7) * 0.42;
          p.y += abs(p.x) * flap;
          float ang = uWaktu * (0.045 + mod(id, 5.0) * 0.008) + id * 0.72;
          float rad = 140.0 + mod(id * 37.0, 220.0);
          vec3 ctr = vec3(cos(ang) * rad, 48.0 + mod(id * 19.0, 48.0), sin(ang) * rad);
          mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
          p.xz = rot * p.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + ctr, 1.0);
        }`,
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.06, 0.07, 0.09, 1.0); }',
    });
    const burung = new THREE.InstancedMesh(bg, bm, NB);
    const idM = new THREE.Matrix4(); for (let i = 0; i < NB; i++) burung.setMatrixAt(i, idM);
    burung.frustumCulled = false;
    group.add(burung);
    var burungObj = burung;
  }

  let lx = 1e9, lz = 1e9, lfx = 0, lfz = 0, adaSpion = false;
  return {
    group, tinggi: md.tinggi,
    update(dt, kam) {
      uWaktu.value += dt; const x = kam.position.x, z = kam.position.z; const e = kam.matrixWorld.elements, lf = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / lf, fz = -e[10] / lf, geser = (x - lx) ** 2 + (z - lz) ** 2 >= 64; const sp = !!kam.userData.spion; if (geser || fx * lfx + fz * lfz < 0.985 || sp !== adaSpion) { lfx = fx; lfz = fz; adaSpion = sp; isiKolam(x, z, fx, fz, sp); } if (!geser) return; lx = x; lz = z; gn.position.set(x, 0, z); gn.updateMatrix(); gn.matrixWorld.copy(gn.matrix); for (const g of gn.children) g.matrixWorld.copy(gn.matrix);
      if (burungObj) { burungObj.position.set(x, 0, z); burungObj.updateMatrix(); burungObj.matrixWorld.copy(burungObj.matrix); }
      for (const p of daftar) { const d = Math.hypot(p.x - x, p.z - z); p.o.visible = d - p.r < p.jauh && (p.dekat < 0 || d - p.r >= p.dekat); }
    },
  };
}
