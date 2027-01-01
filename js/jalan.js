import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Permukaan jalan, pembatas, lampu, rambu, gerbang, jembatan. Semua mengikuti garis tengah L (lihat track.js). */

const LAMPU_AWAL = 34, LAMPU_JARAK = 44, KUAT_LAMPU = 250;
const uWaktuJalan = { value: 0 };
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
  float a21(vec2 p){ p = mod(p, 509.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ng(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(a21(i), a21(i+vec2(1,0)), f.x), mix(a21(i+vec2(0,1)), a21(i+vec2(1,1)), f.x), f.y); }
  float ngf(vec2 p){ return ng(p) * 0.55 + ng(p * 2.13 + 7.0) * 0.28 + ng(p * 4.7 + 3.0) * 0.17; }`;

function bahanAspal(time, basah, aset, hujan = 0) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  const uBasah = { value: basah }, uHujan = { value: hujan };
  m.userData.uBasah = uBasah; m.userData.uHujan = uHujan;
  m.defines = { ...m.defines, TANPA_LAMPU: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tAspal: { value: aset.tekstur.aspal_d }, tAspalN: { value: aset.tekstur.aspal_n }, tAspalM: { value: aset.tekstur.aspal_m }, uBasah, uHujan, uWaktu: uWaktuJalan, uLampuJalan: { value: time.isNight ? KUAT_LAMPU : time.pjuOn ? KUAT_LAMPU * (time.awan > 0.8 ? 0.52 : 0.22) : 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aKanan; attribute vec4 aJalan; varying vec4 vJ; varying vec3 vKn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vJ = aJalan; vKn = aKanan;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vJ; varying vec3 vKn; uniform sampler2D tAspal, tAspalN, tAspalM; uniform float uBasah, uHujan, uWaktu, uLampuJalan, uMulai, uFinis, uPanjang;
      ${GLSL_ACAK}
      float garis(float x, float c, float l){ float w = fwidth(x) + 1e-5; return smoothstep(l + w, l - w * 0.2, abs(x - c)) * min(1.0, l * 2.0 / w); }
      vec2 riakHujan(vec2 p, float t){
        vec2 g = vec2(0.0);
        for (int cy = 0; cy <= 1; cy++) for (int cx = 0; cx <= 1; cx++) {
          vec2 cell = floor(p) + vec2(float(cx), float(cy));
          float h = a21(cell);
          vec2 ctr = cell + vec2(0.25 + 0.5 * a21(cell + 17.3), 0.25 + 0.5 * a21(cell + 43.1));
          vec2 d = p - ctr; float r = length(d) + 1e-4;
          float age = fract(t * (0.55 + 0.35 * h) + h * 7.13);
          float ph = (r - age * 0.58) * 34.0;
          float env = exp(-r * 6.5) * (1.0 - age) * smoothstep(0.0, 0.08, age) * smoothstep(0.45, 0.02, abs(r - age * 0.58));
          g += (d / r) * cos(ph) * env * 0.42;
        }
        return g;
      }
      float gAspalKilap; float gMarka; float gGen; vec2 gMiring;`)
      .replace('#include <map_fragment>', `
        float lat = vJ.x, S = vJ.y, isKota = vJ.z, absCurv = vJ.w; bool utama = lat < 8.0; float la = utama ? lat : 16.2 - lat; // jalur seberang dicerminkan
        // Aspal hasil pindai: butir 4 m, aspal retak 3 m yang muncul berkelompok, noda dan bekas ban 30 m (dua fase supaya ulangannya tidak terbaca)
        vec2 uvA = vec2(lat, S) / 3.0;
        float makro = ngf(vec2(lat * 0.30, S * 0.038));
        vec3 t1 = texture2D(tAspal, uvA * 0.75).rgb, tR = texture2D(tAspal, uvA).rgb;
        vec3 m1 = texture2D(tAspalM, vec2(lat + 3.0, S) / 30.0).rgb, m2 = texture2D(tAspalM, vec2(S + 11.0, lat * 1.0 + 9.0) / 47.0).rgb;
        float tua = smoothstep(0.42, 0.58, ngf(vec2(lat * 0.085 + 31.0, S * 0.0105))); // ruas aspal lama yang retak
        float butir = mix(t1.r, tR.g, tua);
        float noda = mix(m1.r, m2.r, 0.42) * 2.0;
        vec3 as = vec3(0.100, 0.100, 0.101) * (0.10 + butir * 1.80) * (0.30 + 0.70 * noda) * (0.82 + makro * 0.36) * mix(1.0, 0.90, tua);
        // variasi hangat/dingin halus supaya aspal tidak pernah datar seragam (gaya FH6)
        float blt = ngf(vec2(lat * 0.14 + 12.0, S * 0.015));
        as *= mix(vec3(0.96, 0.99, 1.03), vec3(1.05, 1.00, 0.94), blt);
        // jejak ban per lajur: lebih gelap dan lebih licin (menangkap pantulan senja & matahari rendah)
        float dl = abs(fract((la + 5.7) / 3.8) - 0.5) * 3.8; float jejak = exp(-pow((dl - 0.82) / 0.36, 2.0)) * step(abs(la), 5.7);
        as *= 1.0 - jejak * (0.26 + 0.12 * makro);
        // tambalan persegi panjang hangat/dingin halus berbingkai tar lembut (gaya FH6 v6_c, tanpa garis kotak kaku)
        vec2 pSel = vec2(la + 6.0 + (ng(vec2(S * 0.04, 2.0)) - 0.5) * 1.1, S);
        vec2 pId = floor(pSel / vec2(2.6, 5.4)); vec2 pFr = fract(pSel / vec2(2.6, 5.4));
        float hTb = a21(pId + step(8.1, lat) * 19.3);
        float tb = step(0.86, hTb) * step(abs(la), 5.6);
        vec3 tbCol = hTb > 0.93 ? vec3(0.90, 0.87, 0.83) : vec3(0.79, 0.80, 0.83);
        float tbTepi = tb * max(smoothstep(0.06, 0.0, min(pFr.x, 1.0 - pFr.x)), smoothstep(0.032, 0.0, min(pFr.y, 1.0 - pFr.y)));
        as = mix(as, vec3(0.072, 0.072, 0.075) * (0.25 + t1.b * 1.5) * tbCol * 1.15, tb * 0.82); // tambalan: aspal baru lebih gelap dan kasar
        as *= 1.0 - 0.18 * min(tbTepi, 1.0);
        // sambungan beton tol tiap 35 m (tidak ada di aspal kota)
        float samb = garis(mod(S + 17.5, 35.0), 17.5, 0.065) * (1.0 - isKota); as *= 1.0 - 0.55 * samb;
        // retak rambut yang ditutup aspal cair
        float jl = floor((la + 5.7) / 3.8), rx = -3.9 + jl * 3.8 + (ngf(vec2(S * 0.09, jl * 7.3 + step(8.1, lat) * 3.0)) - 0.5) * 2.2 + (ngf(vec2(S * 0.9, jl)) - 0.5) * 0.16;
        float retak = smoothstep(0.032, 0.013, abs(la - rx)) * smoothstep(0.60, 0.68, ngf(vec2(S * 0.021 + jl * 5.1, 4.0))); as *= 1.0 - 0.42 * retak;
        // rumpon karet sebelum garis start (mendukung lintasan melingkar tertutup!)
        float S0 = uPanjang > 1.0 ? mod(S - uMulai + uPanjang * 0.5, uPanjang) - uPanjang * 0.5 : S - uMulai;
        // Zona anti-selip terakota kusam & pita penggaduh optik pada tikungan tajam (hindari area garis start!)
        float bukanStart = smoothstep(75.0, 140.0, abs(S0));
        float zTer = isKota > 0.5 ? smoothstep(0.0100, 0.0125, absCurv) : smoothstep(0.0036, 0.0052, absCurv);
        float pita = (1.0 - isKota) * smoothstep(0.0018, 0.0026, absCurv) * (1.0 - smoothstep(0.0030, 0.0040, absCurv));
        float barPita = smoothstep(0.45, 0.62, fract(S * 0.34)) * step(abs(la), 5.6);
        float kTer = clamp(zTer * 0.84 + pita * barPita * 0.68, 0.0, 0.88) * step(abs(la), 5.65) * bukanStart;
        vec3 colTer = vec3(0.235, 0.070, 0.052) * (0.35 + butir * 1.1) * (0.6 + 0.4 * noda) * (1.0 - jejak * 0.22);
        as = mix(as, colTer, kTer * 0.72);
        // bayangan kanopi pohon belang-belang murah pada lajur tepi boulevard kota (siang & senja)
        float kanopi = (isKota > 0.5 && uLampuJalan < 50.0) ? smoothstep(1.2, 5.2, abs(la)) * smoothstep(0.44, 0.72, ngf(vec2(lat * 0.16 + 3.0, S * 0.042))) : 0.0;
        as *= 1.0 - kanopi * 0.20;
        float mulai = utama ? smoothstep(-70.0, -4.0, S0) * smoothstep(40.0, 0.0, S0) : 0.0; as *= 1.0 - 0.35 * mulai * jejak;
        // Marka: off-white & kuning hangat alami yang tergerus di jalur ban (gaya Oversteer & FH6)
        float aus = 0.64 + 0.36 * smoothstep(0.28, 0.62, ngf(vec2(lat * 5.0, S * 1.3))); aus *= (0.80 + 0.20 * butir) * (1.0 - jejak * 0.28);
        float putus = step(mod(S, 12.0), 5.0);
        float mk = garis(la, -5.72, 0.085); mk = max(mk, max(garis(la, -1.9, 0.065), garis(la, 1.9, 0.065)) * putus);
        float kn = garis(la, 5.72, 0.085);
        if (utama && S0 > -60.0 && S0 < 4.0) {
          float g = (-S0 - 11.4) / 9.5; float ig = floor(g); if (ig >= 0.0 && ig < 5.0) { float lg = mod(ig, 2.0) < 0.5 ? -2.2 : 2.6; float ds = fract(g) * 9.5;
            float kot = garis(ds, 0.1, 0.07) * step(abs(lat - lg), 1.25); kot = max(kot, garis(abs(lat - lg), 1.25, 0.06) * step(ds, 1.6)); mk = max(mk, kot); }
        }
        float Sf = abs(S0) < 3.0 ? S0 : S - uFinis; if (utama && abs(Sf) < 1.2) { float ct = mod(floor(Sf / 0.6) + floor((lat + 20.0) / 0.6), 2.0); as = mix(as, vec3(mix(0.03, 0.62, ct)), step(abs(lat), 7.3) * 0.92); mk = 0.0; kn = 0.0;
        }
        float knDbl = isKota > 0.5 ? max(garis(la, 5.56, 0.068), garis(la, 5.82, 0.068)) : kn;
        aus *= smoothstep(0.16, 0.40, butir + 0.10 * noda); // cat rontok mengikuti retak dan butir aspal
        as = mix(as, vec3(0.70, 0.70, 0.67), mk * aus); as = mix(as, vec3(0.72, 0.45, 0.07), knDbl * aus);
        gMarka = max(mk, knDbl) * aus;
        // Debu dan pasir di tepi (lebih bersih di jalan kota bertrotoar) + Contact AO selokan kaki kanstin & median
        float tepi = smoothstep(6.1, 7.4, abs(la)) * (0.35 + 0.65 * makro) * mix(1.0, 0.32, isKota); as = mix(as, vec3(0.18, 0.15, 0.11), tepi * 0.48 * (1.0 - uBasah * 0.7));
        float aoTepi = smoothstep(6.75, 7.62, abs(la));
        float aoMed = smoothstep(0.65, 0.0, abs(lat - 8.1) - 0.50);
        as *= mix(1.0, 0.62, max(aoTepi, aoMed * 0.85));
        // Aspal basah gelap obsidian (gaya Afterglow V20): genangan kaca sangat licin kontras dengan agregat basah!
        float gen = smoothstep(0.40, 0.64, ngf(vec2(lat * 0.46 + 9.0, S * 0.085))); gen = max(gen, jejak * 0.68);
        gGen = gen;
        float air = uBasah * mix(0.55, 1.0, gen);
        float airPud = uBasah * smoothstep(0.35, 0.72, gen);
        as *= mix(1.0, 0.22, air);
        float kasKering = mix(mix(0.90, 0.66, jejak * 0.85), 0.90, kTer * 0.6) - 0.14 * gMarka + (m1.g - 0.78) * 0.55 + (tR.b - 0.77) * 0.5 * tua;
        gAspalKilap = mix(kasKering, mix(0.36, 0.055, smoothstep(0.35, 0.72, gen)), air);
        gMiring = vec2(mix(1.0, 0.02, airPud));
        diffuseColor.rgb = as;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gAspalKilap, 0.055, 1.0);')
      .replace('#include <normal_fragment_maps>', `
        vec3 kn3 = normalize(vKn), tg3 = normalize(cross(vec3(0.0, 1.0, 0.0), kn3));
        vec3 nm = texture2D(tAspalN, uvA).xyz * 2.0 - 1.0;
        vec3 nm2 = texture2D(tAspalN, uvA * 2.3 + 0.21).xyz * 2.0 - 1.0;
        float jr = length(vKabut);
        nm.xy = (nm.xy * mix(0.45, 1.3, tua) + nm2.xy * 0.55) * gMiring * 1.5 * exp(-jr * 0.0085);
        if (uBasah > 0.25 && uHujan > 0.05 && gGen > 0.38) {
          float rk = uHujan * uBasah * smoothstep(0.38, 0.72, gGen) * exp(-jr * 0.032);
          nm.xy += riakHujan(vec2(lat, S) * 1.15, uWaktu) * rk;
        }
        vec3 nW = normalize(vec3(0.0, 1.0, 0.0) + kn3 * nm.x + tg3 * nm.y);
        nW = normalize(nW + vec3(-kn3.x * kn3.y, 0.0, -kn3.z * kn3.y));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (uLampuJalan > 0.0) {
          vec3 Vw = -vKabut / max(jr, 1e-3); vec3 vJl = vec3(dot(Vw, kn3), max(Vw.y, 0.02), dot(Vw, vec3(kn3.z, 0.0, -kn3.x)));
          float a = roughnessFactor * roughnessFactor; float a2 = a * a; vec3 sp = vec3(0.0); float df = 0.0;
          for (int i = -2; i <= 2; i++) for (int j = 0; j < 2; j++) {
            float sl = ${LAMPU_AWAL}.0 + (floor((S - ${LAMPU_AWAL}.0) / ${LAMPU_JARAK}.0 + 0.5) + float(i)) * ${LAMPU_JARAK}.0;
            vec3 l = vec3((j == 0 ? 5.55 : 10.65) - lat, 11.0, sl - S); float d2 = dot(l, l); l /= sqrt(d2);
            float e = uLampuJalan * smoothstep(0.10, 0.62, l.y) / (d2 + 6.0); df += e * l.y;
            float e2 = uLampuJalan * smoothstep(0.02, 0.4, l.y) / (d2 + 6.0);
            vec3 hh = normalize(l + vJl); float nh = max(hh.y, 0.0); float den = max(nh * nh * (a2 - 1.0) + 1.0, 0.0012); float D = a2 / (3.14159 * den * den);
            float F = 0.03 + 0.97 * pow(max(1.0 - max(dot(hh, vJl), 0.0), 0.0), 5.0); sp += e2 * l.y * D * F * 0.25 / max(mix(max(vJl.y, l.y), 1.0, 0.15), 0.08);
          }
          vec3 wl = vec3(1.0, 0.72, 0.44); reflectedLight.directDiffuse += diffuseColor.rgb * 0.31831 * df * mix(1.0, 0.28, uBasah) * wl; reflectedLight.directSpecular += clamp(sp, vec3(0.0), vec3(18.0)) * wl;
        }`);
    sh.uniforms.uMulai = { value: bahanAspal.mulai }; sh.uniforms.uFinis = bahanAspal.finis; sh.uniforms.uPanjang = { value: bahanAspal.panjang };
  };
  m.customProgramCacheKey = () => 'aspal_pindai_v7';
  return m;
}

/** Bahan dengan tekstur yang dihitung dari uv meter (keliling, s). */
function bahanMeter(aset, nama, opsi) {
  const key = 'meter_' + opsi.ubin.toFixed(2) + (opsi.glsl || ''); // isi shader, bukan nomor urut: bahan yang sama memakai program yang sama
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...opsi.bahan });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tD = { value: aset.tekstur[nama + '_d'] }; sh.uniforms.tPv = { value: aset.tekstur.paving_d }; sh.uniforms.tRp = { value: aset.tekstur.rumput_d };
    sh.vertexShader = 'varying vec2 vJ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vJ = uv;').replace('#include <common>', '#include <common>\n #ifndef USE_UV\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vJ; uniform sampler2D tD, tPv, tRp; ${GLSL_ACAK}`)
      .replace('#include <map_fragment>', `vec3 tx = texture2D(tD, vJ / ${opsi.ubin.toFixed(2)}).rgb; float mk = ngf(vec2(vJ.x * 0.7, vJ.y * 0.11)); diffuseColor.rgb *= tx * (0.72 + 0.5 * mk);\n${opsi.glsl || ''}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

export function bangunJalan(L, time, basah, aset, hujan = 0) {
  const group = new THREE.Group(), peta = L.peta; bahanAspal.mulai = L.mulai; bahanAspal.finis = { value: L.finis }; bahanAspal.panjang = L.tutup ? L.length : 0;
  const diKota = (s) => (L.apakahKota ? L.apakahKota(s) : false);
  const diSatuArah = (s) => (L.apakahSatuArah ? L.apakahSatuArah(s) : false);
  const zonaKota = peta.kota || [];
  const zonaSatuArah = peta.satuArah || [];
  const zonaNeon = peta.neonKota || [];
  const PETAK = 500, petak = Array.from({ length: Math.ceil(L.length / PETAK) }, (_, i) => { const p = { s: (i + 0.5) * PETAK, utama: new THREE.Group(), sedang: new THREE.Group(), dekat: new THREE.Group() }; group.add(p.utama, p.sedang, p.dekat); return p; });
  const petakDi = (s) => petak[Math.max(0, Math.min(petak.length - 1, Math.floor(L.wrapS(s) / PETAK)))];
  const tambah = (g, m, { terima = true, bayang = false, s = null, lapis = 'utama' } = {}) => { const o = new THREE.Mesh(g, m); o.receiveShadow = terima; o.castShadow = bayang; (s === null ? group : petakDi(s)[lapis]).add(o); return o; };
  const ujung = L.tutup ? L.length : L.length - 0.05;
  const ruas = (profil, mat, o = {}) => { for (let i = 0; i < petak.length; i++) { const s0 = i * PETAK, s1 = Math.min(ujung, s0 + PETAK); if (s1 - s0 < 1) continue; const g = tarik(L, profil, { s0, s1, langkah: o.langkah || 5 }); if (o.ubah) o.ubah(g); tambah(g, mat, { ...o, s: s0 + 1 }); } };
  // Memecah ruas per petak tepat di batas Tol <-> Jalan Kota, sekaligus melubangi perempatan terbuka & area jembatan layang
  const potongSelang = (daftar, lubang) => {
    if (!lubang?.length) return daftar;
    let cur = daftar;
    for (const [ka, kb] of lubang) {
      const next = [];
      for (const [lo, hi] of cur) {
        if (kb <= lo || ka >= hi) next.push([lo, hi]);
        else { if (ka - lo > 0.8) next.push([lo, ka]); if (hi - kb > 0.8) next.push([kb, hi]); }
      }
      cur = next;
    }
    return cur;
  };
  const ruasZona = (profil, mat, mauKota, o = {}) => {
    if (!zonaKota.length) { if (!mauKota) ruas(profil, mat, o); return; }
    for (let i = 0; i < petak.length; i++) {
      const a0 = i * PETAK, a1 = Math.min(ujung, a0 + PETAK);
      let potongan = [[a0, a1]];
      if (mauKota) {
        const res = [];
        for (const [ka, kb] of zonaKota) { const lo = Math.max(a0, ka), hi = Math.min(a1, kb); if (hi - lo > 1) res.push([lo, hi]); }
        potongan = res;
      } else {
        potongan = potongSelang(potongan, zonaKota);
      }
      if (o.lubang?.length) potongan = potongSelang(potongan, o.lubang);
      for (const [s0, s1] of potongan) { const g = tarik(L, profil, { s0, s1, langkah: o.langkah || 4 }); if (o.ubah) o.ubah(g); tambah(g, mat, { ...o, s: s0 + 1 }); }
    }
  };
  const dekatSalah = (s, daftar, r) => daftar.some((q) => Math.abs(L.deltaS ? L.deltaS(q, s) : q - s) < r), gerbang = [L.mulai, ...peta.gerbang.map(([g]) => g).filter((g) => Math.abs(L.deltaS ? L.deltaS(g, L.mulai) : g - L.mulai) > 180)], lintasAtas = peta.atas.map((a) => a.s);

  // --- Aspal (menyimpan atribut aJalan = [lat, S, isKota, absCurv]) ---
  // Jalur utama [-7.7, 7.6] selalu menerus; jalur seberang [8.6, 23.9] ditiadakan di ruas 1-arah pusat kota (Tunjungan, Basuki Rahmat, dsb.)!
  const mAspal = bahanAspal(time, basah, aset, hujan);
  const pakaiJalan = (g) => {
    const p = g.attributes.uv, a = new Float32Array(p.count * 4), m = g.userData.lat;
    for (let i = 0; i < p.count; i++) { const s = p.getY(i); a[i * 4] = m[i % m.length]; a[i * 4 + 1] = s; a[i * 4 + 2] = diKota(s) ? 1 : 0; a[i * 4 + 3] = Math.min(0.02, Math.abs(L.curvAt(s))); }
    g.setAttribute('aJalan', new THREE.BufferAttribute(a, 4));
  };
  ruas([[-7.7, 0], [-0.05, 0], [7.6, 0]], mAspal, { ubah: (g) => { g.userData.lat = [-7.7, -0.05, 7.6]; pakaiJalan(g); } });
  for (let i = 0; i < petak.length; i++) {
    const a0 = i * PETAK, a1 = Math.min(ujung, a0 + PETAK);
    if (a1 - a0 < 1) continue;
    const pot = potongSelang([[a0, a1]], zonaSatuArah);
    for (const [s0, s1] of pot) {
      const g = tarik(L, [[8.6, 0], [16.25, 0], [23.9, 0]], { s0, s1, langkah: 5 });
      g.userData.lat = [8.6, 16.25, 23.9]; pakaiJalan(g);
      tambah(g, mAspal, { s: s0 + 1 });
    }
  }

  // --- Beton TOL: median New Jersey dan bibir jalan tol ---
  const mBeton = bahanMeter(aset, 'beton', {
    ubin: 2.4, bahan: { color: 0xb9b3a8, roughness: 0.86 },
    glsl: `float sb = mod(vJ.y, 6.0); diffuseColor.rgb *= 1.0 - 0.62 * smoothstep(0.035, 0.012, abs(sb - 3.0));
      float kaki = min(vJ.x, 2.62 - vJ.x);
      diffuseColor.rgb *= 0.56 + 0.44 * smoothstep(0.0, 0.55, kaki);
      diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.40, 0.78, ng(vec2(vJ.y * 2.1, 3.0))) * smoothstep(1.5, 0.4, kaki);
      diffuseColor.rgb *= 1.0 - 0.14 * smoothstep(0.65, 0.90, ng(vec2(vJ.y * 0.9, vJ.x * 0.3 + 5.0)));`,
  });
  ruasZona(keras([[7.55, 0], [7.60, 0.08], [7.78, 0.33], [7.93, 1.02], [7.96, 1.06], [8.24, 1.06], [8.27, 1.02], [8.42, 0.33], [8.60, 0.08], [8.65, 0]]), mBeton, false, { bayang: true });
  const mTepi = bahanMeter(aset, 'beton', { ubin: 3, bahan: { color: 0x9d978b, roughness: 0.92 } });
  ruasZona(keras([[-9.9, -1.6], [-8.75, -0.22], [-8.35, -0.16], [-8.3, 0.02], [-7.7, 0.0]]), mTepi, false);
  ruasZona(keras([[23.9, 0.0], [24.5, 0.02], [24.55, -0.16], [24.95, -0.22], [26.1, -1.6]]), mTepi, false);

  // --- Pagar besi W-beam (khusus ruas TOL) ---
  const mBaja = new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.85, roughness: 0.46, side: THREE.DoubleSide });
  const W = [[0, 0.80], [0.045, 0.77], [0.05, 0.71], [0.0, 0.66], [0.0, 0.61], [0.05, 0.56], [0.045, 0.50], [0, 0.47]];
  ruasZona(W.map(([x, y]) => [-7.90 + x, y]), mBaja, false, { bayang: true });
  ruasZona(W.map(([x, y]) => [24.10 - x, y]), mBaja, false, { lapis: 'sedang' });

  // --- JALAN KOTA SURABAYA: Trotoar kanstin hitam-putih terbuka di setiap perempatan + parapet beton di atas jembatan layang kota ---
  let mBalusKota = null; const tiangBrAll = [];
  if (zonaKota.length) {
    const layangSpan = peta.layang || [];
    const simpList = peta.simpang || [];
    const lubangKiri = [...layangSpan];
    const lubangKanan = [...layangSpan];
    const lubangMedian = [...layangSpan, ...zonaSatuArah];
    for (const sp of simpList) {
      const s = sp[0], hw = Math.max(6.2, (sp[3] || 13) * 0.58);
      const adaKiri = sp[4] !== 0, adaKanan = sp[5] !== 0;
      if (adaKiri) lubangKiri.push([s - hw, s + hw]);
      if (adaKanan) lubangKanan.push([s - hw, s + hw]);
      if (adaKiri && adaKanan) lubangMedian.push([s - hw * 1.06, s + hw * 1.06]);
    }
    const mTrotoar = bahanMeter(aset, 'beton', {
      ubin: 2.2, bahan: { color: 0xc2beb6, roughness: 0.88 },
      glsl: `// Kanstin hitam-putih Surabaya + ubin paving 30x30cm + guiding block kuning pemandu + contact AO tepi
        float bibir = min(1.0, step(vJ.x, 0.35) + step(4.08, vJ.x));
        float belang = step(0.5, fract(vJ.y * 0.55));
        vec3 kanst = mix(vec3(0.06, 0.065, 0.075), vec3(0.82, 0.82, 0.79), belang);
        // ubin hasil pindai; jalur tepi bata merah khas Darmo & Tunjungan, tengah abu hangat
        vec3 ub = texture2D(tPv, vJ / 1.8).rgb, ub2 = texture2D(tPv, vJ / 9.7 + 0.3).rgb; float lUb = dot(ub, vec3(0.33)) * (0.55 + 0.9 * ub2.g);
        float merah = max(step(vJ.x, 1.25) * step(0.35, vJ.x), step(3.18, vJ.x));
        vec3 trot = mix(ub * vec3(0.66, 0.64, 0.60) * (0.55 + 0.9 * ub2.g), vec3(0.50, 0.205, 0.135) * lUb * 1.25, merah) * (0.80 + 0.35 * mk);
        float aoT = smoothstep(0.0, 0.42, vJ.x) * smoothstep(4.44, 4.02, vJ.x);
        // Guiding block kuning tunanetra simetris di tengah trotoar kiri & kanan
        float gb = smoothstep(1.90, 1.93, vJ.x) * smoothstep(2.48, 2.45, vJ.x);
        float alur = 0.80 + 0.20 * sin(vJ.x * 58.0);
        float sbGb = smoothstep(0.05, 0.0, min(fract(vJ.y * 3.33), 1.0 - fract(vJ.y * 3.33)));
        vec3 colGb = vec3(0.55, 0.39, 0.075) * alur * (1.0 - 0.22 * sbGb);
        trot = mix(trot, colGb, gb);
        trot *= 0.68 + 0.32 * aoT;
        diffuseColor.rgb = mix(trot, kanst * (0.72 + 0.28 * aoT), bibir);`,
    });
    ruasZona(keras([[-11.6, -0.35], [-11.3, 0.23], [-7.74, 0.21], [-7.65, 0]]), mTrotoar, true, { bayang: false, lubang: lubangKiri });
    // Trotoar kanan ruas 2-arah (23,85..27,8 m), ditiadakan pada ruas 1-arah
    ruasZona(keras([[23.85, 0], [23.94, 0.21], [27.5, 0.23], [27.8, -0.35]]), mTrotoar, true, { bayang: false, lubang: [...lubangKanan, ...zonaSatuArah] });
    // Trotoar kanan ruas 1-arah pusat kota tepat di tepi kanan jalan (7,65..11,6 m)!
    if (zonaSatuArah.length) {
      for (const [oa, ob] of zonaSatuArah) {
        const potOw = potongSelang([[oa, ob]], lubangKanan);
        for (const [s0, s1] of potOw) {
          for (let cur = s0; cur < s1; cur = (Math.floor(cur / PETAK) + 1) * PETAK) {
            const nxt = Math.min(s1, (Math.floor(cur / PETAK) + 1) * PETAK, ujung);
            if (nxt - cur < 1) continue;
            tambah(tarik(L, keras([[7.65, 0], [7.74, 0.21], [11.3, 0.23], [11.6, -0.35]]), { s0: cur, s1: nxt, langkah: 4 }), mTrotoar, { bayang: false, s: cur + 0.5 });
          }
        }
      }
    }
    const mTaman = bahanMeter(aset, 'beton', {
      ubin: 2.2, bahan: { color: 0xbcb8b0, roughness: 0.90 },
      glsl: `float atas = step(0.26, vJ.x) * step(vJ.x, 1.20);
        float belang = step(0.5, fract(vJ.y * 0.55));
        vec3 kanst = mix(vec3(0.06, 0.065, 0.075), vec3(0.82, 0.82, 0.79), belang);
        float rn = ngf(vec2(vJ.x * 2.8, vJ.y * 0.45));
        float gRp = dot(texture2D(tRp, vJ / 1.7).rgb, vec3(0.33)); vec3 rumput = mix(vec3(0.060, 0.118, 0.026), vec3(0.120, 0.150, 0.040), rn) * (0.25 + 2.6 * gRp);
        vec3 tanah = vec3(0.125, 0.095, 0.062) * (0.8 + 0.3 * rn);
        float aoM = smoothstep(0.0, 0.18, vJ.x) * smoothstep(1.46, 1.28, vJ.x);
        diffuseColor.rgb = mix(kanst * (0.64 + 0.36 * aoM), mix(tanah, rumput, smoothstep(0.32, 0.62, rn)), atas);`,
    });
    ruasZona(keras([[7.55, 0], [7.63, 0.25], [8.57, 0.25], [8.65, 0]]), mTaman, true, { bayang: false, lubang: lubangMedian });

    // Parapet beton pelindung kiri, kanan, & median khusus pada jembatan layang / flyover dalam kota!
    // Pagar pipa baja 3-palang terbuka di atas parapet rendah agar pemandangan air & cakrawala terlihat (gaya FH6 v6_e)
    mBalusKota = new THREE.MeshStandardMaterial({ color: 0xb8bfc4, metalness: 0.72, roughness: 0.38 });
    for (const [a, b] of layangSpan) {
      if (!diKota((a + b) * 0.5)) continue;
      const isOwLy = diSatuArah((a + b) * 0.5);
      for (let s0 = a; s0 < b; s0 = (Math.floor(s0 / PETAK) + 1) * PETAK) {
        const s1 = Math.min(b, (Math.floor(s0 / PETAK) + 1) * PETAK, ujung);
        if (s1 - s0 < 1) continue;
        tambah(tarik(L, keras([[-8.32, -0.1], [-8.32, 0.50], [-7.95, 0.50], [-7.82, 0.24], [-7.66, 0.0]]), { s0, s1, langkah: 4 }), mBeton, { bayang: true, s: s0 + 0.5 });
        for (const hr of [0.70, 0.90, 1.12]) tambah(tarik(L, [[-8.16, hr], [-8.10, hr + 0.035], [-8.04, hr]], { s0, s1, langkah: 5 }), mBalusKota, { bayang: false, s: s0 + 0.5, lapis: 'sedang' });
        if (isOwLy) {
          tambah(tarik(L, keras([[7.66, 0.0], [7.82, 0.24], [7.95, 0.50], [8.32, 0.50], [8.32, -0.1]]), { s0, s1, langkah: 4 }), mBeton, { bayang: true, s: s0 + 0.5 });
          for (const hr of [0.70, 0.90, 1.12]) tambah(tarik(L, [[8.04, hr], [8.10, hr + 0.035], [8.16, hr]], { s0, s1, langkah: 5 }), mBalusKota, { bayang: false, s: s0 + 0.5, lapis: 'sedang' });
        } else {
          tambah(tarik(L, keras([[23.86, 0.0], [24.02, 0.24], [24.15, 0.50], [24.52, 0.50], [24.52, -0.1]]), { s0, s1, langkah: 4 }), mBeton, { bayang: false, s: s0 + 0.5 });
          for (const hr of [0.70, 0.90, 1.12]) tambah(tarik(L, [[24.24, hr], [24.30, hr + 0.035], [24.36, hr]], { s0, s1, langkah: 5 }), mBalusKota, { bayang: false, s: s0 + 0.5, lapis: 'sedang' });
          tambah(tarik(L, keras([[7.55, 0], [7.65, 0.32], [7.88, 1.04], [8.32, 1.04], [8.55, 0.32], [8.65, 0]]), { s0, s1, langkah: 4 }), mBeton, { bayang: true, s: s0 + 0.5 });
        }
      }
      // Tiang vertikal pagar pipa baja setiap 2,5 m di jembatan kota
      for (let sb = a + 1.5; sb < b - 1.5; sb += 2.5) {
        tiangBrAll.push({ s: sb, lat: -8.10, h: 0.48 });
        tiangBrAll.push({ s: sb, lat: isOwLy ? 8.10 : 24.30, h: 0.48 });
      }
    }

    // Pagar pejalan kaki baja putih/perak ramping di tepi kanstin trotoar kota (gaya A_VUepzxwGA!)
    const mGuardKota = new THREE.MeshStandardMaterial({ color: 0xd6dce2, metalness: 0.55, roughness: 0.36 });
    const halteSGuard = (peta.halte || []).map((h) => L.proyeksi(h[0] / 10, h[2] / 10, NaN, {}).s);
    const lubangGuardKiri = [...lubangKiri, ...gerbang.map((gs) => [gs - 18, gs + 18]), ...halteSGuard.map((hs) => [hs - 9, hs + 9])];
    const lubangGuardKanan = [...lubangKanan, ...gerbang.map((gs) => [gs - 18, gs + 18])];
    for (const hr of [0.52, 0.88]) {
      ruasZona([[-8.01, hr], [-7.96, hr + 0.032], [-7.91, hr]], mGuardKota, true, { bayang: false, lubang: lubangGuardKiri, lapis: 'sedang', langkah: 5 });
      ruasZona([[24.01, hr], [24.06, hr + 0.032], [24.11, hr]], mGuardKota, true, { bayang: false, lubang: [...lubangGuardKanan, ...zonaSatuArah], lapis: 'sedang', langkah: 5 });
    }
    if (zonaSatuArah.length) {
      for (const [oa, ob] of zonaSatuArah) {
        const potOwG = potongSelang([[oa, ob]], lubangGuardKanan);
        for (const [s0, s1] of potOwG) {
          for (let cur = s0; cur < s1; cur = (Math.floor(cur / PETAK) + 1) * PETAK) {
            const nxt = Math.min(s1, (Math.floor(cur / PETAK) + 1) * PETAK, ujung);
            if (nxt - cur < 2) continue;
            for (const hr of [0.52, 0.88]) {
              tambah(tarik(L, [[7.91, hr], [7.96, hr + 0.032], [8.01, hr]], { s0: cur, s1: nxt, langkah: 5 }), mGuardKota, { bayang: false, s: cur + 0.5, lapis: 'sedang' });
            }
          }
        }
      }
    }
    // Tiang vertikal pagar pejalan kaki tiap 2,6 m (di-emit setelah deklarasi deret & kotak!)
    var guardKotaRef = { mGuardKota, lubangGuardKiri, lubangGuardKanan, zonaSatuArah };
  }

  // Benda berulang per ruas
  const D = new THREE.Object3D(), v = new THREE.Vector3();
  function deret(geo, mat, daftar, { bayang = false, terima = true, lapis = 'dekat' } = {}) {
    const per = new Map(); for (const d of daftar) { const k = Math.floor(L.wrapS(d.s) / PETAK); if (!per.has(k)) per.set(k, []); per.get(k).push(d); }
    for (const [k, isi] of per) {
      const im = new THREE.InstancedMesh(geo, mat, isi.length);
      isi.forEach((d, i) => { L.titik(d.s, d.lat, d.h || 0, D.position); D.rotation.set(0, L.sampleTrack(d.s).yaw + (d.putar || 0), 0); D.scale.setScalar(1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); });
      im.castShadow = bayang; im.receiveShadow = terima; im.computeBoundingSphere(); petak[k][lapis].add(im);
    }
  }
  const setiap = (jarak, awal, f) => { const n = Math.floor((L.length - awal) / jarak); return Array.from({ length: n }, (_, i) => f(awal + i * jarak, i)).flat(); };
  const kotak = (x, y, z, a = 0, b = 0, c = 0) => new THREE.BoxGeometry(x, y, z).translate(a, b, c);
  if (mBalusKota && tiangBrAll.length) deret(kotak(0.06, 0.66, 0.08, 0, 0.33, 0), mBalusKota, tiangBrAll, { bayang: false, lapis: 'sedang' });
  if (typeof guardKotaRef !== 'undefined' && guardKotaRef) {
    const { mGuardKota, lubangGuardKiri, lubangGuardKanan } = guardKotaRef;
    const diLub = (s, list) => list.some(([a, b]) => s >= a - 0.8 && s <= b + 0.8);
    const tiangGk = [];
    for (let s = 12; s < L.length - 12; s += 2.6) {
      if (!diKota(s)) continue;
      if (!diLub(s, lubangGuardKiri)) tiangGk.push({ s, lat: -7.96, h: 0.21 });
      if (!diLub(s, lubangGuardKanan)) tiangGk.push({ s, lat: diSatuArah(s) ? 7.96 : 24.06, h: 0.21 });
    }
    if (tiangGk.length) deret(kotak(0.055, 0.72, 0.055, 0, 0.36, 0), mGuardKota, tiangGk, { bayang: false, lapis: 'dekat' });
  }

  deret(mergeGeometries([kotak(0.09, 1.0, 0.13, 0, 0.32, 0), kotak(0.10, 0.28, 0.10, 0.08, 0.64, 0)]), mBaja, setiap(4, 1, (s) => (diKota(s) ? [] : [{ s, lat: -8.04 }, { s, lat: 24.24 }])), { bayang: true });
  // Mata kucing dan reflektor pagar: memantul terang saat lampu menyala
  const pantul = (r, g, b) => new THREE.MeshStandardMaterial({ color: new THREE.Color(r, g, b), roughness: 0.35, emissive: new THREE.Color(r, g, b), emissiveIntensity: time.isNight ? 2.2 : time.pjuOn ? 0.5 : 0.05 });
  const gMata = kotak(0.11, 0.022, 0.09, 0, 0.011, 0);
  deret(gMata, pantul(1, 0.82, 0.6), setiap(12, 8.5, (s) => [{ s, lat: -1.9 }, { s, lat: 1.9 }]));
  deret(gMata, pantul(1, 0.45, 0.05), setiap(12, 8.5, (s) => (diKota(s) ? [] : { s, lat: 5.95 })));
  deret(gMata, pantul(0.9, 0.06, 0.04), setiap(12, 8.5, (s) => (diKota(s) ? [] : { s, lat: -5.95 })));
  deret(kotak(0.03, 0.12, 0.10, 0.06, 0.63, 0), pantul(1, 0.35, 0.05), setiap(16, 3, (s) => (diKota(s) ? [] : { s, lat: -7.88 })));
  deret(kotak(0.08, 0.18, 0.06, 0, 1.15, 0), pantul(1, 0.72, 0.08), setiap(24, 14, (s) => (diKota(s) || dekatSalah(s, gerbang, 12) ? [] : [{ s, lat: 8.1 }])));
  // Cat hitam-kuning hanya di kepala median dekat gerbang
  // Lampu jalan ganda di median
  const bengkok = (arah) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 10.2, 0), new THREE.Vector3(0.35 * arah, 10.9, 0), new THREE.Vector3(1.3 * arah, 11.2, 0), new THREE.Vector3(2.2 * arah, 11.25, 0)]), 8, 0.05, 6).toNonIndexed();
  const nk = (g) => { const h = g.index ? g.toNonIndexed() : g; return h; };
  const gTiang = mergeGeometries([nk(new THREE.CylinderGeometry(0.075, 0.13, 9.3, 8).translate(0, 5.65, 0)), nk(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 8).translate(0, 1.25, 0)), bengkok(1), bengkok(-1), nk(kotak(0.75, 0.10, 0.26, 2.5, 11.24, 0)), nk(kotak(0.75, 0.10, 0.26, -2.5, 11.24, 0))]);
  const mTiang = new THREE.MeshStandardMaterial({ color: 0x8b9092, metalness: 0.6, roughness: 0.5 });
  const mTiangKota = new THREE.MeshStandardMaterial({ color: 0x1e2c26, metalness: 0.55, roughness: 0.42 });
  const tiangTol = setiap(LAMPU_JARAK, LAMPU_AWAL, (s) => (diKota(s) || dekatSalah(s, gerbang, 11) || dekatSalah(s, lintasAtas, 13) ? [] : [{ s, lat: 8.1 }]));
  const simpangS = (peta.simpang || []).map((x) => x[0]);
  const tiangKota = zonaKota.length ? setiap(36, 18, (s) => (!diKota(s) || diSatuArah(s) || dekatSalah(s, simpangS, 14) || dekatSalah(s, gerbang, 14) ? [] : [{ s, lat: 8.1 }])) : [];
  const tiang = [...tiangTol, ...tiangKota];
  deret(gTiang, mTiang, tiangTol, { bayang: true, lapis: 'sedang' });
  if (tiangKota.length) deret(gTiang, mTiangKota, tiangKota, { bayang: false, lapis: 'sedang' });
  const mBohlam = new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(1.0, 0.68, 0.36).multiplyScalar(time.isNight ? 26 : 9) : new THREE.Color(0.45, 0.46, 0.47) });
  deret(mergeGeometries([kotak(0.5, 0.025, 0.2, 2.5, 11.18, 0), kotak(0.5, 0.025, 0.2, -2.5, 11.18, 0)]), mBohlam, tiang, { lapis: 'utama', terima: false });
  // Lampu jalan heritage 1-lengan di tepi trotoar kiri & kanan khusus ruas 1-arah pusat kota (Tunjungan, Basuki Rahmat, dsb.)
  let tiangOw = [];
  if (zonaSatuArah.length) {
    const gTiang1 = mergeGeometries([nk(new THREE.CylinderGeometry(0.07, 0.12, 8.8, 8).translate(0, 4.4, 0)), nk(new THREE.CylinderGeometry(0.18, 0.22, 0.65, 8).translate(0, 0.45, 0)), nk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 8.5, 0), new THREE.Vector3(0.45, 9.2, 0), new THREE.Vector3(1.5, 9.45, 0), new THREE.Vector3(2.2, 9.35, 0)]), 8, 0.045, 6)), nk(kotak(0.65, 0.12, 0.26, 2.35, 9.3, 0))]);
    const gBohl1 = kotak(0.48, 0.04, 0.22, 2.35, 9.22, 0);
    tiangOw = setiap(32, 14, (s) => (!diSatuArah(s) || dekatSalah(s, simpangS, 14) || dekatSalah(s, gerbang, 14) ? [] : [{ s, lat: -8.35, putar: 0 }, { s, lat: 8.35, putar: Math.PI }]));
    if (tiangOw.length) {
      deret(gTiang1, mTiangKota, tiangOw, { bayang: false, lapis: 'sedang' });
      deret(gBohl1, mBohlam, tiangOw, { lapis: 'utama', terima: false });
    }
  }
  // Halo aditif lembut & kerucut cahaya volumetrik PJU (tanpa PointLight/SpotLight: nol rekompilasi shader!)
  if (time.pjuOn) {
    const tHalo = kanvas(64, 64, (c, W, H) => {
      const r = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      r.addColorStop(0, 'rgba(255,238,200,0.85)'); r.addColorStop(0.16, 'rgba(255,172,82,0.22)'); r.addColorStop(0.42, 'rgba(255,132,52,0.025)'); r.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = r; c.fillRect(0, 0, W, H);
    });
    const mHalo = new THREE.MeshBasicMaterial({ map: tHalo, color: new THREE.Color(time.isNight ? 0.95 : 0.38, time.isNight ? 0.62 : 0.25, time.isNight ? 0.28 : 0.11), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const gHalo2 = mergeGeometries([new THREE.PlaneGeometry(1.65, 1.65).translate(2.5, 11.12, 0), new THREE.PlaneGeometry(1.65, 1.65).translate(-2.5, 11.12, 0)]);
    const gHalo1 = new THREE.PlaneGeometry(1.4, 1.4).translate(2.35, 9.18, 0);
    if (tiang.length) deret(gHalo2, mHalo, tiang, { lapis: 'sedang', terima: false });
    if (tiangOw.length) deret(gHalo1, mHalo, tiangOw, { lapis: 'sedang', terima: false });
    if (time.isNight) {
      const mCone = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
        uniforms: { uWarna: { value: new THREE.Color(1.0, 0.72, 0.38) }, uKuat: { value: 0.016 + (time.hujan ? 0.010 : 0) } },
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uWarna; uniform float uKuat; void main(){ float fres = pow(abs(dot(vN, vV)), 3.4); float lin = pow(max(vUv.y, 0.0), 2.8) * smoothstep(1.0, 0.90, vUv.y); gl_FragColor = vec4(uWarna * uKuat * fres * lin, 1.0); }',
      });
      const gCone2 = mergeGeometries([new THREE.ConeGeometry(4.0, 10.6, 12, 1, true).translate(2.5, 5.8, 0), new THREE.ConeGeometry(4.0, 10.6, 12, 1, true).translate(-2.5, 5.8, 0)]);
      const gCone1 = new THREE.ConeGeometry(3.2, 8.8, 12, 1, true).translate(2.35, 4.75, 0);
      if (tiang.length) deret(gCone2, mCone, tiang, { lapis: 'sedang', terima: false });
      if (tiangOw.length) deret(gCone1, mCone, tiangOw, { lapis: 'sedang', terima: false });
    }
  }

  // --- Perabot tepi jalan: tutup gorong-gorong (manhole), kisi drainase, bollard trotoar & bollard fleksibel tol ---
  if (zonaKota.length) {
    const layangS0 = peta.layang || [];
    const diLay0 = (s) => layangS0.some(([a, b]) => s >= a - 6 && s <= b + 6);
    const halteS0 = (peta.halte || []).map((h) => L.proyeksi(h[0] / 10, h[2] / 10, NaN, {}).s);
    const tManhole = kanvas(128, 128, (c, W, H) => {
      c.fillStyle = '#55565a'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#77797e'; c.lineWidth = 6; c.beginPath(); c.arc(W / 2, H / 2, W * 0.44, 0, 7); c.stroke();
      c.strokeStyle = '#3a3c40'; c.lineWidth = 3;
      for (let i = 16; i < W - 16; i += 14) { c.beginPath(); c.moveTo(i, 22); c.lineTo(i, H - 22); c.stroke(); c.beginPath(); c.moveTo(22, i); c.lineTo(W - 22, i); c.stroke(); }
    });
    const mManhole = new THREE.MeshStandardMaterial({ map: tManhole, metalness: 0.65, roughness: 0.68, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const gManhole = new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2).translate(0, 0.018, 0);
    const gGrate = kotak(0.42, 0.018, 0.92, 0, 0.011, 0);
    const manholePos = [], gratePos = [], bolKotaPos = [];
    for (let s = 24; s < L.length - 24; s += 32) {
      if (!diKota(s) || diLay0(s) || dekatSalah(s, simpangS, 14)) continue;
      manholePos.push({ s, lat: -6.35 + ((s * 7) % 10) * 0.08 });
      gratePos.push({ s: s + 8, lat: -7.42 });
      gratePos.push({ s: s + 16, lat: diSatuArah(s) ? 7.36 : 23.56 });
    }
    for (let s = 18; s < L.length - 18; s += 14) {
      if (!diKota(s) || diLay0(s) || dekatSalah(s, simpangS, 14) || dekatSalah(s, gerbang, 18) || dekatSalah(s, halteS0, 10)) continue;
      bolKotaPos.push({ s, lat: -8.08 });
      bolKotaPos.push({ s, lat: diSatuArah(s) ? 8.08 : 24.28 });
    }
    if (manholePos.length) deret(gManhole, mManhole, manholePos, { lapis: 'dekat', terima: true });
    if (gratePos.length) deret(gGrate, mManhole, gratePos, { lapis: 'dekat', terima: true });
    if (bolKotaPos.length) {
      const mBol = new THREE.MeshStandardMaterial({ color: 0x1a1e22, metalness: 0.65, roughness: 0.44 });
      const gBol = mergeGeometries([nk(new THREE.CylinderGeometry(0.08, 0.10, 0.72, 8).translate(0, 0.56, 0)), nk(new THREE.SphereGeometry(0.115, 8, 6).translate(0, 0.94, 0))]);
      deret(gBol, mBol, bolKotaPos, { lapis: 'dekat', terima: true });
    }
  }
  // Bollard fleksibel oranye berkerah putih reflektif di bahu tol dekat tikungan tajam & pintu keluar
  {
    const bolTolPos = [];
    for (let s = 40; s < L.length - 40; s += 18) {
      if (diKota(s) || dekatSalah(s, gerbang, 24)) continue;
      if (Math.abs(L.curvAt(s)) > 0.0018 || peta.keluar.some((k) => Math.abs(k[0] - s) < 120)) {
        bolTolPos.push({ s, lat: -7.52 });
        if (Math.abs(L.curvAt(s)) > 0.0028) bolTolPos.push({ s, lat: 7.52 });
      }
    }
    if (bolTolPos.length) {
      const mOrg = new THREE.MeshStandardMaterial({ color: 0xd94816, roughness: 0.55 });
      const mRef = new THREE.MeshStandardMaterial({ color: 0xf0f2f0, roughness: 0.35, emissive: 0xffffff, emissiveIntensity: time.isNight ? 1.4 : 0.08 });
      deret(new THREE.CylinderGeometry(0.045, 0.055, 0.76, 8).translate(0, 0.38, 0), mOrg, bolTolPos, { lapis: 'dekat' });
      deret(mergeGeometries([nk(new THREE.CylinderGeometry(0.049, 0.049, 0.08, 8).translate(0, 0.56, 0)), nk(new THREE.CylinderGeometry(0.049, 0.049, 0.08, 8).translate(0, 0.40, 0))]), mRef, bolTolPos, { lapis: 'dekat' });
    }
  }

  // --- Suasana Tunjungan Romansa & Koridor Neon Pusat Kota (lampu gantung festoon + papan neon vertikal untuk pantulan SSR basah!) ---
  if (zonaNeon.length) {
    const jpoS = (peta.jpo || []).map((j) => j[0]);
    const layangS = (peta.layang || []);
    const diLayang = (s) => layangS.some(([a, b]) => s >= a - 12 && s <= b + 12);
    const mKabelFest = new THREE.MeshBasicMaterial({ color: 0x15181c });
    const mBohlamFest = new THREE.MeshBasicMaterial({
      color: time.isNight ? new THREE.Color(20.0, 12.6, 4.4) : time.pjuOn ? new THREE.Color(6.2, 3.8, 1.4) : new THREE.Color(0.88, 0.85, 0.78),
    });
    const buatFestoon = (x0, x1) => {
      const kPts = [], bulbs = [], nSeg = 12;
      for (let i = 0; i <= nSeg; i++) {
        const u = i / nSeg, x = x0 + (x1 - x0) * u, sag = Math.sin(u * Math.PI) * 1.15;
        kPts.push(new THREE.Vector3(x, 9.55 - sag, 0));
        if (i > 0 && i < nSeg) bulbs.push(nk(new THREE.SphereGeometry(0.11, 6, 5).translate(x, 9.35 - sag, 0)));
      }
      return {
        kabel: nk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kPts), 14, 0.025, 4)),
        lampu: mergeGeometries(bulbs),
      };
    };
    const f1 = buatFestoon(-11.6, 11.6), f2 = buatFestoon(-11.6, 27.6);
    const fest1 = [], fest2 = [];
    for (const [na, nb] of zonaNeon) {
      for (let s = na + 12; s < nb - 12; s += 19) {
        if (dekatSalah(s, simpangS, 14) || dekatSalah(s, gerbang, 22) || dekatSalah(s, jpoS, 16) || diLayang(s)) continue;
        if (diSatuArah(s)) fest1.push({ s, lat: 0 });
        else fest2.push({ s, lat: 0 });
      }
    }
    if (fest1.length) {
      deret(f1.kabel, mKabelFest, fest1, { lapis: 'sedang', terima: false });
      deret(f1.lampu, mBohlamFest, fest1, { lapis: 'utama', terima: false });
    }
    if (fest2.length) {
      deret(f2.kabel, mKabelFest, fest2, { lapis: 'sedang', terima: false });
      deret(f2.lampu, mBohlamFest, fest2, { lapis: 'utama', terima: false });
    }

    // Kios / vending machine kota ramping berjendela cyan-hangat rapat di tepi luar trotoar (plinth baja gelap menapak trotoar!)
    // Blade sign neon vertikal kini menempel penuh pada dinding gedung di fasad.js (nol plang melayang).
    const kiosPos = [];
    for (const [na, nb] of zonaNeon) {
      for (let s = na + 12; s < nb - 12; s += 16) {
        if (dekatSalah(s, simpangS, 16) || dekatSalah(s, gerbang, 22) || diLayang(s)) continue;
        if ((s - na) % 48 < 16) {
          kiosPos.push({ s: s + 2, lat: -10.85, h: 1.25 });
          kiosPos.push({ s: s + 22, lat: diSatuArah(s) ? 10.85 : 26.85, h: 1.25, putar: Math.PI });
        }
      }
    }
    if (kiosPos.length) {
      const tKios = kanvas(256, 384, (c, W, H) => {
        c.fillStyle = '#1b2029'; c.fillRect(0, 0, W, H);
        const g = c.createLinearGradient(0, 20, 0, H * 0.66);
        g.addColorStop(0, '#c8f6ff'); g.addColorStop(1, '#2a8fa8');
        c.fillStyle = g; c.fillRect(18, 22, W - 36, H * 0.56);
        for (let r = 0; r < 4; r++) {
          const y = 48 + r * 48;
          c.fillStyle = '#1b2330'; c.fillRect(22, y + 26, W - 44, 6);
          for (let col = 0; col < 5; col++) {
            c.fillStyle = ['#ff5555', '#ffd24d', '#38e89e', '#4ab8ff', '#ff88d1'][(r * 3 + col) % 5];
            c.fillRect(28 + col * 42, y + 4, 28, 22);
          }
        }
        c.fillStyle = '#0f141c'; c.fillRect(26, H * 0.72, W - 52, 58);
        c.fillStyle = '#ff9c2a'; c.fillRect(18, 8, W - 36, 10);
      });
      const mKios = new THREE.MeshStandardMaterial({ map: tKios, roughness: 0.28, emissive: 0xffffff, emissiveMap: tKios, emissiveIntensity: time.isNight ? 2.4 : time.pjuOn ? 0.95 : 0.12 });
      const mKiosBody = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.55, metalness: 0.35 });
      const mPlinth = new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.75, metalness: 0.45 });
      deret(new THREE.BoxGeometry(0.85, 2.08, 1.1), [mKios, mKiosBody, mKiosBody, mKiosBody, mKiosBody, mKiosBody], kiosPos, { lapis: 'dekat', terima: true });
      deret(new THREE.BoxGeometry(0.94, 0.14, 1.18).translate(0, -1.03, 0), mPlinth, kiosPos, { lapis: 'dekat', terima: true });
    }
  }

  // --- Patok kilometer (hanya pada segmen tol) ---
  {
    const [km1, km0] = peta.km, isi = []; for (let k = Math.ceil(Math.min(km0, km0 + km1 * L.length) * 5); k <= Math.max(km0, km0 + km1 * L.length) * 5; k++) { const s = (k / 5 - km0) / km1; if (k >= 0 && s > 5 && s < L.length - 5 && !diKota(s) && !dekatSalah(s, tiang.map((t) => t.s), 1)) isi.push({ s, km: Math.floor(k / 5 + 1e-6), m: ((k % 5) + 5) % 5 * 200 }); }
    if (isi.length) {
      const KOL = 16, BAR = Math.ceil(isi.length / KOL), t = kanvas(KOL * 96, BAR * 192, (c) => isi.forEach((d, i) => { c.save(); c.translate((i % KOL) * 96, Math.floor(i / KOL) * 192); c.fillStyle = '#0b5a36'; c.fillRect(0, 0, 96, 192); c.strokeStyle = '#eef2ee'; c.lineWidth = 5; c.strokeRect(5, 5, 86, 182); c.fillStyle = '#eef2ee'; c.textAlign = 'center'; c.font = `600 33px ${FONT}`; c.fillText('KM', 48, 50); c.font = `700 46px ${FONT}`; c.fillText(String(d.km), 48, 104); c.font = `600 36px ${FONT}`; c.fillText(String(d.m), 48, 159); c.restore(); }));
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: time.isNight ? 0.5 : 0.0 });
      isi.forEach((d, i) => { const g = new THREE.PlaneGeometry(0.5, 1.0), u = g.attributes.uv, a = i % KOL, b = Math.floor(i / KOL); for (let k = 0; k < 4; k++) u.setXY(k, (a + u.getX(k)) / KOL, 1 - (b + 1 - u.getY(k)) / BAR); const o = new THREE.Mesh(g, m); L.titik(d.s, 8.1, 1.66, o.position); o.rotation.y = L.sampleTrack(d.s).yaw; petakDi(d.s).dekat.add(o); });
    }
  }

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
  // Papan gantung tol: 1 km dan tepat sebelum tiap pintu keluar (hanya di ruas tol & tidak menimpa portal koneksi)
  const koneksiS = (peta.koneksi || []).map((k) => k.s);
  const papan = []; const lain = peta.keluar.map((k) => k[0]);
  if (!diKota(L.mulai + 320)) papan.push({ s: L.mulai + 320, kiri: null, kanan: [L.def.menuju, peta.keluar[0] ? `${peta.keluar[0][1]} ${((peta.keluar[0][0] - L.mulai - 320) / 1000).toFixed(0)} km` : ''] });
  for (const [s, nama, no, ke] of peta.keluar) { if (s - 1000 > L.mulai + 500 && !diKota(s - 1000)) papan.push({ s: s - 1000, kiri: [nama, `KELUAR ${no}  ·  1 km`, 0], kanan: [L.def.menuju, 'Lurus'] }); if (!diKota(s - 90)) papan.push({ s: s - 90, kiri: [ke[0] || nama, ke.slice(1).join('  ·  ') || nama, -0.7, `KELUAR ${no}`], kanan: [L.def.menuju, 'Lurus'] }); }
  for (let s = L.mulai + 2400; s < L.akhir; s += 2300) if (!diKota(s) && !papan.some((q) => Math.abs(q.s - s) < 900) && !dekatSalah(s, lain, 700) && !dekatSalah(s, koneksiS, 140)) papan.push({ s, kiri: null, kanan: [L.def.menuju, `${Math.max(1, Math.round((L.akhir - s) / 1000))} km`] });
  for (const pn of papan) {
    let s = pn.s; for (let k = 0; k < 6 && (dekatSalah(s, lintasAtas, 45) || dekatSalah(s, gerbang, 60) || dekatSalah(s, koneksiS, 95)); k++) s -= 35;
    const a = L.sampleTrack(s), g = new THREE.Group(); L.titik(s, 0, 0, g.position); g.rotation.set(0, a.yaw, 0);
    const r = new THREE.Mesh(mergeGeometries([...rangka(-9.2, 8.1, 6.6), new THREE.CylinderGeometry(0.16, 0.2, 9.0, 10).translate(-9.2, 2.9, 0), new THREE.CylinderGeometry(0.16, 0.2, 6.4, 10).translate(8.1, 4.1, 0)].map(nk)), mRangka); r.castShadow = true; g.add(r);
    const isi = [];
    if (pn.kiri) isi.push([rambu(5.8, 2.6, (c, W, H) => { const [x, y, putar, no] = pn.kiri; if (putar) panah(c, 105, H / 2, 88, putar); c.textAlign = 'left'; const k = putar ? 215 : 60; c.font = `600 124px ${FONT}`; c.fillText(x, k, H * (no ? 0.47 : 0.4), W - k - 40); c.font = `400 60px ${FONT}`; c.fillStyle = '#cfe6d6'; c.fillText(y, k, H * 0.76, W - k - 40); if (no) { c.font = `600 50px ${FONT}`; c.fillStyle = '#f1c21b'; c.fillText(no, k, H * 0.18); } }), 5.8, -4.9]);
    isi.push([rambu(6.2, 2.6, (c, W, H) => { panah(c, 100, H / 2, 76); c.textAlign = 'left'; c.font = `600 118px ${FONT}`; c.fillText(pn.kanan[0], 200, H * 0.42, W - 240); c.font = `400 62px ${FONT}`; c.fillStyle = '#cfe6d6'; c.fillText(pn.kanan[1], 200, H * 0.76, W - 240); }), 6.2, pn.kiri ? 2.6 : 0]);
    for (const [m, w, x] of isi) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, 0.08), [mRangka, mRangka, mRangka, mRangka, m, mRangka]); q.position.set(x, 7.0, 0.5); q.castShadow = true; g.add(q); }
    petakDi(s).sedang.add(g);
  }
  // Rambu chevron di luar tikungan
  const tC = kanvas(128, 160, (c, w, h) => { c.fillStyle = '#e8a90c'; c.fillRect(0, 0, w, h); c.fillStyle = '#15171a'; c.beginPath(); c.moveTo(24, 14); c.lineTo(62, 14); c.lineTo(112, 80); c.lineTo(62, 146); c.lineTo(24, 146); c.lineTo(74, 80); c.closePath(); c.fill(); });
  const mC = new THREE.MeshStandardMaterial({ map: tC, roughness: 0.5, emissive: 0xffffff, emissiveMap: tC, emissiveIntensity: time.isNight ? 0.6 : 0.03 });
  const tC2 = tC.clone(); tC2.wrapS = THREE.RepeatWrapping; tC2.repeat.x = -1; tC2.needsUpdate = true; const mC2 = mC.clone(); mC2.map = tC2; mC2.emissiveMap = tC2;
  const kn = [], kr = []; for (let s = 60; s < L.length - 20; s += 18) { const k = L.curvAt(s); if (k > 1 / 430) kn.push({ s, lat: -8.5, h: 1.55 }); else if (k < -1 / 430) kr.push({ s, lat: 8.1, h: 1.72 }); }
  const gC = new THREE.PlaneGeometry(0.72, 0.9); if (kn.length) deret(gC, mC, kn); if (kr.length) deret(gC, mC2, kr);
  if (kn.length) deret(kotak(0.06, 2.2, 0.06, 0, -0.75, -0.05), mRangka, kn);

  // --- Papan LED VMS (Variable Message Sign) Jasa Marga di atas jalan tol ---
  const vmsPesan = [
    ['TOL SURABAYA · LANCAR', 'BATAS KECEPATAN MIN 60 · MAKS 100 KM/J'],
    ['HATI-HATI JAGA JARAK AMAN', 'LAJUR KANAN HANYA UNTUK MENDAHULUI'],
    ['ISTIRAHAT BILA MENGANTUK', 'LAYANAN TOL 14080 · JASA MARGA'],
    ['AWAS KENDARAAN BESAR DI KIRI', 'PATUHI RAMBU & MARKA JALAN TOL'],
  ];
  const mKotakVms = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.55, metalness: 0.3 });
  let vmsIdx = 0;
  for (let s = L.mulai + 1750; s < L.akhir - 650; s += 3150) {
    if (diKota(s)) continue;
    let sv = s;
    for (let k = 0; k < 6 && (dekatSalah(sv, lintasAtas, 65) || dekatSalah(sv, gerbang, 90) || papan.some((q) => Math.abs(q.s - sv) < 120)); k++) sv -= 55;
    const [b1, b2] = vmsPesan[vmsIdx++ % vmsPesan.length];
    const tVms = kanvas(1024, 256, (c, W, H) => {
      c.fillStyle = '#090a0d'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#252a32'; c.lineWidth = 10; c.strokeRect(8, 8, W - 16, H - 16);
      c.fillStyle = 'rgba(255,180,40,0.06)';
      for (let y = 20; y < H - 16; y += 12) for (let x = 20; x < W - 16; x += 12) c.fillRect(x, y, 4, 4);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#ffb82e'; c.font = `700 58px ${FONT}`; c.fillText(b1, W / 2, H * 0.36, W - 70);
      c.fillStyle = '#ff981a'; c.font = `600 40px ${FONT}`; c.fillText(b2, W / 2, H * 0.72, W - 70);
    });
    const mVms = new THREE.MeshStandardMaterial({ map: tVms, roughness: 0.35, emissive: 0xffffff, emissiveMap: tVms, emissiveIntensity: time.isNight ? 3.2 : time.pjuOn ? 1.85 : 0.7 });
    const a = L.sampleTrack(sv), g = new THREE.Group(); L.titik(sv, 0, 0, g.position); g.rotation.set(0, a.yaw, 0);
    const rg = new THREE.Mesh(mergeGeometries([...rangka(-9.2, 8.1, 6.7), new THREE.CylinderGeometry(0.16, 0.2, 9.1, 10).translate(-9.2, 2.95, 0), new THREE.CylinderGeometry(0.16, 0.2, 6.5, 10).translate(8.1, 4.15, 0)].map(nk)), mRangka);
    rg.castShadow = true; g.add(rg);
    const layar = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.95, 0.36), [mKotakVms, mKotakVms, mKotakVms, mKotakVms, mVms, mKotakVms]);
    layar.position.set(-0.4, 7.05, 0.52); layar.castShadow = true; g.add(layar);
    petakDi(sv).sedang.add(g);
  }

  // --- Rambu batas kecepatan tol di bahu kiri (instanced) ---
  const tBatas = kanvas(256, 320, (c, W, H) => {
    c.fillStyle = '#0d4e96'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f2f5f7'; c.lineWidth = 10; c.strokeRect(10, 10, W - 20, H - 20);
    c.fillStyle = '#f5f7f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 32px ${FONT}`; c.fillText('BATAS LAJU', W / 2, 54);
    c.beginPath(); c.arc(W / 2, 152, 64, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 12; c.strokeStyle = '#d42721'; c.stroke();
    c.fillStyle = '#14171c'; c.font = `700 62px ${FONT}`; c.fillText('100', W / 2, 156);
    c.fillStyle = '#f2f5f7'; c.font = `600 32px ${FONT}`; c.fillText('MIN 60 KM/J', W / 2, 266);
  });
  const mBatas = new THREE.MeshStandardMaterial({ map: tBatas, roughness: 0.45, emissive: 0xffffff, emissiveMap: tBatas, emissiveIntensity: time.isNight ? 0.55 : 0.04 });
  const rambuLaju = [];
  for (let s = L.mulai + 780; s < L.akhir - 300; s += 1450) {
    if (diKota(s) || dekatSalah(s, gerbang, 70) || dekatSalah(s, lintasAtas, 40)) continue;
    rambuLaju.push({ s, lat: -8.75, h: 2.25 });
  }
  if (rambuLaju.length) {
    deret(new THREE.PlaneGeometry(1.05, 1.32), mBatas, rambuLaju, { lapis: 'dekat' });
    deret(kotak(0.08, 2.8, 0.08, 0, -1.0, -0.05), mRangka, rambuLaju, { lapis: 'dekat' });
  }

  // --- PERSIMPANGAN KOTA SURABAYA (PEREMPATAN / PERTIGAAN TERBUKA): Zebra cross sebelum & sesudah kotak simpang, Yellow Box Junction, APILL ---
  if (peta.simpang?.length) {
    const zebraBars = [];
    for (let x = -5.1; x <= 5.2; x += 1.05) zebraBars.push(new THREE.PlaneGeometry(0.52, 3.0).rotateX(-Math.PI / 2).translate(x, 0.025, 0));
    zebraBars.push(new THREE.PlaneGeometry(11.4, 0.45).rotateX(-Math.PI / 2).translate(0, 0.025, 2.9));
    const gZebra = mergeGeometries(zebraBars);
    const mZebra = new THREE.MeshStandardMaterial({ color: 0xe8eae6, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const zebraPos = [];
    const yboxPos = [], yboxOwPos = [];
    const panahLurus = [], panahKiri = [], panahKanan = [];
    for (const sp of peta.simpang) {
      const s = sp[0], hw = Math.max(6.2, (sp[3] || 13) * 0.58);
      zebraPos.push({ s: L.wrapS(s - hw - 2.3), lat: 0 });
      zebraPos.push({ s: L.wrapS(s + hw + 2.3), lat: 0, putar: Math.PI });
      const ow = diSatuArah(s);
      if ((sp[4] ?? 1) && (sp[5] ?? 1)) {
        if (ow) yboxOwPos.push({ s, lat: 0 });
        else yboxPos.push({ s, lat: 8.1 });
      }
      // Marka panah arah lajur 18 m sebelum setiap perempatan terbuka
      const sPanah = L.wrapS(s - hw - 18);
      panahLurus.push({ s: sPanah, lat: 0 });
      if (sp[4] !== 0) panahKiri.push({ s: sPanah, lat: -3.8 }); else panahLurus.push({ s: sPanah, lat: -3.8 });
      if (sp[5] !== 0) panahKanan.push({ s: sPanah, lat: 3.8 }); else panahLurus.push({ s: sPanah, lat: 3.8 });
    }
    deret(gZebra, mZebra, zebraPos, { bayang: false, terima: true, lapis: 'sedang' });
    // Marka panah lajur putih (↑, ←↑, ↑→) di aspal sebelum perempatan
    const buatPanahMarka = (cabang) => {
      const t = kanvas(128, 256, (c, W, H) => {
        c.clearRect(0, 0, W, H);
        c.fillStyle = 'rgba(235, 238, 234, 0.88)';
        // Batang & kepala panah lurus
        c.fillRect(W * 0.43, H * 0.28, W * 0.14, H * 0.64);
        c.beginPath(); c.moveTo(W * 0.5, H * 0.08); c.lineTo(W * 0.72, H * 0.32); c.lineTo(W * 0.28, H * 0.32); c.closePath(); c.fill();
        if (cabang < 0) {
          c.fillRect(W * 0.22, H * 0.52, W * 0.24, H * 0.10);
          c.beginPath(); c.moveTo(W * 0.08, H * 0.57); c.lineTo(W * 0.26, H * 0.44); c.lineTo(W * 0.26, H * 0.70); c.closePath(); c.fill();
        } else if (cabang > 0) {
          c.fillRect(W * 0.54, H * 0.52, W * 0.24, H * 0.10);
          c.beginPath(); c.moveTo(W * 0.92, H * 0.57); c.lineTo(W * 0.74, H * 0.44); c.lineTo(W * 0.74, H * 0.70); c.closePath(); c.fill();
        }
      });
      return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    };
    const gPanahMarka = new THREE.PlaneGeometry(2.1, 4.4).rotateX(-Math.PI / 2).translate(0, 0.028, 0);
    if (panahLurus.length) deret(gPanahMarka, buatPanahMarka(0), panahLurus, { bayang: false, terima: true, lapis: 'sedang' });
    if (panahKiri.length) deret(gPanahMarka, buatPanahMarka(-1), panahKiri, { bayang: false, terima: true, lapis: 'sedang' });
    if (panahKanan.length) deret(gPanahMarka, buatPanahMarka(1), panahKanan, { bayang: false, terima: true, lapis: 'sedang' });
    // Yellow Box Junction khas perempatan besar Surabaya (garis kuning melintang di tengah kotak perempatan 4 arah)
    if (yboxPos.length || yboxOwPos.length) {
      const tYbox = kanvas(256, 256, (c, W, H) => {
        c.clearRect(0, 0, W, H);
        c.strokeStyle = 'rgba(242, 186, 24, 0.85)'; c.lineWidth = 10;
        c.strokeRect(10, 10, W - 20, H - 20);
        c.lineWidth = 7;
        for (let k = -W; k < W * 2; k += 52) {
          c.beginPath(); c.moveTo(k, 12); c.lineTo(k + H, H - 12); c.stroke();
          c.beginPath(); c.moveTo(k, H - 12); c.lineTo(k + H, 12); c.stroke();
        }
      });
      const mYbox = new THREE.MeshStandardMaterial({ map: tYbox, transparent: true, roughness: 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      if (yboxPos.length) deret(new THREE.PlaneGeometry(29.5, 11.5).rotateX(-Math.PI / 2).translate(0, 0.022, 0), mYbox, yboxPos, { bayang: false, terima: true, lapis: 'sedang' });
      if (yboxOwPos.length) deret(new THREE.PlaneGeometry(14.6, 11.5).rotateX(-Math.PI / 2).translate(0, 0.022, 0), mYbox, yboxOwPos, { bayang: false, terima: true, lapis: 'sedang' });
    }

    const mTiangApill = new THREE.MeshStandardMaterial({ color: 0x22262b, metalness: 0.65, roughness: 0.42 });
    const mHijau = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 12.0, 2.8) });
    const mMerah = new THREE.MeshBasicMaterial({ color: new THREE.Color(12.5, 0.5, 0.35) });
    const mMati = new THREE.MeshBasicMaterial({ color: 0x16181b });
    const gPortal = mergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.17, 6.4, 8).translate(-8.2, 3.2, 0),
      new THREE.CylinderGeometry(0.14, 0.17, 6.4, 8).translate(8.1, 3.2, 0),
      kotak(16.6, 0.24, 0.24, -0.05, 6.2, 0),
      ...[-3.8, 0, 3.8].flatMap((lx) => [
        kotak(0.46, 1.18, 0.30, lx, 5.75, 0.18),
        // Visor/tudung baja gelap pelindung setiap lensa lampu lalu lintas
        kotak(0.32, 0.05, 0.22, lx, 6.19, 0.42),
        kotak(0.32, 0.05, 0.22, lx, 5.86, 0.42),
        kotak(0.32, 0.05, 0.22, lx, 5.53, 0.42),
      ]),
      kotak(0.28, 1.05, 0.36, -8.2, 4.4, -0.18),
      kotak(0.28, 1.05, 0.36, 8.1, 4.4, -0.18),
    ].map(nk));

    const ROUTE_SHIELDS = ['PUSAT KOTA', 'TUNJUNGAN', 'DARMO', 'TOL WARU'];
    let shIdx = 0;
    for (const sp of peta.simpang) {
      const [s, namaSimp] = sp;
      const hw = Math.max(6.2, (sp[3] || 13) * 0.58);
      const sTiang = L.wrapS(s - hw - 0.5);
      if (dekatSalah(sTiang, koneksiS, 55) || dekatSalah(sTiang, gerbang, 55)) continue;
      const g = new THREE.Group(), a = L.sampleTrack(sTiang);
      L.titik(sTiang, 0, 0, g.position); g.rotation.y = a.yaw;
      g.add(new THREE.Mesh(gPortal, mTiangApill));
      for (const lx of [-3.8, 0, 3.8]) {
        const l1 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), mMati); l1.position.set(lx, 6.08, 0.34);
        const l2 = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), mMati); l2.position.set(lx, 5.75, 0.34);
        const l3 = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), mHijau); l3.position.set(lx, 5.42, 0.34);
        g.add(l1, l2, l3);
      }
      // Lampu merah samping menghadap jalan melintang (cross-street stop signal)
      const lmL = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), mMerah); lmL.position.set(-8.36, 4.72, -0.18); lmL.rotation.y = -Math.PI / 2;
      const lmR = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), mMerah); lmR.position.set(8.26, 4.72, -0.18); lmR.rotation.y = Math.PI / 2;
      g.add(lmL, lmR);
      const lblArah = namaSimp || ROUTE_SHIELDS[shIdx++ % ROUTE_SHIELDS.length];
      const tS = kanvas(512, 128, (c, W, H) => {
        c.fillStyle = '#0d3f7a'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#d8e4f0'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16);
        c.fillStyle = '#f4f7fa'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 44px ${FONT}`; c.fillText(`↑  ${lblArah.toUpperCase()}`, W / 2, H / 2 + 2, W - 44);
      });
      const mS = new THREE.MeshStandardMaterial({ map: tS, roughness: 0.32, metalness: 0.1, emissive: 0xffffff, emissiveMap: tS, emissiveIntensity: time.isNight ? 0.95 : time.pjuOn ? 0.35 : 0.04 });
      const p = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.96, 0.16), [mTiangApill, mTiangApill, mTiangApill, mTiangApill, mS, mTiangApill]);
      p.position.set(-1.9, 6.82, 0.16); g.add(p);
      petakDi(sTiang).sedang.add(g);
    }
  }

  // --- Papan nama jalan biru-putih khas Kota Surabaya di tepi trotoar setiap berganti jalan ---
  if (peta.ruasNama?.length) {
    const sudahNama = new Set();
    for (const [s, jn, nama] of peta.ruasNama) {
      if (jn !== 1 || !nama || sudahNama.has(nama) || /Exit/i.test(nama)) continue;
      sudahNama.add(nama);
      const tNj = kanvas(512, 160, (c, W, H) => {
        c.fillStyle = '#0a5e3c'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#f2f5f2'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
        c.fillStyle = '#f4f7f4'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 48px ${FONT}`; c.fillText(nama.toUpperCase(), W / 2, H * 0.42, W - 44);
        c.fillStyle = '#c8ead8'; c.font = `600 28px ${FONT}`; c.fillText('KOTA SURABAYA', W / 2, H * 0.78);
      });
      const mNj = new THREE.MeshStandardMaterial({ map: tNj, roughness: 0.45, emissive: 0xffffff, emissiveMap: tNj, emissiveIntensity: time.isNight ? 0.65 : time.pjuOn ? 0.15 : 0 });
      const g = new THREE.Group(), sP = L.wrapS(s + 35), a = L.sampleTrack(sP);
      L.titik(sP, -8.35, 0, g.position); g.rotation.y = a.yaw;
      g.add(new THREE.Mesh(kotak(0.09, 3.1, 0.09, 0, 1.55, -0.05), mRangka));
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 0.10), [mRangka, mRangka, mRangka, mRangka, mNj, mRangka]); p.position.set(0.4, 2.75, 0); g.add(p);
      petakDi(sP).dekat.add(g);
    }
  }

  // --- Gerbang start & gerbang tol: di jalan kota memakai gapura start GT3 kota (tanpa e-TOLL), di tol memakai gerbang tol asli ---
  const lampuStart = [];
  const buatGerbang = (s, namaGerbang, start) => {
    const g = new THREE.Group(), a = L.sampleTrack(s); L.titik(s, 0, 0, g.position); g.rotation.y = a.yaw;
    const mPutih = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.55 }), mBiru = new THREE.MeshStandardMaterial({ color: 0x0d3f74, roughness: 0.42, metalness: 0.2 }), mGelap = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.6 });
    if (start && diKota(s)) {
      const mEmas = new THREE.MeshStandardMaterial({ color: 0xf5b51c, roughness: 0.3, metalness: 0.6, emissive: 0xf5b51c, emissiveIntensity: time.isNight ? 1.8 : 0.4 });
      const rg = new THREE.Mesh(mergeGeometries([
        ...rangka(-9.2, 8.1, 6.9),
        new THREE.CylinderGeometry(0.22, 0.26, 8.8, 10).translate(-9.2, 4.0, 0),
        new THREE.CylinderGeometry(0.22, 0.26, 8.8, 10).translate(8.1, 4.0, 0),
      ].map(nk)), mGelap);
      rg.castShadow = true; g.add(rg);
      const mBanner = rambu(14.6, 1.8, (c, W, H) => {
        c.textAlign = 'center'; c.fillStyle = '#f5b51c'; c.font = `700 34px ${FONT}`; c.fillText('SURABAYA STREET CIRCUIT · APEX GT3', W / 2, H * 0.26);
        c.fillStyle = '#ffffff'; c.font = `700 66px ${FONT}`; c.fillText(namaGerbang, W / 2, H * 0.68, W - 70);
      }, ['#0d1d33', '#091424']);
      mBanner.emissiveIntensity = time.isNight ? 1.9 : time.pjuOn ? 0.6 : 0.08;
      const pan = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.8, 0.18), [mGelap, mGelap, mEmas, mEmas, mBanner, mBanner]);
      pan.position.set(-0.5, 8.2, 0.3); g.add(pan);
      const y = 6.25, bl = new THREE.Mesh(mergeGeometries([kotak(5.6, 0.95, 0.3, 0, y, 0.5), kotak(0.1, 1.4, 0.1, -2.2, y + 1.0, 0.5), kotak(0.1, 1.4, 0.1, 2.2, y + 1.0, 0.5)]), mGelap);
      g.add(bl);
      for (let k = 0; k < 5; k++) { const m = new THREE.MeshBasicMaterial({ color: 0x1a1c1f }); const b = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), m); b.position.set((k - 2) * 1.05, y, 0.66); g.add(b); lampuStart.push(m); }
      petakDi(s).utama.add(g);
      return;
    }
    // Atap lengkung tipis di atas rangka
    const kv = []; for (let i = 0; i <= 28; i++) { const u = i / 28; kv.push([-11.5 + u * 39.2, 8.1 + Math.sin(u * Math.PI) * 2.7]); }
    const atap = (z0, z1, tebal, geser) => { const sh = new THREE.Shape(); kv.forEach(([x, y], i) => (i ? sh.lineTo(x, y + geser) : sh.moveTo(x, y + geser))); [...kv].reverse().forEach(([x, y]) => sh.lineTo(x, y + geser - tebal)); return new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0); };
    const A = new THREE.Mesh(atap(-7, 7, 0.22, 0), mPutih); A.castShadow = true; A.receiveShadow = true; g.add(A);
    for (const z of [-7.12, 6.9]) g.add(new THREE.Mesh(atap(z, z + 0.22, 0.62, 0.12), mBiru));
    const rg = []; for (const z of [-5, 0, 5]) { for (let i = 0; i < 28; i++) { const [x0, y0] = kv[i], [x1, y1] = kv[i + 1]; rg.push(batang(P(x0, y0 - 0.25, z), P(x1, y1 - 0.25, z), 0.09), batang(P(x0, y0 - 1.05, z), P(x1, y1 - 1.05, z), 0.07), batang(P(x0, y0 - 0.25, z), P(x1, y1 - 1.05, z), 0.04)); } }
    for (const x of [-8.9, 8.1, 25.1]) for (const z of [-5, 5]) { const y = 8.1 + Math.sin((x + 11.5) / 39.2 * Math.PI) * 2.7; rg.push(new THREE.CylinderGeometry(0.24, 0.28, y + 0.3, 14).translate(x, y / 2 - 0.65, z)); for (const d of [-2.4, 2.4]) rg.push(batang(P(x, y - 3.1, z), P(x + d, y - 0.8, z), 0.08)); }
    const R = new THREE.Mesh(mergeGeometries(rg.map(nk)), mPutih); R.castShadow = true; g.add(R);
    // Papan nama & indikator lajur GTO e-Toll menyala hijau di atas setiap lajur
    const nama = namaGerbang;
    const mN = rambu(15, 1.5, (c, W, H) => { c.textAlign = 'center'; c.font = `600 62px ${FONT}`; c.fillText(nama, W / 2, H / 2 + 4); }, ['#0f4a86', '#0b3766']); mN.emissiveIntensity = time.isNight ? 1.4 : time.pjuOn ? 0.35 : 0;
    for (const [z, r] of [[7.2, 0], [-7.2, Math.PI]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.5), mN); p.position.set(8.1, 9.75, z); p.rotation.y = r; g.add(p); }
    const tGto = kanvas(256, 128, (c, W, H) => {
      c.fillStyle = '#091015'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#1f2b36'; c.lineWidth = 6; c.strokeRect(4, 4, W - 8, H - 8);
      c.fillStyle = '#25e874'; c.beginPath(); c.moveTo(W * 0.25, 96); c.lineTo(W * 0.14, 62); c.lineTo(W * 0.21, 62); c.lineTo(W * 0.21, 28); c.lineTo(W * 0.29, 28); c.lineTo(W * 0.29, 62); c.lineTo(W * 0.36, 62); c.closePath(); c.fill();
      c.font = `700 40px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#eef8f1'; c.fillText('e-TOLL', W * 0.42, H * 0.52);
    });
    const mGto = new THREE.MeshStandardMaterial({ map: tGto, roughness: 0.35, emissive: 0xffffff, emissiveMap: tGto, emissiveIntensity: time.isNight ? 3.2 : time.pjuOn ? 1.6 : 0.45 });
    for (const lx of [-3.8, 0, 3.8]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 0.12), [mGelap, mGelap, mGelap, mGelap, mGto, mGelap]);
      box.position.set(lx, 7.65, 7.18); g.add(box);
    }
    for (const lx of [12.1, 15.85, 19.6]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 0.12), [mGelap, mGelap, mGelap, mGelap, mGelap, mGto]);
      box.position.set(lx, 7.65, -7.18); g.add(box);
    }
    // Papan peringatan kuning-hitam di ujung kepala median gerbang tol
    const tMed = kanvas(128, 256, (c, W, H) => {
      c.fillStyle = '#f0b814'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#14171c';
      for (let y = -128; y < H + 128; y += 52) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + 64); c.lineTo(W, y + 90); c.lineTo(0, y + 26); c.closePath(); c.fill(); }
    });
    const mMed = new THREE.MeshStandardMaterial({ map: tMed, roughness: 0.45, emissive: 0xffffff, emissiveMap: tMed, emissiveIntensity: time.isNight ? 0.65 : 0.06 });
    for (const [z, ry] of [[7.0, 0], [-7.0, Math.PI]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.35), mMed); p.position.set(8.1, 1.65, z); p.rotation.y = ry; g.add(p);
    }
    // Lampu bawah atap
    const mLed = new THREE.MeshBasicMaterial({ color: time.pjuOn ? new THREE.Color(1, 0.93, 0.8).multiplyScalar(time.isNight ? 11 : 5) : new THREE.Color(0.8, 0.8, 0.8) });
    for (const x of [-5.6, -1.9, 1.9, 5.6, 12, 16, 20]) for (const z of [-3, 3]) { const y = 8.1 + Math.sin((x + 11.5) / 39.2 * Math.PI) * 2.7 - 0.34; const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.22), mLed); b.position.set(x, y, z); g.add(b); }
    // Terang di bawah atap memakai kolam cahaya, bukan PointLight: grup ini disembunyikan menurut jarak, dan jumlah lampu yang berubah memaksa semua shader disusun ulang (macet belasan detik)
    if (time.isNight) {
      const tKol = kanvas(128, 128, (c, W, H) => { const r = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); for (let i = 0; i <= 8; i++) { const q = Math.round(255 * (1 - i / 8) ** 1.8); r.addColorStop(i / 8, `rgb(${q},${q},${q})`); } c.fillStyle = r; c.fillRect(0, 0, W, H); });
      const mKol = new THREE.MeshBasicMaterial({ map: tKol, color: new THREE.Color(0.30, 0.25, 0.18), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
      for (const [x, w] of [[0, 17], [16, 15]]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(w, 30), mKol); k.rotation.x = -Math.PI / 2; k.position.set(x, 0.035, 0); k.renderOrder = 3; g.add(k); }
    }
    // Lampu start: satu balok menggantung di rangka
    if (!start) { petakDi(s).utama.add(g); return; }
    const y = 7.1, bl = new THREE.Mesh(mergeGeometries([kotak(5.6, 0.95, 0.3, 0, y, 6.4), kotak(0.1, 2.2, 0.1, -2.2, y + 1.4, 6.4), kotak(0.1, 2.2, 0.1, 2.2, y + 1.4, 6.4)]), mGelap); bl.castShadow = true; g.add(bl);
    for (let k = 0; k < 5; k++) { const m = new THREE.MeshBasicMaterial({ color: 0x1a1c1f }); const b = new THREE.Mesh(new THREE.CircleGeometry(0.33, 24), m); b.position.set((k - 2) * 1.05, y, 6.56); g.add(b); lampuStart.push(m); }
    petakDi(s).utama.add(g);
  };
  gerbang.forEach((s, i) => buatGerbang(s, i ? (peta.gerbang.find((x) => x[0] === s)[1] || '').toUpperCase() : L.def.gerbang, !i));

  // --- Portal Simpang Penghubung Antar-Map (`peta.koneksi`): gerbang biru-emas menyala di persimpangan nyata Surabaya ---
  if (peta.koneksi?.length) {
    const mTiangKon = new THREE.MeshStandardMaterial({ color: 0x1a2638, metalness: 0.65, roughness: 0.38 });
    const mGlowKon = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(12, 8.6, 1.4) : new THREE.Color(3.6, 2.6, 0.4) });
    const mChevKon = new THREE.MeshBasicMaterial({ color: time.isNight ? new THREE.Color(1.2, 6.5, 9.5) : new THREE.Color(0.35, 0.78, 1.0), transparent: true, opacity: 0.68, polygonOffset: true, polygonOffsetFactor: -2 });
    const buatPanahJalan = () => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 2.2); sh.lineTo(2.4, -0.4); sh.lineTo(1.1, -0.4); sh.lineTo(0, 0.85); sh.lineTo(-1.1, -0.4); sh.lineTo(-2.4, -0.4); sh.closePath();
      return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
    };
    const gPanah = buatPanahJalan();
    for (const kn of peta.koneksi) {
      const g = new THREE.Group(), a = L.sampleTrack(kn.s);
      L.titik(kn.s, 0, 0, g.position); g.rotation.set(0, a.yaw, 0);
      const rg = new THREE.Mesh(mergeGeometries([
        ...rangka(-9.2, 8.1, 6.8),
        new THREE.CylinderGeometry(0.18, 0.22, 8.8, 10).translate(-9.2, 3.6, 0),
        new THREE.CylinderGeometry(0.18, 0.22, 6.8, 10).translate(8.1, 4.2, 0),
      ].map(nk)), mTiangKon);
      rg.castShadow = true; g.add(rg);
      g.add(new THREE.Mesh(kotak(17.4, 0.16, 0.22, -0.55, 7.62, 0.42), mGlowKon));
      const mSign = rambu(11.6, 2.45, (c, W, H) => {
        c.fillStyle = '#f5b51c'; c.fillRect(28, 22, W - 56, 52);
        c.fillStyle = '#121417'; c.textAlign = 'center'; c.font = `700 34px ${FONT}`;
        c.fillText('⇄  SIMPANG PENGHUBUNG MAP  ·  TEKAN [F] UNTUK PINDAH', W / 2, 50);
        c.fillStyle = '#ffffff'; c.font = `700 58px ${FONT}`;
        c.fillText(`↗  ${kn.nama.toUpperCase()}`, W / 2, H * 0.56, W - 70);
        c.fillStyle = '#8ee4ff'; c.font = `600 34px ${FONT}`;
        c.fillText(kn.hub.toUpperCase(), W / 2, H * 0.83, W - 70);
      }, ['#0c2f59', '#071d38']);
      mSign.emissiveIntensity = time.isNight ? 1.85 : time.pjuOn ? 0.85 : 0.18;
      const papanK = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.45, 0.18), [mTiangKon, mTiangKon, mGlowKon, mGlowKon, mSign, mTiangKon]);
      papanK.position.set(-0.55, 7.05, 0.45); g.add(papanK);
      petakDi(kn.s).sedang.add(g);
      // 3 tanda panah bercahaya di aspal 30-90 m sebelum portal penghubung
      for (const dBack of [26, 52, 78]) {
        const sp = L.wrapS(kn.s - dBack), sm = L.sampleTrack(sp);
        const mk = new THREE.Mesh(gPanah, mChevKon);
        L.titik(sp, 0, 0.04, mk.position); mk.rotation.y = sm.yaw;
        petakDi(sp).sedang.add(mk);
      }
    }
  }

  // --- Garis finis: rangka dengan papan kotak-kotak, dipindah menurut jarak yang dipilih ---
  const finis = new THREE.Group();
  { const r = new THREE.Mesh(mergeGeometries([...rangka(-9.2, 8.1, 6.4), new THREE.CylinderGeometry(0.16, 0.2, 9.0, 10).translate(-9.2, 2.9, 0), new THREE.CylinderGeometry(0.16, 0.2, 6.2, 10).translate(8.1, 4.0, 0)].map(nk)), mRangka); r.castShadow = true; finis.add(r);
    const m = rambu(15, 1.5, (c, W, H) => { c.fillStyle = '#101214'; c.fillRect(0, 0, W, H); const u = H / 4; c.fillStyle = '#eef0ee'; for (let i = 0; i < W / u; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2 && (i * u < W * 0.3 || i * u > W * 0.7 - u)) c.fillRect(i * u, k * u, u, u); c.textAlign = 'center'; c.font = `700 74px ${FONT}`; c.fillText('FINIS', W / 2, H / 2 + 4); });
    const q = new THREE.Mesh(new THREE.BoxGeometry(15, 1.5, 0.1), [mRangka, mRangka, mRangka, mRangka, m, mRangka]); q.position.set(-0.5, 6.9, 0.5); finis.add(q); group.add(finis); }
  const taruhFinis = (s) => {
    if (!Number.isFinite(s)) { bahanAspal.finis.value = -99999; finis.visible = false; return; }
    finis.visible = true; bahanAspal.finis.value = s; L.titik(s, 0, 0, finis.position); finis.rotation.y = L.sampleTrack(s).yaw; finis.updateMatrix(); Object.getPrototypeOf(group).updateMatrixWorld.call(finis, true);
  };

  // --- Ruas layang: gelagar PCI berusuk (ribbed soffit) dan tiang di atas jalan, rel, sungai, dan tambak ---
  const mPilar = new THREE.MeshStandardMaterial({ map: aset.tekstur.beton_ulang, color: 0xa8a297, roughness: 0.9 }), tn = (s) => { const i = Math.min(peta.tanahRuas.length - 2, s / 20), k = i | 0; return peta.tanahRuas[k] + (peta.tanahRuas[k + 1] - peta.tanahRuas[k]) * (i - k); };
  const mGirder = new THREE.MeshStandardMaterial({ color: 0x5c5a56, roughness: 0.92, side: THREE.DoubleSide });
  for (const [a, b] of peta.layang) {
    const isOwLy = diSatuArah((a + b) * 0.5);
    const profGel = isOwLy
      ? keras([[-8.4, -0.1], [-8.4, -1.0], [-5.5, -1.9], [5.5, -1.9], [8.4, -1.0], [8.4, -0.1]])
      : keras([[-8.4, -0.1], [-8.4, -1.0], [-5.5, -1.9], [21.7, -1.9], [24.6, -1.0], [24.6, -0.1]]);
    const ribLat = isOwLy ? [-4.2, 0, 4.2] : [-4.2, 2.0, 8.1, 14.2, 20.4];
    const isi = new Map(), isiRib = new Map();
    for (let s0 = a; s0 < b; s0 = (Math.floor(s0 / PETAK) + 1) * PETAK) {
      const s1 = Math.min(b, (Math.floor(s0 / PETAK) + 1) * PETAK, L.length - 0.05);
      if (s1 - s0 < 1) continue;
      tambah(tarik(L, profGel, { s0, s1, langkah: 6 }), mTepi, { bayang: true, s: s0 + 0.5 });
      for (const rl of ribLat) tambah(tarik(L, keras([[rl - 0.28, -1.88], [rl - 0.28, -2.35], [rl + 0.28, -2.35], [rl + 0.28, -1.88]]), { s0, s1, langkah: 8 }), mGirder, { bayang: false, s: s0 + 0.5, lapis: 'sedang' });
    }
    for (let s = a + 10; s < b - 6; s += 12) {
      const mDia = kotak(isOwLy ? 12.2 : 27.6, 0.48, 0.36, 0, -2.14, 0), M = new THREE.Matrix4().makeRotationY(L.sampleTrack(s).yaw);
      L.titik(s, isOwLy ? 0 : 8.1, 0, v); M.setPosition(v); mDia.applyMatrix4(M);
      const k = Math.floor(s / PETAK); if (!isiRib.has(k)) isiRib.set(k, []); isiRib.get(k).push(mDia);
    }
    for (const [k, g] of isiRib) tambah(mergeGeometries(g), mGirder, { bayang: false, s: k * PETAK + 1, lapis: 'sedang' });
    // Pita pelengkung baja merah ikonik (tied-arch) pada jembatan layang kota besar (>110 m, gaya A_VUepzxwGA!)
    if (diKota((a + b) * 0.5) && b - a > 110) {
      const lenAr = Math.min(96, (b - a) * 0.72), sMid = (a + b) * 0.5, s0a = sMid - lenAr * 0.5;
      const arGeo = [];
      const sides = isOwLy ? [-8.1, 8.1] : [-8.1, 24.3];
      for (const lx of sides) {
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14, sv = s0a + u * lenAr, hA = Math.sin(u * Math.PI) * 14.5 + 0.5;
          const pv = new THREE.Vector3(); L.titik(sv, lx, hA, pv); pts.push(pv);
          if (i >= 2 && i <= 12 && i % 2 === 0) {
            const pBase = new THREE.Vector3(); L.titik(sv, lx, 0.5, pBase);
            arGeo.push(nk(batang(pBase, pv, 0.09)));
          }
        }
        arGeo.push(nk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.42, 7, false)));
      }
      // Cross-bracing di atas puncak busur agar struktur baja kokoh
      for (const u of [0.3, 0.5, 0.7]) {
        const sv = s0a + u * lenAr, hA = Math.sin(u * Math.PI) * 14.5 + 0.5;
        const pL = new THREE.Vector3(), pR = new THREE.Vector3();
        L.titik(sv, sides[0], hA, pL); L.titik(sv, sides[1], hA, pR);
        arGeo.push(nk(batang(pL, pR, 0.24)));
      }
      const mArchRed = new THREE.MeshStandardMaterial({ color: 0xa61d1c, roughness: 0.42, metalness: 0.48, emissive: time.isNight ? 0x3b0908 : 0, emissiveIntensity: time.isNight ? 0.65 : 0 });
      tambah(mergeGeometries(arGeo), mArchRed, { bayang: false, s: sMid, lapis: 'utama' });
    }
    for (let s = a + 5; s < b - 3; s += 26) {
      const y = L.titik(s, isOwLy ? 0 : 8, 0, v).y - tn(s) + 1.6; if (y < 3) continue;
      const g = [];
      for (const x of (isOwLy ? [-4.4, 4.4] : [-10.2, 0, 10.2])) g.push(kotak(1.4, y - 2.8, 1.5, x, -2.8 - (y - 2.8) / 2, 0));
      g.push(kotak(isOwLy ? 14.5 : 28.5, 1.1, 1.9, 0, -2.4, 0));
      const m = mergeGeometries(g), M = new THREE.Matrix4().makeRotationY(L.sampleTrack(s).yaw); L.titik(s, isOwLy ? 0 : 8.1, 0, v); M.setPosition(v); m.applyMatrix4(M); const k = Math.floor(s / PETAK); if (!isi.has(k)) isi.set(k, []); isi.get(k).push(m);
    }
    for (const [k, g] of isi) tambah(mergeGeometries(g), mPilar, { bayang: true, s: k * PETAK + 1 });
  }

  // --- Jalan yang menyeberang di atas tol, mengikuti sumbu aslinya ---
  const mTimbun = new THREE.MeshStandardMaterial({ map: aset.tekstur.rumput_d, color: 0x9aa56a, roughness: 0.96, side: THREE.DoubleSide });
  for (const at of peta.atas) {
    const n = at.p.length / 4, w = at.w / 2, Q = Array.from({ length: n }, (_, i) => ({ x: at.p[i * 4], y: at.p[i * 4 + 1], z: at.p[i * 4 + 2], t: at.p[i * 4 + 3] })), o = {};
    Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.nx = -(b.z - a.z) / l; q.nz = (b.x - a.x) / l; L.proyeksi(q.x, q.z, at.s, o); q.lat = o.lateral; q.buka = o.lateral > -19 && o.lateral < 35; });
    const timbun = L.def.id === 'warugunung_krian', TP = [], TI = [], P = [], I = [], A = [], J = []; // badan beton, permukaan aspal
    const segi = (W, X, a, b, c, d) => { const k = W.length / 3; W.push(...a, ...b, ...c, ...d); X.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const t = (q, sisi, h) => [q.x + q.nx * sisi, q.y + h, q.z + q.nz * sisi], bawah = (q, sisi) => [q.x + q.nx * sisi, Math.min(q.y - 0.4, q.t - 0.6), q.z + q.nz * sisi];
    for (let i = 0; i < n - 1; i++) { const a = Q[i], b = Q[i + 1], bk = a.buka && b.buka;
      segi(A, J, t(a, -w, 0), t(a, w, 0), t(b, w, 0), t(b, -w, 0));
      for (const e of [-1, 1]) { const s0 = e * w, s1 = e * (w + 0.28); segi(P, I, t(a, s0, 0), t(b, s0, 0), t(b, s0, 0.95), t(a, s0, 0.95)); segi(P, I, t(a, s0, 0.95), t(b, s0, 0.95), t(b, s1, 0.95), t(a, s1, 0.95)); if (bk) segi(P, I, t(a, s1, 0.95), t(b, s1, 0.95), t(b, s1, -1.5), t(a, s1, -1.5)); else if (!timbun) segi(P, I, t(a, s1, 0.95), t(b, s1, 0.95), bawah(b, s1), bawah(a, s1)); else { segi(P, I, t(a, s1, 0.95), t(b, s1, 0.95), t(b, s1, -0.3), t(a, s1, -0.3)); const kaki = (q) => bawah(q, e * (w + 0.6 + Math.max(0, q.y - q.t) * 1.5)); segi(TP, TI, t(a, s1, -0.1), t(b, s1, -0.1), kaki(b), kaki(a)); } }
      if (bk) segi(P, I, t(a, -w, -1.5), t(b, -w, -1.5), t(b, w, -1.5), t(a, w, -1.5)); else if (a.buka !== b.buka) { const q = a.buka ? b : a; segi(P, I, t(q, -w, 0), t(q, w, 0), bawah(q, w), bawah(q, -w)); } }
    const jadi = (W, X, skala) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); g.setIndex(X); g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, nr = g.attributes.normal, U = []; for (let i = 0; i < p.count; i++) U.push(Math.abs(nr.getY(i)) > 0.6 ? p.getX(i) / skala : (p.getX(i) + p.getZ(i)) / skala, Math.abs(nr.getY(i)) > 0.6 ? p.getZ(i) / skala : p.getY(i) / skala); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; };
    if (TP.length) tambah(jadi(TP, TI, 3), mTimbun, { s: at.s });
    mPilar.side = THREE.DoubleSide; tambah(jadi(P, I, 3), mPilar, { bayang: true, s: at.s }); tambah(jadi(A, J, 4), new THREE.MeshStandardMaterial({ color: at.rel ? 0x4a443c : 0x2b2c2f, roughness: 0.92, side: THREE.DoubleSide }), { bayang: true, s: at.s });
    const tg = []; for (const lt of [-13.2, 8.1, 29.4]) { const q = Q.reduce((a, b) => (Math.abs(b.lat - lt) < Math.abs(a.lat - lt) ? b : a)); if (Math.abs(q.lat - lt) > 4) continue; const y = q.y - 1.4 - (q.t - 1), r = Math.atan2(-q.nz, q.nx), tp = lt === 8.1; L.proyeksi(q.x, q.z, at.s, o); const ex = q.x + o.rx * (lt - q.lat), ez = q.z + o.rz * (lt - q.lat), dn = Math.min(w - 0.8, tp ? 2.4 : 3.2), arah = L.sampleTrack(at.s).tangent;
      for (const e of w > 4 ? [-1, 1] : [0]) tg.push(kotak(tp ? 0.8 : 1.3, y, 1.2).rotateY(L.sampleTrack(at.s).yaw).translate(ex + arah.x * dn * e, q.y - 1.4 - y / 2, ez + arah.z * dn * e)); tg.push(kotak(w * 2 - 0.4, 0.8, 1.6).rotateY(r).translate(q.x + o.rx * (lt - q.lat), q.y - 1.75, q.z + o.rz * (lt - q.lat))); }
    if (tg.length) tambah(mergeGeometries(tg), mPilar, { bayang: true, s: at.s });
    // Rusuk gelagar memanjang (PCI girder soffit) di kolong jembatan atas (gaya FH6 v6_c)
    const grd = [];
    const V3g = (p) => new THREE.Vector3(p[0], p[1], p[2]);
    for (let i = 0; i < n - 1; i++) {
      const a = Q[i], b = Q[i + 1];
      if (!a.buka && !b.buka) continue;
      const kRib = w > 5 ? [-0.72, -0.24, 0.24, 0.72] : [-0.55, 0, 0.55];
      for (const f of kRib) grd.push(batang(V3g(t(a, f * w, -1.78)), V3g(t(b, f * w, -1.78)), 0.28));
    }
    if (grd.length) tambah(mergeGeometries(grd.map(nk)), mGirder, { bayang: false, s: at.s, lapis: 'sedang' });

    // Pagar besi parapet, papan nama jalan layang, & penanda batas tinggi "MAKS 5,1 M" pada muka jembatan
    if (!at.rel) {
      const rail = [];
      const V3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);
      for (let i = 0; i < n - 1; i++) {
        const a = Q[i], b = Q[i + 1];
        if (!a.buka && !b.buka) continue;
        for (const e of [-1, 1]) {
          const s1 = e * (w + 0.14);
          rail.push(batang(V3(t(a, s1, 1.52)), V3(t(b, s1, 1.52)), 0.045));
          rail.push(batang(V3(t(a, s1, 1.24)), V3(t(b, s1, 1.24)), 0.03));
          rail.push(batang(V3(t(a, s1, 0.92)), V3(t(a, s1, 1.55)), 0.035));
        }
      }
      if (rail.length) tambah(mergeGeometries(rail.map(nk)), mRangka, { bayang: false, s: at.s, lapis: 'sedang' });

      const qMidIdx = Q.reduce((bi, q, idx) => (Math.abs(q.lat) < Math.abs(Q[bi].lat) ? idx : bi), 0);
      const qMid = Q[qMidIdx], qA = Q[Math.max(0, qMidIdx - 1)], qB = Q[Math.min(n - 1, qMidIdx + 1)];
      const bx = qB.x - qA.x, bz = qB.z - qA.z, bl = Math.hypot(bx, bz) || 1;
      const btx = bx / bl, btz = bz / bl;
      let fnx = -btz, fnz = btx;
      const smAt = L.sampleTrack(at.s), arahTol = smAt.tangent;
      if (fnx * arahTol.x + fnz * arahTol.z > 0) { fnx = -fnx; fnz = -fnz; }
      const projR = btx * smAt.right.x + btz * smAt.right.z;
      const geser = Math.abs(projR) > 0.35 ? Math.max(-5, Math.min(5, -qMid.lat / projR)) : 0;
      const cx = qMid.x + btx * geser, cz = qMid.z + btz * geser;
      const labelJmb = (at.nama || 'JEMBATAN PENYEBERANGAN').toUpperCase();
      const tJmb = kanvas(1024, 192, (c, W, H) => {
        c.fillStyle = '#0a5e37'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#eef3ee'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
        c.fillStyle = '#f3f7f4'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 68px ${FONT}`; c.fillText(labelJmb, W / 2, H / 2 + 2, W - 70);
      });
      const mJmb = new THREE.MeshStandardMaterial({ map: tJmb, roughness: 0.5, emissive: 0xffffff, emissiveMap: tJmb, emissiveIntensity: time.isNight ? 0.72 : time.pjuOn ? 0.18 : 0 });
      const tClr = kanvas(512, 96, (c, W, H) => {
        c.fillStyle = '#f0b614'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#14171c';
        for (let x = -96; x < W + 96; x += 48) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 22, H); c.lineTo(x + 56, 0); c.lineTo(x + 34, 0); c.closePath(); c.fill(); }
        c.fillStyle = '#f4f7f8'; c.fillRect(W * 0.30, 8, W * 0.40, H - 16);
        c.strokeStyle = '#c8241e'; c.lineWidth = 6; c.strokeRect(W * 0.30, 8, W * 0.40, H - 16);
        c.fillStyle = '#121519'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 44px ${FONT}`; c.fillText('MAKS 5,1 M', W / 2, H / 2 + 2);
      });
      const mClr = new THREE.MeshStandardMaterial({ map: tClr, roughness: 0.45, emissive: 0xffffff, emissiveMap: tClr, emissiveIntensity: time.isNight ? 0.85 : time.pjuOn ? 0.22 : 0.04 });
      const plG = new THREE.Group();
      plG.position.set(cx + fnx * (w + 0.36), qMid.y, cz + fnz * (w + 0.36));
      plG.rotation.y = Math.atan2(fnx, fnz);
      const mSgnFr = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.45, metalness: 0.65 });
      const pNama = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.10), [mSgnFr, mSgnFr, mSgnFr, mSgnFr, mJmb, mSgnFr]); pNama.position.set(0, -0.30, 0); plG.add(pNama);
      const pClr = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.56, 0.10), [mSgnFr, mSgnFr, mSgnFr, mSgnFr, mClr, mSgnFr]); pClr.position.set(0, -1.16, 0); plG.add(pClr);
      petakDi(at.s).sedang.add(plG);
    }
  }

  // --- Pembatas balap modular rapat (kuning-hitam arang bergaya A_VUepzxwGA), aktif saat Mode Balapan ---
  const raceGroup = new THREE.Group();
  raceGroup.visible = false;
  group.add(raceGroup);
  {
    const tSpons = kanvas(512, 160, (c, W, H) => {
      c.fillStyle = '#181c23'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f2a116'; c.fillRect(0, 22, W, H - 56);
      c.fillStyle = '#12151a'; c.fillRect(0, 0, W, 22); c.fillRect(0, H - 34, W, 34);
      c.fillStyle = '#14171d'; c.beginPath(); c.moveTo(0, 22); c.lineTo(136, 22); c.lineTo(112, H - 34); c.lineTo(0, H - 34); c.closePath(); c.fill();
      c.fillStyle = '#f2a116'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 42px ${FONT}`; c.fillText('GT3', 58, H * 0.46);
      c.fillStyle = '#14171d'; c.font = `800 54px ${FONT}`; c.fillText('APEX · SBY', W * 0.62, H * 0.42);
      c.font = `700 22px ${FONT}`; c.fillStyle = '#2a2f38'; c.fillText('NEXOL  ·  SURABAYA GP  ·  TURBO', W * 0.62, H * 0.66);
      const vg = c.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(255,255,255,0.06)'); vg.addColorStop(0.5, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
      c.fillStyle = vg; c.fillRect(0, 0, W, H);
    });
    const mSpons = new THREE.MeshStandardMaterial({ map: tSpons, roughness: 0.54, metalness: 0.14, emissive: 0xffffff, emissiveMap: tSpons, emissiveIntensity: time.isNight ? 0.24 : 0.03 });
    const mCap = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.58, metalness: 0.45 });
    const gBoard = new THREE.BoxGeometry(0.24, 0.98, 3.58).translate(0, 0.49, 0);
    const papanBalap = [];
    for (let s = 20; s < L.length - 20; s += 3.6) {
      const dsStart = Math.abs(L.deltaS ? L.deltaS(s, L.mulai) : s - L.mulai);
      const cVal = L.curvAt(s);
      if (dsStart < 56) {
        papanBalap.push({ s, lat: -8.14, h: diKota(s) ? 0.20 : 0, putar: 0 });
        papanBalap.push({ s, lat: 7.78, h: diKota(s) ? 0.20 : 0, putar: Math.PI });
      } else if (Math.abs(cVal) > 0.0022 && !dekatSalah(s, simpangS, 18)) {
        papanBalap.push({ s, lat: cVal > 0 ? -8.16 : 7.78, h: diKota(s) ? 0.20 : 0, putar: cVal > 0 ? 0 : Math.PI });
      }
    }
    if (papanBalap.length) {
      const imS = new THREE.InstancedMesh(gBoard, [mSpons, mSpons, mCap, mCap, mCap, mCap], papanBalap.length);
      papanBalap.forEach((d, i) => {
        L.titik(d.s, d.lat, d.h || 0, D.position);
        D.rotation.set(0, L.sampleTrack(d.s).yaw + d.putar, 0);
        D.scale.setScalar(1);
        D.updateMatrix();
        imS.setMatrixAt(i, D.matrix);
      });
      imS.receiveShadow = true; imS.castShadow = false; imS.computeBoundingSphere();
      raceGroup.add(imS);
    }
  }

  const sHalus = { v: -1e9 };
  taruhFinis(L.finis);
  return {
    group, LAMPU_AWAL, LAMPU_JARAK, KUAT_LAMPU, lintasAtas, gerbang, taruhFinis,
    setBasah(b) { if (mAspal.userData.uBasah) mAspal.userData.uBasah.value = b; },
    setHujan(h) { if (mAspal.userData.uHujan) mAspal.userData.uHujan.value = h; },
    setModeBalap(on) { raceGroup.visible = Boolean(on); },
    /** Nyalakan hanya petak di sekitar pemain (mendukung lintasan melingkar tertutup!). */
    update(s, dt = 0) {
      uWaktuJalan.value = (uWaktuJalan.value + dt) % 1000;
      const ds = L.deltaS ? Math.abs(L.deltaS(s, sHalus.v)) : Math.abs(s - sHalus.v);
      if (ds < 12) return;
      sHalus.v = s;
      for (const p of petak) {
        const d = L.deltaS ? L.deltaS(p.s, s) : p.s - s;
        p.utama.visible = d > -420 && d < 2500;
        p.sedang.visible = d > -330 && d < 1150;
        p.dekat.visible = d > -280 && d < 560;
      }
    },
    setLampuStart(n, hijau) { lampuStart.forEach((m, i) => (hijau ? m.color.setRGB(0.3, 9, 2.0) : i < n ? m.color.setRGB(12, 0.5, 0.3) : m.color.setRGB(0.012, 0.012, 0.014))); },
  };
}
