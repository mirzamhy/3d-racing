import * as THREE from 'three';
import { GEDUNG } from './aset.js';
import { teksturPapan } from './fasad.js';

/**
 * Bahan semua bangunan kota. Permukaan diambil dari tekstur pindaian dalam satu larik lapisan:
 *   0-7   fasad bertingkat (foto jendela, tirai, isi kantor; alfa = kaca)
 *   8-15  tembok: plester, plester kusam, beton, bata, keramik, panel, genteng, seng
 *   16-23 isi toko (dua foto ruang per lapisan)
 * Warna tembok datang dari warna titik, jadi satu lapisan bisa jadi krem, putih, atau terakota.
 * Jenis permukaan (aDd.z): 0-5 dinding & atap jauh, 6-14 bagian rinci (RINCI di fasad.js), 20+k fasad foto lapisan k dengan uv dalam satuan petak jendela.
 */

/** Petak jendela tiap lapisan fasad: [kolom, baris] per foto dan ukuran satu petak dalam meter. */
export const FASAD = [
  { n: [14, 8], m: [1.55, 3.5] }, { n: [6, 6], m: [3.3, 3.4] }, { n: [6, 6], m: [3.3, 3.4] }, { n: [6, 6], m: [3.3, 3.4] },
  { n: [16, 12], m: [1.8, 3.4] }, { n: [16, 8], m: [1.7, 3.6] }, { n: [8, 12], m: [3.4, 3.3] }, { n: [12, 12], m: [2.5, 3.3] },
];
const daftar = (f) => FASAD.map((x) => `vec2(${f(x).map((v) => v.toFixed(2)).join(', ')})`).join(', ');

