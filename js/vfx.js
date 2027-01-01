import * as THREE from 'three';
import { LANGIT, LAMPU, N_LAMPU, GLSL_LANGIT } from './cahaya.js';

/**
 * VFX Volumetrik AAA:
 * 1) Asap drift turbulen 3-oktaf (curl vortex + pancaran merah lampu rem + backlit sun rim-scatter).
 * 2) Semburan kabut air rooster-tail di belakang ban saat aspal basah / hujan.
 * 3) Tirai hujan 3D real-time instanced mengelilingi kamera & diterangi lampu depan + PJU.
 * 4) Letupan api knalpot & percikan gesekan pembatas, plus pita jejak ban menerus.
 */
const N = 960, NJ = 1600, NR = 680, _v = new THREE.Vector3();
const ASAP = 0, API = 1;

export class RacingVFX {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.group = new THREE.Group(); scene.add(this.group); const t = track.time;
    this.p = Array.from({ length: N }, () => ({ umur: 1, hidup: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, op: 0, jenis: 0, grav: 0, seret: 0, r: 1, g: 1, bl: 1, benih: Math.random(), pusar: 0 })); this.k = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aPos = at('aPos', 4); this.aWarna = at('aWarna', 4); this.aGerak = at('aGerak', 4); g.instanceCount = 0; this.g = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: {
        uLangit: { value: LANGIT }, uLampu: { value: LAMPU },
        uSurya: { value: new THREE.Vector3(t.sunColor.r, t.sunColor.g, t.sunColor.b).multiplyScalar(t.sunIntensity) },
        uRemPos: { value: new THREE.Vector3(0, -999, 0) }, uRemKuat: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPos, aWarna, aGerak; varying vec2 vU; varying vec4 vC; varying vec3 vW; varying vec2 vJ;
        void main() {
          vec4 m = viewMatrix * vec4(aPos.xyz, 1.0); vec2 q = position.xy; vU = q; vC = aWarna; vJ = vec2(aGerak.w, fract(aGerak.w * 0.5) * 2.0); vW = aPos.xyz;
          vec3 g = (viewMatrix * vec4(aGerak.xyz, 0.0)).xyz; float l = length(g.xy);
          if (l > 0.001) { vec2 d = g.xy / l; q = vec2(q.x * d.y + q.y * d.x, -q.x * d.x + q.y * d.y); q = q * aPos.w + d * position.y * l; }
          else { float a = aPos.w * 0.42 + aGerak.w * 11.0; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * aPos.w; }
          m.xy += q; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU, vJ; varying vec4 vC; varying vec3 vW;
        uniform vec3 uSurya, uRemPos; uniform float uRemKuat; uniform vec4 uLampu[${N_LAMPU}]; ${GLSL_LANGIT}
        float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main() {
          float r = dot(vU, vU); if (r > 1.0) discard; vec3 k = vW - cameraPosition; float d = length(k);
          if (vJ.x >= 1.0) { gl_FragColor = vec4(vC.rgb * vC.a * pow(1.0 - r, 2.0), 0.0); return; }
          // 3-oktaf billowing FBM untuk tekstur asap volumetrik ala Oversteer
          float n = n2(vU * 1.9 + vJ.x * 37.0) * 0.54 + n2(vU * 4.2 - vJ.x * 21.0) * 0.30 + n2(vU * 8.5 + vJ.x * 53.0) * 0.16;
          float a = vC.a * smoothstep(1.0, 0.06, r + (n - 0.5) * 0.92) * smoothstep(2.4, 7.2, d);
          float rim = pow(max(dot(k / max(d, 1e-3), uLangit[4]), 0.0), 3.2);
          float topShade = 0.68 + 0.32 * clamp(vU.y * 0.6 + 0.5 + (n - 0.5) * 0.35, 0.0, 1.0);
          vec3 cah = langitDasar(vec3(0.0, 1.0, 0.0)) * 1.12 + langitDasar(vec3(uLangit[4].x, 0.15, uLangit[4].z)) * 0.45
                   + uSurya * (0.20 + 0.24 * rim) * topShade;
          for (int i = 0; i < ${N_LAMPU}; i++) { vec3 q = uLampu[i].xyz - vW; cah += vec3(1.0, 0.72, 0.42) * uLampu[i].w * 0.12 / (dot(q, q) + 7.0); }
          // Pendaran merah lampu rem mobil menembus asap drift & kabut air belakang
          if (uRemKuat > 0.02) {
            vec3 qr = uRemPos - vW;
            cah += vec3(1.1, 0.07, 0.04) * uRemKuat / (dot(qr, qr) * 0.28 + 1.1);
          }
          { float senja = 1.0 - clamp(uLangit[7].y, 0.0, 1.0); float l = dot(cah, vec3(0.2126, 0.7152, 0.0722)); cah = mix(cah, vec3(1.05, 1.00, 0.94) * l, senja * 0.90); } // asap memantulkan warna rata-rata langit, bukan merah mudanya saja
          vec3 c = vC.rgb * cah; float kab = 1.0 - exp(-d * uLangit[7].x); c = mix(c, kabutLangit(k / max(d, 1e-3)), kab);
          gl_FragColor = vec4(c * a, a);
        }`,
    });
    const me = new THREE.Mesh(g, this.mat); me.frustumCulled = false; me.renderOrder = 6; this.group.add(me);

    // Pita jejak ban
    const jg = new THREE.BufferGeometry(); this.jPos = new THREE.BufferAttribute(new Float32Array(NJ * 12), 3); this.jA = new THREE.BufferAttribute(new Float32Array(NJ * 8), 2); for (const a of [this.jPos, this.jA]) a.setUsage(THREE.DynamicDrawUsage);
    jg.setAttribute('position', this.jPos); jg.setAttribute('aJ', this.jA); const ix = new Uint16Array(NJ * 6); for (let i = 0; i < NJ; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); jg.setIndex(new THREE.BufferAttribute(ix, 1));
    const jm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute vec2 aJ; varying vec2 vJ; varying float vD; void main(){ vJ = aJ; vec4 m = viewMatrix * vec4(position, 1.0); vD = length(m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vJ; varying float vD; void main(){ float t = 1.0 - pow(abs(vJ.x), 5.0); float alur = 0.82 + 0.18 * cos(vJ.x * 14.0); gl_FragColor = vec4(vec3(0.006), vJ.y * t * alur * exp(-vD * 0.006)); }' });
    this.jejak = new THREE.Mesh(jg, jm); this.jejak.frustumCulled = false; this.jejak.renderOrder = 1; this.group.add(this.jejak); this.jk = 0; this.ujung = new Map();

    // Tirai hujan 3D instanced (selalu dibuat sekali agar pergantian cuaca 0 ms tanpa rebuild!)
    this.hujanMesh = null;
    {
      const rg = new THREE.InstancedBufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.011, -0.45, 0, 0.011, -0.45, 0, 0.011, 0.45, 0, -0.011, 0.45, 0]), 3));
      rg.setIndex([0, 1, 2, 0, 2, 3]);
      const ofs = new Float32Array(NR * 4);
      for (let i = 0; i < NR; i++) {
        ofs[i * 4] = (Math.random() - 0.5) * 34;
        ofs[i * 4 + 1] = Math.random() * 16;
        ofs[i * 4 + 2] = (Math.random() - 0.5) * 34;
        ofs[i * 4 + 3] = 0.65 + Math.random() * 0.7;
      }
      rg.setAttribute('aTetes', new THREE.InstancedBufferAttribute(ofs, 4));
      rg.instanceCount = NR;
      this.matHujan = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() },
          uWaktu: { value: 0 }, uKuat: { value: t.hujan || 0 }, uLampu: { value: LAMPU },
        },
        vertexShader: /* glsl */ `
          attribute vec4 aTetes; uniform vec3 uCam, uVel; uniform float uWaktu;
          varying vec2 vUv; varying float vCah;
          void main() {
            vUv = vec2(position.x > 0.0 ? 1.0 : 0.0, position.y > 0.0 ? 1.0 : 0.0);
            vec3 rel = aTetes.xyz;
            rel.y = mod(rel.y - uWaktu * (22.0 + aTetes.w * 8.0), 16.0) - 2.0;
            vec3 p = uCam + vec3(mod(rel.x - uCam.x + 17.0, 34.0) - 17.0, rel.y, mod(rel.z - uCam.z + 17.0, 34.0) - 17.0);
            vec3 jat = normalize(vec3(-uVel.x * 0.16, -24.0, -uVel.z * 0.16));
            vec3 keCam = normalize(uCam - p);
            vec3 side = normalize(cross(jat, keCam));
            float pjg = 0.65 + min(1.3, length(uVel) * 0.018);
            vec3 wPos = p + side * position.x * 1.15 + jat * position.y * pjg;
            float dist = length(p - uCam);
            vCah = smoothstep(2.0, 6.5, dist) * smoothstep(22.0, 6.0, dist) * aTetes.w;
            gl_Position = projectionMatrix * viewMatrix * vec4(wPos, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying float vCah; uniform float uKuat;
          void main() {
            float a = sin(vUv.y * 3.14159) * (1.0 - abs(vUv.x * 2.0 - 1.0));
            gl_FragColor = vec4(vec3(0.76, 0.88, 1.0) * (0.58 * uKuat * vCah * a), a * 0.36);
          }`,
      });
      this.hujanMesh = new THREE.Mesh(rg, this.matHujan);
      this.hujanMesh.frustumCulled = false;
      this.hujanMesh.renderOrder = 7;
      this.hujanMesh.visible = (t.hujan || 0) > 0.03;
      this.group.add(this.hujanMesh);
    }
    this._t = 0;
  }

  setWeather(hujan) {
    if (!this.hujanMesh) return;
    const h = Math.max(0, Math.min(1.2, hujan || 0));
    this.matHujan.uniforms.uKuat.value = h;
    this.hujanMesh.visible = h > 0.03;
  }

  tambah(jenis, x, y, z, vx, vy, vz, hidup, a, b, op, r, g, bl, grav = 0, seret = 1.5, pusar = 0) {
    const q = this.p[this.k]; this.k = (this.k + 1) % N;
    Object.assign(q, { jenis, x, y, z, vx, vy, vz, umur: 0, hidup, a, b, op, r, g, bl, grav, seret, benih: Math.random() * 0.98, pusar });
  }

  _pita(kunci, x, y, z, nx, nz, lebar, kuat) {
    let u = this.ujung.get(kunci); if (!u) this.ujung.set(kunci, (u = { ada: false }));
    if (kuat < 0.03) { u.ada = false; return; }
    if (u.ada) { const dx = x - u.x, dz = z - u.z, d2 = dx * dx + dz * dz; if (d2 < 0.16) return; if (d2 < 30) {
      const i = this.jk; this.jk = (i + 1) % NJ; const P = this.jPos.array, A = this.jA.array, h = lebar / 2; P.set([u.x - u.nx * h, u.y, u.z - u.nz * h, u.x + u.nx * h, u.y, u.z + u.nz * h, x - nx * h, y, z - nz * h, x + nx * h, y, z + nz * h], i * 12); A.set([-1, u.k, 1, u.k, -1, kuat, 1, kuat], i * 8);
      this.jPos.addUpdateRange(i * 12, 12); this.jA.addUpdateRange(i * 8, 8); this.jPos.needsUpdate = this.jA.needsUpdate = true; } }
    Object.assign(u, { ada: true, x, y, z, nx, nz, k: kuat });
  }

  emitForCar(s, mobil, dt, idx) {
    const c = Math.cos(s.yaw), q = Math.sin(s.yaw), v = Math.abs(s.speed), A = Math.random, basah = this.track.basah, bahu = s.surface !== 'ASPAL';
    const dunia = (lx, lz) => { _v.set(s.pos.x + c * lx + q * lz, 0, s.pos.z - q * lx + c * lz); const o = {}; const lat = s.lateral + (_v.x - s.pos.x) * s.pr.rx + (_v.z - s.pos.z) * s.pr.rz, maju = (_v.x - s.pos.x) * s.pr.tx + (_v.z - s.pos.z) * s.pr.tz; o.x = _v.x; o.z = _v.z; o.y = s.pos.y + maju * s.pr.tanjak - (lat - s.lateral) * s.pr.bank; return o; };
    for (const r of mobil.roda) {
      const slip = r.depan ? s.slipF : s.slipR, gerak = v > 3 || Math.abs((r.depan ? s.wF : s.wR) * 0.35 - s.speed) > 3, k = gerak ? Math.max(0, Math.min(1, (slip - 1.06) / 1.25)) : 0, p = dunia(r.p.x, r.p.z);
      this._pita(idx + r.kode, p.x, p.y + 0.016, p.z, c, -q, r.depan ? 0.27 : 0.31, k * (basah > 0.5 ? 0.24 : 0.68));
      // Asap drift putih terang tebal & berpusar ala Oversteer (ketat di tapak ban, billowing dramatis!)
      if (k > 0.08 && basah < 0.55) {
        const rate = k * dt * (r.depan ? 85 : 165);
        const cnt = Math.min(4, Math.floor(rate) + (A() < (rate % 1) ? 1 : 0));
        for (let m = 0; m < cnt; m++) {
          const w = 0.92 + A() * 0.08;
          this.tambah(ASAP, p.x + (A() - 0.5) * 0.32, p.y + 0.15, p.z + (A() - 0.5) * 0.32,
            s.vel.x * 0.20 + (A() - 0.5) * 2.6, 0.45 + A() * 0.92, s.vel.z * 0.20 + (A() - 0.5) * 2.6,
            1.25 + A() * 1.15, 0.32, 2.25 + A() * 1.5, 0.18 + k * 0.34, w, w, w * 1.02, -0.22, 1.25, 1.15);
        }
      }
      // Semburan kabut air rooster-tail tipis rendah & bersih di belakang ban saat aspal basah (gaya A_VUepzxwGA)
      if (basah > 0.35 && v > 11) {
        const aiSkala = s.isPlayer ? 1.0 : 0.48;
        const rate = dt * v * (basah > 0.8 ? 1.05 : 0.62) * (r.depan ? 0.35 : 1.10) * aiSkala;
        const cnt = Math.min(3, Math.floor(rate) + (A() < (rate % 1) ? 1 : 0));
        for (let m = 0; m < cnt; m++) {
          const luarSisi = (r.kiri ? -1 : 1) * (0.28 + A() * 0.36);
          this.tambah(ASAP, p.x + c * luarSisi * 0.22 + q * 0.36, p.y + 0.12 + A() * 0.18, p.z - q * luarSisi * 0.22 + c * 0.36,
            s.vel.x * 0.34 + q * (2.6 + v * 0.06) + c * luarSisi * 1.4, 0.62 + v * 0.018 + A() * 0.55,
            s.vel.z * 0.34 + c * (2.6 + v * 0.06) - q * luarSisi * 1.4,
            0.26 + A() * 0.22, 0.15, 0.78 + v * 0.008, Math.min(0.11, (0.022 + v * 0.0012) * basah) * (s.isPlayer ? 1.0 : 0.60),
            0.88, 0.92, 0.98, 2.2, 1.18, 0.55);
        }
      } else if (bahu && v > 9 && A() < dt * (r.depan ? 26 : 58)) { // debu bahu jalan: mengepul di belakang roda lalu mengendap
        const g = 0.8 + A() * 0.35; this.tambah(ASAP, p.x + (A() - 0.5) * 0.4, p.y + 0.14, p.z + (A() - 0.5) * 0.4, s.vel.x * 0.34 + (A() - 0.5) * 2.2, 0.7 + A() * 1.1, s.vel.z * 0.34 + (A() - 0.5) * 2.2, 1.1 + A() * 0.9, 0.3, 2.4 + A() * 1.4, 0.25 + Math.min(0.17, v * 0.003), 0.56 * g, 0.45 * g, 0.33 * g, 0.12, 1.3, 0.7);
      } else if (!bahu && basah < 0.3 && v > 38 && !r.depan && Math.abs(s.lateral) > 4.6 && A() < dt * 16) { // pasir tipis di tepi lajur terangkat angin mobil
        this.tambah(ASAP, p.x, p.y + 0.10, p.z, s.vel.x * 0.5 + (A() - 0.5) * 2, 0.4 + A() * 0.5, s.vel.z * 0.5 + (A() - 0.5) * 2, 0.6 + A() * 0.5, 0.2, 1.7, 0.07, 0.55, 0.46, 0.35, 0.1, 1.4, 0.4);
      }
    }
    // Letupan kecil di ujung knalpot saat pindah gigi atau gas dilepas di putaran tinggi
    const letup = s.shiftPopTimer > 0.16 ? 0.85 : s.throttle < 0.05 && s.rpm > s.spec.physics.redlineRpm * 0.74 ? dt * 7.5 : 0;
    if (letup && A() < letup) for (const [ex, ey, ez] of s.spec.physics.exhaustPos) { const p = dunia(ex, ez), b = A() * 0.5 + 0.5; for (let i = 0; i < 2; i++) this.tambah(API, p.x + q * 0.15 * i, p.y + ey, p.z + c * 0.15 * i, s.vel.x + q * 3, 0, s.vel.z + c * 3, 0.045 + A() * 0.03, 0.05 + 0.03 * i, 0.15, 5.5 * b, i ? 1.0 : 0.45, i ? 0.42 : 0.55, i ? 0.12 : 1.0, 0, 0); }
    // Percikan mengikuti sisi badan yang bergesek
    const gesek = s.wallScrape > 0.05 && v > 6 ? s.wallScrape : 0, pukul = Math.max(s.wallHitIntensity, s.carHitIntensity), nP = Math.min(16, (gesek * v * dt * 3.4 + (pukul > 0.1 ? pukul * 11 : 0)) + A()) | 0;
    for (let i = 0; i < nP; i++) { const p = dunia((gesek ? s.wallSide * (s.pr.tx * -q + s.pr.tz * -c > 0 ? 1 : -1) : A() - 0.5) * 1.0, (A() - 0.5) * 3.6), w = 0.6 + A() * 0.6; this.tambah(API, p.x, p.y + 0.25 + A() * 0.45, p.z, s.vel.x * (0.5 + A() * 0.4) - s.pr.rx * s.wallSide * A() * 5, 0.5 + A() * 4, s.vel.z * (0.5 + A() * 0.4) - s.pr.rz * s.wallSide * A() * 5, 0.25 + A() * 0.5, 0.014, 0.006, 9 * w, 1, 0.55, 0.18, 11, 0.6); }
  }

  update(dt, kamera = null, vel = null, remPos = null, remKuat = 0) {
    this._t += dt;
    if (remPos) {
      this.mat.uniforms.uRemPos.value.copy(remPos);
      this.mat.uniforms.uRemKuat.value = remKuat;
    }
    if (this.hujanMesh && kamera) {
      const u = this.matHujan.uniforms;
      u.uCam.value.copy(kamera.position);
      if (vel) u.uVel.value.copy(vel);
      u.uWaktu.value = this._t;
    }
    let n = 0; const P = this.aPos.array, C = this.aWarna.array, G = this.aGerak.array;
    for (const q of this.p) {
      if (q.umur >= q.hidup) continue; q.umur += dt; const t = q.umur / q.hidup; if (t >= 1) continue;
      const s = Math.exp(-q.seret * dt); q.vx *= s; q.vz *= s; q.vy = q.vy * s - q.grav * dt;
      if (q.pusar > 0) {
        const ang = q.umur * 5.2 + q.benih * 31.4;
        q.vx += Math.sin(ang) * 0.85 * q.pusar * dt;
        q.vz += Math.cos(ang * 0.9) * 0.85 * q.pusar * dt;
      }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const api = q.jenis === API, i = n * 4; P[i] = q.x; P[i + 1] = q.y; P[i + 2] = q.z; P[i + 3] = q.a + (q.b - q.a) * (api ? t : Math.sqrt(t)); C[i] = q.r; C[i + 1] = q.g; C[i + 2] = q.bl; C[i + 3] = q.op * (api ? 1 - t * t : Math.min(1, t * 8) * (1 - t) ** 1.35);
      const garis = api && q.grav > 0 ? 0.011 : 0; G[i] = q.vx * garis; G[i + 1] = q.vy * garis; G[i + 2] = q.vz * garis; G[i + 3] = api ? 1 + q.benih : q.benih; n++;
    }
    this.g.instanceCount = n; this.aPos.needsUpdate = this.aWarna.needsUpdate = this.aGerak.needsUpdate = true;
  }

  clear() { for (const q of this.p) q.umur = 1e9; this.jA.array.fill(0); this.jA.clearUpdateRanges(); this.jA.needsUpdate = true; this.ujung.clear(); }
  dispose() {
    this.scene.remove(this.group); this.g.dispose(); this.mat.dispose(); this.jejak.geometry.dispose(); this.jejak.material.dispose();
    if (this.hujanMesh) { this.hujanMesh.geometry.dispose(); this.matHujan.dispose(); }
  }
}
