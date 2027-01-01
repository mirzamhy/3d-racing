import * as THREE from 'three';
import { ambil } from './aset.js';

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
    // Sore keemasan: langit foto, matahari 9 derajat di depan, bayangan panjang
    id: 'sunset', label: 'Senja', isNight: false, headlights: true, pjuOn: true,
    foto: 'senja', fotoSkala: 1.25, fotoSat: 1.10, kurva: 1,
    sunDir: arah(158.0, 9.0), sunColor: new THREE.Color(1.0, 0.60, 0.30), sunIntensity: 9.0,
    zenit: V(0.16, 0.25, 0.44), tengah: V(0.45, 0.60, 0.80), kaki: V(0.62, 0.50, 0.42), kakiSurya: V(2.00, 1.10, 0.50),
    surya: V(2.60, 1.20, 0.42), tanah: V(0.13, 0.11, 0.092),
    kabut: 0.00022, awan: 0.70, awanTerang: V(4.80, 1.06, 0.20), awanGelap: V(0.46, 0.075, 0.13), bintang: 0,
    exposure: 0.74, bloom: 0.060, envInt: 0.90, basah: 0, hujan: 0,
    grade: { bayang: V(0.95, 0.99, 1.07), terang: V(1.05, 1.00, 0.95), kontras: 1.16, saturasi: 1.08 },
  },
  day: {
    // Gaya Oversteer Daylight: sinar matahari tajam kontras tinggi, aspal terang natural, bayangan teduh sejuk kebiruan!
    id: 'day', label: 'Siang', isNight: false, headlights: false, pjuOn: false,
    foto: 'siang', fotoSkala: 1.55, fotoSat: 1.06, kurva: 1,
    sunDir: arah(-118, 46), sunColor: new THREE.Color(1.0, 0.93, 0.80), sunIntensity: 15.5,
    zenit: V(0.16, 0.26, 0.60), tengah: V(0.36, 0.49, 0.80), kaki: V(0.60, 0.68, 0.82), kakiSurya: V(1.20, 1.28, 1.42),
    surya: V(2.1, 1.85, 1.45), tanah: V(0.24, 0.23, 0.19),
    kabut: 0.00020, awan: 0.52, awanTerang: V(2.35, 2.28, 2.18), awanGelap: V(0.62, 0.70, 0.82), bintang: 0,
    envDesat: 0.45, envTint: V(1.06, 1.0, 0.93),
    exposure: 0.62, bloom: 0.045, envInt: 0.90, basah: 0, hujan: 0,
    grade: { bayang: V(0.96, 1.00, 1.06), terang: V(1.03, 1.01, 0.97), kontras: 1.16, saturasi: 1.06 },
  },
  overcast: {
    // Gaya A_VUepzxwGA Overcast Wet: langit mendung bertekstur kontras, aspal basah mengilap, lampu toko & PJU hangat menyala!
    id: 'overcast', label: 'Mendung', isNight: false, headlights: true, pjuOn: true,
    foto: 'mendung', fotoSkala: 0.95, fotoSat: 0.55, kurva: 1,
    sunDir: arah(-118, 34), sunColor: new THREE.Color(0.92, 0.94, 0.98), sunIntensity: 2.6,
    zenit: V(0.50, 0.52, 0.56), tengah: V(0.33, 0.35, 0.38), kaki: V(0.27, 0.285, 0.31), kakiSurya: V(0.44, 0.42, 0.40),
    surya: V(0.62, 0.64, 0.68), tanah: V(0.10, 0.11, 0.12),
    kabut: 0.00038, awan: 0.86, awanTerang: V(1.20, 1.25, 1.38), awanGelap: V(0.14, 0.17, 0.23), bintang: 0,
    exposure: 0.95, bloom: 0.085, envInt: 0.96, basah: 0.95, hujan: 0,
    grade: { bayang: V(0.94, 0.98, 1.06), terang: V(1.02, 1.01, 0.99), kontras: 1.24, saturasi: 1.08 },
  },
  dark_overcast: {
    // Gaya A_VUepzxwGA Dark Overcast: awan badai dramatis gelap, pantulan basah & neon toko sangat kuat!
    id: 'dark_overcast', label: 'Mendung Gelap', isNight: false, headlights: true, pjuOn: true,
    foto: 'mendung', fotoSkala: 0.36, fotoSat: 0.40, fotoWarna: V(0.86, 0.96, 1.16), kurva: 1,
    sunDir: arah(-105, 28), sunColor: new THREE.Color(0.62, 0.72, 0.88), sunIntensity: 0.9,
    zenit: V(0.15, 0.17, 0.21), tengah: V(0.10, 0.12, 0.155), kaki: V(0.085, 0.098, 0.125), kakiSurya: V(0.13, 0.14, 0.16),
    surya: V(0.28, 0.32, 0.38), tanah: V(0.042, 0.046, 0.056),
    kabut: 0.00056, awan: 0.94, awanTerang: V(0.42, 0.48, 0.56), awanGelap: V(0.085, 0.105, 0.145), bintang: 0,
    exposure: 1.38, bloom: 0.125, envInt: 1.12, basah: 1.0, hujan: 0.45,
    grade: { bayang: V(0.90, 0.96, 1.08), terang: V(1.04, 1.01, 0.97), kontras: 1.26, saturasi: 1.14 },
  },
  night: {
    // Malam ala NFS Heat: awan tersinari bulan dan pendar kota, kabut tipis lembayung, aspal memantulkan neon.
    id: 'night', label: 'Malam', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-60, 38), sunColor: new THREE.Color(0.55, 0.72, 1.0), sunIntensity: 0.36,
    foto: 'siang', fotoSkala: 0.085, fotoSat: 0.30, fotoWarna: V(0.52, 0.84, 1.45),
    zenit: V(0.0050, 0.0100, 0.026), tengah: V(0.018, 0.026, 0.060), kaki: V(0.105, 0.070, 0.150), kakiSurya: V(0.105, 0.092, 0.170),
    surya: V(0.04, 0.055, 0.09), tanah: V(0.009, 0.009, 0.011),
    kabut: 0.00105, awan: 0.42, awanTerang: V(0.038, 0.036, 0.052), awanGelap: V(0.005, 0.007, 0.014), bintang: 1,
    kurva: 1, exposure: 1.35, bloom: 0.165, envInt: 1.42, basah: 0.65, hujan: 0,
    grade: { bayang: V(0.92, 0.98, 1.09), terang: V(1.05, 1.00, 0.96), kontras: 1.18, saturasi: 1.22 },
  },
  rain: {
    // Gaya Afterglow Rainy Neon: malam hujan gelap dramatis, aspal obsidian cermin, neon & lampu rem berpendar kuat!
    id: 'rain', label: 'Hujan', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-48, 34), sunColor: new THREE.Color(0.46, 0.64, 0.98), sunIntensity: 0.30,
    foto: 'mendung', fotoSkala: 0.110, fotoSat: 0.30, fotoWarna: V(0.72, 0.70, 1.40),
    zenit: V(0.0055, 0.0070, 0.022), tengah: V(0.018, 0.018, 0.048), kaki: V(0.085, 0.056, 0.135), kakiSurya: V(0.090, 0.068, 0.150),
    surya: V(0.035, 0.050, 0.085), tanah: V(0.010, 0.010, 0.015),
    kabut: 0.00125, awan: 0.72, awanTerang: V(0.040, 0.038, 0.062), awanGelap: V(0.005, 0.006, 0.014), bintang: 0,
    kurva: 1, exposure: 1.40, bloom: 0.168, envInt: 1.42, basah: 1.0, hujan: 1.0,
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
        il.color = ${WARNA_LAMPU} * uLampu[iL].w * smoothstep(0.12, 0.62, turun) / (max(d2, 64.0) + 10.0);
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

