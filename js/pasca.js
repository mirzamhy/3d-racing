import * as THREE from 'three';

/**
 * Rantai gambar akhir, satu untuk garasi dan balapan:
 * scene HDR (MSAA) -> kecepatan per piksel -> AO -> motion blur -> bloom -> tone mapping AgX + grade.
 *
 * Motion blur memakai gerak dunia yang sebenarnya: kamera, tiap mobil, dan putaran roda dihitung sendiri,
 * sehingga aspal mengalir sementara mobil yang diikuti kamera tetap tajam.
 */
export const N_BENDA = 10;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _bidang = new THREE.Plane(), _q4 = new THREE.Vector4(), _k4 = new THREE.Vector4();

export class Pasca {
  constructor(renderer) {
    this.renderer = renderer;
    this.skala = 1;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.layar = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.layar.frustumCulled = false;
    this.sc = new THREE.Scene(); this.sc.add(this.layar);
    this.kualitas = { ao: true, ssr: true, blur: 1, msaa: 0 };
    this.w = 0; this.h = 0;
    this.vpLama = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.vpInv = new THREE.Matrix4();
    this.adaLama = false;
    this.kejut = 0; this.laju = 0; this.waktu = 0;
    this.basah = 0; this.hujan = 0; this.dof = 0; this.fokus = 6.5;
    this.expMult = 1.0; this._baseExp = 1.0; this._kurva = 0; this.garasiMode = 0;
    const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtV = new THREE.WebGLRenderTarget(4, 4, { ...hf, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtAO = new THREE.WebGLRenderTarget(4, 4, { ...hf, type: THREE.UnsignedByteType });
    this.rtAO2 = this.rtAO.clone();
    this.rtSSR = new THREE.WebGLRenderTarget(4, 4, hf);
    this.rtB = new THREE.WebGLRenderTarget(4, 4, hf);
    this.rtS = new THREE.WebGLRenderTarget(4, 4, { ...hf, type: THREE.UnsignedByteType }); this.surya = null; this._s4 = new THREE.Vector4();
    this.rtL = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.mip = Array.from({ length: 6 }, () => [new THREE.WebGLRenderTarget(4, 4, hf)][0]);
    this.naik = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, hf));
    this._buatRT(4);

    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    const mk = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms: u(uniforms), vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

    const DEPTH = /* glsl */ `
      uniform sampler2D tDepth; uniform float uNear, uFar;
      float linZ(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }`;

    this.benda = Array.from({ length: N_BENDA }, () => ({ inv: new THREE.Matrix4(), maju: new THREE.Matrix4(), lama: new THREE.Matrix4(), kotak: new THREE.Vector4(), aktif: false, baru: true }));
    this.mVel = mk({
      tDepth: null, uNear: 0.1, uFar: 100, uInv: this.vpInv, uLama: this.vpLama, uVPKini: this.vp,
      uBInv: this.benda.map((b) => b.inv), uBMaju: this.benda.map((b) => b.maju), uKotak: this.benda.map((b) => b.kotak), uJml: 0,
      uRodaF: new THREE.Vector4(), uRodaR: new THREE.Vector4(), uPutar: 0, uKuat: 0.5, uRes: new THREE.Vector2(),
    }, /* glsl */ `
      varying vec2 vUv; ${DEPTH}
      uniform mat4 uInv, uLama; uniform mat4 uBInv[${N_BENDA}], uBMaju[${N_BENDA}]; uniform vec4 uKotak[${N_BENDA}]; uniform int uJml;
      uniform vec4 uRodaF, uRodaR; uniform float uPutar, uKuat; uniform vec2 uRes;
      void main() {
        float d = texture2D(tDepth, vUv).x;
        vec4 w = uInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 P = w.xyz / w.w, P0 = P;
        float id = 0.0;
        if (d < 1.0) for (int i = 0; i < ${N_BENDA}; i++) {
          if (i >= uJml) break;
          vec3 L = (uBInv[i] * vec4(P, 1.0)).xyz; vec4 k = uKotak[i];
          if (abs(L.x) < k.x && L.y > 0.05 && L.y < k.y && abs(L.z) < k.z) {
            id = float(i + 1);
            if (i == 0 && abs(uPutar) > 0.01) {
              // Roda mobil pemain: kabur memutar mengikuti kecepatan putarnya.
              vec4 r = L.z < 0.0 ? uRodaF : uRodaR; vec2 q = vec2(L.z - r.x, L.y - r.y);
              float rr = length(q);
              if (rr < r.z && abs(L.x) > r.w) { float a = uPutar; float c = cos(a), s = sin(a); q = vec2(c*q.x - s*q.y, s*q.x + c*q.y); L.z = r.x + q.x; L.y = r.y + q.y; }
            }
            P0 = (uBMaju[i] * vec4(L, 1.0)).xyz; break;
          }
        }
        vec4 c0 = uLama * vec4(P0, 1.0); vec2 v = vec2(0.0);
        if (c0.w > 0.05) v = (vUv - (c0.xy / c0.w * 0.5 + 0.5)) * uKuat;
        if (d >= 1.0) { // langit: hanya putaran kamera
          v *= 1.0; }
        vec2 px = v * uRes; float m = length(px), maks = uRes.y * 0.092;
        if (m > maks) v *= maks / m;
        gl_FragColor = vec4(v, id, min(linZ(d), 6000.0));
      }`);

    this.mAO = mk({ tDepth: null, uNear: 0.1, uFar: 100, uRes: new THREE.Vector2(), uP: new THREE.Vector2(), uAcak: 0 }, /* glsl */ `
      varying vec2 vUv; ${DEPTH} uniform vec2 uRes, uP; uniform float uAcak;
      vec3 pos(vec2 u){ float z = linZ(texture2D(tDepth, u).x); return vec3((u * 2.0 - 1.0) * uP * z, -z); }
      void main() {
        vec3 p = pos(vUv); float z = -p.z;
        if (z > 160.0) { gl_FragColor = vec4(1.0); return; }
        vec2 e = 1.0 / uRes;
        vec3 px = pos(vUv + vec2(e.x, 0.0)) - p, px2 = p - pos(vUv - vec2(e.x, 0.0)); if (abs(px2.z) < abs(px.z)) px = px2;
        vec3 py = pos(vUv + vec2(0.0, e.y)) - p, py2 = p - pos(vUv - vec2(0.0, e.y)); if (abs(py2.z) < abs(py.z)) py = py2;
        vec3 n = normalize(cross(px, py));
        float R = 0.46 + z * 0.016; float rs = R / z / uP.y * 0.5; rs = clamp(rs, 2.5 * e.y, 0.16);
        float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
        float o = 0.0;
        for (int i = 0; i < 10; i++) {
          float f = (float(i) + 0.5) / 10.0; float a = a0 + float(i) * 2.399963;
          vec2 u = vUv + vec2(cos(a) * uP.y / uP.x, sin(a)) * rs * pow(f, 1.15);
          vec3 v = pos(u) - p; float d2 = dot(v, v); float vn = dot(v, n) - 0.018 * z * 0.04 - 0.010;
          o += max(vn, 0.0) / (d2 + 0.018) * smoothstep(R * R * 1.5, 0.0, d2) * sqrt(d2 + 0.0004);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - o * 0.27, 0.0, 1.0)), 1.0);
      }`);
    this.mAOBlur = mk({ tA: null, tDepth: null, uNear: 0.1, uFar: 100, uArah: new THREE.Vector2() }, /* glsl */ `
      varying vec2 vUv; ${DEPTH} uniform sampler2D tA; uniform vec2 uArah;
      void main(){ float z = linZ(texture2D(tDepth, vUv).x), s = 0.0, w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 u = vUv + uArah * float(i); float zz = linZ(texture2D(tDepth, u).x);
          float k = exp(-float(i*i) * 0.16) * exp(-abs(zz - z) / (0.02 * z + 0.05)); s += texture2D(tA, u).x * k; w += k; }
        gl_FragColor = vec4(vec3(s / w), 1.0); }`);

    // Wet-Road Screen-Space Reflection (SSR) & Puddle Shimmer (setengah resolusi -> 4x lebih cepat & refleksi lebih halus!)
    this.mSSR = mk({
      tC: null, tDepth: null, tV: null, uInv: this.vpInv, uVP: this.vp, uCamPos: new THREE.Vector3(),
      uNear: 0.1, uFar: 100, uRes: new THREE.Vector2(), uBasah: 0, uHujan: 0, uWaktu: 0,
    }, /* glsl */ `
      varying vec2 vUv; ${DEPTH}
      uniform sampler2D tC, tV; uniform mat4 uInv, uVP; uniform vec3 uCamPos;
      uniform vec2 uRes; uniform float uBasah, uHujan, uWaktu;
      vec3 posW(vec2 u) {
        float d = texture2D(tDepth, u).x;
        vec4 w = uInv * vec4(u * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return w.xyz / w.w;
      }
      float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      vec2 riakSSR(vec2 p, float t){
        vec2 g = vec2(0.0);
        for (int cy = 0; cy <= 1; cy++) for (int cx = 0; cx <= 1; cx++) {
          vec2 cell = floor(p) + vec2(float(cx), float(cy));
          float h = h21(cell);
          vec2 ctr = cell + vec2(0.25 + 0.5 * h21(cell + 17.3), 0.25 + 0.5 * h21(cell + 43.1));
          vec2 d = p - ctr; float r = length(d) + 1e-4;
          float age = fract(t * (0.58 + 0.34 * h) + h * 7.13);
          float ph = (r - age * 0.56) * 32.0;
          float env = exp(-r * 6.0) * (1.0 - age) * smoothstep(0.0, 0.08, age) * smoothstep(0.45, 0.02, abs(r - age * 0.56));
          g += (d / r) * cos(ph) * env * 0.028;
        }
        return g;
      }
      void main() {
        float d = texture2D(tDepth, vUv).x;
        vec4 vel = texture2D(tV, vUv);
        if (d >= 0.9998 || vel.z > 0.5 || vel.w > 180.0) { gl_FragColor = vec4(0.0); return; }
        vec3 P = posW(vUv); vec2 e = 1.0 / uRes;
        vec3 px1 = posW(vUv + vec2(e.x, 0.0)) - P, px2 = P - posW(vUv - vec2(e.x, 0.0));
        vec3 py1 = posW(vUv + vec2(0.0, e.y)) - P, py2 = P - posW(vUv - vec2(0.0, e.y));
        vec3 px = dot(px2, px2) < dot(px1, px1) ? px2 : px1;
        vec3 py = dot(py2, py2) < dot(py1, py1) ? py2 : py1;
        vec3 N = normalize(cross(px, py));
        if (dot(N, uCamPos - P) < 0.0) N = -N;
        if (N.y < 0.80) { gl_FragColor = vec4(0.0); return; }

        // Genangan air kontras tinggi (cermin obsidian gaya Afterglow/A_VUepzxwGA) & riak tetesan hujan
        float nP = ns(P.xz * 0.09) * 0.60 + ns(P.xz * 0.28 + 4.3) * 0.40;
        float puddle = mix(smoothstep(0.24, 0.66, nP) * 0.86 + 0.14, 0.62 + 0.38 * smoothstep(0.16, 0.60, nP), uHujan);
        float rip = (ns(P.xz * 2.2 + vec2(uWaktu * 2.0, -uWaktu * 1.6)) - 0.5) * (0.010 + 0.020 * uHujan);
        float rip2 = sin(P.x * 13.0 + uWaktu * 14.0) * cos(P.z * 13.0 - uWaktu * 11.0) * 0.007 * uHujan;
        vec2 rr = (uHujan > 0.1 && puddle > 0.35) ? riakSSR(P.xz * 0.95, uWaktu) * uHujan * smoothstep(0.35, 0.72, puddle) : vec2(0.0);
        vec3 Nr = normalize(vec3(N.x + rip + rip2 + rr.x, N.y, N.z - rip + rip2 * 0.8 + rr.y));

        vec3 Vdir = normalize(P - uCamPos);
        vec3 R = reflect(Vdir, Nr);
        R.y = max(R.y, 0.008);

        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float t = 0.35 + jit * 0.25;
        vec3 reflCol = vec3(0.0);
        float hit = 0.0;
        vec2 lastUv = vUv; float lastOk = 0.0;
        for (int i = 0; i < 12; i++) {
          vec3 q = P + R * t;
          vec4 cr = uVP * vec4(q, 1.0);
          if (cr.w <= 0.12) break;
          vec2 uvR = cr.xy / cr.w * 0.5 + 0.5;
          if (uvR.x < 0.005 || uvR.x > 0.995 || uvR.y < 0.005 || uvR.y > 0.995) break;
          lastUv = uvR; lastOk = 1.0;
          float dS = textureLod(tDepth, uvR, 0.0).x;
          float zS = linZ(dS);
          float zR = cr.w;
          float tebal = max(2.2, t * 0.48);
          if (dS < 0.9997 && zR > zS + 0.03 && zR < zS + tebal) {
            vec3 qM = P + R * (t * 0.78);
            vec4 cM = uVP * vec4(qM, 1.0);
            vec2 uvM = cM.xy / cM.w * 0.5 + 0.5;
            vec2 uHit = (uvM.x > 0.01 && uvM.x < 0.99 && uvM.y > 0.01 && uvM.y < 0.99 && cM.w > linZ(textureLod(tDepth, uvM, 0.0).x)) ? uvM : uvR;
            vec3 s0 = clamp(textureLod(tC, uHit, 0.0).rgb, vec3(0.0), vec3(16.0));
            vec3 s1 = clamp(textureLod(tC, clamp(uHit + vec2(0.0, 3.4 * e.y), 0.002, 0.998), 0.0).rgb, vec3(0.0), vec3(16.0));
            vec3 s2 = clamp(textureLod(tC, clamp(uHit - vec2(0.0, 2.2 * e.y), 0.002, 0.998), 0.0).rgb, vec3(0.0), vec3(16.0));
            vec3 s3 = clamp(textureLod(tC, clamp(uHit + vec2(0.0, 6.0 * e.y), 0.002, 0.998), 0.0).rgb, vec3(0.0), vec3(16.0));
            reflCol = s0 * 0.42 + s1 * 0.28 + s2 * 0.16 + s3 * 0.14;
            float fade = smoothstep(0.0, 0.06, uHit.x) * smoothstep(1.0, 0.94, uHit.x) * smoothstep(0.0, 0.08, uHit.y) * smoothstep(1.0, 0.94, uHit.y);
            hit = fade;
            break;
          }
          t *= 1.56;
        }
        if (hit < 0.01 && lastOk > 0.5 && lastUv.y > vUv.y) {
          float fade = smoothstep(0.0, 0.07, lastUv.x) * smoothstep(1.0, 0.93, lastUv.x) * smoothstep(1.0, 0.90, lastUv.y);
          reflCol = textureLod(tC, lastUv, 0.0).rgb;
          hit = fade * 0.72;
        }
        float fres = 0.16 + 0.84 * pow(max(1.0 - max(dot(-Vdir, Nr), 0.0), 0.0001), 2.4);
        float kRefl = clamp(fres * uBasah * puddle * hit * 0.95 * smoothstep(190.0, 22.0, vel.w), 0.0, 0.90);
        gl_FragColor = vec4(clamp(reflCol, vec3(0.0), vec3(16.0)), kRefl);
      }`);

    // Lantai garasi datar, jadi dipantulkan dengan kamera cermin sungguhan (bukan tebakan layar). Makin jauh benda dari lantai, makin lembut pantulannya.
    this.cermin = { y: 0.04, cam: new THREE.PerspectiveCamera(), vp: new THREE.Matrix4(), inv: new THREE.Matrix4(), rt: null };
    this.mCermin = mk({
      tDepth: null, tV: null, tM: null, tMD: null, uNear: 0.1, uFar: 100, uInv: this.vpInv, uVPM: this.cermin.vp, uInvM: this.cermin.inv,
      uCamPos: new THREE.Vector3(), uY: this.cermin.y, uSkala: 1, uAsp: 1.7, uKuat: 0,
    }, /* glsl */ `
      varying vec2 vUv; ${DEPTH}
      uniform sampler2D tV, tM, tMD; uniform mat4 uInv, uVPM, uInvM; uniform vec3 uCamPos; uniform float uY, uSkala, uAsp, uKuat;
      void main() {
        float d = texture2D(tDepth, vUv).x; vec4 w = uInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 P = w.xyz / w.w;
        float lantai = d < 0.9998 && texture2D(tV, vUv).z < 0.5 ? smoothstep(uY + 0.02, uY + 0.006, P.y) : 0.0;
        if (lantai <= 0.0) { gl_FragColor = vec4(0.0); return; }
        vec3 V = P - uCamPos; float jauh = length(V); V /= jauh;
        vec4 c = uVPM * vec4(P.x, uY, P.z, 1.0); vec2 u = c.xy / c.w * 0.5 + 0.5;
        // jarak pantul rata-rata di sekitar titik menentukan lebar kabur, supaya tepi benda tidak bergerigi
        float s = 0.0; for (int i = 0; i < 5; i++) {
          vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? (i == 1 ? 1.0 : -1.0) : 0.0, i < 3 ? 0.0 : (i == 3 ? 1.0 : -1.0)) * 0.008; vec2 q = clamp(u + o, 0.002, 0.998);
          vec4 h = uInvM * vec4(q * 2.0 - 1.0, textureLod(tMD, q, 0.0).x * 2.0 - 1.0, 1.0); s += clamp(distance(h.xyz / h.w, P), 0.0, 12.0) * 0.2; }
        float r = 0.020 * s / (jauh + s) * uSkala + 0.0010, lod = max(0.0, log2(r * 0.55 * float(textureSize(tM, 0).y))); vec3 warna = vec3(0.0); float n = 0.0;
        for (int i = 0; i < 28; i++) { // cakram Vogel tetap: tanpa acak per piksel jadi tidak berbintik, mipmap mengisi sela antarsampel
          float k = sqrt((float(i) + 0.5) / 28.0), a = float(i) * 2.3999632, g = exp(-2.0 * k * k); vec2 q = u + vec2(cos(a) / uAsp, sin(a) * 1.5) * k * r;
          warna += min(textureLod(tM, clamp(q, 0.001, 0.999), lod).rgb, vec3(8.0)) * g; n += g; }
        float fres = 0.20 + 0.80 * pow(max(1.0 + V.y, 0.0001), 2.0);
        gl_FragColor = vec4(warna / n, clamp(fres * uKuat, 0.0, 0.66) * lantai);
      }`);

    this.mBlur = mk({ tC: null, tV: null, tAO: null, tSSR: null, uAO: 1, uSSR: 0, uRes: new THREE.Vector2(), uLangkah: 6 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC, tV, tAO, tSSR; uniform float uAO, uSSR, uLangkah; uniform vec2 uRes;
      vec3 warna(vec2 u, float z, float id){
        vec3 c = texture2D(tC, u).rgb;
        float a = mix(1.0, texture2D(tAO, u).x, uAO * smoothstep(160.0, 40.0, z));
        vec3 res = c * a;
        if (uSSR > 0.5 && id < 0.5) { vec4 sr = texture2D(tSSR, u); res = mix(res, sr.rgb, sr.a); }
        return min(res, vec3(60.0));
      }
      void main() {
        vec4 v = texture2D(tV, vUv); vec3 c = warna(vUv, v.w, v.z); float px = length(v.xy * uRes);
        if (px < 0.75) { gl_FragColor = vec4(c, 1.0); return; }
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        float w = 1.0; float n = clamp(ceil(px / 3.0), 3.0, uLangkah); vec3 batas = max(c * 4.0, vec3(8.0)); // kilau satu piksel tidak menjadi deret titik
        for (float i = 0.0; i < 12.0; i++) {
          if (i >= n) break;
          float t = (i + 0.5 + j * 0.9) / n - 0.5; vec2 u = vUv + v.xy * t; u = (floor(u * uRes) + 0.5) / uRes; // tepat di tengah piksel: kilau tepi mobil tidak bocor ke jalan
          if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) continue;
          vec4 q = texture2D(tV, u);
          // Jangan mencampur mobil dengan jalan di belakangnya, dan benda depan yang diam tidak ikut terseret.
          float k = abs(q.z - v.z) > 0.5 ? 0.0 : 1.0;
          k *= q.w < v.w * 0.72 ? clamp(length(q.xy) / (length(v.xy) + 1e-6), 0.0, 1.0) : 1.0;
          c += min(warna(u, q.w, q.z), batas) * k; w += k;
        }
        gl_FragColor = vec4(c / w, 1.0);
      }`);

    this.mTurun = mk({ tC: null, e: new THREE.Vector2(), uAwal: 0 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC; uniform vec2 e; uniform float uAwal;
      vec3 s(float x, float y){ vec3 c = texture2D(tC, vUv + vec2(x, y) * e).rgb; if (uAwal > 0.5) { c /= 1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.12; } return c; }
      void main(){ vec3 a = s(0.,0.) * .125; a += (s(-2.,2.)+s(2.,2.)+s(-2.,-2.)+s(2.,-2.)) * .03125;
        a += (s(0.,2.)+s(0.,-2.)+s(2.,0.)+s(-2.,0.)) * .0625; a += (s(-1.,1.)+s(1.,1.)+s(-1.,-1.)+s(1.,-1.)) * .125; gl_FragColor = vec4(max(a, 0.0), 1.0); }`);
    this.mNaik = mk({ tC: null, tD: null, e: new THREE.Vector2(), uB: 0.6 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 e; uniform float uB;
      vec3 s(float x, float y){ return texture2D(tC, vUv + vec2(x, y) * e).rgb; }
      void main(){ vec3 a = s(0.,0.) * 4.; a += (s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.)) * 2.; a += s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
        gl_FragColor = vec4(mix(texture2D(tD, vUv).rgb, a / 16., uB), 1.0); }`);

    // Penghalus tepi (FXAA) sekaligus pembesar ke ukuran layar dan penajam ringan: jauh lebih murah daripada MSAA pada GPU terpadu
    this.mTepi = mk({ tC: null, e: new THREE.Vector2(), uTajam: 0.35 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC; uniform vec2 e; uniform float uTajam;
      float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main(){
        vec4 m4 = texture2D(tC, vUv); float jauhnya = mix(1.0, 8.0, m4.a); vec3 m = m4.rgb, nw = texture2D(tC, vUv + vec2(-0.75, -0.75) * e).rgb, ne = texture2D(tC, vUv + vec2(0.75, -0.75) * e).rgb, sw = texture2D(tC, vUv + vec2(-0.75, 0.75) * e).rgb, se = texture2D(tC, vUv + vec2(0.75, 0.75) * e).rgb;
        float a = L(nw), b = L(ne), c = L(sw), d = L(se), q = L(m), lo = min(q, min(min(a, b), min(c, d))), hi = max(q, max(max(a, b), max(c, d)));
        vec3 rata = (nw + ne + sw + se) * 0.25, tajam = clamp(m + (m - rata) * uTajam, min(m, min(min(nw, ne), min(sw, se))), max(m, max(max(nw, ne), max(sw, se))));
        if (hi - lo < max(0.035, hi * 0.11)) { gl_FragColor = vec4(tajam, 1.0); return; }
        vec2 r = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = max((a + b + c + d) * 0.03125, 0.0078125); r = clamp(r / (min(abs(r.x), abs(r.y)) + k), -jauhnya, jauhnya) * e;
        vec3 A = 0.5 * (texture2D(tC, vUv - r * 0.166667).rgb + texture2D(tC, vUv + r * 0.166667).rgb), B = A * 0.5 + 0.25 * (texture2D(tC, vUv - r * 0.5).rgb + texture2D(tC, vUv + r * 0.5).rgb); float l = L(B);
        gl_FragColor = vec4(l < lo || l > hi ? A : B, 1.0);
      }`);
    // Berkas cahaya matahari: langit di sekitar matahari dirambatkan ke luar, terpotong oleh gedung, truk, dan tiang (seperempat resolusi)
    this.mBerkas = mk({ tV: null, uPos: new THREE.Vector2(), uAsp: 1.7 }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tV; uniform vec2 uPos; uniform float uAsp;
      void main(){
        vec2 d = uPos - vUv; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); j = 0.25 + j * 0.5; float s = 0.0, w = 0.0;
        float p = length(d * vec2(uAsp, 1.0)); d *= min(1.0, 0.62 / max(p, 1e-3));
        for (int i = 0; i < 16; i++) { float t = (float(i) + j) / 16.0; vec2 u = vUv + d * t; float k = 1.0 - t * 0.45; w += k;
          if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) continue; vec2 q = (u - uPos) * vec2(uAsp, 1.0); s += k * step(3500.0, texture2D(tV, u).w) * exp(-dot(q, q) * 9.0); }
        gl_FragColor = vec4(vec3(s / w * exp(-p * 1.5)), 1.0);
      }`);
    this.mAkhir = mk({
      tBerkas: null, uBerkas: new THREE.Vector3(), uPanas: 0, uHorizon: 0.5, tC: null, tBloom: null, tV: null, uBloom: 0.06, uKurva: 0, uExp: 1, uBayang: new THREE.Vector3(1, 1, 1), uTerang: new THREE.Vector3(1, 1, 1), uKontras: 1, uSat: 1, uWaktu: 0, uLaju: 0, uKejut: 0, uAsp: 1.7, uGelapkan: 0, uDof: 0, uFokus: 6.5, uRes: new THREE.Vector2(1280, 720),
    }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC, tBloom, tV, tBerkas; uniform vec3 uBerkas; uniform float uPanas, uHorizon; uniform float uKurva, uBloom, uExp, uKontras, uSat, uWaktu, uLaju, uKejut, uAsp, uGelapkan, uDof, uFokus; uniform vec3 uBayang, uTerang; uniform vec2 uRes;
      #define toneMappingExposure uExp
      vec3 agxKurva(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
      vec3 agx(vec3 c) {
        const mat3 A = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
        const mat3 B = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
        const mat3 S2R = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956), R2S = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
        c = A * (S2R * c); c = clamp((log2(max(c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0); c = agxKurva(c);
        // Tampilan "punchy" ringan agar warna mobil tidak pudar
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = pow(max(c, 0.0), vec3(uKontras)) ; c = l + uSat * (c - l);
        c = B * c; c = pow(max(c, 0.0), vec3(2.2)); return clamp(R2S * c, 0.0, 1.0);
      }
      // Kurva nada Uchimura (dipakai Gran Turismo): tengah lurus, bayangan pekat, sorotan melandai. Warna tidak pudar seperti AgX.
      vec3 kurvaGT(vec3 x) {
        const float m = 0.22, l = 0.4, k = 1.33; const float l0 = (1.0 - m) * l, S1 = m + l0, C2 = 1.0 / (1.0 - S1);
        float mx = max(x.r, max(x.g, x.b)); x = mix(x, vec3(mx), smoothstep(1.2, 14.0, mx) * 0.55); // cahaya sangat kuat memutih, bukan jadi warna mentah
        vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(vec3(S1), x), w1 = 1.0 - w0 - w2;
        vec3 y = m * pow(max(x, 0.0) / m, vec3(k)) * w0 + x * w1 + (1.0 - (1.0 - S1) * exp(-C2 * (x - S1))) * w2;
        float g = dot(y, vec3(0.2126, 0.7152, 0.0722)); y = max(mix(vec3(g), y, uSat), 0.0);
        return clamp(mix(y, y * y * (3.0 - 2.0 * y), clamp(uKontras - 1.0, 0.0, 1.0)), 0.0, 1.0);
      }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uWaktu) * 43758.5453); }
      void main() {
        vec2 q = vUv - 0.5; float r2 = dot(q * vec2(uAsp / 1.6, 1.0), q * vec2(uAsp / 1.6, 1.0));
        float ca = (0.0003 + 0.0008 * uLaju + 0.004 * uKejut) * smoothstep(0.02, 0.45, r2);
        vec2 U = vUv;
        if (uPanas > 0.01) { // udara panas di atas aspal yang jauh: gambar bergelombang tipis di sekitar cakrawala
          float dekat = smoothstep(0.075, 0.0, abs(vUv.y - uHorizon + 0.022));
          if (dekat > 0.0) { float z = texture2D(tV, vUv).w; float a = dekat * smoothstep(70.0, 320.0, z) * uPanas; float g = uWaktu * 6.2831853;
            vec2 o = vec2(sin(vUv.y * 610.0 + g * 1.0) + sin(vUv.y * 1130.0 - g * 2.0 + vUv.x * 40.0), 0.45 * sin(vUv.x * 260.0 + vUv.y * 500.0 + g * 1.0)) * a * 0.00075;
            if (texture2D(tV, vUv + o).w > 60.0) U += o; }
        }
        vec3 c; c.g = texture2D(tC, U).g; c.r = texture2D(tC, U - q * ca * 2.0).r; c.b = texture2D(tC, U + q * ca * 2.0).b;
        // Cinematic Depth of Field (DoF): latar belakang showroom bokeh halus, mobil pemain tetap tajam sempurna
        if (uDof > 0.01) {
          vec4 vc = texture2D(tV, vUv);
          float z = vc.w;
          float coc = (vc.z > 0.5 && vc.z < 1.5) ? 0.0 : clamp((z - uFokus) / max(uFokus * 2.2, 12.0), 0.0, 1.0) * uDof;
          if (coc > 0.04) {
            vec2 px = (coc * 3.4) / uRes;
            vec3 acc = c; float wt = 1.0;
            for (int i = 0; i < 6; i++) {
              float a = float(i) * 1.0471975 + 0.45;
              vec2 du = vUv + vec2(cos(a), sin(a)) * px;
              vec4 vq = texture2D(tV, du);
              float ok = (vq.z > 0.5 && vq.z < 1.5) ? 0.0 : 1.0;
              acc += texture2D(tC, du).rgb * ok; wt += ok;
            }
            c = acc / wt;
          }
        }
        c = mix(c, texture2D(tBloom, vUv).rgb, uBloom);
        if (uBerkas.x > 0.0) { vec2 e4 = 3.0 / uRes; float bk = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7853982; bk += texture2D(tBerkas, vUv + vec2(cos(a), sin(a)) * e4 * (mod(float(i), 2.0) < 0.5 ? 1.0 : 2.4)).x; } c += uBerkas * bk * 0.125 * mix(0.05, 1.0, smoothstep(8.0, 170.0, texture2D(tV, vUv).w)) * (texture2D(tV, vUv).w > 3500.0 ? 0.45 : 1.0); }
        c *= 1.0 - smoothstep(0.10, 0.75, r2) * (0.42 + 0.14 * uLaju);
        c = uKurva > 0.5 ? kurvaGT(c * uExp) : agx(c * uExp);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(uBayang, uTerang, smoothstep(0.0, 0.7, l));
        c *= 1.0 - uGelapkan;
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (hs(gl_FragCoord.xy) - 0.5) * 0.017;
        gl_FragColor = vec4(c, texture2D(tV, vUv).w < 1.05 ? 0.0 : 1.0); // alfa 0 = setir dan speedometer di depan mata: tulisannya tidak boleh dihaluskan lebar
      }`);
  }

  _buatRT(msaa) {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose();
    const dt = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa, depthTexture: dt });
    this.w = 0;
  }

  setKualitas(k) {
    if (k.msaa !== undefined && k.msaa !== this.kualitas.msaa) this._buatRT(k.msaa);
    this.kualitas = { ...this.kualitas, ...k };
  }

  setExposureMult(m) {
    this.expMult = Number.isFinite(m) ? m : 1.0;
    this.mAkhir.uniforms.uExp.value = (this._baseExp || 1.0) * this.expMult;
  }

  setWetWeather(basah, hujan) {
    if (basah !== null && basah !== undefined) this.basah = basah;
    if (hujan !== null && hujan !== undefined) this.hujan = hujan;
  }

  setSuasana(t, basahOverride = null, hujanOverride = null) {
    const u = this.mAkhir.uniforms;
    this._baseExp = t.exposure; this._kurva = t.kurva || 0;
    u.uBloom.value = t.bloom;
    u.uBayang.value.copy(t.grade.bayang); u.uTerang.value.copy(t.grade.terang); u.uKontras.value = t.grade.kontras; u.uSat.value = t.grade.saturasi;
    this.basah = basahOverride !== null ? basahOverride : (t.basah || 0);
    this.hujan = hujanOverride !== null ? hujanOverride : (t.hujan || 0);
    this.surya = t.isNight ? null : { arah: t.sunDir, warna: t.id === 'sunset' ? new THREE.Vector3(0.62, 0.25, 0.10) : new THREE.Vector3(0.24, 0.22, 0.18) }; this.panas = t.isNight ? 0 : t.id === 'sunset' ? 0.8 : 1;
    this.adaLama = false; for (const b of this.benda) b.baru = true;
  }

  potongKamera() { this.adaLama = false; for (const b of this.benda) b.baru = true; }

  /** daftar: [{ matriks: Matrix4 dunia, kotak: [setengahLebar, tinggi, setengahPanjang], kunci }] ; indeks 0 = mobil pemain */
  setBenda(daftar) {
    const n = Math.min(N_BENDA, daftar.length);
    for (let i = 0; i < N_BENDA; i++) {
      const b = this.benda[i];
      if (i >= n) { b.kunci = null; b.baru = true; continue; }
      const d = daftar[i];
      if (b.kunci !== d.kunci) { b.baru = true; b.kunci = d.kunci; }
      b.kini = d.matriks; b.inv.copy(d.matriks).invert(); b.kotak.set(d.kotak[0], d.kotak[1], d.kotak[2], 0);
      if (b.baru) { b.lama.copy(d.matriks); b.baru = false; }
      b.maju.copy(b.lama);
    }
    this.mVel.uniforms.uJml.value = n;
  }

  _ukuran() {
    const v = new THREE.Vector2(); this.renderer.getDrawingBufferSize(v);
    const w = Math.max(2, Math.round(v.x * this.skala)), h = Math.max(2, Math.round(v.y * this.skala));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.rt.setSize(w, h); this.rtV.setSize(w, h); this.rtB.setSize(w, h); this.rtL.setSize(w, h);
    const w2 = w >> 1, h2 = h >> 1; this.rtAO.setSize(w2, h2); this.rtAO2.setSize(w2, h2); this.rtSSR.setSize(w2, h2); this.rtS.setSize(w >> 2, h >> 2);
    let a = w2, b = h2; this.mip.forEach((m, i) => { m.setSize(Math.max(2, a), Math.max(2, b)); if (i < 5) this.naik[i].setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; });
  }

  _pas(mat, tujuan) { this.layar.material = mat; this.renderer.setRenderTarget(tujuan); this.renderer.render(this.sc, this.cam); }

  /** Memotret ruang garasi dari bawah lantai, lalu menulis warna dan kuat pantulnya ke rtSSR. */
  _cerminLantai(scene, camera) {
    const R = this.renderer, c = this.cermin, w = this.w >> 1, h = this.h >> 1, k = c.cam;
    c.rt ||= new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    if (c.rt.width !== w || c.rt.height !== h) c.rt.setSize(w, h);
    // kamera dicerminkan terhadap bidang y = c.y; arah atasnya dibalik supaya urutan segitiga tetap benar
    const e = camera.matrixWorld.elements, mata = _v1.setFromMatrixPosition(camera.matrixWorld), y = 2 * c.y - mata.y;
    k.position.set(mata.x, y, mata.z); k.up.set(e[4], -e[5], e[6]); k.lookAt(mata.x - e[8], y + e[9], mata.z - e[10]);
    k.near = camera.near; k.far = camera.far; k.updateMatrixWorld(); k.projectionMatrix.copy(camera.projectionMatrix);
    // bidang dekat dimiringkan tepat ke lantai: benda di bawah lantai tidak ikut terpotret
    _bidang.set(_v2.set(0, 1, 0), -c.y - 0.002).applyMatrix4(k.matrixWorldInverse); const p = k.projectionMatrix.elements, n = _bidang.normal;
    _q4.set((Math.sign(n.x) + p[8]) / p[0], (Math.sign(n.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    _k4.set(n.x, n.y, n.z, _bidang.constant); _k4.multiplyScalar(2 / _k4.dot(_q4)); p[2] = _k4.x; p[6] = _k4.y; p[10] = _k4.z + 1; p[14] = _k4.w;
    k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); c.vp.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); c.inv.copy(c.vp).invert();
    R.setRenderTarget(c.rt); R.clear(); R.render(scene, k);
    const s = this.mCermin.uniforms; s.tDepth.value = this.rt.depthTexture; s.tV.value = this.rtV.texture; s.tM.value = c.rt.texture; s.tMD.value = c.rt.depthTexture;
    s.uCamPos.value.copy(mata); s.uNear.value = camera.near; s.uFar.value = camera.far; s.uAsp.value = w / h; s.uSkala.value = camera.projectionMatrix.elements[5]; s.uKuat.value = this.basah * 0.62;
    this._pas(this.mCermin, this.rtSSR);
  }

  render(scene, camera, dt) {
    const R = this.renderer; this._ukuran();
    const { w, h } = this; this.waktu = (this.waktu + dt) % 10;
    R.setRenderTarget(this.rt); R.clear(); R.render(scene, camera);
    const bayangLama = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;

    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.vpInv.copy(this.vp).invert();
    if (!this.adaLama) { this.vpLama.copy(this.vp); this.adaLama = true; }

    const v = this.mVel.uniforms; v.tDepth.value = this.rt.depthTexture; v.uNear.value = camera.near; v.uFar.value = camera.far; v.uRes.value.set(w, h);
    // Motion blur sinematik ala Soundergames & Holcdenis: jalan & lalu lintas melesat, mobil pemain tetap 100% tajam!
    v.uKuat.value = this.kualitas.blur * 0.82 * Math.min(2, (1 / 60) / Math.max(dt, 1e-4));
    this._pas(this.mVel, this.rtV);

    const pakaiAO = this.kualitas.ao;
    if (pakaiAO) {
      const a = this.mAO.uniforms; a.tDepth.value = this.rt.depthTexture; a.uNear.value = camera.near; a.uFar.value = camera.far; a.uRes.value.set(w >> 1, h >> 1);
      const t = Math.tan(camera.fov * Math.PI / 360); a.uP.value.set(t * camera.aspect, t); this._pas(this.mAO, this.rtAO);
      const b = this.mAOBlur.uniforms; b.tDepth.value = this.rt.depthTexture; b.uNear.value = camera.near; b.uFar.value = camera.far;
      b.tA.value = this.rtAO.texture; b.uArah.value.set(2 / w, 0); this._pas(this.mAOBlur, this.rtAO2);
      b.tA.value = this.rtAO2.texture; b.uArah.value.set(0, 2 / h); this._pas(this.mAOBlur, this.rtAO);
    }
    // Garasi punya cahaya sendiri: pajanannya tetap, tidak ikut jam dan cuaca di luar
    { const g = this.garasiMode > 0.5, u = this.mAkhir.uniforms; u.uKurva.value = g ? 0 : this._kurva; u.uExp.value = (g ? 1.25 : this._baseExp) * (this.expMult || 1); }
    const garasi = this.garasiMode > 0.5, pakaiSSR = this.basah > 0.20 && this.kualitas.ssr !== false && (pakaiAO || garasi);
    if (pakaiSSR && garasi) this._cerminLantai(scene, camera);
    else if (pakaiSSR) {
      const s = this.mSSR.uniforms;
      s.tC.value = this.rt.texture; s.tDepth.value = this.rt.depthTexture; s.tV.value = this.rtV.texture;
      s.uCamPos.value.copy(camera.position); s.uNear.value = camera.near; s.uFar.value = camera.far;
      s.uRes.value.set(w >> 1, h >> 1); s.uBasah.value = this.basah; s.uHujan.value = this.hujan; s.uWaktu.value = this.waktu;
      this._pas(this.mSSR, this.rtSSR);
    }

    const m = this.mBlur.uniforms; m.tC.value = this.rt.texture; m.tV.value = this.rtV.texture; m.tAO.value = this.rtAO.texture; m.tSSR.value = this.rtSSR.texture; m.uAO.value = pakaiAO ? 0.92 : 0; m.uSSR.value = pakaiSSR ? 1 : 0; m.uRes.value.set(w, h); m.uLangkah.value = this.kualitas.msaa > 2 ? 12 : 9;
    this._pas(this.mBlur, this.rtB);

    let src = this.rtB; const t = this.mTurun.uniforms;
    this.mip.forEach((q, i) => { t.tC.value = src.texture; t.e.value.set(1 / src.width, 1 / src.height); t.uAwal.value = i === 0 ? 1 : 0; this._pas(this.mTurun, q); src = q; });
    const nn = this.mNaik.uniforms; let atas = this.mip[5];
    for (let i = 4; i >= 0; i--) { nn.tC.value = atas.texture; nn.tD.value = this.mip[i].texture; nn.e.value.set(1 / atas.width, 1 / atas.height); nn.uB.value = 0.62; this._pas(this.mNaik, this.naik[i]); atas = this.naik[i]; }

    const f = this.mAkhir.uniforms; f.tC.value = this.rtB.texture; f.tBloom.value = atas.texture; f.tV.value = this.rtV.texture; f.uWaktu.value = this.waktu; f.uLaju.value = this.laju; f.uKejut.value = this.kejut; f.uAsp.value = w / h; f.uDof.value = this.kualitas.ao ? this.dof : 0; f.uFokus.value = this.fokus; f.uRes.value.set(w, h);
    f.uPanas.value = pakaiAO ? this.panas || 0 : 0; { const p = this._s4.set(-camera.matrixWorld.elements[8], 0, -camera.matrixWorld.elements[10], 0).normalize().applyMatrix4(this.vp); f.uHorizon.value = p.w > 0 ? p.y / p.w * 0.5 + 0.5 : -9; }
    let kuat = 0; if (this.surya && pakaiAO) { const p = this._s4.set(this.surya.arah.x, this.surya.arah.y, this.surya.arah.z, 0).applyMatrix4(this.vp); if (p.w > 0) { const x = p.x / p.w, y = p.y / p.w; kuat = Math.max(0, 1 - Math.max(0, Math.max(Math.abs(x), Math.abs(y)) - 0.85) / 0.5); if (kuat > 0) { const b = this.mBerkas.uniforms; b.tV.value = this.rtV.texture; b.uPos.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5); b.uAsp.value = w / h; this._pas(this.mBerkas, this.rtS); } } }
    f.tBerkas.value = this.rtS.texture; if (kuat > 0) f.uBerkas.value.copy(this.surya.warna).multiplyScalar(kuat); else f.uBerkas.value.set(0, 0, 0);
    this._pas(this.mAkhir, this.rtL); this.mTepi.uniforms.tC.value = this.rtL.texture; this.mTepi.uniforms.e.value.set(1 / w, 1 / h); this._pas(this.mTepi, null);

    R.shadowMap.autoUpdate = bayangLama;
    this.vpLama.copy(this.vp);
    for (const b of this.benda) if (b.kunci != null && b.kini) b.lama.copy(b.kini);
  }

  dispose() { [this.rt, this.rtS, this.rtL, this.rtV, this.rtSSR, this.rtAO, this.rtAO2, this.rtB, ...(this.cermin.rt ? [this.cermin.rt] : []), ...this.mip, ...this.naik].forEach((r) => r.dispose()); }
}
