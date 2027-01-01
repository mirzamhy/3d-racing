import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAT, RINCI, lisplang, mukaGedung, mukaGudang, mukaRumah, teksturPapan } from './fasad.js';

/** Bangunan Surabaya dari tapak OpenStreetMap: satu bahan, digabung per petak. */

const pecah = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const w3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const DINDING = CAT;
const GENTENG = [0x7a3f2a, 0x864a30, 0x6b3a2a, 0x8f5136, 0x5f382b, 0x74452f, 0x553a30, 0x7d4c38].map(w3);
const SENG = [0x8b8f90, 0x7b8486, 0x9a9b96, 0x5f7480, 0x6f7d72, 0x86776a].map(w3);
const SENG_DINDING = [0xb9bcb8, 0xa8b4ba, 0xc4bda9, 0x8fa0a6, 0xbfc4bb, 0x9aa99b].map(w3);
const JENIS = { genteng: 0, rumah: 1, tinggi: 2, gudang: 3, dak: 4, seng: 5 };

class Tumpuk {
  constructor(isi = 512) { this.n = 0; this.m = 0; this.isi = isi; this.P = new Float32Array(isi * 3); this.N = new Int8Array(isi * 3); this.C = new Uint8Array(isi * 3); this.D = new Float32Array(isi * 4); this.I = new Uint32Array(isi * 2); }
  _tumbuh() { this.isi *= 2; for (const [k, l] of [['P', 3], ['N', 3], ['C', 3], ['D', 4], ['I', 2]]) { const b = new this[k].constructor(this.isi * l); b.set(this[k]); this[k] = b; } }
  segi(titik, uv, warna, jenis, benih) { // segi tiga atau segi empat datar, berlawanan jarum jam dari luar
    if (this.n + 4 > this.isi) this._tumbuh();
    const [a, b, c] = titik, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx = Math.round(nx / l * 127); ny = Math.round(ny / l * 127); nz = Math.round(nz / l * 127);
    const k = this.n, r = warna[0] * 255 + 0.5, g = warna[1] * 255 + 0.5, bl = warna[2] * 255 + 0.5; let q = k * 3, d = k * 4;
    for (let i = 0; i < titik.length; i++) { const p = titik[i]; this.P[q] = p[0]; this.P[q + 1] = p[1]; this.P[q + 2] = p[2]; this.N[q] = nx; this.N[q + 1] = ny; this.N[q + 2] = nz; this.C[q] = r; this.C[q + 1] = g; this.C[q + 2] = bl; q += 3; this.D[d] = uv[i][0]; this.D[d + 1] = uv[i][1]; this.D[d + 2] = jenis; this.D[d + 3] = benih; d += 4; }
    this.n += titik.length; const I = this.I; I[this.m++] = k; I[this.m++] = k + 1; I[this.m++] = k + 2; if (titik.length > 3) { I[this.m++] = k; I[this.m++] = k + 2; I[this.m++] = k + 3; }
  }
  jadi() {
    const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, n * 3), 3, true)); g.setAttribute('aDd', new THREE.BufferAttribute(this.D.slice(0, n * 4), 4)); g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.m), 1)); this.P = this.N = this.C = this.D = this.I = null; return g;
  }
}
const PETAK_JENDELA = { 1: [2.7, 3.35], 2: [3.1, 3.4] }, bulat = (l, s) => Math.max(1, Math.round(l / s)) * s;
/** Menentukan apakah sisi P0-P1 menghadap jalan. hadap = [x, z] titik jalan terdekat. */
const menghadap = (P0, P1, hadap, batas = 0.35) => { const dx = P1[0] - P0[0], dz = P1[1] - P0[1], l = Math.hypot(dx, dz) || 1, ax = hadap[0] - (P0[0] + P1[0]) / 2, az = hadap[1] - (P0[1] + P1[1]) / 2, a = Math.hypot(ax, az) || 1; return (-dz * ax + dx * az) / (l * a) > batas; };

function rumah(T, x, z, y, w, d, sudut, h, jenis, benih, F = null) { // F = { D, hadap, jarak, kota } bila bangunan ini dekat jalan
  const c = Math.cos(sudut), s = Math.sin(sudut), r = pecah(benih), r2 = pecah(benih + 40), r3 = pecah(benih + 90); if (d > w) { return rumah(T, x, z, y, d, w, sudut + Math.PI / 2, h, jenis, benih, F); }
  const t = (u, v, yy) => [x + c * u - s * v, yy, z + s * u + c * v], a = w / 2, b = d / 2, dk = jenis === 0 ? DINDING[Math.floor(r * DINDING.length)] : DINDING[Math.floor(r * DINDING.length)], rt2 = pecah(benih * 0.71 + x * 0.37 + z * 0.11), dt = jenis === 2 ? SENG_DINDING[Math.floor(rt2 * SENG_DINDING.length)] : DINDING[Math.floor(rt2 * DINDING.length)];
  const kd = jenis === 2 ? JENIS.gudang : jenis === 0 || h < 13 ? JENIS.rumah : JENIS.tinggi, dasar = y - 1.2, atas = y + h, muka = [[-a, b, a, b], [a, b, a, -b], [a, -b, -a, -b], [-a, -b, -a, b]];
  const rk = benih + Math.round(Math.abs(x * 3 + z)) % 389, datar = jenis === 1 || r2 > 0.86, seng = jenis === 2 || r2 > 0.68, wa = seng ? SENG[Math.floor(r3 * SENG.length)] : GENTENG[Math.floor(r3 * GENTENG.length)], ka = seng ? JENIS.seng : JENIS.genteng;
  for (const [u0, v0, u1, v1] of muka) {
    const l = Math.hypot(u1 - u0, v1 - v0), p0 = t(u0, v0, 0), p1 = t(u1, v1, 0), P0 = [p0[0], p0[2]], P1 = [p1[0], p1[2]];
    if (F && l > 2.4 && menghadap(P0, P1, F.hadap, F.jarak < 48 ? 0.08 : 0.35)) {
      if (jenis === 2) mukaGudang(T, F.D, P0, P1, y, { h, warna: dt }, rk);
      else if (jenis === 1 || F.kota && F.jarak < 46 && pecah(rk * 0.77) > 0.35) mukaGedung(T, F.D, P0, P1, y, { h, warna: dt, toko: F.kota || pecah(rk * 0.31) > 0.6, infill: Boolean(F.infill) }, rk);
      else mukaRumah(T, F.D, P0, P1, y, { h, warna: dt, atap: wa, jenisAtap: ka, depan: F.jarak - 20 }, rk);
      continue;
    }
    const s = PETAK_JENDELA[kd], lu = s ? bulat(l, s[0]) : l, hv = s ? bulat(h, s[1]) : h; T.segi([t(u0, v0, dasar), t(u1, v1, dasar), t(u1, v1, y), t(u0, v0, y)], [[0, -1.2], [lu, -1.2], [lu, 0], [0, 0]], dt, JENIS.dak, benih); T.segi([t(u0, v0, y), t(u1, v1, y), t(u1, v1, atas), t(u0, v0, atas)], [[0, 0], [lu, 0], [lu, hv], [0, hv]], dt, kd, rk);
  }
  if (datar) { T.segi([t(-a, b, atas), t(a, b, atas), t(a, -b, atas), t(-a, -b, atas)], [[0, 0], [w, 0], [w, d], [0, d]], [0.36, 0.35, 0.33], JENIS.dak, benih); if (h > 20) { const q = Math.min(a, b) * 0.35, e = atas + 3.2; for (const [u0, v0, u1, v1] of [[-q, q, q, q], [q, q, q, -q], [q, -q, -q, -q], [-q, -q, -q, q]]) T.segi([t(u0, v0, atas), t(u1, v1, atas), t(u1, v1, e), t(u0, v0, e)], [[0, 0], [1, 0], [1, 3], [0, 3]], [0.5, 0.49, 0.47], JENIS.dak, benih); T.segi([t(-q, q, e), t(q, q, e), t(q, -q, e), t(-q, -q, e)], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.36, 0.35, 0.33], JENIS.dak, benih); } return; }
  const e = jenis === 2 ? 0.3 : 0.55, A = a + e, B = b + e, ht = B * (jenis === 2 ? 0.22 : 0.52), y0 = atas - e * (jenis === 2 ? 0.2 : 0.45), y1 = y0 + ht, pel = !seng && r > 0.45, R = pel ? Math.max(0, A - B * 0.95) : A, lr = Math.hypot(B, ht);
  T.segi([t(-A, B, y0), t(A, B, y0), t(R, 0, y1), t(-R, 0, y1)], [[-A, 0], [A, 0], [R, lr], [-R, lr]], wa, ka, benih); T.segi([t(A, -B, y0), t(-A, -B, y0), t(-R, 0, y1), t(R, 0, y1)], [[-A, 0], [A, 0], [R, lr], [-R, lr]], wa, ka, benih);
  if (pel) { T.segi([t(A, B, y0), t(A, -B, y0), t(R, 0, y1)], [[-B, 0], [B, 0], [0, lr]], wa, ka, benih); T.segi([t(-A, -B, y0), t(-A, B, y0), t(-R, 0, y1)], [[-B, 0], [B, 0], [0, lr]], wa, ka, benih); }
  else for (const q of [1, -1]) T.segi([t(a * q, b * q, atas), t(a * q, -b * q, atas), t(a * q, 0, y1 - 0.1)], [[0, 0], [d, 0], [d / 2, ht]], dt, JENIS.dak, benih);
  if (F && jenis !== 2) lisplang(T, t, A, B, y0, R, y1, benih, r3 > 0.45 ? [0.62, 0.60, 0.55] : [0.20, 0.11, 0.07]);
}

function blok(T, R, y, h, jenis, benih, dekatJalan = null) {
  const V = []; for (let i = 0; i < R.length; i += 2) V.push(new THREE.Vector2(R[i] / 10, R[i + 1] / 10)); if (THREE.ShapeUtils.area(V) < 0) V.reverse(); // supaya dinding b ke a menghadap ke luar
  const r = pecah(benih), dk = jenis === 2 ? SENG_DINDING[Math.floor(r * SENG_DINDING.length)] : DINDING[Math.floor(r * DINDING.length)], kd = jenis === 2 ? JENIS.gudang : jenis === 1 && h > 13 ? JENIS.tinggi : JENIS.rumah, atas = y + h, n = V.length;
  for (let i = 0; i < n; i++) { const a = V[i], b = V[(i + 1) % n], l = a.distanceTo(b); if (l < 0.2) continue;
    const F = l > 3 ? dekatJalan?.((a.x + b.x) / 2, (a.y + b.y) / 2) : null, P0 = [b.x, b.y], P1 = [a.x, a.y];
    if (F && menghadap(P0, P1, F.hadap, 0.1)) { if (jenis === 2) mukaGudang(T, F.D, P0, P1, y, { h, warna: dk }, benih + i); else mukaGedung(T, F.D, P0, P1, y, { h, warna: dk, toko: F.kota }, benih); continue; }
    const s = PETAK_JENDELA[kd], lu = s ? bulat(l, s[0]) : l, hv = s ? bulat(h, s[1]) : h; T.segi([[b.x, y - 1.2, b.y], [a.x, y - 1.2, a.y], [a.x, y, a.y], [b.x, y, b.y]], [[0, -1.2], [lu, -1.2], [lu, 0], [0, 0]], dk, JENIS.dak, benih); T.segi([[b.x, y, b.y], [a.x, y, a.y], [a.x, atas, a.y], [b.x, atas, b.y]], [[0, 0], [lu, 0], [lu, hv], [0, hv]], dk, kd, benih); T.segi([[b.x, atas, b.y], [a.x, atas, a.y], [a.x, atas + 0.6, a.y], [b.x, atas + 0.6, b.y]], [[0, 0], [lu, 0], [lu, 0.6], [0, 0.6]], dk, JENIS.dak, benih); }
  const wa = jenis === 2 ? SENG[Math.floor(pecah(benih + 9) * SENG.length)] : [0.36, 0.35, 0.33]; for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const q = f.map((i) => [V[i].x, atas, V[i].y]), nrm = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]); if (nrm < 0) q.reverse(); T.segi(q, q.map((p) => [p[0] % 500, p[2] % 500]), wa, jenis === 2 ? JENIS.seng : JENIS.dak, benih); }
}

