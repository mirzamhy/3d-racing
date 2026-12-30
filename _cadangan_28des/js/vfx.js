import * as THREE from 'three';
import { LANGIT, LAMPU, N_LAMPU, GLSL_LANGIT } from './cahaya.js';

/**
 * Asap, debu, percikan, dan api knalpot dalam satu panggilan gambar; jejak ban sebagai pita menerus.
 * Asap disinari langit, matahari, dan lampu jalan yang sama dengan benda lain, lalu ikut tertelan kabut.
 */
const N = 420, NJ = 1400, _v = new THREE.Vector3();
const ASAP = 0, API = 1;

export class RacingVFX {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.group = new THREE.Group(); scene.add(this.group); const t = track.time;
    this.p = Array.from({ length: N }, () => ({ umur: 1, hidup: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, op: 0, jenis: 0, grav: 0, seret: 0, r: 1, g: 1, bl: 1, benih: Math.random() })); this.k = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aPos = at('aPos', 4); this.aWarna = at('aWarna', 4); this.aGerak = at('aGerak', 4); g.instanceCount = 0; this.g = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { uLangit: { value: LANGIT }, uLampu: { value: LAMPU }, uSurya: { value: new THREE.Vector3(t.sunColor.r, t.sunColor.g, t.sunColor.b).multiplyScalar(t.sunIntensity) } },
      vertexShader: /* glsl */ `
        attribute vec4 aPos, aWarna, aGerak; varying vec2 vU; varying vec4 vC; varying vec3 vW; varying vec2 vJ;
        void main() {
          vec4 m = viewMatrix * vec4(aPos.xyz, 1.0); vec2 q = position.xy; vU = q; vC = aWarna; vJ = vec2(aGerak.w, fract(aGerak.w * 0.5) * 2.0); vW = aPos.xyz;
          vec3 g = (viewMatrix * vec4(aGerak.xyz, 0.0)).xyz; float l = length(g.xy);
          if (l > 0.001) { vec2 d = g.xy / l; q = vec2(q.x * d.y + q.y * d.x, -q.x * d.x + q.y * d.y); q = q * aPos.w + d * position.y * l; } else { float a = aPos.w * 0.35 + aGerak.w * 9.0; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * aPos.w; }
          m.xy += q; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU, vJ; varying vec4 vC; varying vec3 vW; uniform vec3 uSurya; uniform vec4 uLampu[${N_LAMPU}]; ${GLSL_LANGIT}
        float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main() {
          float r = dot(vU, vU); if (r > 1.0) discard; vec3 k = vW - cameraPosition; float d = length(k);
          if (vJ.x >= 1.0) { gl_FragColor = vec4(vC.rgb * vC.a * pow(1.0 - r, 2.0), 0.0); return; }
          float n = n2(vU * 2.1 + vJ.x * 37.0) * 0.65 + n2(vU * 4.7 - vJ.x * 19.0) * 0.35; float a = vC.a * smoothstep(1.0, 0.1, r + (n - 0.5) * 0.9) * smoothstep(1.5, 8.5, d);
          vec3 cah = langitDasar(vec3(0.0, 1.0, 0.0)) * 0.9 + langitDasar(vec3(uLangit[4].x, 0.1, uLangit[4].z)) * 0.35 + uSurya * (0.10 + 0.10 * pow(max(dot(k / d, uLangit[4]), 0.0), 3.0)) * (0.7 + 0.3 * vU.y);
          for (int i = 0; i < ${N_LAMPU}; i++) { vec3 q = uLampu[i].xyz - vW; cah += vec3(1.0, 0.70, 0.40) * uLampu[i].w * 0.10 / (dot(q, q) + 8.0); }
          vec3 c = vC.rgb * cah; float kab = 1.0 - exp(-d * uLangit[7].x); c = mix(c, kabutLangit(k / d), kab); gl_FragColor = vec4(c * a, a);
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
  }

  tambah(jenis, x, y, z, vx, vy, vz, hidup, a, b, op, r, g, bl, grav = 0, seret = 1.5) { const q = this.p[this.k]; this.k = (this.k + 1) % N; Object.assign(q, { jenis, x, y, z, vx, vy, vz, umur: 0, hidup, a, b, op, r, g, bl, grav, seret, benih: Math.random() * 0.98 }); }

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
    const dunia = (lx, lz) => { _v.set(s.pos.x + c * lx + q * lz, 0, s.pos.z - q * lx + c * lz); const o = { }; const lat = s.lateral + (_v.x - s.pos.x) * s.pr.rx + (_v.z - s.pos.z) * s.pr.rz, maju = (_v.x - s.pos.x) * s.pr.tx + (_v.z - s.pos.z) * s.pr.tz; o.x = _v.x; o.z = _v.z; o.y = s.pos.y + maju * s.pr.tanjak - (lat - s.lateral) * s.pr.bank; return o; };
    for (const r of mobil.roda) {
      const slip = r.depan ? s.slipF : s.slipR, gerak = v > 3 || Math.abs((r.depan ? s.wF : s.wR) * 0.35 - s.speed) > 3, k = gerak ? Math.max(0, Math.min(1, (slip - 1.12) / 1.3)) : 0, p = dunia(r.p.x, r.p.z);
      this._pita(idx + r.kode, p.x, p.y + 0.016, p.z, c, -q, r.depan ? 0.27 : 0.30, k * (basah > 0.5 ? 0.25 : 0.62));
      if (k > 0.12 && basah < 0.5 && A() < k * dt * 95) { const w = 0.72 + A() * 0.12; this.tambah(ASAP, p.x + (A() - 0.5) * 0.3, p.y + 0.15, p.z + (A() - 0.5) * 0.3, s.vel.x * 0.30 + (A() - 0.5) * 1.5, 0.5 + A() * 0.8, s.vel.z * 0.30 + (A() - 0.5) * 1.5, 0.9 + A() * 0.9, 0.3, 1.7 + A() * 1.5, 0.10 + k * 0.30, w, w, w * 1.01, -0.25, 1.4); }
      if (basah > 0.5 && v > 14 && A() < dt * v * 0.75) this.tambah(ASAP, p.x, p.y + 0.18, p.z, s.vel.x * 0.55 + (A() - 0.5) * 1.6, 1.0 + A() * 1.4, s.vel.z * 0.55 + (A() - 0.5) * 1.6, 0.45 + A() * 0.45, 0.22, 1.0 + v * 0.016, Math.min(0.12, v * 0.0018), 0.8, 0.83, 0.88, 2.2, 1.1);
      else if (bahu && v > 14 && !r.depan && A() < dt * 26) this.tambah(ASAP, p.x, p.y + 0.12, p.z, s.vel.x * 0.4 + (A() - 0.5) * 1.5, 0.6 + A() * 0.6, s.vel.z * 0.4 + (A() - 0.5) * 1.5, 0.8 + A() * 0.5, 0.25, 1.9, 0.14, 0.50, 0.42, 0.32, 0.2, 1.3);
    }
    // Letupan kecil di ujung knalpot saat pindah gigi atau gas dilepas di putaran tinggi
    const letup = s.shiftPopTimer > 0.16 ? 0.8 : s.throttle < 0.05 && s.rpm > s.spec.physics.redlineRpm * 0.74 ? dt * 7 : 0;
    if (letup && A() < letup) for (const [ex, ey, ez] of s.spec.physics.exhaustPos) { const p = dunia(ex, ez), b = A() * 0.5 + 0.5; for (let i = 0; i < 2; i++) this.tambah(API, p.x + q * 0.15 * i, p.y + ey, p.z + c * 0.15 * i, s.vel.x + q * 3, 0, s.vel.z + c * 3, 0.045 + A() * 0.03, 0.05 + 0.03 * i, 0.15, 5 * b, i ? 1.0 : 0.45, i ? 0.42 : 0.55, i ? 0.12 : 1.0, 0, 0); }
    // Percikan mengikuti sisi badan yang bergesek
    const gesek = s.wallScrape > 0.05 && v > 6 ? s.wallScrape : 0, pukul = Math.max(s.wallHitIntensity, s.carHitIntensity), nP = Math.min(14, (gesek * v * dt * 3.2 + (pukul > 0.1 ? pukul * 10 : 0)) + A()) | 0;
    for (let i = 0; i < nP; i++) { const p = dunia((gesek ? s.wallSide * (s.pr.tx * -q + s.pr.tz * -c > 0 ? 1 : -1) : A() - 0.5) * 1.0, (A() - 0.5) * 3.6), w = 0.6 + A() * 0.6; this.tambah(API, p.x, p.y + 0.25 + A() * 0.45, p.z, s.vel.x * (0.5 + A() * 0.4) - s.pr.rx * s.wallSide * A() * 5, 0.5 + A() * 4, s.vel.z * (0.5 + A() * 0.4) - s.pr.rz * s.wallSide * A() * 5, 0.25 + A() * 0.5, 0.014, 0.006, 9 * w, 1, 0.55, 0.18, 11, 0.6); }
  }

  update(dt) {
    let n = 0; const P = this.aPos.array, C = this.aWarna.array, G = this.aGerak.array;
    for (const q of this.p) {
      if (q.umur >= q.hidup) continue; q.umur += dt; const t = q.umur / q.hidup; if (t >= 1) continue; const s = Math.exp(-q.seret * dt); q.vx *= s; q.vz *= s; q.vy = q.vy * s - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const api = q.jenis === API, i = n * 4; P[i] = q.x; P[i + 1] = q.y; P[i + 2] = q.z; P[i + 3] = q.a + (q.b - q.a) * (api ? t : Math.sqrt(t)); C[i] = q.r; C[i + 1] = q.g; C[i + 2] = q.bl; C[i + 3] = q.op * (api ? 1 - t * t : Math.min(1, t * 9) * (1 - t) ** 1.4);
      const garis = api && q.grav > 0 ? 0.011 : 0; G[i] = q.vx * garis; G[i + 1] = q.vy * garis; G[i + 2] = q.vz * garis; G[i + 3] = api ? 1 + q.benih : q.benih; n++;
    }
    this.g.instanceCount = n; this.aPos.needsUpdate = this.aWarna.needsUpdate = this.aGerak.needsUpdate = true;
  }

  clear() { for (const q of this.p) q.umur = 1e9; this.jA.array.fill(0); this.jA.clearUpdateRanges(); this.jA.needsUpdate = true; this.ujung.clear(); }
  dispose() { this.scene.remove(this.group); this.g.dispose(); this.mat.dispose(); this.jejak.geometry.dispose(); this.jejak.material.dispose(); }
}
