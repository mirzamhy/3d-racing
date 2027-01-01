import * as THREE from 'three';

/**
 * Satu model langit untuk seluruh game.
 * Kubah langit, pantulan bodi mobil (IBL), warna kabut, dan warna matahari memakai fungsi yang sama,
 * jadi tidak ada benda yang "bercahaya sendiri" di luar suasana.
 */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const arah = (azimutDeg, tinggiDeg) => {
  const a = THREE.MathUtils.degToRad(azimutDeg), t = THREE.MathUtils.degToRad(tinggiDeg);
  return V(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t));
};

// Warna dalam ruang linear. azimut 0 = dari belakang mobil di garis start.
export const TIME_PRESETS = {
  sunset: {
    // Gaya senja ungu-lavender di atas, awan kumulus oranye-peach bervolume kontras tinggi, matahari rendah di depan
    id: 'sunset', label: 'Senja', isNight: false, headlights: true, pjuOn: true, gayaLangit: 1,
    sunDir: arah(176.0, 2.0), cahayaDir: arah(172.0, 6.5), sunColor: new THREE.Color(1.0, 0.52, 0.25), sunIntensity: 3.1,
    zenit: V(0.27, 0.095, 0.50), tengah: V(0.86, 0.175, 0.37), kaki: V(2.65, 0.48, 0.14), kakiSurya: V(4.95, 1.26, 0.29),
    surya: V(3.50, 1.12, 0.29), tanah: V(0.11, 0.10, 0.092),
    kabut: 0.00009, giSkala: 0.18, kabutSkala: 0.55, awan: 0.70, awanTerang: V(4.80, 1.06, 0.20), awanGelap: V(0.46, 0.075, 0.13), bintang: 0,
    exposure: 1.02, bloom: 0.028, envInt: 0.68, envDesat: 0.96, envSkala: 4.55, envTint: V(1.12, 1.01, 0.90), cakram: [0.999945, 0.999986, 0.45], basah: 0, hujan: 0,
    grade: { bayang: V(1.00, 1.00, 0.99), terang: V(1.02, 1.00, 0.98), kontras: 1.14, saturasi: 1.18 },
  },
  day: {
    // Gaya Oversteer Daylight: sinar matahari tajam kontras tinggi, aspal terang natural, bayangan teduh sejuk kebiruan!
    id: 'day', label: 'Siang', isNight: false, headlights: false, pjuOn: false,
    sunDir: arah(-112, 40), sunColor: new THREE.Color(1.0, 0.95, 0.85), sunIntensity: 14.6,
    zenit: V(0.11, 0.27, 0.64), tengah: V(0.36, 0.58, 0.90), kaki: V(0.84, 0.92, 1.00), kakiSurya: V(1.30, 1.18, 1.02),
    surya: V(2.1, 1.85, 1.45), tanah: V(0.24, 0.23, 0.19),
    kabut: 0.00020, awan: 0.52, awanTerang: V(2.35, 2.28, 2.18), awanGelap: V(0.62, 0.70, 0.82), bintang: 0,
    exposure: 0.80, bloom: 0.045, envInt: 0.86, basah: 0, hujan: 0,
    grade: { bayang: V(0.96, 1.00, 1.06), terang: V(1.03, 1.01, 0.97), kontras: 1.27, saturasi: 1.24 },
  },
  overcast: {
    // Gaya A_VUepzxwGA Overcast Wet: langit mendung bertekstur kontras, aspal basah mengilap, lampu toko & PJU hangat menyala!
    id: 'overcast', label: 'Mendung', isNight: false, headlights: true, pjuOn: true,
    sunDir: arah(-118, 34), sunColor: new THREE.Color(0.84, 0.90, 0.98), sunIntensity: 5.2,
    zenit: V(0.14, 0.17, 0.22), tengah: V(0.24, 0.28, 0.34), kaki: V(0.40, 0.44, 0.49), kakiSurya: V(0.56, 0.58, 0.62),
    surya: V(0.62, 0.64, 0.68), tanah: V(0.10, 0.11, 0.12),
    kabut: 0.00038, awan: 0.86, awanTerang: V(1.20, 1.25, 1.38), awanGelap: V(0.14, 0.17, 0.23), bintang: 0,
    exposure: 1.06, bloom: 0.085, envInt: 0.96, basah: 0.95, hujan: 0,
    grade: { bayang: V(0.94, 0.98, 1.06), terang: V(1.02, 1.01, 0.99), kontras: 1.24, saturasi: 1.08 },
  },
  dark_overcast: {
    // Gaya A_VUepzxwGA Dark Overcast: awan badai dramatis gelap, pantulan basah & neon toko sangat kuat!
    id: 'dark_overcast', label: 'Mendung Gelap', isNight: false, headlights: true, pjuOn: true,
    sunDir: arah(-105, 28), sunColor: new THREE.Color(0.62, 0.72, 0.88), sunIntensity: 2.3,
    zenit: V(0.045, 0.062, 0.095), tengah: V(0.095, 0.120, 0.160), kaki: V(0.175, 0.205, 0.250), kakiSurya: V(0.24, 0.27, 0.33),
    surya: V(0.28, 0.32, 0.38), tanah: V(0.042, 0.046, 0.056),
    kabut: 0.00056, awan: 0.94, awanTerang: V(0.42, 0.48, 0.56), awanGelap: V(0.085, 0.105, 0.145), bintang: 0,
    exposure: 1.38, bloom: 0.125, envInt: 1.12, basah: 1.0, hujan: 0.45,
    grade: { bayang: V(0.90, 0.96, 1.08), terang: V(1.04, 1.01, 0.97), kontras: 1.26, saturasi: 1.14 },
  },
  night: {
    // Gaya Afterglow Night: langit malam noir pekat agar lampu neon, PJU & refleksi basah sangat kontras!
    id: 'night', label: 'Malam', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-60, 38), sunColor: new THREE.Color(0.55, 0.72, 1.0), sunIntensity: 0.36,
    zenit: V(0.0022, 0.0038, 0.011), tengah: V(0.006, 0.010, 0.024), kaki: V(0.028, 0.026, 0.042), kakiSurya: V(0.040, 0.038, 0.062),
    surya: V(0.04, 0.055, 0.09), tanah: V(0.009, 0.009, 0.011),
    kabut: 0.00052, awan: 0.42, awanTerang: V(0.038, 0.036, 0.052), awanGelap: V(0.005, 0.007, 0.014), bintang: 1,
    exposure: 1.86, bloom: 0.140, envInt: 1.32, basah: 0.65, hujan: 0,
    grade: { bayang: V(0.92, 0.98, 1.09), terang: V(1.05, 1.00, 0.96), kontras: 1.18, saturasi: 1.22 },
  },
  rain: {
    // Gaya Afterglow Rainy Neon: malam hujan gelap dramatis, aspal obsidian cermin, neon & lampu rem berpendar kuat!
    id: 'rain', label: 'Hujan', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-48, 34), sunColor: new THREE.Color(0.46, 0.64, 0.98), sunIntensity: 0.30,
    zenit: V(0.0018, 0.0030, 0.009), tengah: V(0.005, 0.009, 0.021), kaki: V(0.022, 0.022, 0.040), kakiSurya: V(0.032, 0.030, 0.058),
    surya: V(0.035, 0.050, 0.085), tanah: V(0.010, 0.010, 0.015),
    kabut: 0.00072, awan: 0.72, awanTerang: V(0.040, 0.038, 0.062), awanGelap: V(0.005, 0.006, 0.014), bintang: 0,
    exposure: 1.92, bloom: 0.168, envInt: 1.42, basah: 1.0, hujan: 1.0,
    grade: { bayang: V(0.90, 0.97, 1.11), terang: V(1.06, 1.00, 0.96), kontras: 1.22, saturasi: 1.25 },
  },
};