export function bahanBangunan(time, berjeruji = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), nyala = { value: time.isNight ? 2.15 : time.pjuOn ? (time.awan > 0.85 ? 1.25 : 0.72) : 0.06 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNyala = nyala; sh.uniforms.uPapan = { value: teksturPapan() };
    sh.vertexShader = 'attribute vec4 aDd; varying vec4 vDd; varying vec3 vPosBangun;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDd = aDd; vPosBangun = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vDd; varying vec3 vPosBangun; uniform float uNyala; uniform sampler2D uPapan; float gKas; vec3 gNyala;
      float a21(vec2 p){ p = mod(p, 509.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
      float kotakH(vec2 p, vec2 a, vec2 b, vec2 w){ vec2 q = smoothstep(a - w, a + w, p) * smoothstep(b + w, b - w, p); return q.x * q.y; }
      // Jendela dalam satuan 0..1: kusen gelap, kaca reflektif biru-slate, profil cahaya plafon ruang dalam realistis (Afterglow/A_VUepzxwGA)
      vec4 jendela(vec2 p, vec2 e, float id, float halus){
        vec3 kus = mix(vec3(0.18, 0.20, 0.23), vec3(0.06, 0.065, 0.075), step(0.45, a21(vec2(id, 3.0)))); vec2 t = vec2(0.055, 0.055);
        float kaca = smoothstep(t.x, t.x + e.x, p.x) * smoothstep(1.0 - t.x, 1.0 - t.x - e.x, p.x) * smoothstep(t.y, t.y + e.y, p.y) * smoothstep(1.0 - t.y, 1.0 - t.y - e.y, p.y);
        kaca *= smoothstep(0.018, 0.018 + e.x, abs(p.x - 0.5));
        kaca *= mix(1.0, smoothstep(0.015, 0.015 + e.y, abs(p.y - 0.72)), step(0.42, a21(vec2(id, 9.0))));
        float g = a21(vec2(id, 17.0)), buka = 0.22 + 0.28 * a21(vec2(id, 23.0));
        vec3 dalam = mix(vec3(0.012, 0.016, 0.026), vec3(0.028, 0.036, 0.052), p.y);
        vec3 gor = mix(vec3(0.24, 0.22, 0.20), vec3(0.18, 0.20, 0.23), a21(vec2(id, 31.0))) * (0.65 + 0.22 * sin(p.y * 30.0) * halus);
        dalam = mix(dalam, gor * 0.52, step(0.38, g) * step(buka, abs(p.x - 0.5)));
        dalam *= 1.0 - 0.45 * smoothstep(0.75, 1.0, p.y);
        return vec4(mix(kus * (1.0 - 0.35 * smoothstep(0.88, 1.0, p.y)), dalam, kaca), kaca); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float u = vDd.x, v = vDd.y, jn = floor(vDd.z + 0.5), bn = floor(vDd.w + 0.5); vec2 fw = fwidth(vec2(u, v)) + 1e-4; float halus = 1.0 - smoothstep(0.35, 1.3, max(fw.x, fw.y)); gKas = 0.92; gNyala = vec3(0.0);
        float noda = ng(vec2(u * 0.35 + bn, v * 0.35)); vec3 c = diffuseColor.rgb;
        if (jn < 0.5) { float brs = fract(v / 0.34); c *= 0.74 + 0.42 * noda; c *= 1.0 - 0.30 * smoothstep(0.72, 1.0, brs) * (1.0 - smoothstep(0.06, 0.2, fw.y)); c *= 0.94 + 0.12 * a21(floor(vec2(u / 0.27, v / 0.34))) * (1.0 - smoothstep(0.05, 0.18, fw.y)); }
        else if (jn > 4.5 && jn < 5.5) { c *= 0.80 + 0.30 * noda; c *= 1.0 - 0.16 * smoothstep(0.55, 1.0, abs(fract(u / 0.8) * 2.0 - 1.0)) * (1.0 - smoothstep(0.15, 0.4, fw.x)); gKas = 0.55; }
        else if (jn > 3.5 && jn < 4.5) { c *= 0.78 + 0.34 * noda; }
        else if (jn > 5.5) {
          if (jn < 6.5) {
            float bata = step(0.72, fract(bn * 0.43));
            float natB = max(1.0 - smoothstep(0.015, 0.032, fract(v / 0.14)), 1.0 - smoothstep(0.015, 0.032, fract((u + floor(v / 0.14) * 0.14) / 0.28)));
            float pn = max(1.0 - smoothstep(0.018, 0.042, fract(v / 3.4)), 1.0 - smoothstep(0.018, 0.042, fract(u / 3.2)));
            float drip = smoothstep(0.38, 0.0, fract(v / 3.4)) * 0.14;
            float tie = (1.0 - smoothstep(0.04, 0.08, length(fract(vec2(u / 1.6, v / 1.7)) - 0.5))) * 0.06;
            c *= mix(1.0, 1.0 - 0.15 * natB * halus, bata) * mix(1.0, 1.0 - 0.13 * pn * halus, 1.0 - bata);
            c *= (0.82 + 0.22 * noda - drip * halus - tie * halus);
            c *= mix(0.42, 1.0, smoothstep(-0.15, 1.6, v));
            c *= 1.0 - 0.16 * smoothstep(0.56, 0.92, ng(vec2(u * 1.4 + bn, v * 0.16)));
            gKas = 0.84;
          }
          else if (jn < 7.5) {
            float id = bn + floor(dot(vPosBangun, vec3(0.31, 0.57, 0.43)) * 0.6);
            vec4 k = jendela(vec2(u, v), fw * 1.2, id, 1.0 - smoothstep(0.02, 0.06, fw.x));
            vec3 skyRef = mix(vec3(0.14, 0.20, 0.30), vec3(0.42, 0.26, 0.20), clamp(1.0 - uLangit[7].y, 0.0, 1.0)) * 0.30;
            c = mix(k.rgb, k.rgb + skyRef, k.a * 0.55);
            gKas = mix(0.62, 0.08, k.a);
            float roomOn = step(0.50, a21(vec2(id, 41.0)));
            float ceilGrad = smoothstep(0.28, 0.88, v) * (0.82 + 0.18 * sin(v * 26.0)) * smoothstep(0.08, 0.36, v);
            vec3 wCol = a21(vec2(id, 5.0)) > 0.78 ? vec3(0.72, 0.86, 1.0) : (a21(vec2(id, 7.0)) > 0.42 ? vec3(1.0, 0.68, 0.34) : vec3(0.96, 0.90, 0.78));
            gNyala = wCol * k.a * roomOn * ceilGrad * (0.38 + 0.55 * a21(vec2(id, 43.0))) * uNyala * 0.92;
          }
          else if (jn < 8.5) { float g = abs(fract(v / 0.11) * 2.0 - 1.0); c *= mix(0.86, 0.62 + 0.42 * g, 1.0 - smoothstep(0.03, 0.09, fw.y)) * (0.80 + 0.28 * noda); gKas = 0.52; }
          else if (jn < 9.5) {
            vec2 tl = vec2(fract(u * 4.0), fract(v * 12.0));
            float bezel = smoothstep(0.0, 0.07, min(min(tl.x, 1.0 - tl.x), min(tl.y, 1.0 - tl.y)));
            float topSh = mix(0.62, 1.0, smoothstep(0.0, 0.20, tl.y));
            c = texture2D(uPapan, vec2(u, v)).rgb * (0.68 + 0.32 * bezel) * topSh;
            gNyala = c * max(uNyala, 0.24) * 0.72 * (0.55 + 0.45 * bezel);
            gKas = 0.20;
          }
          else if (jn < 10.5) { float j = 1.0 - smoothstep(0.018, 0.018 + fw.x, abs(fract(u / 0.13) - 0.5) * 0.13); float r = max(1.0 - smoothstep(0.025, 0.025 + fw.y, abs(fract(v / 0.55 + 0.12) - 0.5) * 0.55), j); ${berjeruji ? 'r = mix(r, 0.62, smoothstep(0.05, 0.16, fw.x)); if (r < a21(gl_FragCoord.xy) * 0.9 + 0.05) discard;' : ''} gKas = 0.5; }
          else if (jn < 11.5) { vec2 p = vec2(u, v), q = abs(fract(p * vec2(2.0, 2.5)) - 0.5); float b = smoothstep(0.30, 0.34, max(q.x, q.y)); c *= mix(1.0, 0.70, b * (1.0 - smoothstep(0.05, 0.15, fw.x))) * (0.85 + 0.3 * noda); c = mix(c, vec3(0.6), step(length((p - vec2(0.88, 0.46)) * vec2(1.0, 2.0)), 0.035)); gKas = 0.5; }
          else if (jn < 12.5) {
            // Interior etalase paralaks 4-bay berkusen aluminium gelap + lampu downlight plafon hangat (gaya Afterglow V15 / A_VUepzxwGA)
            vec2 p = vec2(u, v);
            vec3 vDir = normalize(vPosBangun - cameraPosition);
            vec2 pIn = clamp(p + vec2((vDir.x + vDir.z) * 0.055, vDir.y * 0.045), vec2(0.02), vec2(0.98));
            float bay = smoothstep(0.022, 0.022 + fw.x, min(fract(p.x * 4.0), 1.0 - fract(p.x * 4.0)) / 4.0);
            float transom = smoothstep(0.022, 0.022 + fw.y, abs(p.y - 0.72));
            float rg = bay * transom * smoothstep(0.03, 0.03 + fw.y, min(p.y, 1.0 - p.y));
            float rak = step(0.28, fract(pIn.y * 5.0)) * step(pIn.y, 0.72);
            vec2 selR = floor(vec2(pIn.x * 26.0, pIn.y * 5.0)) + bn;
            vec3 isi = mix(vec3(0.095, 0.085, 0.075), vec3(0.36, 0.29, 0.22) * (0.58 + a21(selR)) * (vec3(0.68) + 0.65 * vec3(a21(selR + 2.0), a21(selR + 4.0), a21(selR + 6.0))), rak);
            float pend = smoothstep(0.095, 0.015, length((pIn - vec2(0.25, 0.86)) * vec2(1.8, 1.0))) + smoothstep(0.095, 0.015, length((pIn - vec2(0.50, 0.86)) * vec2(1.8, 1.0))) + smoothstep(0.095, 0.015, length((pIn - vec2(0.75, 0.86)) * vec2(1.8, 1.0)));
            isi += vec3(1.0, 0.86, 0.58) * clamp(pend, 0.0, 1.0) * 0.96;
            vec3 skyRef = mix(vec3(0.14, 0.20, 0.28), vec3(0.45, 0.26, 0.20), clamp(1.0 - uLangit[7].y, 0.0, 1.0)) * 0.26;
            c = mix(vec3(0.09, 0.10, 0.115), isi * 0.72 + skyRef, rg); gKas = mix(0.40, 0.10, rg);
            gNyala = isi * vec3(1.0, 0.86, 0.62) * rg * min(max(uNyala, 0.50), 1.35) * 1.55;
          }
          else {
            // Blade sign neon vertikal 1:6 kaca gelap berbingkai baja menempel fasad
            vec2 tl = vec2(fract((u - 0.75) * 16.0), fract(v * 2.0));
            float bezel = smoothstep(0.0, 0.06, min(min(tl.x, 1.0 - tl.x), min(tl.y, 1.0 - tl.y)));
            c = texture2D(uPapan, vec2(u, v)).rgb * (0.65 + 0.35 * bezel);
            float lum = dot(c, vec3(0.299, 0.587, 0.114));
            float nGlow = smoothstep(0.08, 0.32, lum);
            gNyala = c * nGlow * (uNyala > 1.6 ? 2.65 : uNyala > 0.5 ? 1.25 : 0.14);
            gKas = 0.14;
          }
        }
        else {
          vec2 sel = jn < 1.5 ? vec2(2.7, 3.35) : jn < 2.5 ? vec2(3.1, 3.4) : vec2(5.5, 8.0); vec2 id = floor(vec2(u, v) / sel), q = fract(vec2(u, v) / sel) * sel; float ac = a21(id + bn * 1.7), jd = 0.0, rata; vec2 lw = max(fw * 0.7, vec2(0.02));
          c *= 0.80 + 0.24 * noda; c *= mix(0.48, 1.0, smoothstep(-0.15, 1.35, v)); // contact AO lembap di kaki dinding
          c *= 1.0 - 0.12 * smoothstep(0.60, 0.94, ng(vec2(u * 1.2 + bn, v * 0.15)));
          if (jn < 1.5) { jd = kotakH(q, vec2(0.72, 0.95), vec2(1.98, 2.25), lw) * step(0.34, ac); jd = max(jd, id.y < 0.5 ? kotakH(q, vec2(0.85, 0.0), vec2(1.75, 2.15), lw) * step(0.80, ac) : 0.0); rata = 0.15; c *= 1.0 - 0.25 * smoothstep(0.10, 0.0, abs(q.y - 3.25)) * halus; }
          else if (jn < 2.5) {
            // Fasad menara modern: pilar struktural beton/baja vertikal + mullion + spandrel horizontal (tanpa belang penuh!)
            float band = smoothstep(0.62, 0.76, q.y) * smoothstep(3.14, 2.98, q.y);
            float pier = smoothstep(0.18, 0.28, abs(fract(u / 3.1) - 0.5) * 3.1);
            float mull = smoothstep(0.04, 0.08, abs(fract(u / 1.55) - 0.5) * 1.55);
            jd = band * mix(0.76, pier * mull, halus);
            rata = 0.52;
            vec3 spCol = mix(c * 0.64, vec3(0.13, 0.145, 0.165), 0.55) * mix(0.72, 1.0, smoothstep(2.98, 2.50, q.y));
            c = mix(spCol, c * 0.80, band * 0.15);
          }
          else { c *= 1.0 - 0.14 * step(0.5, fract(u / 0.5)) * (1.0 - smoothstep(0.1, 0.3, fw.x)); jd = kotakH(vec2(q.x, v), vec2(0.6, 5.2), vec2(4.9, 6.2), lw); rata = 0.08; }
          if (v < -0.1) jd = 0.0; jd = mix(rata, jd, halus); vec3 kc = jn >= 1.5 && jn < 2.5 ? vec3(0.015, 0.025, 0.042) : mix(vec3(0.014, 0.020, 0.032), vec3(0.042, 0.052, 0.068), a21(id + 3.3));
          float tr = step(0.55, fract(bn * 0.37)); vec2 ja = jn < 1.5 ? vec2(0.72, 0.95) : mix(vec2(0.45, 0.76), vec2(0.18, 0.62), tr), jb = jn < 1.5 ? vec2(1.98, 2.25) : mix(vec2(2.65, 2.98), vec2(2.92, 3.14), tr);
          float wy = jn < 2.5 ? clamp((q.y - ja.y) / max(jb.y - ja.y, 0.01), 0.0, 1.0) : 0.5;
          if (jn < 1.5 && jd > 0.5 && halus > 0.02) { vec4 k = jendela(clamp((q - ja) / (jb - ja), 0.0, 1.0), fw * 1.2, a21(id + bn) * 97.0, 0.0); kc = mix(kc, k.rgb, halus); }
          vec3 skyRef = mix(vec3(0.14, 0.20, 0.30), vec3(0.42, 0.26, 0.20), clamp(1.0 - uLangit[7].y, 0.0, 1.0)) * 0.28;
          c = mix(c, kc + skyRef * (jn >= 1.5 && jn < 2.5 ? 0.82 : 0.62), jd); gKas = mix(0.88, jn >= 1.5 && jn < 2.5 ? 0.09 : 0.12, jd * halus);
          float ceilBand = smoothstep(0.24, 0.88, wy) * (0.82 + 0.18 * sin(wy * 26.0)) * smoothstep(0.05, 0.34, wy);
          if (jn >= 1.5 && jn < 2.5) {
            float bayHash = a21(id * 1.37 + bn * 2.13);
            float roomLit = step(0.62, bayHash) * (0.42 + 0.58 * a21(id + bn + 11.0));
            float blind = 0.72 + 0.28 * sin(q.x * 4.8 + bayHash * 12.0);
            vec3 wCol = a21(id + bn + 4.0) > 0.74 ? vec3(0.72, 0.86, 1.0) : (a21(id + bn + 7.0) > 0.42 ? vec3(1.0, 0.68, 0.34) : vec3(0.96, 0.90, 0.78));
            gNyala = wCol * jd * roomLit * blind * mix(0.72, ceilBand, halus) * uNyala * 0.58;
          } else {
            float hd = step(0.52, a21(id * 1.31 + bn));
            vec3 wCol = a21(id + bn + 8.0) > 0.78 ? vec3(0.72, 0.86, 1.0) : (a21(id + bn + 2.0) > 0.45 ? vec3(1.0, 0.68, 0.34) : vec3(0.96, 0.90, 0.78));
            gNyala = wCol * jd * mix(0.28, hd, halus) * mix(0.75, ceilBand, halus) * (0.34 + 0.58 * a21(id + 5.0)) * uNyala * 0.72;
          }
          // Etalase toko lantai dasar otomatis pada sisi dinding non-depan gedung bertingkat kota
          if (((jn >= 1.5 && jn < 2.5) || (jn >= 0.5 && jn < 1.5 && bn >= 5000.0)) && v > 0.06 && v < 3.16) {
            float bayIdx = floor(u / 3.1);
            float bayU = fract(u / 3.1);
            float sfPier = smoothstep(0.08, 0.13, min(bayU, 1.0 - bayU));
            float sfMull = smoothstep(0.025, 0.055, abs(bayU - 0.5));
            float sfTransom = smoothstep(0.04, 0.10, abs(v - 2.38));
            float sfV = smoothstep(0.08, 0.18, v) * smoothstep(3.16, 2.94, v);
            float sfGlass = sfPier * sfMull * sfTransom * sfV;
            float sfOpen = step(0.32, a21(vec2(bayIdx + bn * 1.3, 17.0)));
            float sfRak = step(0.34, fract(v * 1.8)) * step(v, 2.30);
            vec2 sfId = floor(vec2(u * 2.0, v * 1.8)) + bn;
            vec3 sfCol = mix(vec3(0.055, 0.050, 0.048), vec3(0.28, 0.21, 0.14) * (0.55 + 0.55 * a21(sfId)), sfRak);
            sfCol += vec3(0.95, 0.78, 0.52) * smoothstep(2.05, 2.86, v) * 0.36;
            vec3 sfDark = vec3(0.018, 0.024, 0.034) + skyRef * 0.75;
            c = mix(vec3(0.08, 0.088, 0.10), mix(sfDark, sfCol * 0.62 + skyRef * 0.45, sfOpen), sfGlass);
            gKas = mix(0.45, 0.10, sfGlass);
            gNyala = max(gNyala, sfCol * vec3(1.0, 0.84, 0.58) * sfGlass * sfOpen * min(max(uNyala, 0.35), 1.45) * 0.52);
          }
        }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gKas;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gNyala;');
  };
  m.customProgramCacheKey = () => 'bangunan_rinci_v4_' + berjeruji;
  return m;
}

/** Masjid Nasional Al-Akbar: kubah biru hijau 54 m, empat kubah pengiring, menara 99 m. */
function alAkbar(x, y, z) {
  const g = new THREE.Group(), std = (c, r = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide, ...o }), mPutih = std(0xd8d6cc, 0.7), mGelap = std(0x39464a, 0.35), add = (geo, m, a = 0, b = 0, c = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(a, b, c); o.castShadow = true; g.add(o); return o; };
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const k = c.getContext('2d'); k.fillStyle = '#2f7f86'; k.fillRect(0, 0, 512, 256); for (let j = -1; j < 17; j++) for (let i = -1; i < 33; i++) { const a = i * 16 + (j % 2 ? 8 : 0), b = j * 16; k.fillStyle = ['#2a7480', '#3d949a', '#5aa9a6', '#24626f'][(i * 7 + j * 3 + 40) % 4]; k.beginPath(); k.moveTo(a, b - 15); k.lineTo(a + 8, b); k.lineTo(a, b + 15); k.lineTo(a - 8, b); k.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); t.anisotropy = 4;
  const mKubah = new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, side: THREE.DoubleSide }), kubah = (r, tinggi) => { const p = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.01, r * Math.pow(Math.cos(a), 0.86) * (1 + 0.05 * Math.sin(u * Math.PI * 1.1))), tinggi * Math.pow(Math.sin(a), 1.06))); } return new THREE.LatheGeometry(p, 56); };
  const bg = (w, d, h, yy) => { add(new THREE.BoxGeometry(w, h, d), mPutih, 0, yy + h / 2, 0); const n = Math.round(w / 7); const L = []; for (const [q, s] of [[0, 1], [1, 1], [0, -1], [1, -1]]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, o = new THREE.BoxGeometry(q ? 0.5 : w / n * 0.6, h * 0.62, q ? d / n * 0.6 : 0.5); o.translate(q ? s * w / 2 : u * w, yy + h * 0.46, q ? u * d : s * d / 2); L.push(o); } add(mergeGeometries(L), mGelap); };
  bg(128, 118, 12, 0); bg(88, 84, 9, 12); add(new THREE.CylinderGeometry(28.5, 29.5, 7, 56), mPutih, 0, 24.5, 0); add(kubah(27.5, 36), mKubah, 0, 27.5, 0); add(new THREE.CylinderGeometry(0.25, 0.5, 8, 8), mPutih, 0, 67, 0);
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { add(new THREE.CylinderGeometry(10.5, 11, 5, 32), mPutih, a * 45, 14.5, b * 41); add(kubah(10, 12.5), mKubah, a * 45, 17, b * 41); }
  const mx = 78, mz = -52; add(new THREE.CylinderGeometry(3.4, 4.6, 74, 20), mPutih, mx, 37, mz); add(new THREE.CylinderGeometry(6.4, 4.2, 5, 24), mPutih, mx, 74, mz); add(new THREE.CylinderGeometry(6, 6, 3.2, 24), mGelap, mx, 78, mz); add(new THREE.CylinderGeometry(3, 3.4, 9, 20), mPutih, mx, 84, mz); add(kubah(3.6, 7), mKubah, mx, 88.5, mz); add(new THREE.CylinderGeometry(0.12, 0.3, 5, 8), mPutih, mx, 97, mz);
  const per = new Map(); for (const o of g.children) { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; q.applyMatrix4(o.matrix); if (!per.has(o.material)) per.set(o.material, []); per.get(o.material).push(q); }
  const satu = new THREE.Group(); for (const [mt, a] of per) { const o = new THREE.Mesh(mergeGeometries(a), mt); o.castShadow = o.receiveShadow = true; satu.add(o); }
  satu.position.set(x, y, z); satu.rotation.y = 0.42; return satu; // menghadap kiblat
}

