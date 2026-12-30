import * as THREE from 'three';

function makeSoftCircleTexture(innerColor, outerColor) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.5, innerColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Lightweight pooled VFX system:
 * - Tire drift smoke & off-track dust particles
 * - Exhaust shift flames (orange/blue flash on gear shifts & ERS boost)
 * - Barrier/car collision sparks
 * - Persistent dark tire skidmarks on asphalt
 */
export class RacingVFX {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // Particle pool (smoke, dust, sparks)
    this.maxParticles = 180;
    this.particles = [];
    this.pCursor = 0;

    const smokeTex = makeSoftCircleTexture('rgba(225,230,238,0.58)', 'rgba(225,230,238,0)');
    const sparkTex = makeSoftCircleTexture('rgba(255,210,90,1)', 'rgba(255,90,10,0)');

    this.smokeMatBase = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    this.sparkMatBase = new THREE.SpriteMaterial({
      map: sparkTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    });

    for (let i = 0; i < this.maxParticles; i++) {
      const sp = new THREE.Sprite(this.smokeMatBase.clone());
      sp.visible = false;
      this.group.add(sp);
      this.particles.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        life: 0,
        size0: 0.4,
        size1: 2.0,
        baseOpacity: 0.5,
        gravity: 0,
      });
    }

    // Skidmark pooled quads
    this.maxSkids = 340;
    this.skids = [];
    this.skidCursor = 0;
    const skidGeo = new THREE.PlaneGeometry(0.32, 0.92);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0c0f,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = 0; i < this.maxSkids; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.visible = false;
      this.group.add(m);
      this.skids.push(m);
    }

    // Exhaust flame sprites attached dynamically
    this.flameTex = makeSoftCircleTexture('rgba(110,210,255,1)', 'rgba(255,120,20,0)');
    this.flames = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.flameTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0.9,
        })
      );
      sp.visible = false;
      this.group.add(sp);
      this.flames.push({ sprite: sp, ttl: 0 });
    }
    this.flameCursor = 0;
    this.skidTimer = 0;
  }

  spawnParticle({ pos, vel, life, size0, size1, color, opacity, isSpark = false, gravity = 0 }) {
    const p = this.particles[this.pCursor];
    this.pCursor = (this.pCursor + 1) % this.maxParticles;

    p.sprite.material.map = isSpark ? this.sparkMatBase.map : this.smokeMatBase.map;
    p.sprite.material.blending = isSpark ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.sprite.material.color.setHex(color);
    p.sprite.material.opacity = opacity;
    p.sprite.position.copy(pos);
    p.sprite.scale.setScalar(size0);
    p.sprite.visible = true;

    p.vel.copy(vel);
    p.age = 0;
    p.life = life;
    p.size0 = size0;
    p.size1 = size1;
    p.baseOpacity = opacity;
    p.gravity = gravity;
  }

  spawnSkid(x, y, z, yaw) {
    const m = this.skids[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    m.position.set(x, y + 0.032, z);
    m.rotation.y = yaw;
    m.visible = true;
  }

  spawnExhaustFlame(worldPos, isBlue = false) {
    const f = this.flames[this.flameCursor];
    this.flameCursor = (this.flameCursor + 1) % this.flames.length;
    f.sprite.position.copy(worldPos);
    f.sprite.scale.setScalar(0.55 + Math.random() * 0.35);
    f.sprite.material.color.setHex(isBlue ? 0x66ddff : 0xff9a33);
    f.sprite.visible = true;
    f.ttl = 0.075;
  }

  emitForCar(state, dt) {
    const rx = Math.cos(state.yaw);
    const rz = -Math.sin(state.yaw);
    const fx = -Math.sin(state.yaw);
    const fz = -Math.cos(state.yaw);

    // Rear tire world positions
    const rearOff = 1.38;
    const halfTrack = 0.84;
    const rl = new THREE.Vector3(
      state.pos.x - fx * rearOff - rx * halfTrack,
      state.pos.y + 0.14,
      state.pos.z - fz * rearOff - rz * halfTrack
    );
    const rr = new THREE.Vector3(
      state.pos.x - fx * rearOff + rx * halfTrack,
      state.pos.y + 0.14,
      state.pos.z - fz * rearOff + rz * halfTrack
    );

    const speedAbs = Math.abs(state.speed);

    // Drift smoke + skidmarks
    if (speedAbs > 10 && (state.drifting || (state.brake > 0.75 && speedAbs > 24))) {
      this.skidTimer += dt;
      if (this.skidTimer > 0.025) {
        this.skidTimer = 0;
        if (state.surface === 'ASPHALT') {
          this.spawnSkid(rl.x, state.pos.y, rl.z, state.yaw);
          this.spawnSkid(rr.x, state.pos.y, rr.z, state.yaw);
        }
        const smokeCol = state.surface === 'OFF-TRACK' ? 0x8f7c5d : 0xdde3ec;
        for (const wp of [rl, rr]) {
          this.spawnParticle({
            pos: wp,
            vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6),
            life: 0.55 + Math.random() * 0.25,
            size0: 0.45,
            size1: 2.2,
            color: smokeCol,
            opacity: state.drifting ? 0.42 : 0.26,
          });
        }
      }
    } else if (state.surface === 'OFF-TRACK' && speedAbs > 12 && Math.random() < 0.45) {
      // Off-track dust trail
      for (const wp of [rl, rr]) {
        this.spawnParticle({
          pos: wp,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 1.4),
          life: 0.5,
          size0: 0.4,
          size1: 1.9,
          color: 0x8c7b60,
          opacity: 0.34,
        });
      }
    }

    // Exhaust flames on gear shift pop or active ERS boost
    if ((state.shiftPopTimer > 0.09 || state.boost) && Math.random() < (state.boost ? 0.55 : 0.85)) {
      const pipes = state.spec.physics.exhaustPos;
      for (const [ex, ey, ez] of pipes) {
        const wp = new THREE.Vector3(
          state.pos.x + rx * ex - fx * ez,
          state.pos.y + ey,
          state.pos.z + rz * ex - fz * ez
        );
        this.spawnExhaustFlame(wp, state.boost);
      }
    }

    // Wall / car collision sparks
    const hit = Math.max(state.wallHitIntensity, state.carHitIntensity);
    if (hit > 0.12) {
      const count = Math.ceil(hit * 8);
      for (let i = 0; i < count; i++) {
        const spPos = new THREE.Vector3(
          state.pos.x + (Math.random() - 0.5) * 1.8,
          state.pos.y + 0.45 + Math.random() * 0.3,
          state.pos.z + (Math.random() - 0.5) * 2.5
        );
        this.spawnParticle({
          pos: spPos,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 9,
            2.5 + Math.random() * 4.5,
            (Math.random() - 0.5) * 9
          ),
          life: 0.25 + Math.random() * 0.22,
          size0: 0.32,
          size1: 0.08,
          color: 0xffcc44,
          opacity: 0.95,
          isSpark: true,
          gravity: 14,
        });
      }
    }
  }

  update(dt) {
    for (const p of this.particles) {
      if (!p.sprite.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const s = p.size0 + (p.size1 - p.size0) * t;
      p.sprite.scale.setScalar(s);
      p.sprite.material.opacity = p.baseOpacity * (1 - t);
    }

    for (const f of this.flames) {
      if (!f.sprite.visible) continue;
      f.ttl -= dt;
      if (f.ttl <= 0) f.sprite.visible = false;
    }
  }

  clear() {
    for (const p of this.particles) p.sprite.visible = false;
    for (const s of this.skids) s.visible = false;
    for (const f of this.flames) f.sprite.visible = false;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