// Data bersama. Float32Array dilewatkan sebagai acuan oleh UniformsUtils.clone,
// jadi semua material ikut berubah saat suasana diganti.
export const LANGIT = new Float32Array(8 * 3);
export const N_LAMPU = 6;
export const LAMPU = new Float32Array(N_LAMPU * 4); // xyz dunia, w = kuat
const WARNA_LAMPU = 'vec3(1.0, 0.70, 0.40)';

export const GLSL_LANGIT = /* glsl */ `
  uniform vec3 uLangit[8]; // zenit, tengah, kaki, kakiSurya, arahSurya, surya, tanah, (kabut, 0, 0)
  vec3 langitDasar(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 c = mix(uLangit[2], uLangit[1], 1.0 - exp(-h * 6.5));
    c = mix(c, uLangit[0], 1.0 - exp(-h * h * 3.2 - h * 0.55));
    float sd = max(dot(d, uLangit[4]), 0.0);
    float dekat = sd * sd; dekat *= dekat;
    return mix(c, uLangit[3], dekat * exp(-h * 3.6) * 0.85);
  }
  vec3 langitPenuh(vec3 d) {
    float sd = max(dot(d, uLangit[4]), 0.0);
    return langitDasar(d) + uLangit[5] * (pow(sd, 10.0) * 0.10 + pow(sd, 90.0) * 0.55);
  }
  vec3 kabutLangit(vec3 d) {
    float sd = max(dot(d, uLangit[4]), 0.0);
    vec3 c = langitDasar(normalize(vec3(d.x, max(d.y, 0.015), d.z)));
    // Senja: jauh dari matahari langitnya lembayung redup, jadi kabutnya ikut, bukan oranye merata
    float senja = 1.0 - clamp(uLangit[7].y, 0.0, 1.0); if (senja > 0.0) { float jauhSurya = smoothstep(0.75, -0.35, dot(d, uLangit[4])) * senja; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(0.62, 0.52, 0.80) * l, jauhSurya); }
    return c + uLangit[5] * pow(sd, 10.0) * 0.07;
  }
`;