/** Tugu Pahlawan Surabaya: tugu paku terbalik putih beralur 10 setinggi 41,15 m di pusat kota. */
function tuguPahlawan(x, y, z, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.55 });
  const mBatu = new THREE.MeshStandardMaterial({ color: 0x7b7870, roughness: 0.85 });
  const mHijau = new THREE.MeshStandardMaterial({ color: 0x2c4b22, roughness: 0.92 });
  const add = (geo, m, yy) => { const o = new THREE.Mesh(geo, m); o.position.y = yy; o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.CylinderGeometry(20, 21, 0.5, 24), mHijau, 0.25);
  add(new THREE.CylinderGeometry(9.5, 11.2, 1.4, 16), mBatu, 1.1);
  add(new THREE.CylinderGeometry(6.2, 7.6, 2.2, 16), mPutih, 2.8);
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const r = 3.2 * Math.pow(1 - u, 0.72) + 0.14;
    pts.push(new THREE.Vector2(r, u * 37.2));
  }
  const badan = new THREE.LatheGeometry(pts, 20);
  const p = badan.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), pz = p.getZ(i), ang = Math.atan2(pz, px);
    const alur = 1 + 0.085 * Math.cos(ang * 10);
    p.setX(i, px * alur); p.setZ(i, pz * alur);
  }
  badan.computeVertexNormals();
  add(badan, mPutih, 3.8);
  // Museum Sepuluh Nopember (piramida kaca-beton ikonik di halaman samping Tugu Pahlawan)
  const mKacaMus = new THREE.MeshStandardMaterial({ color: 0x223b4f, roughness: 0.18, metalness: 0.65, emissive: time.pjuOn ? 0x3b6e91 : 0, emissiveIntensity: time.isNight ? 0.9 : 0.25 });
  const pir = new THREE.Mesh(new THREE.ConeGeometry(13.5, 9.8, 4), mKacaMus); pir.rotation.y = Math.PI / 4; pir.position.set(22, 4.9, 6); pir.castShadow = true; g.add(pir);
  const bingkai = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.1, 18.5), mBatu); bingkai.position.set(22, 0.55, 6); g.add(bingkai);
  const pTugu = papanLandmark('TUGU PAHLAWAN', 'MUSEUM 10 NOPEMBER · SURABAYA', '#1d1212', '#ffffff', '#e6392e', time, 22, 3.8);
  pTugu.position.set(0, 4.2, 12.2); g.add(pTugu);
  const pTugu2 = pTugu.clone(); pTugu2.position.set(0, 4.2, -12.2); pTugu2.rotation.y = Math.PI; g.add(pTugu2);
  if (time.pjuOn) {
    const uplight = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.35, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.8, 4.4, 2.2) }));
    uplight.position.y = 4.05; g.add(uplight);
  }
  g.position.set(x, y, z);
  return g;
}

