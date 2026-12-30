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
    // Gaya Soundergames / Forza Sunset: langit ungu-lavender dalam, awan kumulus peach-rose bervolume kontras tinggi, eksposur bersih & filmis!
    id: 'sunset', label: 'Senja', isNight: false, headlights: true, pjuOn: true,
    sunDir: arah(-142, 10.5), sunColor: new THREE.Color(1.0, 0.64, 0.38), sunIntensity: 10.4,
    zenit: V(0.14, 0.13, 0.40), tengah: V(0.56, 0.24, 0.44), kaki: V(1.22, 0.62, 0.44), kakiSurya: V(2.70, 1.24, 0.60),
    surya: V(4.2, 2.10, 0.90), tanah: V(0.24, 0.19, 0.18),
    kabut: 0.00024, awan: 0.70, awanTerang: V(3.15, 1.38, 0.88), awanGelap: V(0.22, 0.15, 0.36), bintang: 0,
    exposure: 1.18, bloom: 0.105, envInt: 1.35, basah: 0, hujan: 0,
    grade: { bayang: V(0.96, 0.95, 1.07), terang: V(1.06, 1.01, 0.95), kontras: 1.16, saturasi: 1.20 },
  },
  day: {
    // Gaya Oversteer Daylight: sinar matahari tajam kontras tinggi, aspal terang natural, bayangan teduh sejuk kebiruan!
    id: 'day', label: 'Siang', isNight: false, headlights: false, pjuOn: false,
    sunDir: arah(-112, 40), sunColor: new THREE.Color(1.0, 0.95, 0.85), sunIntensity: 13.4,
    zenit: V(0.11, 0.27, 0.64), tengah: V(0.36, 0.58, 0.90), kaki: V(0.84, 0.92, 1.00), kakiSurya: V(1.30, 1.18, 1.02),
    surya: V(2.1, 1.85, 1.45), tanah: V(0.24, 0.23, 0.19),
    kabut: 0.00020, awan: 0.52, awanTerang: V(2.35, 2.28, 2.18), awanGelap: V(0.62, 0.70, 0.82), bintang: 0,
    exposure: 0.94, bloom: 0.062, envInt: 1.08, basah: 0, hujan: 0,
    grade: { bayang: V(0.96, 1.00, 1.06), terang: V(1.03, 1.01, 0.97), kontras: 1.15, saturasi: 1.14 },
  },
  night: {
    // Gaya Afterglow Night: langit malam noir pekat agar lampu neon, PJU & refleksi basah sangat kontras!
    id: 'night', label: 'Malam', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-60, 38), sunColor: new THREE.Color(0.55, 0.72, 1.0), sunIntensity: 0.36,
    zenit: V(0.0022, 0.0038, 0.011), tengah: V(0.006, 0.010, 0.024), kaki: V(0.028, 0.026, 0.042), kakiSurya: V(0.040, 0.038, 0.062),
    surya: V(0.04, 0.055, 0.09), tanah: V(0.009, 0.009, 0.011),
    kabut: 0.00052, awan: 0.42, awanTerang: V(0.038, 0.036, 0.052), awanGelap: V(0.005, 0.007, 0.014), bintang: 1,
    exposure: 1.62, bloom: 0.140, envInt: 1.32, basah: 0.65, hujan: 0,
    grade: { bayang: V(0.92, 0.98, 1.09), terang: V(1.05, 1.00, 0.96), kontras: 1.18, saturasi: 1.22 },
  },
  rain: {
    // Gaya Afterglow Rainy Neon: malam hujan gelap dramatis, aspal obsidian cermin, neon & lampu rem berpendar kuat!
    id: 'rain', label: 'Hujan', isNight: true, headlights: true, pjuOn: true,
    sunDir: arah(-48, 34), sunColor: new THREE.Color(0.46, 0.64, 0.98), sunIntensity: 0.30,
    zenit: V(0.0018, 0.0030, 0.009), tengah: V(0.005, 0.009, 0.021), kaki: V(0.022, 0.022, 0.040), kakiSurya: V(0.032, 0.030, 0.058),
    surya: V(0.035, 0.050, 0.085), tanah: V(0.010, 0.010, 0.015),
    kabut: 0.00072, awan: 0.72, awanTerang: V(0.040, 0.038, 0.062), awanGelap: V(0.005, 0.006, 0.014), bintang: 0,
    exposure: 1.66, bloom: 0.168, envInt: 1.42, basah: 1.0, hujan: 1.0,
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
    return langitDasar(normalize(vec3(d.x, max(d.y, 0.015), d.z))) + uLangit[5] * pow(sd, 10.0) * 0.07;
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
  // Kabut menipis ke atas: puncak gunung tetap terbaca, kakinya melebur ke langit.
  C.fog_fragment = `#ifdef USE_FOG
    float kD = length(vKabut); vec3 kA = vKabut / max(kD, 1e-3);
    float kT = kA.y * kD * 0.0045;
    float kF = abs(kT) > 1e-3 ? (1.0 - exp(-kT)) / kT : 1.0;
    float kab = 1.0 - exp(-kD * uLangit[7].x * clamp(kF, 0.0, 2.5));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, kabutLangit(kA), kab);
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
      reflectedLight.indirectDiffuse += material.diffuseColor * mix(giTanah, giLangit, hGI) * 0.28;
    }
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
  const isi = [t.zenit, t.tengah, t.kaki, t.kakiSurya, t.sunDir, t.surya, t.tanah, V(t.kabut, 0, 0)];
  isi.forEach((v, i) => { LANGIT[i * 3] = v.x || 1e-6; LANGIT[i * 3 + 1] = v.y; LANGIT[i * 3 + 2] = v.z; });
  LAMPU.fill(0);
}

const VERT_LAYAR = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Memanggang langit + awan ke satu tekstur separuh bola, lalu membuat peta pantulan dari tekstur yang sama. */
export function panggangLangit(renderer, t) {
  setSuasana(t);
  const W = 4096, H = 1024;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
  rt.texture.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: VERT_LAYAR,
    uniforms: {
      uLangit: { value: LANGIT }, uAwan: { value: t.awan }, uTerang: { value: t.awanTerang }, uGelap: { value: t.awanGelap }, uBintang: { value: t.bintang },
    },
    fragmentShader: /* glsl */ `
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
        float terang = clamp(exp(-(k2 * 1.05 + k3 * 0.65)) * 1.22, 0.0, 1.0);
        float sd = max(dot(d, s), 0.0);
        float tepi = pow(sd, 6.0) * (1.0 - k * 0.65) * 1.75;
        // Lapis awan kumulus bergumpal tebal bercahaya keemasan-merah jambu (gaya Soundergames sunset!)
        vec3 aw = mix(uGelap, uTerang * (0.76 + 0.65 * pow(sd, 2.2)), terang) + uTerang * tepi * 0.55;
        float jauh = exp(-0.036 / (h + 0.014));
        aw = mix(langitDasar(d), aw, jauh);
        c = mix(c, aw, k * 0.94 * smoothstep(0.0, 0.08, h));
        // Lapis awan tinggi menyapu langit atas (high cirrus)
        float tp = tipis(p * vec2(0.75, 1.15) + 4.2);
        c = mix(c, uTerang * (0.82 + 0.55 * sd), tp * 0.42 * (1.0 - k * 0.55) * smoothstep(0.03, 0.22, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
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
      uCakram: { value: new THREE.Vector3(t.sunColor.r, t.sunColor.g, t.sunColor.b).multiplyScalar(t.isNight ? 1.6 : 42) },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform sampler2D uTex; uniform float uEnv; uniform vec3 uCakram; ${GLSL_LANGIT}
      void main() {
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec2 u = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(h));
        vec3 c = texture2D(uTex, vec2(u.x, max(u.y, 0.5 / 1024.0))).rgb;
        float sd = dot(d, uLangit[4]);
        if (uEnv < 0.5) c += uCakram * smoothstep(0.99985, 0.99994, sd) * (1.0 - smoothstep(0.0, 1.2, dot(c, vec3(0.05))));
        else c = min(c, vec3(9.0));
        if (d.y < 0.0) c = mix(kabutLangit(d), uLangit[6], uEnv * smoothstep(0.0, -0.10, d.y));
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
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(11, 7.6, 4.4) });
    for (const z of [-15, -9, -4, 4, 9, 15]) for (const x of [2.6, 5.8]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.6), m); b.position.set(x, 7.2, z); envScene.add(b);
    }
    const mC = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 8.8, 11.5) });
    const mM = new THREE.MeshBasicMaterial({ color: new THREE.Color(10.5, 1.8, 6.8) });
    const mG = new THREE.MeshBasicMaterial({ color: new THREE.Color(10.0, 6.4, 1.6) });
    for (const z of [-14, -7, 0, 7, 14]) {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.5), mC); s1.position.set(-9.5, 3.8, z); envScene.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.8, 0.5), mM); s2.position.set(9.5, 4.0, z - 2); envScene.add(s2);
      const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 1.8), mG); s3.position.set(-9.8, 1.6, z + 3); envScene.add(s3);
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