let terpasang = false;
export function pasangCahayaBersama() {
  if (terpasang) return;
  terpasang = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vKabut;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vKabut = mvPosition.xyz * mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vKabut;\n ${GLSL_LANGIT}\n#endif`;
  // Kabut ketinggian lembap pesisir/lembah + Mie forward-scattering halus: depan tajam, tengah berkabut tipis, cakrawala menyatu.
  C.fog_fragment = `#ifdef USE_FOG
    float kD = length(vKabut); vec3 kA = vKabut / max(kD, 1e-3);
    float kT = kA.y * kD * 0.0052;
    float kF = abs(kT) > 1e-3 ? (1.0 - exp(-kT)) / kT : 1.0;
    float kLembah = mix(0.68, 1.18, exp(-max(kA.y, 0.0) * 5.2));
    float kab = 1.0 - exp(-kD * uLangit[7].x * clamp(kF * kLembah, 0.0, 2.6));
    float mie = pow(max(dot(kA, uLangit[4]), 0.0), 8.0) * 0.18 * smoothstep(80.0, 900.0, kD);
    vec3 kCol = (kabutLangit(kA) + uLangit[5] * mie) * uLangit[7].z;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, kCol, kab);
  #endif`;

  // Lampu PJU terdekat + pantulan cahaya tidak langsung (GI hemisphere bounce) menyinari semua benda dengan BRDF sama.
  C.lights_pars_begin += `
    #ifndef TANPA_LAMPU
    uniform vec4 uLampu[${N_LAMPU}];
    #endif`;
  C.lights_fragment_begin += `
    #if defined(STANDARD) && !defined(TANPA_LAMPU)
    {
      vec3 nW = normalize(geometryNormal * mat3(viewMatrix));
      float hGI = nW.y * 0.5 + 0.5;
      float sSide = max(dot(nW, -uLangit[4]), 0.0);
      vec3 giTanah = uLangit[6] * 0.48 + uLangit[2] * 0.12 + uLangit[3] * (0.04 * sSide);
      vec3 giLangit = uLangit[1] * 0.14 + uLangit[2] * 0.08;
      reflectedLight.indirectDiffuse += material.diffuseColor * mix(giTanah, giLangit, hGI) * 0.28 * uLangit[7].y;
    }
    #if NUM_DIR_LIGHTS < 2 // lampu jalan hanya menyala malam (satu lampu arah); siang dan senja tidak perlu mengompilasinya
    if (uLampu[0].w > 0.0) {
      for (int iL = 0; iL < ${N_LAMPU}; iL++) {
        vec3 lp = (viewMatrix * vec4(uLampu[iL].xyz, 1.0)).xyz - geometryPosition;
        float d2 = dot(lp, lp); vec3 ld = lp / sqrt(d2);
        float turun = max(dot(ld, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0);
        IncidentLight il; il.visible = true; il.direction = ld;
        il.color = ${WARNA_LAMPU} * uLampu[iL].w * smoothstep(0.12, 0.62, turun) / (d2 + 6.0);
        RE_Direct(il, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      }
    }
    #endif
    #endif`;
  // Senja: cahaya baur datang dari arah matahari. Sisi yang membelakanginya teduh kebiruan, sisi yang menghadapnya hangat.
  C.lights_fragment_maps += `
    #if defined(STANDARD) && !defined(TANPA_LAMPU) && defined(RE_IndirectDiffuse) && defined(USE_FOG)
    { float senja = 1.0 - clamp(uLangit[7].y, 0.0, 1.0);
      if (senja > 0.0) { vec3 nS = normalize(geometryNormal * mat3(viewMatrix)); float hs = dot(nS, normalize(vec3(uLangit[4].x, 0.22, uLangit[4].z))) * 0.5 + 0.5; hs = smoothstep(0.05, 0.95, hs);
        iblIrradiance *= mix(vec3(1.0), mix(vec3(0.46, 0.47, 0.60), vec3(1.34, 1.10, 0.86), hs), senja);
        #if defined(RE_IndirectSpecular) && !defined(USE_CLEARCOAT)
          radiance *= mix(1.0, 0.42, senja); // langit di kaki cakrawala terhalang kota: dinding dan badan bus tidak memantulkannya utuh
        #endif
      }
    }
    #endif`;
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'sprite', 'points']) {
    const S = THREE.ShaderLib[k];
    if (!S) continue;
    S.uniforms.uLangit = { value: LANGIT };
    S.uniforms.uLampu = { value: LAMPU };
  }
  // ShaderLib menyimpan teks shader sebelum potongan diganti; #include dibaca saat kompilasi, jadi aman.
}