/** Papan nama gedung/landmark menyala (CanvasTexture PBR + emissive malam). */
function papanLandmark(teksUtama, subTeks, bg, fg, aksen, time, w = 26, h = 4.6) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
  const k = c.getContext('2d');
  k.fillStyle = bg; k.fillRect(0, 0, 1024, 192);
  k.strokeStyle = aksen; k.lineWidth = 8; k.strokeRect(8, 8, 1008, 176);
  k.fillStyle = fg; k.textAlign = 'center'; k.textBaseline = 'middle';
  k.font = '700 76px Bahnschrift, "Segoe UI", sans-serif';
  k.fillText(teksUtama, 512, subTeks ? 78 : 98, 960);
  if (subTeks) {
    k.fillStyle = aksen; k.font = '600 38px Bahnschrift, "Segoe UI", sans-serif';
    k.fillText(subTeks, 512, 146, 940);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({
    map: t, roughness: 0.28, metalness: 0.12,
    emissive: 0xffffff, emissiveMap: t,
    emissiveIntensity: time.isNight ? 2.4 : time.pjuOn ? 0.95 : 0.12,
  });
  const mFrame = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.45, metalness: 0.65 });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.42), [mFrame, mFrame, mFrame, mFrame, m, mFrame]);
}

/** Tekstur fasad kaca gedung pencakar langit modern Surabaya. */
function bahanMenaraKaca(warnaDasar, warnaKaca, aksenMalam, time) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const k = c.getContext('2d');
  k.fillStyle = warnaDasar; k.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 16) {
    k.fillStyle = warnaKaca; k.fillRect(0, y + 3, 256, 11);
    for (let x = 0; x < 256; x += 16) {
      const rnd = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const f = rnd - Math.floor(rnd);
      if (f > 0.62 && time.pjuOn) {
        k.fillStyle = f > 0.85 ? '#d8eeff' : aksenMalam;
        k.fillRect(x + 2, y + 4, 12, 9);
      }
      k.fillStyle = warnaDasar; k.fillRect(x, y, 2, 16);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 5);
  return new THREE.MeshStandardMaterial({
    map: t, roughness: 0.22, metalness: 0.55,
    emissive: time.pjuOn ? new THREE.Color(aksenMalam) : new THREE.Color(0),
    emissiveMap: t, emissiveIntensity: time.isNight ? 0.95 : time.pjuOn ? 0.28 : 0,
  });
}

/** Tunjungan Plaza (TP 1-6): podium mal megah + menara kaca TP5 (172 m) & TP6 (196 m) + papan menyala. */
function tunjunganPlaza(x, y, z, time) {
  const g = new THREE.Group();
  const mPodium = new THREE.MeshStandardMaterial({ color: 0xded9ce, roughness: 0.65 });
  const mKacaGelap = new THREE.MeshStandardMaterial({ color: 0x1e3244, roughness: 0.18, metalness: 0.72, emissive: time.pjuOn ? 0x22384c : 0, emissiveIntensity: time.isNight ? 0.8 : 0.25 });
  const mKacaTP5 = bahanMenaraKaca('#25313d', '#1c425e', '#ffd490', time);
  const mKacaTP6 = bahanMenaraKaca('#d0d5db', '#274d6e', '#ffe0a8', time);
  const mHotel = bahanMenaraKaca('#cfc5b4', '#2c3d48', '#ffca7a', time);
  const mEmas = new THREE.MeshStandardMaterial({ color: 0xdca738, roughness: 0.3, metalness: 0.82, emissive: time.pjuOn ? 0xdca738 : 0, emissiveIntensity: time.isNight ? 1.2 : 0.2 });

  const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Podium TP 1-6 berlapis pita kaca & kanopi atrium emas
  add(new THREE.BoxGeometry(82, 24, 118), mPodium, 0, 12, 0);
  add(new THREE.BoxGeometry(84, 5.5, 120), mKacaGelap, 0, 15, 0);
  add(new THREE.BoxGeometry(84, 5.0, 120), mKacaGelap, 0, 7.5, 0);
  add(new THREE.BoxGeometry(10, 1.4, 34), mEmas, 43, 8.2, 0);
  // Menara TP 6 (One Icon Residence, 196 m) + sirip vertikal LED
  add(new THREE.BoxGeometry(28, 172, 26), mKacaTP6, -12, 24 + 86, -26);
  add(new THREE.BoxGeometry(30, 3.2, 28), mEmas, -12, 196, -26);
  // Menara TP 5 (Pakuwon Center, 172 m)
  add(new THREE.BoxGeometry(30, 148, 25), mKacaTP5, 16, 24 + 74, 14);
  add(new THREE.BoxGeometry(32, 2.8, 27), mEmas, 16, 172, 14);
  // Jembatan langit kaca (Skybridge) menghubungkan TP 5 & TP 6 + kubah atrium
  const sky = new THREE.Mesh(new THREE.BoxGeometry(10, 5.5, 24), mKacaGelap); sky.position.set(2, 33, -6); sky.rotation.y = -0.58; g.add(sky);
  const kubahAtrium = new THREE.Mesh(new THREE.SphereGeometry(14, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mKacaGelap); kubahAtrium.position.set(14, 24, -18); g.add(kubahAtrium);
  if (time.pjuOn) {
    const mFinGold = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(12.0, 8.2, 2.2) : new THREE.Color(4.2, 3.0, 1.0) });
    const mFinCyan = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(2.2, 9.5, 14.0) : new THREE.Color(1.0, 3.2, 4.5) });
    for (const [fx, fy, fz, fh, fm] of [[2.2, 110, -26, 168, mFinGold], [-26.2, 110, -26, 168, mFinGold], [31.2, 98, 14, 144, mFinCyan], [16, 98, 26.7, 144, mFinCyan]]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, fh, 0.45), fm); strip.position.set(fx, fy, fz); g.add(strip);
    }
  }
  // Menara Sheraton / TP 4 (94 m)
  add(new THREE.BoxGeometry(26, 72, 34), mHotel, -18, 24 + 36, 36);
  // Papan neon "TUNJUNGAN PLAZA" menghadap Jl. Basuki Rahmat (+X) & Jl. Embong Malang (-Z)
  const pTimur = papanLandmark('TUNJUNGAN PLAZA', 'SURABAYA · TP 1 – 6', '#0c192b', '#ffffff', '#f5b51c', time, 36, 6.2);
  pTimur.position.set(42.2, 21.8, 0); pTimur.rotation.y = Math.PI / 2; g.add(pTimur);
  const pUtara = papanLandmark('TUNJUNGAN PLAZA', 'JL. BASUKI RAHMAT · EMBONG MALANG', '#0c192b', '#ffffff', '#f5b51c', time, 34, 5.8);
  pUtara.position.set(0, 21.8, -60.2); pUtara.rotation.y = Math.PI; g.add(pUtara);
  g.position.set(x, y, z);
  return g;
}

/** Pakuwon Mall & Supermal PTC (Surabaya Barat): podium mal luas + 3 menara hunian kaca modern. */
function pakuwonMall(x, y, z, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.55 });
  const mKaca = new THREE.MeshStandardMaterial({ color: 0x1f3c56, roughness: 0.16, metalness: 0.72, emissive: time.pjuOn ? 0x264866 : 0, emissiveIntensity: time.isNight ? 0.85 : 0.2 });
  const mMenara = bahanMenaraKaca('#dfe2e6', '#214563', '#ffe2ad', time);
  const mAksen = new THREE.MeshStandardMaterial({ color: 0x163252, roughness: 0.35, metalness: 0.5 });
  const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(92, 22, 146), mPutih, 0, 11, 0);
  add(new THREE.BoxGeometry(94, 8, 148), mKaca, 0, 12, 0);
  add(new THREE.BoxGeometry(96, 2.2, 150), mAksen, 0, 22.5, 0);
  // 3 Menara residensial ikonik di atas Pakuwon Mall (Anderson, Benson, La Riz)
  add(new THREE.BoxGeometry(24, 130, 22), mMenara, -12, 22 + 65, -44);
  add(new THREE.BoxGeometry(26, 152, 24), mMenara, -8, 22 + 76, 0);
  add(new THREE.BoxGeometry(24, 138, 22), mMenara, -12, 22 + 69, 44);
  const pTimur = papanLandmark('PAKUWON MALL', 'SURABAYA BARAT · SUPERMAL PTC', '#0d213d', '#ffffff', '#f5b51c', time, 42, 6.8);
  pTimur.position.set(47.2, 19.5, 0); pTimur.rotation.y = Math.PI / 2; g.add(pTimur);
  g.position.set(x, y, z);
  return g;
}

/** Ciputra World Surabaya (Jl. Mayjen Sungkono): podium modern + menara kembar kaca. */
function ciputraWorld(x, y, z, time) {
  const g = new THREE.Group();
  const mPodium = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, roughness: 0.52, metalness: 0.2 });
  const mMenara = bahanMenaraKaca('#2b333c', '#234a66', '#ffd285', time);
  const mEmas = new THREE.MeshStandardMaterial({ color: 0xd9a132, roughness: 0.28, metalness: 0.8 });
  const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(88, 22, 58), mPodium, 0, 11, 0);
  add(new THREE.BoxGeometry(90, 2.2, 60), mEmas, 0, 22.5, 0);
  add(new THREE.BoxGeometry(24, 146, 22), mMenara, -22, 22 + 73, 0);
  add(new THREE.BoxGeometry(24, 128, 22), mMenara, 20, 22 + 64, 0);
  const pUtara = papanLandmark('CIPUTRA WORLD', 'JL. MAYJEN SUNGKONO · SURABAYA', '#121b2b', '#ffffff', '#f5b51c', time, 36, 5.6);
  pUtara.position.set(0, 19.2, -30.2); pUtara.rotation.y = Math.PI; g.add(pUtara);
  g.position.set(x, y, z);
  return g;
}