/** Foto langit (Poly Haven, CC0): separuh bola atas, matahari di tengah gambar, mendatar = azimut, tegak = akar sin tinggi. */
const FOTO = new Map();
export async function muatLangit(t) {
  if (!t.foto || FOTO.has(t.foto)) return;
  const x = await ambil(new THREE.TextureLoader(), `./assets/langit/${t.foto}.webp`);
  x.wrapS = THREE.RepeatWrapping; x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; x.userData.awet = true; FOTO.set(t.foto, x);
}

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
  // Langit foto: warna disandi e = akar(x / (1 + x)). Kaki langit melebur ke warna kabut supaya ujung jalan menyatu.
  const fsFoto = /* glsl */ `
      varying vec2 vUv; uniform sampler2D uFoto; uniform float uPutar, uFotoSkala, uFotoSat; uniform vec3 uFotoWarna;
      ${GLSL_LANGIT}
      void main() {
        float a = (vUv.x - 0.5) * 6.2831853, h = vUv.y * vUv.y, r = sqrt(max(1.0 - h * h, 0.0)); vec3 d = vec3(sin(a) * r, h, cos(a) * r);
        vec3 e = texture2D(uFoto, vec2(vUv.x - uPutar, vUv.y)).rgb; e *= e; vec3 c = e / max(1.0 - e, 0.06);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uFotoSat), 0.0) * uFotoWarna * uFotoSkala;
        gl_FragColor = vec4(mix(kabutLangit(d), c, smoothstep(0.012, 0.085, h)), 1.0);
      }`;
  const foto = t.foto ? FOTO.get(t.foto) : null;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: VERT_LAYAR,
    uniforms: {
      uLangit: { value: LANGIT }, uAwan: { value: t.awan }, uTerang: { value: t.awanTerang }, uGelap: { value: t.awanGelap }, uBintang: { value: t.bintang },
      uFoto: { value: foto }, uPutar: { value: Math.atan2(t.sunDir.x, t.sunDir.z) / (Math.PI * 2) }, uFotoSkala: { value: t.fotoSkala ?? 1 }, uFotoSat: { value: t.fotoSat ?? 1 }, uFotoWarna: { value: t.fotoWarna || V(1, 1, 1) },
    },
    fragmentShader: foto ? fsFoto : fsBawaan,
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
      uCakram: { value: new THREE.Vector3(t.sunColor.r, t.sunColor.g, t.sunColor.b).multiplyScalar(t.isNight ? 1.6 : t.id === 'sunset' ? 20 : 42) },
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