export function bahanBangunan(time, berjeruji = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), nyala = { value: time.isNight ? 2.15 : time.pjuOn ? (time.awan > 0.85 ? 1.25 : 0.72) : 0.06 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNyala: nyala, uPapan: { value: teksturPapan() }, tGedung: { value: GEDUNG.warna }, tGedungN: { value: GEDUNG.sifat } });
    sh.vertexShader = 'attribute vec4 aDd; varying vec4 vDd; varying vec3 vPosBangun;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDd = aDd; vPosBangun = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      varying vec4 vDd; varying vec3 vPosBangun; uniform float uNyala; uniform sampler2D uPapan; uniform sampler2DArray tGedung, tGedungN;
      float gKas, gKaca; vec3 gNyala; vec3 gNr; vec2 gX, gY; // kekasaran, bagian kaca, cahaya sendiri, normal singgung, turunan uv
      const vec2 FN[8] = vec2[8](${daftar((f) => f.n)}); const vec2 FM[8] = vec2[8](${daftar((f) => f.m)});
      float a21(vec2 p){ p = mod(p, 509.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
      float kotakH(vec2 p, vec2 a, vec2 b, vec2 w){ vec2 q = smoothstep(a - w, a + w, p) * smoothstep(b + w, b - w, p); return q.x * q.y; }
      vec4 lap(float i, vec2 uv, vec2 sk){ return textureGrad(tGedung, vec3(uv, i), gX * sk, gY * sk); }
      vec3 lapN(float i, vec2 uv, vec2 sk){ vec3 n = textureGrad(tGedungN, vec3(uv, i), gX * sk, gY * sk).xyz; return vec3(n.xy * 2.0 - 1.0, n.z); }
      // Tembok: satu dari enam permukaan pindaian per bangunan, diwarnai cat, lalu dikusamkan cuaca
      vec3 tembok(vec3 cat, vec2 p, float bn){
        float h = a21(vec2(bn, 71.0)), L = h < 0.46 ? 8.0 : h < 0.60 ? 9.0 : h < 0.72 ? 10.0 : h < 0.84 ? 12.0 : h < 0.94 ? 13.0 : 11.0, uk = L < 8.5 ? 2.8 : L < 9.5 ? 3.2 : L < 10.5 ? 2.7 : L < 11.5 ? 1.5 : 2.0;
        vec3 t = lap(L, p / uk, vec2(1.0 / uk)).rgb, n = lapN(L, p / uk, vec2(1.0 / uk)); gNr = vec3(n.xy * (L > 8.5 && L < 9.5 ? 0.7 : 1.1), 1.0); gKas = clamp(n.z * 1.05, 0.45, 1.0);
        float cuaca = lap(9.0, p / 17.0 + bn * 0.37, vec2(1.0 / 17.0)).g * 2.0, lel = ng(vec2(p.x * 1.3 + bn, p.y * 0.13)); // lel = lelehan hujan
        return cat * mix(vec3(1.0), t * 2.0, L > 8.5 && L < 9.5 ? 0.55 : 0.92) * mix(1.0, cuaca, 0.24) * (1.0 - 0.20 * smoothstep(0.55, 0.95, lel)); }
      // Jendela: petak foto sungguhan (kusen, tirai, isi kantor), dipilih acak tiap lubang
      vec4 jendela(vec2 p, float id, vec2 sk){
        float h = a21(vec2(id, 3.0)); float L = h < 0.40 ? 1.0 : h < 0.70 ? 3.0 : 5.0; vec2 N = L > 4.5 ? vec2(8.0, 8.0) : vec2(6.0), a = L > 4.5 ? vec2(0.03, 0.09) : vec2(0.172, 0.065), b = L > 4.5 ? vec2(0.97, 0.98) : vec2(0.92, 0.81);
        vec2 s = floor(vec2(a21(vec2(id, 17.0)), a21(vec2(id, 23.0))) * N); vec4 t = lap(L, (s + mix(a, b, clamp(p, 0.0, 1.0))) / N, (b - a) / N * sk);
        t.rgb *= mix(vec3(0.82, 1.0, 1.14), vec3(1.10, 1.02, 0.90), a21(vec2(floor(id / 97.0), 5.0))); return t; }
      vec3 lampuRuang(float h){ return h > 0.74 ? vec3(0.72, 0.86, 1.0) : h > 0.40 ? vec3(1.0, 0.70, 0.38) : vec3(1.0, 0.90, 0.74); }
      // Etalase: foto ruang toko pada bidang 4,5 m di belakang kaca, digeser menurut arah pandang. p = meter sepanjang dinding dan tinggi
      vec3 isiToko(vec2 p, float bn, vec3 nW){
        vec3 d = normalize(vPosBangun - cameraPosition), ka = normalize(cross(vec3(0.0, 1.0, 0.0), nW)); float kd = floor(p.x / 6.6), id = floor(a21(vec2(kd + bn, 29.0)) * 15.99); vec2 g = clamp(vec2(dot(d, ka), d.y) / max(-dot(d, nW), 0.12), vec2(-2.2, -0.9), vec2(2.2, 0.9));
        vec2 q = vec2((p.x - (kd + 0.5) * 6.6 + g.x * 3.2) / 9.6 + 0.5, (p.y + 0.10 + g.y * 3.2) / 4.1); q.x = 1.0 - abs(mod(q.x, 2.0) - 1.0); q.y = clamp(q.y, 0.01, 0.985);
        return lap(16.0 + floor(id / 2.0), vec2(q.x, q.y * 0.49 + 0.005 + 0.5 * step(0.5, mod(id, 2.0))), vec2(1.0 / 9.6, 0.5 / 4.1)).rgb; }
      // Muka toko lengkap dengan kusen; mengisi warna, kaca, dan cahaya
      vec3 etalase(vec2 p, float bn, vec3 nW, vec2 fw){
        float ks = smoothstep(0.03, 0.03 + fw.x, abs(fract(p.x / 1.65 + 0.5) - 0.5) * 1.65) * smoothstep(0.035, 0.035 + fw.y, abs(p.y - 2.42)) * smoothstep(0.26, 0.26 + fw.y, p.y); float kd = floor(p.x / 6.6), buka = step(0.10, a21(vec2(kd + bn, 31.0)));
        vec3 s = isiToko(p, bn, nW); gKaca = ks * 0.55; gKas = mix(0.45, 0.05, ks); gNr = vec3(0.0, 0.0, 1.0);
        gNyala = s * ks * buka * mix(0.55, 1.0, smoothstep(0.2, 2.6, p.y)) * (0.16 + 0.78 * uNyala); return mix(vec3(0.06, 0.065, 0.072), s * 0.42, ks); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float u = vDd.x, v = vDd.y, jn = floor(vDd.z + 0.5), bn = floor(vDd.w + 0.5); gX = dFdx(vDd.xy); gY = dFdy(vDd.xy); vec2 fw = abs(gX) + abs(gY) + 1e-4; float halus = 1.0 - smoothstep(0.35, 1.3, max(fw.x, fw.y)); gKas = 0.92; gKaca = 0.0; gNyala = vec3(0.0); gNr = vec3(0.0, 0.0, 1.0);
        vec3 nDunia = normalize(vNormal * mat3(viewMatrix)); if (!gl_FrontFacing) nDunia = -nDunia;
        float noda = ng(vec2(u * 0.35 + bn, v * 0.35)); vec3 c = diffuseColor.rgb;
        if (jn > 19.5) { // fasad foto
          int F = int(jn - 19.5); vec2 N = FN[F], M = FM[F], p = vec2(u, v), g = floor(vec2(a21(vec2(bn, 41.0)), a21(vec2(bn, 43.0))) * N), uk = (p + g) / N; vec4 t = lap(float(F), uk, 1.0 / N); vec3 n = lapN(float(F), uk, 1.0 / N); float kc = t.a;
          vec3 kacaW = F == 0 || F == 5 ? (a21(vec2(bn, 47.0)) > 0.5 ? vec3(0.62, 0.92, 1.25) : vec3(0.80, 1.0, 1.02)) : vec3(0.95, 1.0, 1.05);
          float cuaca = lap(9.0, p * M / 21.0 + bn * 0.37, M / 21.0).g * 2.0; vec3 dd = c * t.rgb * 2.0 * mix(1.0, cuaca, 0.20); if (F == 5) dd *= 0.42;
          c = mix(dd, t.rgb * kacaW, kc); gKaca = kc * (F == 0 || F == 5 ? 1.0 : 0.62); gKas = mix(clamp(n.z, 0.5, 1.0), 0.06, kc); gNr = vec3(n.xy, 1.0);
          vec2 sel = floor(p + g); gNr.xy += (vec2(a21(sel + bn), a21(sel + bn + 9.0)) - 0.5) * 0.022 * kc; // tiap lembar kaca sedikit miring: pantulan patah-patah
          vec2 ru = F == 0 || F == 4 || F == 5 ? vec2(floor(sel.x / 2.0), sel.y) : sel; float ht = a21(ru * 1.37 + bn * 2.13), ny = step(0.58, ht) * (0.45 + 0.55 * a21(ru + bn + 11.0)), lum = dot(t.rgb, vec3(0.3, 0.5, 0.2)); vec3 lw = lampuRuang(a21(ru + bn + 4.0));
          gNyala = lw * mix(kc * ny * (0.14 + 2.6 * lum), 0.10, 1.0 - halus) * mix(1.0, 0.72 + 0.5 * fract(p.y), halus) * uNyala * 0.62 * (1.0 - step(halus, 0.0) * 0.4);
          c *= mix(0.55, 1.0, smoothstep(0.0, 1.1, v));
          if (v < 0.98) { vec2 pm = p * M; gX *= M; gY *= M; float kol = smoothstep(0.16, 0.20, min(fract(pm.x / 6.6), 1.0 - fract(pm.x / 6.6)) * 6.6) * step(pm.y, 3.05); vec3 e = etalase(pm, bn, nDunia, fw * M); c = mix(diffuseColor.rgb * 0.75, e, kol); gKaca *= kol; gNyala *= kol; gKas = mix(0.8, gKas, kol); }
        }
        else if (jn < 0.5) { vec3 n = lapN(14.0, vec2(u, v) / 4.0, vec2(0.25)); c *= lap(14.0, vec2(u, v) / 4.0, vec2(0.25)).rgb * 1.9 * (0.72 + 0.5 * noda); gNr = vec3(n.xy * 1.3, 1.0); gKas = 0.9; }
        else if (jn > 4.5 && jn < 5.5) { vec3 n = lapN(15.0, vec2(u, v) / 2.0, vec2(0.5)); c *= lap(15.0, vec2(u, v) / 2.0, vec2(0.5)).rgb * 2.0 * mix(1.0, lap(9.0, vec2(u, v) / 13.0, vec2(1.0 / 13.0)).g * 2.0, 0.45); gNr = vec3(n.xy, 1.0); gKas = 0.55; }
        else if (jn > 3.5 && jn < 4.5) { vec2 p = vec2(u, v); c *= lap(10.0, p / 2.7, vec2(1.0 / 2.7)).rgb * 2.0 * mix(1.0, lap(9.0, p / 11.0, vec2(1.0 / 11.0)).g * 2.0, 0.55); }
        else if (jn > 5.5) {
          if (jn < 6.5) { c = tembok(c, vec2(u, v), bn); c *= mix(0.42, 1.0, smoothstep(-0.15, 1.6, v)); }
          else if (jn < 7.5) {
            float id = bn + floor(dot(vPosBangun, vec3(0.31, 0.57, 0.43)) * 0.6);
            vec4 k = jendela(vec2(u, v), id, vec2(1.0)); c = k.rgb; gKaca = k.a * 0.75; gKas = mix(0.55, 0.05, k.a); gNr = vec3((a21(vec2(id, 8.0)) - 0.5) * 0.03, (a21(vec2(id, 9.0)) - 0.5) * 0.02, 1.0);
            float ny = step(0.50, a21(vec2(id, 41.0))), lum = dot(k.rgb, vec3(0.3, 0.5, 0.2)); gNyala = lampuRuang(a21(vec2(id, 5.0))) * k.a * ny * (0.16 + 2.4 * lum) * (0.6 + 0.6 * v) * (0.5 + 0.5 * a21(vec2(id, 43.0))) * uNyala * 0.72;
          }
          else if (jn < 8.5) { float g = abs(fract(v / 0.11) * 2.0 - 1.0); c *= mix(0.86, 0.62 + 0.42 * g, 1.0 - smoothstep(0.03, 0.09, fw.y)) * mix(1.0, lap(9.0, vec2(u, v) / 5.0, vec2(0.2)).g * 2.0, 0.5); gKas = 0.52; }
          else if (jn < 9.5) { c = texture2D(uPapan, vec2(u, v)).rgb; gNyala = c * max(uNyala, 0.16) * 0.62; gKas = 0.28; gKaca = 0.25; }
          else if (jn < 10.5) { float j = 1.0 - smoothstep(0.018, 0.018 + fw.x, abs(fract(u / 0.13) - 0.5) * 0.13); float r = max(1.0 - smoothstep(0.025, 0.025 + fw.y, abs(fract(v / 0.55 + 0.12) - 0.5) * 0.55), j); ${berjeruji ? 'r = mix(r, 0.62, smoothstep(0.05, 0.16, fw.x)); if (r < a21(gl_FragCoord.xy) * 0.9 + 0.05) discard;' : ''} gKas = 0.5; }
          else if (jn < 11.5) { vec2 p = vec2(u, v), q = abs(fract(p * vec2(2.0, 2.5)) - 0.5); float b = smoothstep(0.30, 0.34, max(q.x, q.y)); c *= mix(1.0, 0.70, b * (1.0 - smoothstep(0.05, 0.15, fw.x))) * (0.85 + 0.3 * noda); c = mix(c, vec3(0.6), step(length((p - vec2(0.88, 0.46)) * vec2(1.0, 2.0)), 0.035)); gKas = 0.5; }
          else if (jn < 12.5) c = etalase(vec2(u, v), bn, nDunia, fw);
          else if (jn < 13.5) { c = texture2D(uPapan, vec2(u, v)).rgb; float lum = dot(c, vec3(0.299, 0.587, 0.114)); gNyala = c * smoothstep(0.08, 0.32, lum) * (uNyala > 1.6 ? 2.65 : uNyala > 0.5 ? 1.25 : 0.14); gKas = 0.14; gKaca = 0.3; }
          else { gNyala = c * max(uNyala, 0.1) * 1.6; } // garis lampu
        }
        else { // dinding sisi: tembok berjendela tanpa lekuk
          vec2 sel = jn < 2.5 ? vec2(2.7, 3.35) : vec2(5.5, 8.0), id = floor(vec2(u, v) / sel), q = fract(vec2(u, v) / sel) * sel, lw = max(fw * 0.7, vec2(0.02)); float ac = a21(id + bn * 1.7), jd = 0.0;
          if (jn < 2.5) { vec2 ja = vec2(0.66, 0.92), jb = vec2(2.04, 2.30); c = tembok(c, vec2(u, v), bn); jd = kotakH(q, ja, jb, lw) * step(0.34, ac) * step(0.0, v);
            vec3 ambang = c * mix(1.0, 0.55, kotakH(q, ja - vec2(0.10, 0.14), jb + vec2(0.10, 0.06), lw) * step(0.34, ac) * halus); vec4 k = jendela((q - ja) / (jb - ja), a21(id + bn) * 970.0, 1.0 / (jb - ja)); float ny = step(0.52, a21(id * 1.31 + bn));
            c = mix(ambang, k.rgb, jd); gKaca = jd * k.a * 0.7; gKas = mix(gKas, 0.06, gKaca); gNr = mix(gNr, vec3(0.0, 0.0, 1.0), jd); gNyala = lampuRuang(a21(id + bn + 8.0)) * jd * ny * (0.16 + 2.4 * dot(k.rgb, vec3(0.33))) * uNyala * 0.72;
            if (bn >= 5000.0 && v > 0.0 && v < 3.0) { float kol = smoothstep(0.16, 0.20, min(fract(u / 6.6), 1.0 - fract(u / 6.6)) * 6.6); vec3 d0 = c, e = etalase(vec2(u, v), bn, nDunia, fw); c = mix(d0, e, kol); gKaca *= kol; gNyala *= kol; gKas = mix(0.85, gKas, kol); }
          } else { c *= lap(15.0, vec2(u, v) / 2.0, vec2(0.5)).rgb * 2.0 * mix(1.0, lap(9.0, vec2(u, v) / 13.0, vec2(1.0 / 13.0)).g * 2.0, 0.5); gNr = vec3(lapN(15.0, vec2(u, v) / 2.0, vec2(0.5)).xy, 1.0); jd = kotakH(vec2(q.x, v), vec2(0.6, 5.2), vec2(4.9, 6.2), lw) * halus; c = mix(c, vec3(0.03, 0.04, 0.05), jd); gKaca = jd * 0.6; gKas = mix(0.7, 0.1, jd); gNyala = lampuRuang(ac) * jd * step(0.5, a21(id + bn)) * uNyala * 0.25; }
          c *= mix(0.48, 1.0, smoothstep(-0.15, 1.35, v)); // teduh lembap di kaki dinding
        }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gKas;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gNyala;')
      .replace('#include <normal_fragment_maps>', `{ // normal pindaian lewat kerangka singgung dari turunan layar
        float redam = exp(-length(vViewPosition) * 0.012); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), qa = cross(q1, normal), qb = cross(normal, q0), T = qa * gX.x + qb * gY.x, B = qa * gX.y + qb * gY.y; float dt = max(dot(T, T), dot(B, B)), sk = dt < 1e-12 ? 0.0 : faceDirection * inversesqrt(dt);
        normal = normalize(T * gNr.x * sk * redam + B * gNr.y * sk * redam + normal); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = mix(material.specularColor, vec3(0.20, 0.225, 0.25), gKaca);')
      // Kaca di jalan kota memantulkan deretan gedung seberang; langit baru terlihat kalau arah pantulnya cukup naik
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( RE_IndirectSpecular )
        { vec3 rf = reflect(-geometryViewDir, geometryNormal) * mat3(viewMatrix); float az = atan(rf.x, rf.z) * 9.0, garis = 0.13 + 0.16 * a21(vec2(floor(az), 3.0)) + 0.05 * a21(vec2(floor(az * 3.0), 5.0)) - vPosBangun.y * 0.004, kt = smoothstep(garis + 0.03, garis - 0.03, rf.y) * gKaca; vec3 kotaP = uLangit[2] * (0.20 + 0.16 * a21(vec2(floor(az), 7.0))) * (0.75 + 0.5 * step(0.5, fract(rf.y * 26.0))) + uLangit[6] * 0.15;
          radiance = mix(radiance, kotaP, kt); }
        #endif`);
  };
  m.customProgramCacheKey = () => 'bangunan_pindai_v5_' + berjeruji;
  return m;
}