/** Patung Sura & Baya (KBS / Jl. Raya Darmo): taman bundar, tugu batu, & patung hiu-buaya melengkung ikonik. */
function patungSuraBaya(x, y, z, time) {
  const g = new THREE.Group();
  const mTaman = new THREE.MeshStandardMaterial({ color: 0x2c5624, roughness: 0.92 });
  const mBatu = new THREE.MeshStandardMaterial({ color: 0x8e8a82, roughness: 0.8 });
  const mPerunggu = new THREE.MeshStandardMaterial({ color: 0x627366, roughness: 0.38, metalness: 0.72 });
  const add = (geo, mat, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.CylinderGeometry(20, 21, 0.5, 24), mTaman, 0, 0.25, 0);
  add(new THREE.CylinderGeometry(7.2, 8.8, 2.6, 16), mBatu, 0, 1.55, 0);
  add(new THREE.CylinderGeometry(4.2, 5.4, 3.2, 16), mBatu, 0, 4.4, 0);
  // Siluet Sura (hiu melengkung naik) & Baya (buaya melingkar berlawanan)
  const kSura = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.6, 5.5, 0), new THREE.Vector3(-3.8, 12.5, 1.4), new THREE.Vector3(-0.6, 18.2, 0.8), new THREE.Vector3(2.4, 15.8, -0.6)]);
  const kBaya = new THREE.CatmullRomCurve3([new THREE.Vector3(2.6, 5.5, 0), new THREE.Vector3(3.8, 11.8, -1.4), new THREE.Vector3(0.8, 17.0, -0.8), new THREE.Vector3(-2.2, 13.8, 0.6)]);
  add(new THREE.TubeGeometry(kSura, 20, 1.05, 10, false), mPerunggu, 0, 0, 0);
  add(new THREE.TubeGeometry(kBaya, 20, 1.12, 10, false), mPerunggu, 0, 0, 0);
  // Sirip punggung hiu, sirip dada, moncong & gerigi punggung buaya
  const sr1 = new THREE.ConeGeometry(1.05, 3.4, 4); sr1.rotateZ(0.65); add(sr1, mPerunggu, -3.7, 13.8, 1.4);
  const sr2 = new THREE.ConeGeometry(0.75, 2.4, 4); sr2.rotateZ(-0.9); add(sr2, mPerunggu, -1.5, 10.6, 2.1);
  const mnc = new THREE.ConeGeometry(0.95, 2.6, 5); mnc.rotateZ(1.05); add(mnc, mPerunggu, -2.5, 14.2, 0.8);
  for (let i = 0; i < 6; i++) {
    const pt = kBaya.getPoint(0.2 + i * 0.12);
    const sc = new THREE.ConeGeometry(0.45, 0.9, 4); add(sc, mPerunggu, pt.x + 0.55, pt.y + 0.65, pt.z - 0.35);
  }
  const pSign = papanLandmark('S U R A B A Y A', 'PATUNG SURA & BAYA · KBS DARMO', '#0d4a2b', '#ffffff', '#f5b51c', time, 14, 3.2);
  pSign.position.set(0, 3.6, 9.2); g.add(pSign);
  const pSign2 = pSign.clone(); pSign2.position.set(9.2, 3.6, 0); pSign2.rotation.y = Math.PI / 2; g.add(pSign2);
  if (time.pjuOn) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 0.25, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.6, 1.8) }));
    up.position.y = 6.0; g.add(up);
  }
  g.position.set(x, y, z);
  return g;
}

/** Jembatan Nasional Suramadu: dua menara kabel pancang putih setinggi 140 m membentang di atas Selat Madura. */
function jembatanSuramadu(x, y, z, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.45 });
  const mDek = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.78 });
  const mKabel = new THREE.MeshStandardMaterial({
    color: 0xe6eef2, roughness: 0.35, metalness: 0.5,
    emissive: time.pjuOn ? new THREE.Color(0xffc055) : new THREE.Color(0),
    emissiveIntensity: time.isNight ? 2.4 : time.pjuOn ? 0.8 : 0,
  });
  const mCahaya = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(12, 8.5, 3.2) : new THREE.Color(3.5, 2.8, 1.5) });
  const nk = (geo) => (geo.index ? geo.toNonIndexed() : geo);
  const batang = (a, b, r) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const geo = new THREE.CylinderGeometry(r, r, d.length(), 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return nk(geo);
  };
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  const beton = [], kabel = [];
  // Dek jembatan membentang 1.150 m ke utara (-Z) menuju Madura
  beton.push(nk(new THREE.BoxGeometry(24, 3.6, 1150).translate(0, 32, -520)));
  // Dua menara A-frame 140 m berjarak 434 m (bentang utama asli Suramadu!)
  for (const zP of [-320, -754]) {
    for (const s of [-1, 1]) {
      beton.push(batang(V(s * 18, 0, zP), V(s * 12, 82, zP), 3.4));
      beton.push(batang(V(s * 12, 82, zP), V(s * 5.2, 140, zP), 2.5));
    }
    beton.push(nk(new THREE.BoxGeometry(36, 4.5, 5.5).translate(0, 30, zP)));
    beton.push(nk(new THREE.BoxGeometry(26, 4.0, 4.8).translate(0, 82, zP)));
    beton.push(nk(new THREE.BoxGeometry(15, 4.5, 4.5).translate(0, 134, zP)));
    // Kipas kabel pancang (cable stays) ke kiri & kanan dek
    for (let i = 1; i <= 9; i++) {
      const topY = 86 + i * 5.4, distZ = 24 + i * 21;
      for (const s of [-1, 1]) {
        kabel.push(batang(V(s * (11.5 - i * 0.65), topY, zP), V(s * 11.5, 33.5, zP - distZ), 0.24));
        kabel.push(batang(V(s * (11.5 - i * 0.65), topY, zP), V(s * 11.5, 33.5, zP + distZ), 0.24));
      }
    }
  }
  // Pilar pendekatan beton di atas laut
  for (const zT of [-40, -135, -225, -860, -960, -1060]) {
    for (const s of [-9, 9]) beton.push(nk(new THREE.BoxGeometry(3.2, 31, 4.2).translate(s, 15.5, zT)));
  }
  const mMen = new THREE.Mesh(mergeGeometries(beton), mPutih); mMen.castShadow = false; g.add(mMen);
  g.add(new THREE.Mesh(mergeGeometries(kabel), mKabel));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 1150).translate(0, 33.9, -520), mDek));
  if (time.pjuOn) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.9, 1150).translate(0, 31.8, -520), mCahaya);
    g.add(strip);
    const mMahkota = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(15, 2.2, 1.8) : new THREE.Color(5, 1.0, 0.8) });
    for (const zP of [-320, -754]) {
      const mh = new THREE.Mesh(new THREE.BoxGeometry(16, 1.6, 5.2).translate(0, 136.5, zP), mMahkota);
      g.add(mh);
    }
  }
  // Portal Gerbang Penyambutan Suramadu di sisi Surabaya
  const pSura = papanLandmark('JEMBATAN NASIONAL SURAMADU', 'SURABAYA · SELAT MADURA · MADURA', '#7a1114', '#ffffff', '#f5c024', time, 28, 4.6);
  pSura.position.set(0, 41.5, -18); g.add(pSura);
  g.position.set(x, Math.max(0, y), z);
  g.rotation.y = -0.07; // sedikit miring ke utara-timur mengikuti sumbu asli Jembatan Suramadu!
  return g;
}