export function setSuasana(t) {
  const isi = [t.zenit, t.tengah, t.kaki, t.kakiSurya, t.sunDir, t.surya, t.tanah, V(t.kabut, t.giSkala ?? 1.0, t.kabutSkala ?? 1.0)];
  isi.forEach((v, i) => { LANGIT[i * 3] = v.x || 1e-6; LANGIT[i * 3 + 1] = v.y; LANGIT[i * 3 + 2] = v.z; });
  LAMPU.fill(0);
}

/** Memperbarui kepadatan kabut atmosfer secara instan (0 ms) saat cuaca berubah. */
export function setKabutSkala(kabutValue) {
  LANGIT[7 * 3] = Math.max(1e-6, kabutValue || 1e-6);
}

const VERT_LAYAR = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Memanggang langit + awan ke satu tekstur separuh bola, lalu membuat peta pantulan dari tekstur yang sama. */
export function panggangLangit(renderer, t) {
  setSuasana(t);
  const W = 4096, H = 1024;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
  rt.texture.wrapS = THREE.RepeatWrapping;
  const fsBawaan = /* glsl */ `
      varying vec2 vUv; uniform float uAwan, uBintang; uniform vec3 uTerang, uGelap;
      ${GLSL_LANGIT}
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for(int i=0;i<7;i++){ s += a*ns(p); p = m*p; a *= 0.5; } return s; }
      float rapat(vec2 p){ float b = fbm(p * 0.55 + 3.1); float d = fbm(p * 1.5 + b * 0.9); return smoothstep(1.0 - uAwan, 1.0 - uAwan + 0.34, d * 0.62 + b * 0.50); }
      float tipis(vec2 p){ return smoothstep(0.50, 0.86, fbm(p * vec2(0.45, 1.7) + 11.0)); }
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, h = vUv.y * vUv.y;
        float r = sqrt(max(1.0 - h*h, 0.0)); vec3 d = vec3(sin(a) * r, h, cos(a) * r);
        vec3 c = langitPenuh(d);
        if (uBintang > 0.0) {
          vec2 g = vec2(a * 110.0 * r, asin(h) * 110.0); vec2 id = floor(g); float n = h21(id);
          float b = step(0.975, n) * smoothstep(0.15, 0.0, length(fract(g) - 0.5)) * smoothstep(0.02, 0.3, h);
          c += vec3(0.9, 0.95, 1.1) * b * (0.02 + 0.30 * pow(fract(n * 911.0), 4.0));
        }
        vec2 p = d.xz / (h + 0.11) * 0.78; vec3 s = uLangit[4];
        vec2 keSurya = normalize(s.xz + 1e-4) * 0.17;
        float k = rapat(p), k2 = rapat(p + keSurya), k3 = rapat(p + keSurya * 2.5);
        float terang = clamp(exp(-(k2 * 1.15 + k3 * 0.72)) * 1.32, 0.0, 1.0);
        terang = pow(terang, 1.25);
        float sd = max(dot(d, s), 0.0);
        float tepi = pow(sd, 6.0) * (1.0 - k * 0.62) * 1.85;
        // Lapis awan kumulus bervolume: puncak putih terang terkena matahari vs perut awan abu-biru sejuk (gaya FH6)
        vec3 aw = mix(uGelap * 0.88, uTerang * (0.84 + 0.65 * pow(sd, 2.2)), terang) + uTerang * tepi * 0.55;
        float jauh = exp(-0.036 / (h + 0.014));
        aw = mix(langitDasar(d), aw, jauh);
        c = mix(c, aw, k * 0.94 * smoothstep(0.0, 0.08, h));
        // Lapis awan tinggi menyapu langit atas (high cirrus)
        float tp = tipis(p * vec2(0.75, 1.15) + 4.2);
        c = mix(c, uTerang * (0.82 + 0.55 * sd), tp * 0.42 * (1.0 - k * 0.55) * smoothstep(0.03, 0.22, h));
        gl_FragColor = vec4(c, 1.0);
      }`;
  const fsSenja = /* glsl */ `
      varying vec2 vUv; uniform float uAwan, uBintang; uniform int uContoh; uniform vec3 uTerang, uGelap;
      ${GLSL_LANGIT}
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm3(vec2 p){ float a = 0.5, s = 0.0, n = 0.0; mat2 m = mat2(1.62, 1.18, -1.18, 1.62);
        for(int i=0;i<3;i++){ s += a*ns(p); n += a; p = m*p; a *= 0.52; } return s / n; }
      float billow(vec2 p){ float a = 0.55, s = 0.0, n = 0.0; mat2 m = mat2(1.72, 1.14, -1.14, 1.72);
        for(int i=0;i<4;i++){ s += a*(1.0 - abs(ns(p)*2.0 - 1.0)); n += a; p = m*p; a *= 0.54; } return s / n; }
      float tebal(vec2 p){
        vec2 w = vec2(fbm3(p * 0.75 + vec2(2.3, 7.1)), fbm3(p * 0.75 + vec2(8.4, 1.9))) - 0.5;
        float m1 = ns(p * 0.62 + w * 0.75 + vec2(1.2, 4.5));
        float m2 = ns(p * 1.45 + w * 0.95 + vec2(3.7, 2.1));
        float b1 = billow(p * 2.2 + w * 1.25 + vec2(5.1, 2.8));
        float b2 = fbm3(p * 6.2 + w * 1.8 + vec2(9.2, 4.3));
        float b3 = ns(p * 12.5 + w * 2.6 + vec2(1.7, 8.3));
        float raw = smoothstep(0.30, 0.74, m1 * 0.58 + m2 * 0.42);
        float er = raw - (1.0 - b1) * 0.44 * (1.0 - raw * 0.35) - (1.0 - b2) * 0.13 - (1.0 - b3) * 0.05;
        return clamp(er * 1.58, 0.0, 1.0);
      }
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, h = vUv.y * vUv.y;
        float r = sqrt(max(1.0 - h*h, 0.0)); vec3 d = vec3(sin(a) * r, h, cos(a) * r);
        vec3 s = uLangit[4]; float sRaw = dot(d, s); float sd = max(sRaw, 0.0);
        // Gradien langit senja: sisi depan hangat ungu->oranye-peach; sisi belakang (anti-solar) tenang & redup agar pantulan bodi belakang mobil tidak bermagenta
        float keDepan = smoothstep(-0.35, 0.45, sRaw);
        vec3 kakiEf = mix(vec3(0.24, 0.21, 0.24), uLangit[2], keDepan);
        vec3 tengEf = mix(vec3(0.14, 0.13, 0.20), uLangit[1], keDepan);
        vec3 zenEf  = mix(vec3(0.10, 0.10, 0.22), uLangit[0], 0.35 + 0.65 * keDepan);
        vec3 c = mix(kakiEf, tengEf, 1.0 - exp(-h * 8.5));
        c = mix(c, zenEf, 1.0 - exp(-h * h * 11.5 - h * 1.55));
        float dekat = pow(sd, 4.0) * exp(-h * 8.2) * 0.85;
        c = mix(c, uLangit[3], dekat);
        c += uLangit[5] * (pow(sd, 14.0) * 0.06 + pow(sd, 100.0) * 0.30);
        vec3 langit0 = c;

        // Kubah awan melengkung: gumpalan besar bertepi jelas di atas, berlapis kontras dekat cakrawala
        float den = h + sqrt(h * h + 0.028);
        vec2 p = d.xz / den * 0.78 + vec2(1.9, 0.9);
        vec2 keS = normalize(s.xz + 1e-4);
        vec2 pA = d.xz / (h + sqrt(h * h + 0.085)) * 1.10 + vec2(3.1, 2.0);
        // Delapan contoh kepadatan awan dalam satu putaran (0-4 lapis bawah, 5-7 lapis atas). Batasnya uniform agar kompiler
        // Direct3D tidak menjabarkannya: ditulis berjejer, shader ini butuh 6 detik untuk disiapkan.
        vec4 cA = vec4(0.0), cB = vec4(0.0);
        for (int i = 0; i < uContoh; i++) {
          float g = i == 1 ? 0.07 : i == 2 ? 0.20 : i == 3 ? 0.45 : i == 4 ? 0.85 : i == 6 ? 0.10 : i == 7 ? 0.28 : 0.0;
          float v = tebal(i < 5 ? p + keS * g : (pA + keS * g) * vec2(1.05, 0.85));
          cA += v * vec4(equal(ivec4(i), ivec4(0, 1, 2, 3))); cB += v * vec4(equal(ivec4(i), ivec4(4, 5, 6, 7)));
        }
        float tb = cA.x, t1 = cA.y, t2 = cA.z, t3 = cA.w, t4 = cB.x;
        float k = smoothstep(0.04, 0.28, tb);
        float lereng = clamp((tb - t1) * 2.6 + 0.35, 0.0, 1.0);
        float od = t1 * 1.25 + t2 * 1.10 + t3 * 0.85 + t4 * 0.55;
        float terang = clamp(exp(-od * 1.65) * (0.48 + 0.92 * lereng) * 1.35, 0.0, 1.0);

        float hw = clamp(h / 0.26, 0.0, 1.0);
        vec3 awGelap = mix(mix(vec3(0.14, 0.13, 0.17), uGelap, keDepan), mix(vec3(0.12, 0.12, 0.18), vec3(0.26, 0.08, 0.27), keDepan), hw);
        vec3 awTerang = mix(mix(vec3(0.45, 0.36, 0.36), uTerang, keDepan), mix(vec3(0.32, 0.26, 0.32), vec3(2.45, 0.46, 0.26), keDepan), hw);
        float tepi = pow(sd, 2.2) * exp(-t1 * 2.2) * smoothstep(0.03, 0.35, tb) * (1.0 - tb * 0.55);
        vec3 aw = mix(awGelap, awTerang * (0.72 + 0.62 * pow(sd, 1.8)), terang);
        aw += vec3(6.2, 1.72, 0.38) * (tepi * 0.95 * (1.0 - 0.40 * hw));
        float jauh = exp(-0.006 / (h + 0.009));
        aw = mix(langit0, aw, jauh);
        c = mix(c, aw, k * 0.96 * smoothstep(0.002, 0.038, h));

        // Lapis awan kumulus/altokumulus tinggi di langit atas (gumpalan hangat bertepi jelas di atas langit ungu)
        float tbA = cB.y;
        float kA = smoothstep(0.04, 0.30, tbA) * smoothstep(0.12, 0.26, h) * (1.0 - k * 0.65);
        float tA1 = cB.z, tA2 = cB.w;
        float trA = clamp(exp(-(tA1 * 1.15 + tA2 * 0.85) * 1.40) * (0.55 + 0.88 * clamp((tbA - tA1) * 2.5 + 0.42, 0.0, 1.0)) * 1.32, 0.0, 1.0);
        vec3 awAGel = mix(vec3(0.16, 0.15, 0.20), vec3(0.45, 0.14, 0.32), keDepan);
        vec3 awATer = mix(vec3(0.36, 0.30, 0.34), vec3(2.85, 0.72, 0.42), keDepan);
        vec3 awA = mix(awAGel, awATer * (0.76 + 0.46 * sd), trA);
        c = mix(c, awA, kA * 0.90);
        gl_FragColor = vec4(c, 1.0);
      }`;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: VERT_LAYAR,
    uniforms: {
      uLangit: { value: LANGIT }, uAwan: { value: t.awan }, uTerang: { value: t.awanTerang }, uGelap: { value: t.awanGelap }, uBintang: { value: t.bintang }, uContoh: { value: 8 },
    },
    fragmentShader: t.gayaLangit === 1 ? fsSenja : fsBawaan,
  });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const layar = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  layar.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(layar);
  const lama = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(lama);

  // Kubah
  const matKubah = (untukEnv) => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uLangit: { value: LANGIT }, uTex: { value: rt.texture }, uEnv: { value: untukEnv ? 1 : 0 },
      uEnvDesat: { value: t.envDesat ?? 0 }, uEnvSkala: { value: t.envSkala ?? 1 }, uEnvTint: { value: t.envTint ? t.envTint.clone() : V(1, 1, 1) },
      uCakramParam: { value: new THREE.Vector3(...(t.cakram || [0.99985, 0.99994, 0.0])) },
      uCakram: { value: new THREE.Vector3(t.sunColor.r, t.sunColor.g, t.sunColor.b).multiplyScalar(t.isNight ? 1.6 : t.gayaLangit === 1 ? 11 : 42) },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform sampler2D uTex; uniform float uEnv, uEnvDesat, uEnvSkala; uniform vec3 uCakram, uEnvTint, uCakramParam; ${GLSL_LANGIT}
      void main() {
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec2 u = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(h));
        vec3 c = texture2D(uTex, vec2(u.x, max(u.y, 0.5 / 1024.0))).rgb;
        float sd = dot(d, uLangit[4]);
        if (uEnv < 0.5) {
          c += uCakram * smoothstep(uCakramParam.x, uCakramParam.y, sd) * (1.0 - smoothstep(0.0, 1.2, dot(c, vec3(0.05))));
          if (uCakramParam.z > 0.0) c += uLangit[5] * (pow(max(sd, 0.0), 320.0) * uCakramParam.z);
        } else c = min(c, vec3(9.0));
        if (d.y < 0.0) c = mix(kabutLangit(d), uLangit[6], uEnv * smoothstep(0.0, -0.10, d.y));
        if (uEnv > 0.5 && (uEnvDesat > 0.0 || uEnvSkala != 1.0)) {
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(c, vec3(lum) * uEnvTint, uEnvDesat) * uEnvSkala;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const kubah = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), matKubah(false));
  kubah.frustumCulled = false; kubah.renderOrder = -10;

  const envScene = new THREE.Scene();
  const bola = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), matKubah(true));
  bola.material.vertexShader = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  bola.frustumCulled = false; envScene.add(bola);
  if (t.pjuOn && t.isNight) {
    // Deret lampu jalan + pantulan neon kota beraneka warna yang terpantul memanjang di bodi mobil (gaya Afterglow).
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7.5, 5.0, 2.7) });
    for (const z of [-15, -9, -4, 4, 9, 15]) for (const x of [2.6, 5.8]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.6), m); b.position.set(x, 7.2, z); envScene.add(b);
    }
    const mC = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.30, 0.95, 1.25) });
    const mM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 0.40, 0.80) });
    const mG = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.55) });
    for (const z of [-14, -7, 0, 7, 14]) {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.5), mC); s1.position.set(-9.5, 3.8, z); envScene.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.8, 0.5), mM); s2.position.set(9.5, 4.0, z - 2); envScene.add(s2);
      const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 1.8), mG); s3.position.set(-9.8, 1.6, z + 3); envScene.add(s3);
    }
  } else if (t.pjuOn && !t.isNight && t.awan > 0.8) {
    // Mendung: pantulan lembut lampu jalan & etalase toko di bodi mobil basah
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.4, 1.8) });
    for (const z of [-14, -6, 4, 12]) for (const x of [2.8, 6.0]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.6), m); b.position.set(x, 7.0, z); envScene.add(b);
    }
    const mW = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.20, 0.98) });
    const mK = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 1.15, 1.35) });
    for (const z of [-12, -4, 4, 12]) {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 2.6), mW); s1.position.set(-9.6, 1.8, z); envScene.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.0, 2.4), mK); s2.position.set(9.6, 2.0, z + 2); envScene.add(s2);
    }
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(envScene, 0.008, 0.1, 60);
  pm.dispose(); mat.dispose(); layar.geometry.dispose();
  return {
    kubah, env: env.texture,
    dispose() { rt.dispose(); env.dispose(); kubah.geometry.dispose(); kubah.material.dispose(); },
  };
}