/** Tugu Suro & Boyo di Taman Suroboyo (Pantai Kenjeran, 25,6 m): patung raksasa hiu & buaya menghadap Selat Madura. */
function tuguSuroboyoKenjeran(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPlaza = new THREE.MeshStandardMaterial({ color: 0xd0ccc2, roughness: 0.75 });
  const mBatu = new THREE.MeshStandardMaterial({ color: 0x9b978f, roughness: 0.65 });
  const mPatung = new THREE.MeshStandardMaterial({ color: 0xdde0de, roughness: 0.36, metalness: 0.42 });
  const mEmas = new THREE.MeshStandardMaterial({ color: 0xe6b43c, roughness: 0.32, metalness: 0.75 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Pelataran bundar Taman Suroboyo & alas tugu setinggi 7,5 m
  add(new THREE.CylinderGeometry(16, 17.5, 0.7, 24), mPlaza, 0, 0.35, 0);
  add(new THREE.CylinderGeometry(7.2, 8.8, 2.4, 8), mBatu, 0, 1.9, 0);
  add(new THREE.CylinderGeometry(4.4, 6.0, 4.6, 8), mBatu, 0, 5.4, 0);
  add(new THREE.CylinderGeometry(4.8, 4.8, 0.45, 8), mEmas, 0, 7.8, 0);
  // Tubuh raksasa Sura (hiu melompat ke puncak 25,6 m) & Baya (buaya melingkar kokoh)
  const kSura = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.6, 7.8, 0.6), new THREE.Vector3(-4.8, 15.8, 1.8), new THREE.Vector3(-1.4, 24.4, 0.6), new THREE.Vector3(2.8, 22.8, -0.8)]);
  const kBaya = new THREE.CatmullRomCurve3([new THREE.Vector3(2.8, 7.8, -0.6), new THREE.Vector3(4.8, 14.8, -1.8), new THREE.Vector3(1.2, 22.6, -0.8), new THREE.Vector3(-2.8, 19.2, 0.9)]);
  add(new THREE.TubeGeometry(kSura, 24, 1.45, 12, false), mPatung);
  add(new THREE.TubeGeometry(kBaya, 24, 1.55, 12, false), mPatung);
  // Sirip punggung, sirip dada, moncong & gerigi punggung khas Tugu Suro & Boyo Kenjeran
  const sirip = new THREE.ConeGeometry(1.5, 4.6, 4); sirip.rotateZ(0.58); add(sirip, mPatung, -4.9, 17.6, 1.8);
  const siripDada = new THREE.ConeGeometry(1.0, 3.4, 4); siripDada.rotateZ(-1.05); add(siripDada, mPatung, -3.5, 13.0, 2.6);
  const ekor = new THREE.ConeGeometry(1.7, 5.0, 4); ekor.rotateZ(-0.45); add(ekor, mPatung, 3.6, 24.8, -1.0);
  const rahang = new THREE.ConeGeometry(1.2, 3.2, 5); rahang.rotateZ(1.1); add(rahang, mPatung, -3.4, 19.6, 1.1);
  for (let i = 0; i < 6; i++) {
    const pt = kBaya.getPoint(0.2 + i * 0.12);
    const sc = new THREE.ConeGeometry(0.55, 1.15, 4); add(sc, mPatung, pt.x + 0.7, pt.y + 0.85, pt.z - 0.45);
  }
  const pSign = papanLandmark('TUGU SURO & BOYO', 'TAMAN SUROBOYO · PANTAI KENJERAN', '#0a3358', '#ffffff', '#f5b51c', time, 18, 3.6);
  pSign.position.set(0, 4.4, 8.2); g.add(pSign);
  const pSign2 = pSign.clone(); pSign2.position.set(0, 4.4, -8.2); pSign2.rotation.y = Math.PI; g.add(pSign2);
  if (time.pjuOn) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 0.3, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6.0, 4.8, 2.2) }));
    up.position.y = 8.05; g.add(up);
  }
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Monumen Bambu Runcing (Jl. Panglima Sudirman): 5 pilar bambu runcing emas-gading beruas + kolam taman. */
function bambuRuncing(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mTaman = new THREE.MeshStandardMaterial({ color: 0x295922, roughness: 0.92 });
  const mBatu = new THREE.MeshStandardMaterial({ color: 0xc8c3b8, roughness: 0.72 });
  const mAir = new THREE.MeshStandardMaterial({ color: 0x236888, roughness: 0.14, metalness: 0.2 });
  const mBambu = new THREE.MeshStandardMaterial({ color: 0xdcc999, roughness: 0.48, metalness: 0.18 });
  const mRuas = new THREE.MeshStandardMaterial({ color: 0x8e794c, roughness: 0.6 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(10.5, 11.2, 0.45, 24), mTaman, 0, 0.22, 0);
  add(new THREE.CylinderGeometry(7.0, 7.6, 0.9, 20), mBatu, 0, 0.68, 0);
  add(new THREE.CylinderGeometry(6.2, 6.2, 0.15, 20), mAir, 0, 1.12, 0);
  // 5 bambu runcing ikonik dengan ketinggian bertingkat & ujung meruncing miring
  const spek = [
    [-2.4, 0.8, 11.2, 0.06, -0.05],
    [-1.1, -0.9, 14.2, 0.03, 0.04],
    [0.0, 0.1, 17.5, 0.0, 0.0],
    [1.2, 0.9, 15.0, -0.04, -0.03],
    [2.5, -0.7, 12.0, -0.07, 0.05],
  ];
  for (const [bx, bz, h, rx, rz] of spek) {
    const p = new THREE.Group();
    p.position.set(bx, 1.0, bz); p.rotation.set(rx, 0, rz);
    const batang = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, h - 1.6, 14), mBambu);
    batang.position.y = (h - 1.6) / 2; batang.castShadow = true; p.add(batang);
    // Ujung runcing khas bambu runcing
    const ujung = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 14), mBambu);
    ujung.position.y = h - 0.6; ujung.rotation.z = 0.16; p.add(ujung);
    // Cincin ruas bambu tiap 2,5 m
    for (let yr = 2.4; yr < h - 2.0; yr += 2.6) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.50 - yr * 0.006, 0.045, 6, 14), mRuas);
      c.rotation.x = Math.PI / 2; c.position.y = yr; p.add(c);
    }
    g.add(p);
  }
  const pSign = papanLandmark('BAMBU RUNCING', 'MONUMEN PERJUANGAN · JL. PANGLIMA SUDIRMAN', '#13281d', '#ffffff', '#f5b51c', time, 14, 2.8);
  pSign.position.set(0, 2.4, 7.8); g.add(pSign);
  const pSign2 = pSign.clone(); pSign2.position.set(7.8, 2.4, 0); pSign2.rotation.y = Math.PI / 2; g.add(pSign2);
  if (time.pjuOn) {
    const up = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 0.22, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 4.6, 1.8) }));
    up.position.y = 1.25; g.add(up);
  }
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Monumen Kapal Selam (Monkasel · KRI Pasopati 410 di Jl. Pemuda): lambung kapal selam utuh di atas dudukan beton. */
function monkasel(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mLambung = new THREE.MeshStandardMaterial({ color: 0x1e2730, roughness: 0.45, metalness: 0.55 });
  const mBeton = new THREE.MeshStandardMaterial({ color: 0xc2beb6, roughness: 0.8 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Dudukan beton & lambung kapal selam 62 m
  for (const dz of [-18, -6, 6, 18]) add(new THREE.BoxGeometry(5.2, 2.6, 2.0), mBeton, 0, 1.3, dz);
  const badan = new THREE.CapsuleGeometry(3.2, 54, 10, 18); badan.rotateX(Math.PI / 2); add(badan, mLambung, 0, 5.2, 0);
  // Menara komando (conning tower) + periskop + sirip kemudi
  add(new THREE.BoxGeometry(2.6, 5.8, 11.5), mLambung, 0, 9.8, -5);
  add(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8), mLambung, 0, 14.2, -6.5);
  add(new THREE.BoxGeometry(9.6, 0.45, 2.8), mLambung, 0, 5.4, -22);
  add(new THREE.BoxGeometry(0.45, 5.8, 4.6), mLambung, 0, 5.5, 28);
  const pNo = papanLandmark('KRI PASOPATI · 410', 'MONUMEN KAPAL SELAM · SURABAYA', '#121b26', '#ffffff', '#f5b51c', time, 22, 3.8);
  pNo.position.set(4.0, 5.6, 0); pNo.rotation.y = Math.PI / 2; g.add(pNo);
  const pNo2 = pNo.clone(); pNo2.position.set(-4.0, 5.6, 0); pNo2.rotation.y = -Math.PI / 2; g.add(pNo2);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Hotel Majapahit (Jl. Tunjungan Heritage): fasad kolonial putih beranda lengkung + menara bendera Merah Putih. */
function hotelMajapahit(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xf0ede5, roughness: 0.58 });
  const mAtap = new THREE.MeshStandardMaterial({ color: 0x8f4328, roughness: 0.78 });
  const mKaca = new THREE.MeshStandardMaterial({ color: 0x2a241b, roughness: 0.25, emissive: time.pjuOn ? 0xffbe68 : 0, emissiveIntensity: time.isNight ? 1.4 : 0.3 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(18, 12.5, 48), mPutih, 0, 6.25, 0);
  add(new THREE.BoxGeometry(19.2, 3.6, 44), mKaca, 0, 4.4, 0);
  add(new THREE.BoxGeometry(19.2, 3.2, 44), mKaca, 0, 9.2, 0);
  // Deretan pilar beranda kolonial lengkung + strip cahaya hangat heritage di kedua sisi fasad
  for (const sx of [-9.5, 9.5]) {
    for (let pz = -20; pz <= 20; pz += 5) add(new THREE.CylinderGeometry(0.28, 0.34, 11.6, 8), mPutih, sx, 5.8, pz);
    add(new THREE.BoxGeometry(1.4, 0.9, 46), mPutih, sx, 11.8, 0);
    if (time.pjuOn) {
      const stripH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, 44), new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(9.5, 6.4, 2.5) : new THREE.Color(3.5, 2.4, 1.0) }));
      stripH.position.set(sx + Math.sign(sx) * 0.45, 6.2, 0); g.add(stripH);
    }
  }
  // Menara tengah bersejarah + tiang bendera Merah Putih
  add(new THREE.BoxGeometry(14, 18, 14), mPutih, 0, 9.0, 0);
  const atap = new THREE.ConeGeometry(11.5, 5.5, 4); atap.rotateY(Math.PI / 4); add(atap, mAtap, 0, 20.6, 0);
  add(new THREE.CylinderGeometry(0.14, 0.18, 11, 8), mPutih, 0, 27.5, 0);
  add(new THREE.BoxGeometry(0.12, 1.8, 5.2), new THREE.MeshStandardMaterial({ color: 0xd92323, roughness: 0.6 }), 0, 31.8, 2.6);
  add(new THREE.BoxGeometry(0.12, 1.8, 5.2), new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.6 }), 0, 30.0, 2.6);
  const pSign = papanLandmark('HOTEL MAJAPAHIT', 'HERITAGE · JL. TUNJUNGAN SURABAYA', '#241a10', '#fff8e8', '#e6b84c', time, 22, 3.6);
  pSign.position.set(9.8, 12.2, 0); pSign.rotation.y = Math.PI / 2; g.add(pSign);
  const pSign2 = pSign.clone(); pSign2.position.set(-9.8, 12.2, 0); pSign2.rotation.y = -Math.PI / 2; g.add(pSign2);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Taman Bungkul (Jl. Raya Darmo): taman kota rimbun, amfiteater putih, dan papan ikon TAMAN BUNGKUL menyala. */
function tamanBungkul(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mRumput = new THREE.MeshStandardMaterial({ color: 0x2c5e24, roughness: 0.92 });
  const mPlaza = new THREE.MeshStandardMaterial({ color: 0xd6d2c8, roughness: 0.78 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(24, 25, 0.45, 24), mRumput, 0, 0.22, 0);
  add(new THREE.CylinderGeometry(14, 15.5, 0.85, 20), mPlaza, 0, 0.6, 0);
  add(new THREE.CylinderGeometry(9.5, 10.5, 1.35, 20), mPlaza, 0, 1.1, 0);
  const pSign = papanLandmark('TAMAN BUNGKUL', 'JL. RAYA DARMO · SURABAYA', '#0b4a2c', '#ffffff', '#f5b51c', time, 18, 3.6);
  pSign.position.set(0, 3.6, 13.5); g.add(pSign);
  const pSign2 = pSign.clone(); pSign2.position.set(-13.5, 3.6, 0); pSign2.rotation.y = -Math.PI / 2; g.add(pSign2);
  const pSign3 = pSign.clone(); pSign3.position.set(13.5, 3.6, 0); pSign3.rotation.y = Math.PI / 2; g.add(pSign3);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Jembatan Suroboyo (Pantai Kenjeran): gerbang lengkung baja putih mengangkangi jembatan + Air Mancur Menari memancar ke arah laut! */
function jembatanSuroboyo(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xefeff2, roughness: 0.35, metalness: 0.35 });
  const mGlow = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(1.4, 6.2, 9.5) : new THREE.Color(1.2, 3.0, 4.2) });
  // Dua busur baja putih di sisi kiri & kanan luar jembatan (tepat di luar parapet kiri -16.8 & kanan laut +16.8!)
  for (const offset of [-16.8, 16.8]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20, a = u * Math.PI;
      pts.push(new THREE.Vector3(offset, 0.5 + Math.sin(a) * 21.5, (u - 0.5) * 68));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.68, 8, false), mPutih));
    if (time.pjuOn) g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.32, 6, false), mGlow));
  }
  // Balok penghubung atas antar kedua busur
  g.add(new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.75, 1.1).translate(0, 21.6, 0), mPutih));
  // Air Mancur Menari Jembatan Suroboyo: memancar keluar dari parapet timur (+17.2) ke arah laut (+34.5), tidak pernah memotong lajur!
  const warnaJet = time.isNight
    ? [new THREE.Color(0.9, 6.5, 9.5), new THREE.Color(8.2, 1.4, 5.6), new THREE.Color(8.8, 6.0, 1.2), new THREE.Color(1.0, 7.6, 4.2)]
    : [new THREE.Color(0.6, 1.3, 1.7), new THREE.Color(1.3, 0.7, 1.1), new THREE.Color(1.4, 1.1, 0.6), new THREE.Color(0.6, 1.4, 0.9)];
  for (let i = 0; i < 12; i++) {
    const zj = -28 + i * 5.1;
    const hJet = 10 + Math.sin(i * 0.7) * 4.2;
    const jetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(17.2, 1.0, zj),
      new THREE.Vector3(21.5, 1.0 + hJet * 0.90, zj),
      new THREE.Vector3(27.0, 1.0 + hJet, zj),
      new THREE.Vector3(34.5, -5.5, zj),
    ]);
    const mJet = new THREE.MeshBasicMaterial({ color: warnaJet[i % warnaJet.length], transparent: true, opacity: time.isNight ? 0.72 : 0.42 });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 12, 0.16, 5, false), mJet));
  }
  const pJmb = papanLandmark('JEMBATAN SUROBOYO', 'AIR MANCUR MENARI · PANTAI KENJERAN', '#08253d', '#ffffff', '#38e8ff', time, 22, 3.6);
  pJmb.position.set(0, 19.2, 0); g.add(pJmb);
  const pJmb2 = pJmb.clone(); pJmb2.rotation.y = Math.PI; g.add(pJmb2);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Gedung Siola / Museum Surabaya (ujung utara Jl. Tunjungan): fasad lengkung sudut Art Deco putih ikonik. */
function siola(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.56 });
  const mAksen = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.45 });
  const mKaca = new THREE.MeshStandardMaterial({ color: 0x1c2b38, roughness: 0.2, metalness: 0.5, emissive: time.pjuOn ? 0xffc670 : 0, emissiveIntensity: time.isNight ? 1.25 : 0.28 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Menara sudut silinder lengkung Art Deco + 2 sayap gedung kolonial
  add(new THREE.CylinderGeometry(9.5, 9.8, 19.5, 20), mPutih, 0, 9.75, 0);
  add(new THREE.CylinderGeometry(9.9, 9.9, 3.2, 20), mKaca, 0, 7.2, 0);
  add(new THREE.CylinderGeometry(9.9, 9.9, 3.0, 20), mKaca, 0, 12.8, 0);
  add(new THREE.CylinderGeometry(10.3, 10.3, 1.1, 20), mAksen, 0, 19.6, 0);
  add(new THREE.BoxGeometry(28, 15.5, 14), mPutih, 14, 7.75, 0);
  add(new THREE.BoxGeometry(14, 15.5, 28), mPutih, 0, 7.75, -14);
  add(new THREE.BoxGeometry(26, 3.2, 14.5), mKaca, 14, 10.5, 0);
  add(new THREE.BoxGeometry(14.5, 3.2, 26), mKaca, 0, 10.5, -14);
  const pSiola = papanLandmark('S I O L A', 'MUSEUM SURABAYA · JL. TUNJUNGAN', '#121c2e', '#ffffff', '#f5b51c', time, 20, 4.2);
  pSiola.position.set(0, 22.0, 9.6); g.add(pSiola);
  const pSiola2 = pSiola.clone(); pSiola2.position.set(9.6, 22.0, 0); pSiola2.rotation.y = Math.PI / 2; g.add(pSiola2);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Gedung Negara Grahadi (Jl. Gubernur Suryo): bangunan kolonial neoklasik putih berpilar Doric & halaman hijau. */
function grahadi(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPutih = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.52 });
  const mAtap = new THREE.MeshStandardMaterial({ color: 0x8b3e24, roughness: 0.78 });
  const mTaman = new THREE.MeshStandardMaterial({ color: 0x2c5c26, roughness: 0.92 });
  const mKaca = new THREE.MeshStandardMaterial({ color: 0x232a30, roughness: 0.25, emissive: time.pjuOn ? 0xffcb78 : 0, emissiveIntensity: time.isNight ? 1.4 : 0.3 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(52, 0.35, 36), mTaman, 0, 0.18, 2);
  add(new THREE.BoxGeometry(44, 11.5, 20), mPutih, 0, 5.75, -4);
  add(new THREE.BoxGeometry(44.5, 4.0, 18), mKaca, 0, 5.2, -4);
  // Portiko depan dengan 8 pilar Doric putih klasik + pediment segitiga
  for (let i = 0; i < 8; i++) add(new THREE.CylinderGeometry(0.45, 0.55, 10.2, 10), mPutih, -14 + i * 4.0, 5.1, 8.2);
  add(new THREE.BoxGeometry(34, 1.4, 5.5), mPutih, 0, 10.8, 7.2);
  const ped = new THREE.ConeGeometry(14, 4.2, 3); ped.scale(1.6, 1, 0.35); ped.rotateY(Math.PI / 6); add(ped, mPutih, 0, 13.5, 7.8);
  const atap = new THREE.ConeGeometry(28, 6.5, 4); atap.scale(1.25, 1, 0.7); atap.rotateY(Math.PI / 4); add(atap, mAtap, 0, 14.5, -4);
  const pGr = papanLandmark('GEDUNG NEGARA GRAHADI', 'JL. GUBERNUR SURYO · SURABAYA', '#1b202b', '#fffaf0', '#e8ba42', time, 22, 3.4);
  pGr.position.set(0, 3.2, 17.5); g.add(pGr);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Monumen Patung Kuda Bundaran Satelit (HR Muhammad / Mayjen Sungkono): bundaran air mancur + siluet kuda perunggu. */
function bundaranSatelit(x, y, z, yaw, time) {
  const g = new THREE.Group();
  const mPlaza = new THREE.MeshStandardMaterial({ color: 0xcfcbc2, roughness: 0.74 });
  const mAir = new THREE.MeshStandardMaterial({ color: 0x1d688a, roughness: 0.14, metalness: 0.25 });
  const mPerunggu = new THREE.MeshStandardMaterial({ color: 0x7a5c38, roughness: 0.34, metalness: 0.76 });
  const add = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(16, 17, 0.9, 28), mPlaza, 0, 0.45, 0);
  add(new THREE.CylinderGeometry(14.6, 14.6, 0.18, 28), mAir, 0, 0.92, 0);
  add(new THREE.CylinderGeometry(5.5, 7.2, 3.6, 16), mPlaza, 0, 2.7, 0);
  // 3 siluet dinamis Patung Kuda melonjak mengelilingi tugu tengah
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const k = new THREE.Group(); k.rotation.y = a;
    const badan = new THREE.CapsuleGeometry(0.95, 3.2, 6, 10); badan.rotateZ(-0.65);
    const bMesh = new THREE.Mesh(badan, mPerunggu); bMesh.position.set(2.4, 7.2, 0); bMesh.castShadow = true; k.add(bMesh);
    const leher = new THREE.CapsuleGeometry(0.55, 2.1, 6, 8); leher.rotateZ(-0.22);
    const lMesh = new THREE.Mesh(leher, mPerunggu); lMesh.position.set(3.8, 9.5, 0); lMesh.castShadow = true; k.add(lMesh);
    const kepala = new THREE.ConeGeometry(0.58, 1.8, 6); kepala.rotateZ(-1.35);
    const kMesh = new THREE.Mesh(kepala, mPerunggu); kMesh.position.set(4.8, 10.7, 0); k.add(kMesh);
    g.add(k);
  }
  if (time.pjuOn) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.22, 6, 32), new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(2.0, 9.5, 14.0) : new THREE.Color(1.0, 3.2, 4.4) }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 1.15; g.add(ring);
  }
  const pSat = papanLandmark('BUNDARAN SATELIT', 'HR. MUHAMMAD · MAYJEN SUNGKONO', '#0f233c', '#ffffff', '#f5b51c', time, 18, 3.2);
  pSat.position.set(0, 3.4, 15.8); g.add(pSat);
  const pSat2 = pSat.clone(); pSat2.position.set(0, 3.4, -15.8); pSat2.rotation.y = Math.PI; g.add(pSat2);
  g.position.set(x, y, z); g.rotation.y = yaw || 0;
  return g;
}

/** Menyusun semua bangunan. tambah(objek, x, z, jarakTampil) didaftarkan oleh dunia.js. */
export function bangunKota(L, time, tambah, tinggiTanah = null) {
  const pt = L.peta, m = bahanBangunan(time), o = {}, PET = 320, petak = new Map(), jauh = new Tumpuk();
  const suar = [];
  const stepIdx = Math.max(40, Math.round(L.N / 180));
  const idx = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < L.N; i += stepIdx) { const d = (L.pos[i].x - x) ** 2 + (L.pos[i].z - z) ** 2; if (d < b) { b = d; k = i; } } return [k * L.langkah, Math.sqrt(b)]; };
  const perabot = new Map(), titikJ = new THREE.Vector3(), diKota = (q) => (pt.kota || []).some(([a, b]) => q >= a && q <= b);
  const diSatuArah = (q) => (pt.satuArah || []).some(([a, b]) => q >= a && q <= b);
  const diLayang = (q) => (pt.layang || []).some(([a, b]) => q >= a - 10 && q <= b + 10);
  const isiKota = new Set(), isiKota16 = new Set(), tandaK = (x, z, r = 0) => {
    const cx = Math.floor(x / 8), cz = Math.floor(z / 8), k = Math.ceil(r / 8);
    for (let dx = -k; dx <= k; dx++) for (let dz = -k; dz <= k; dz++) isiKota.add((cx + dx) + ',' + (cz + dz));
    const c16x = Math.floor(x / 16), c16z = Math.floor(z / 16), k16 = Math.ceil(r / 16);
    for (let dx = -k16; dx <= k16; dx++) for (let dz = -k16; dz <= k16; dz++) isiKota16.add((c16x + dx) + ',' + (c16z + dz));
  };
  const adaKota = (x, z) => isiKota.has(Math.floor(x / 8) + ',' + Math.floor(z / 8));
  for (const a of (pt.air || [])) for (let j = 0; j < a.length; j += 3) tandaK(a[j] / 10, a[j + 2] / 10, 7);
  for (const ms of (pt.masjid || [])) tandaK(ms[0] / 10, ms[2] / 10, 20);
  for (const sp of (pt.spbu || [])) tandaK(sp[0] / 10, sp[2] / 10, 18);
  for (const lm of Object.values(pt.landmarks || {})) if (lm) tandaK(lm[0], lm[2], 34);
  for (let i = 0; i < (pt.ruko || []).length; i += 5) tandaK(pt.ruko[i] / 10, pt.ruko[i + 2] / 10, 8);
  for (const sp of (pt.simpang || [])) { L.titik(sp[0], 0, 0, titikJ); tandaK(titikJ.x, titikJ.z, 18); }

  const wadah = (x, z, h) => { const [s, d] = idx(x, z); if (h > 24 && d > 260 || d > 620) { o.jarak = 1e9; return jauh; } L.proyeksi(x, z, s, o); const j = o.jarak = Math.abs(o.lateral - 8), k = o.kunci = Math.floor(o.s / PET) * 4 + (o.lateral > 8 ? 1 : 0) + (j > 170 ? 2 : 0); if (!petak.has(k)) petak.set(k, new Tumpuk()); return petak.get(k); };
  /** Keterangan untuk bangunan tepi jalan; null bila terlalu jauh untuk dirinci. */
  const rinci = (batas) => { if (o.jarak > batas) return null; L.titik(o.s, 8, 0, titikJ); if (!perabot.has(o.kunci)) perabot.set(o.kunci, new Tumpuk()); return { D: perabot.get(o.kunci), hadap: [titikJ.x, titikJ.z], jarak: o.jarak, kota: diKota(o.s) }; };
  const R = pt.rumah;
  for (let i = 0; i < R.length; i += 9) {
    const x = R[i] / 10, z = R[i + 1] / 10, y = R[i + 2] / 10, benih = R[i + 8];
    let h = R[i + 6] / 10, jenis = R[i + 7];
    tandaK(x, z, Math.max(R[i + 3], R[i + 4]) / 20 + 1.2);
    const T = wadah(x, z, h);
    // Padatkan ngarai gedung kota & ubah gudang polos tepi jalan kota menjadi gedung komersial modern!
    if (T !== jauh && o.jarak < 80 && diKota(o.s)) {
      if (jenis === 2 && o.jarak < 48) { jenis = 1; h = Math.max(h, 15 + pecah(benih + 31) * 14); }
      else if (jenis !== 2) {
        const rb = pecah(benih * 1.93 + x * 0.17 + z * 0.13);
        if (rb > 0.72) h = Math.max(h, 26 + pecah(benih + 51) * 14);
        else if (rb > 0.22) h = Math.max(h, 15 + pecah(benih + 17) * 10);
        if (h > 11 && jenis === 0) jenis = 1;
      }
    }
    rumah(T, x, z, y, R[i + 3] / 10, R[i + 4] / 10, R[i + 5] / 1000, h, jenis, benih, T === jauh ? null : rinci(jenis ? 95 : 66));
    if (time.pjuOn && h > 34) suar.push([x, y + h + (h > 20 ? 3.8 : 0.8), z]);
  }
  for (const b of pt.blok) {
    const y = b[0] / 10, benih = b[3];
    let h = b[1] / 10, jenis = b[2];
    const bx = b[4] / 10, bz = b[5] / 10;
    for (let j = 4; j < b.length; j += 2) tandaK(b[j] / 10, b[j + 1] / 10, 6);
    const T = wadah(bx, bz, h);
    if (T !== jauh && o.jarak < 95 && diKota(o.s)) {
      if (jenis === 2 && o.jarak < 48) { jenis = 1; h = Math.max(h, 16 + pecah(benih + 41) * 14); }
      else if (jenis !== 2) {
        const rb = pecah(benih * 2.13 + bx * 0.09);
        if (rb > 0.62) h = Math.max(h, 24 + pecah(benih + 29) * 16);
        else if (rb > 0.18) h = Math.max(h, 15 + pecah(benih + 7) * 10);
        if (h > 11 && jenis === 0) jenis = 1;
      }
    }
    blok(T, b.slice(4), y, h, jenis, benih, h > 60 ? null : (x, z) => { const [q, d] = idx(x, z); if (d > 260) return null; L.proyeksi(x, z, q, o); o.jarak = Math.abs(o.lateral - 8); o.kunci = Math.floor(o.s / PET) * 4 + (o.lateral > 8 ? 1 : 0); return rinci(95); });
    if (time.pjuOn && h > 34) {
      let cx = 0, cz = 0, cnt = (b.length - 4) / 2;
      for (let j = 4; j < b.length; j += 2) { cx += b[j] / 10; cz += b[j + 1] / 10; }
      suar.push([cx / cnt, y + h + 1.0, cz / cnt]);
    }
  }
  // Wall-to-wall commercial frontage infill di sepanjang koridor kota (gaya A_VUepzxwGA & Afterglow) — digabung per petak (0 draw call baru!)
  if ((pt.kota || []).length) {
    const pIn = new THREE.Vector3(), pCk = new THREE.Vector3(), pRoad = new THREE.Vector3(), cekI = {};
    const simpS = (pt.simpang || []).map((sp) => sp[0]);
    const gbgS = (pt.gerbang || []).map((g) => g[0]);
    let infId = 0;
    for (const [ka, kb] of pt.kota) {
      for (let sIn = ka + 16; sIn < kb - 16; sIn += 23) {
        if (diLayang(sIn) || simpS.some((x) => Math.abs(L.deltaS(x, sIn)) < 22) || gbgS.some((x) => Math.abs(L.deltaS(x, sIn)) < 28)) continue;
        const sm = L.sampleTrack(sIn);
        const roadAngle = Math.atan2(sm.tangent.z, sm.tangent.x);
        const ow = diSatuArah(sIn);
        for (const sisi of [-1, 1]) {
          infId++;
          const wB = 20.0 + pecah(infId * 3.71) * 2.2;
          const dB = 12.6 + pecah(infId * 5.13) * 2.6;
          const latF = sisi < 0 ? -(11.45 + dB * 0.5) : (ow ? (11.45 + dB * 0.5) : (27.65 + dB * 0.5));
          L.titik(sIn, latF, 0, pIn);
          let tabrak = false;
          for (const ds of [-6, 0, 6]) {
            for (const dl of [0, -sisi * 3]) {
              L.titik(sIn + ds, latF + dl, 0, pCk);
              if (adaKota(pCk.x, pCk.z)) { tabrak = true; break; }
            }
            if (tabrak) break;
          }
          if (tabrak) continue;
          const yT = tinggiTanah ? tinggiTanah(pIn.x, pIn.z) : pIn.y;
          if (Math.abs(yT - pIn.y) > 3.8) continue;
          const [qN, dN] = idx(pIn.x, pIn.z);
          if (dN < 14) continue;
          L.proyeksi(pIn.x, pIn.z, qN, cekI);
          if (Math.abs(cekI.lateral) < 13.5 && Math.abs(cekI.s - sIn) > 40) continue;
          const hB = 17 + Math.floor(pecah(infId * 7.89 + L.def.benih) * 7) * 3.4;
          const kPet = Math.floor(sIn / PET) * 4 + (sisi > 0 ? 1 : 0);
          if (!petak.has(kPet)) petak.set(kPet, new Tumpuk());
          if (!perabot.has(kPet)) perabot.set(kPet, new Tumpuk());
          L.titik(sIn, ow ? 0 : 8, 0, pRoad);
          const F = { D: perabot.get(kPet), hadap: [pRoad.x, pRoad.z], jarak: 16, kota: true, infill: true };
          rumah(petak.get(kPet), pIn.x, pIn.z, Math.min(yT, pIn.y) - 0.1, wB, dB, roadAngle, hB, 1, 5000 + infId * 17, F);
          tandaK(pIn.x, pIn.z, 8);
        }
      }
    }
  }
  // Cakrawala 2-cincin (mid-ring 72..138m & far-ring 145..275m) pencakar langit metropolitan Surabaya — 0 draw call baru!
  if ((pt.kota || []).length) {
    const lmkPos = Object.values(pt.landmarks || {}).filter(Boolean).map((p) => [p[0], p[2]]);
    const totKotaLen = pt.kota.reduce((a, [ka, kb]) => a + Math.max(0, kb - ka), 0);
    const spasiTw = Math.max(92, Math.round(totKotaLen / 96));
    const pTw = new THREE.Vector3(), cekO = {};
    let twId = 0, twCount = 0;
    for (const [ka, kb] of pt.kota) {
      for (let sTw = ka + 45; sTw < kb - 45 && twCount < 165; sTw += spasiTw) {
        const sm = L.sampleTrack(sTw);
        const roadAngle = Math.atan2(sm.tangent.z, sm.tangent.x);
        for (const sisi of [-1, 1]) {
          for (const [rMin, rSpan, hMin, hSpan] of [[74, 62, 46, 86], [148, 125, 68, 110]]) {
            if (twCount >= 165) break;
            twId++;
            const rs = pecah(twId * 7.31 + L.def.benih);
            const lat = sisi < 0 ? -(rMin + rs * rSpan) : (rMin + 16 + rs * rSpan);
            L.titik(sTw, lat, 0, pTw);
            const [qNear, dNear] = idx(pTw.x, pTw.z);
            if (dNear < 66) continue;
            L.proyeksi(pTw.x, pTw.z, qNear, cekO);
            if (Math.abs(cekO.lateral - 8) < 68) continue;
            if (lmkPos.some(([lx, lz]) => (lx - pTw.x) ** 2 + (lz - pTw.z) ** 2 < 74 * 74)) continue;
            const rw = 20 + pecah(twId * 3.17) * 20;
            const rd = 18 + pecah(twId * 5.23) * 16;
            const rh = hMin + pecah(twId * 9.71) ** 1.18 * hSpan;
            const ty = Math.min(pTw.y, 4.0) - 1.5;
            const ben = 9000 + twId * 13;
            rumah(jauh, pTw.x, pTw.z, ty, rw, rd, roadAngle + (pecah(twId * 2.9) - 0.5) * 0.22, rh, 1, ben, null);
            if (rh > 78) {
              const h2 = 12 + pecah(twId * 4.7) * 24;
              rumah(jauh, pTw.x, pTw.z, ty + rh, rw * 0.62, rd * 0.62, roadAngle, h2, 1, ben + 3, null);
              if (time.pjuOn) suar.push([pTw.x, ty + rh + h2 + 1.2, pTw.z]);
            } else if (time.pjuOn && rh > 64) {
              suar.push([pTw.x, ty + rh + 1.2, pTw.z]);
            }
            twCount++;
          }
        }
      }
    }
  }
  for (const [k, T] of petak) { const g = T.jadi(); g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.castShadow = (k & 2) === 0; q.receiveShadow = true; tambah(q, g.boundingSphere, k & 2 ? 920 : 1180); }
  const mP = bahanBangunan(time, true);
  for (const T of perabot.values()) if (T.n) { const g = T.jadi(); g.computeBoundingSphere(); const q = new THREE.Mesh(g, mP); q.receiveShadow = true; tambah(q, g.boundingSphere, 240); }
  if (jauh.n) { const q = new THREE.Mesh(jauh.jadi(), m); tambah(q, null, 0); }
  for (const [x, y, z, n] of pt.masjid) if (/Akbar/.test(n)) {
    const a = alAkbar(x / 10, y / 10, z / 10); tambah(a, null, 0);
    if (time.pjuOn) {
      const c = Math.cos(0.42), s = Math.sin(0.42);
      suar.push([x / 10 + c * 78 + s * -52, y / 10 + 99.6, z / 10 - s * 78 + c * -52]);
    }
  }
  const lmk = pt.landmarks || {};
  const tuguPos = lmk.tugu || pt.tugu;
  if (tuguPos) {
    const [tx, ty, tz] = tuguPos;
    tambah(tuguPahlawan(tx, ty, tz, time), null, 0);
    if (time.pjuOn) suar.push([tx, ty + 41.3, tz]);
  }
  if (lmk.tp) {
    const [tx, ty, tz] = lmk.tp;
    tambah(tunjunganPlaza(tx, ty, tz, time), null, 0);
    if (time.pjuOn) { suar.push([tx - 12, ty + 198, tz - 26], [tx + 16, ty + 174, tz + 14]); }
  }
  if (lmk.pakuwon) {
    const [px, py, pz] = lmk.pakuwon;
    tambah(pakuwonMall(px, py, pz, time), null, 0);
    if (time.pjuOn) { suar.push([px - 12, py + 154, pz - 44], [px - 8, py + 176, pz], [px - 12, py + 162, pz + 44]); }
  }
  if (lmk.ciputra) {
    const [cx, cy, cz] = lmk.ciputra;
    tambah(ciputraWorld(cx, cy, cz, time), null, 0);
    if (time.pjuOn) { suar.push([cx - 22, cy + 170, cz], [cx + 20, cy + 152, cz]); }
  }
  if (lmk.surabaya) {
    const [sx, sy, sz] = lmk.surabaya;
    tambah(patungSuraBaya(sx, sy, sz, time), null, 0);
  }
  if (lmk.suroboyo_tugu) {
    const [kx, ky, kz, kyaw] = lmk.suroboyo_tugu;
    tambah(tuguSuroboyoKenjeran(kx, ky, kz, kyaw, time), null, 0);
    if (time.pjuOn) suar.push([kx, ky + 26.2, kz]);
  }
  if (lmk.bambu_runcing) {
    const [rx, ry, rz, ryaw] = lmk.bambu_runcing;
    tambah(bambuRuncing(rx, ry, rz, ryaw, time), null, 0);
  }
  if (lmk.monkasel) {
    const [mx, my, mz, myaw] = lmk.monkasel;
    tambah(monkasel(mx, my, mz, myaw, time), null, 0);
  }
  if (lmk.majapahit) {
    const [hx, hy, hz, hyaw] = lmk.majapahit;
    tambah(hotelMajapahit(hx, hy, hz, hyaw, time), null, 0);
  }
  if (lmk.bungkul) {
    const [gx, gy, gz, gyaw] = lmk.bungkul;
    tambah(tamanBungkul(gx, gy, gz, gyaw, time), null, 0);
  }
  if (lmk.suramadu) {
    const [mx, my, mz] = lmk.suramadu;
    tambah(jembatanSuramadu(mx, my, mz, time), null, 0);
    if (time.pjuOn) {
      for (const zp of [-320, -754]) {
        const ang = -0.07;
        suar.push([mx - Math.sin(ang) * zp, Math.max(0, my) + 142, mz + Math.cos(ang) * zp]);
      }
    }
  }
  if (lmk.suroboyo) {
    const [bx, by, bz, byaw] = lmk.suroboyo;
    tambah(jembatanSuroboyo(bx, by, bz, byaw, time), null, 0);
  }
  if (lmk.siola) {
    const [sx, sy, sz, syaw] = lmk.siola;
    tambah(siola(sx, sy, sz, syaw, time), null, 0);
  }
  if (lmk.grahadi) {
    const [gx, gy, gz, gyaw] = lmk.grahadi;
    tambah(grahadi(gx, gy, gz, gyaw, time), null, 0);
  }
  if (lmk.bundaran_satelit) {
    const [bx, by, bz, byaw] = lmk.bundaran_satelit;
    tambah(bundaranSatelit(bx, by, bz, byaw, time), null, 0);
  }
  // Lampu suar penerbangan merah di puncak gedung tinggi Surabaya, TP, Pakuwon, Suramadu, & Masjid Al-Akbar (1 draw call)
  if (suar.length) {
    const gS = new THREE.SphereGeometry(0.65, 6, 5);
    const mS = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(18, 0.45, 0.25) : new THREE.Color(6.5, 0.25, 0.14) });
    const im = new THREE.InstancedMesh(gS, mS, suar.length);
    const M = new THREE.Matrix4();
    suar.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); im.setMatrixAt(i, M); });
    im.frustumCulled = false;
    tambah(im, null, 0);
  }
  return isiKota16;
}
