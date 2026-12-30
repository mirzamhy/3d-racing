/**
 * Physical 4-Stroke Combustion + Dual-Bank Exhaust Waveguide AudioWorkletProcessor.
 * Runs sample-accurate DSP on the Web Audio render thread for authentic GT3 engine sound:
 *   - i6  : BMW M4 GT3 (3.0L Twin-Turbo Inline-6)
 *   - v6  : Ferrari 296 GT3 (3.0L 120° Twin-Turbo V6)
 *   - v8  : Mercedes-AMG GT3 (6.2L Cross-Plane NA V8)
 *   - v10 : Lamborghini Huracán GT3 (5.2L Odd-Fire 54°/90° NA V10)
 */

const PROFILES = {
  i6: {
    angles: [0, 120, 240, 360, 480, 600],
    banks:  [0, 1, 0, 1, 0, 1],
    pulseWidthDeg: 46,
    pipeLenL: 168,
    pipeLenR: 184,
    pipeFeedback: 0.44,
    pipeDamp: 0.34,
    drive: 1.55,
    subWeight: 0.34,
    intakeWeight: 0.36,
    turbo: 0.32,
    whineGain: 0.055,
    raspFreq: 0.24,
  },
  v6: {
    angles: [0, 120, 240, 360, 480, 600],
    banks:  [0, 1, 0, 1, 0, 1],
    pulseWidthDeg: 38,
    pipeLenL: 132,
    pipeLenR: 141,
    pipeFeedback: 0.50,
    pipeDamp: 0.28,
    drive: 1.75,
    subWeight: 0.24,
    intakeWeight: 0.44,
    turbo: 0.38,
    whineGain: 0.062,
    raspFreq: 0.32,
  },
  v8: {
    // True cross-plane V8: uneven 90/180/270/180 bank firing -> signature AMG V8 burble & thunder!
    angles: [0, 90, 180, 270, 360, 450, 540, 630],
    banks:  [0, 1, 0, 0, 1, 0, 1, 1],
    pulseWidthDeg: 52,
    pipeLenL: 235,
    pipeLenR: 256,
    pipeFeedback: 0.48,
    pipeDamp: 0.42,
    drive: 1.85,
    subWeight: 0.52,
    intakeWeight: 0.34,
    turbo: 0.0,
    whineGain: 0.048,
    raspFreq: 0.19,
  },
  v10: {
    // True 90° V10 odd-fire 54°/90° spacing -> unmistakable Huracán V10 howl!
    angles: [0, 54, 144, 198, 288, 342, 432, 486, 576, 630],
    banks:  [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    pulseWidthDeg: 34,
    pipeLenL: 118,
    pipeLenR: 126,
    pipeFeedback: 0.54,
    pipeDamp: 0.24,
    drive: 1.72,
    subWeight: 0.22,
    intakeWeight: 0.48,
    turbo: 0.0,
    whineGain: 0.068,
    raspFreq: 0.36,
  },
};

class GT3EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 1300, minValue: 600, maxValue: 9500, automationRate: 'k-rate' },
      { name: 'throttle', defaultValue: 0.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'speed', defaultValue: 0.0, minValue: 0, maxValue: 110, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0.2, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' },
      { name: 'boost', defaultValue: 0.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'limiter', defaultValue: 0.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.profile = PROFILES.i6;
    this.crankDeg = 0;
    this.subPhase = 0;
    this.whinePhase = 0;
    this.turboPhase = 0;
    this.turboSpool = 0;
    this.prevThrottle = 0;
    this.bovEnv = 0;
    this.cutTimer = 0;
    this.popEnv = 0;
    this.overrunCooldown = 0;

    // Active cylinder combustion envelopes (up to 10 cylinders)
    this.cylEnv = new Float32Array(12);
    this.cylAmp = new Float32Array(12);

    // Exhaust waveguide delay buffers (max 512 samples ~ 10.6ms @ 48kHz)
    this.wgSize = 512;
    this.wgL = new Float32Array(this.wgSize);
    this.wgR = new Float32Array(this.wgSize);
    this.wgIdx = 0;
    this.lpL = 0;
    this.lpR = 0;

    // Pink noise & intake filter states
    this.b0 = 0; this.b1 = 0; this.b2 = 0;
    this.noiseLP = 0;
    this.dcPrevInL = 0; this.dcPrevOutL = 0;
    this.dcPrevInR = 0; this.dcPrevOutR = 0;
    this.rngState = 0x12345678;

    this.port.onmessage = (e) => {
      const msg = e.data;
      if (!msg) return;
      if (msg.type === 'profile' && PROFILES[msg.profile]) {
        this.profile = PROFILES[msg.profile];
        this.cylEnv.fill(0);
      } else if (msg.type === 'shift') {
        this.cutTimer = Math.floor(sampleRate * 0.065);
        this.popEnv = Math.min(1.3, this.popEnv + 0.95);
        if (this.profile.turbo > 0 && this.turboSpool > 0.35) {
          this.bovEnv = Math.min(1.0, this.bovEnv + this.turboSpool * 0.85);
        }
      } else if (msg.type === 'pop') {
        this.popEnv = Math.min(1.4, this.popEnv + (msg.intensity || 0.8));
      }
    };
  }

  rand() {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return (this.rngState / 4294967296) * 2 - 1;
  }

  process(_inputs, outputs, parameters) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const outL = out[0];
    const outR = out[1] || outL;
    const len = outL.length;

    const rpm = parameters.rpm[0];
    const throttle = parameters.throttle[0];
    const speed = parameters.speed[0];
    const load = parameters.load[0];
    const boost = parameters.boost[0];
    const limiter = parameters.limiter[0];

    const prof = this.profile;
    const angles = prof.angles;
    const banks = prof.banks;
    const nCyl = angles.length;

    const rpmNorm = Math.max(0, Math.min(1.15, (rpm - 1000) / 7600));
    const degPerSample = ((rpm / 60.0) * 360.0) / sampleRate; // 360 deg per rev, 720 per 4-stroke cycle
    const pulseDecayPerSample = Math.exp(-3.6 / Math.max(8, prof.pulseWidthDeg / Math.max(0.001, degPerSample)));

    // Detect sharp throttle lift at high RPM -> overrun pops & turbo BOV!
    const dThr = throttle - this.prevThrottle;
    if (dThr < -0.25 && rpm > 4200) {
      if (prof.turbo > 0 && this.turboSpool > 0.3) {
        this.bovEnv = Math.min(1.0, this.bovEnv + this.turboSpool * 0.9);
      }
      if (this.overrunCooldown <= 0) {
        this.popEnv = Math.min(1.2, this.popEnv + 0.65 * rpmNorm);
        this.overrunCooldown = Math.floor(sampleRate * 0.14);
      }
    }
    this.prevThrottle = throttle;

    // Turbo spool inertia
    const targetSpool = prof.turbo > 0 ? Math.min(1, (throttle * 0.8 + boost * 0.5) * (0.25 + rpmNorm * 0.95)) : 0;
    this.turboSpool += (targetSpool - this.turboSpool) * 0.015;

    // Sub-harmonic crank fundamental & gearbox straight-cut whine increments
    const subInc = ((rpm / 60.0) * (nCyl === 8 ? 2.0 : nCyl === 10 ? 2.5 : 1.5)) / sampleRate;
    const whineFreq = 260 + speed * 25.5 + rpmNorm * 140;
    const whineInc = whineFreq / sampleRate;
    const turboFreq = 1650 + this.turboSpool * 3600 + boost * 700;
    const turboInc = turboFreq / sampleRate;

    const pipeLenL = prof.pipeLenL;
    const pipeLenR = prof.pipeLenR;
    const fb = prof.pipeFeedback * (0.72 + throttle * 0.28);
    const damp = prof.pipeDamp;
    const drive = prof.drive * (0.72 + throttle * 0.55 + load * 0.25 + boost * 0.25);

    for (let i = 0; i < len; i++) {
      // Pink-ish broadband noise for exhaust gas flow & intake rush
      const w = this.rand();
      this.b0 = 0.997 * this.b0 + w * 0.029;
      this.b1 = 0.985 * this.b1 + w * 0.032;
      this.b2 = 0.950 * this.b2 + w * 0.048;
      const pink = (this.b0 + this.b1 + this.b2 + w * 0.14) * 1.4;
      this.noiseLP += (pink - this.noiseLP) * (0.08 + rpmNorm * 0.22 + throttle * 0.16);

      // Advance 720-degree 4-stroke crankshaft
      const prevDeg = this.crankDeg;
      this.crankDeg += degPerSample;
      let wrapped = false;
      if (this.crankDeg >= 720.0) {
        this.crankDeg -= 720.0;
        wrapped = true;
      }

      // Ignition cut during shift or rev limiter bounce
      let sparkActive = true;
      if (this.cutTimer > 0) {
        this.cutTimer--;
        sparkActive = false;
      } else if (limiter > 0.5) {
        // Classic GT3 18Hz rev-limiter stutter
        sparkActive = ((this.crankDeg % 120) < 55);
      }

      // Trigger cylinder combustion events on exact firing angles
      let bankL = 0;
      let bankR = 0;
      for (let c = 0; c < nCyl; c++) {
        const fa = angles[c];
        const fired = wrapped
          ? (fa >= prevDeg || fa < this.crankDeg)
          : (fa >= prevDeg && fa < this.crankDeg);

        if (fired && sparkActive) {
          // Organic cycle-to-cycle combustion pressure variance
          const jitter = 0.86 + (this.rand() * 0.5 + 0.5) * 0.28;
          this.cylEnv[c] = 1.0;
          this.cylAmp[c] = (0.48 + throttle * 0.62 + load * 0.22) * jitter;
        }

        const env = this.cylEnv[c];
        if (env > 0.0005) {
          // Asymmetric physical exhaust pulse shape: fast pressure rise + harmonic tail
          const shaped = (env - env * env * 0.42) * this.cylAmp[c];
          // Add combustion gas turbulence modulated by cylinder pressure
          const gas = this.noiseLP * env * (0.28 + throttle * 0.42) * prof.intakeWeight;
          const sig = shaped + gas;
          if (banks[c] === 0) bankL += sig;
          else bankR += sig;
          this.cylEnv[c] = env * pulseDecayPerSample;
        }
      }

      // Stochastic overrun exhaust burble/crackles on off-throttle decel
      if (this.overrunCooldown > 0) this.overrunCooldown--;
      if (throttle < 0.05 && rpm > 3600 && this.overrunCooldown <= 0 && Math.abs(w) > 0.9994) {
        this.popEnv = Math.min(1.1, this.popEnv + 0.48 * rpmNorm);
        this.overrunCooldown = Math.floor(sampleRate * (0.045 + Math.abs(w) * 0.09));
      }

      if (this.popEnv > 0.001) {
        const popPulse = (w * 0.72 + Math.sin(this.subPhase * 24) * 0.35) * this.popEnv * 0.95;
        bankL += popPulse;
        bankR += popPulse * 0.92;
        this.popEnv *= 0.9986;
      }

      // Dual-bank Digital Waveguide Exhaust Collector & Pipe Resonance
      const readL = (this.wgIdx - pipeLenL + this.wgSize) & (this.wgSize - 1);
      const readR = (this.wgIdx - pipeLenR + this.wgSize) & (this.wgSize - 1);

      const reflL = this.wgL[readL];
      const reflR = this.wgR[readR];
      this.lpL += (reflL - this.lpL) * (1.0 - damp);
      this.lpR += (reflR - this.lpR) * (1.0 - damp);

      // X-pipe / collector cross-coupling (18% bleed between banks for authentic GT3 race exhaust)
      const pipeInL = bankL - this.lpL * fb + this.lpR * 0.14;
      const pipeInR = bankR - this.lpR * fb + this.lpL * 0.14;
      this.wgL[this.wgIdx] = Math.max(-2.5, Math.min(2.5, pipeInL));
      this.wgR[this.wgIdx] = Math.max(-2.5, Math.min(2.5, pipeInR));
      this.wgIdx = (this.wgIdx + 1) & (this.wgSize - 1);

      // Fundamental warm engine block resonance (gives chest-thumping low end)
      this.subPhase += subInc;
      if (this.subPhase >= 1.0) this.subPhase -= 1.0;
      const subWave =
        (Math.sin(this.subPhase * 6.2831853) * 0.65 +
          Math.sin(this.subPhase * 12.5663706 + 0.4) * 0.35) *
        prof.subWeight *
        (0.45 + throttle * 0.55);

      // Asymmetric manifold soft clipping -> warm growl instead of digital fizz
      let sigL = Math.tanh((pipeInL * 0.68 + subWave) * drive + 0.08) - 0.079;
      let sigR = Math.tanh((pipeInR * 0.68 + subWave) * drive + 0.08) - 0.079;

      // Sequential GT3 racing gearbox whine (authentic motorsport cockpit detail!)
      this.whinePhase += whineInc;
      if (this.whinePhase >= 1.0) this.whinePhase -= 1.0;
      const whineAmt = prof.whineGain * Math.min(1, speed / 45) * (0.45 + throttle * 0.55);
      const whine = Math.sin(this.whinePhase * 6.2831853) * whineAmt;

      // Twin-turbo spool whine + Blow-Off Valve (BOV) hiss on lift
      let turboSig = 0;
      if (prof.turbo > 0) {
        this.turboPhase += turboInc;
        if (this.turboPhase >= 1.0) this.turboPhase -= 1.0;
        turboSig = Math.sin(this.turboPhase * 6.2831853) * this.turboSpool * prof.turbo * 0.055;
        if (this.bovEnv > 0.002) {
          // High-frequency fluttered BOV pssshhh
          const flutter = 0.65 + 0.35 * Math.sin(this.bovEnv * 44.0);
          turboSig += (w - this.noiseLP) * this.bovEnv * flutter * 0.22;
          this.bovEnv *= 0.9993;
        }
      }

      // Subtle stereo exhaust width + DC blocker
      const mixL = sigL * 0.78 + sigR * 0.22 + whine + turboSig;
      const mixR = sigR * 0.78 + sigL * 0.22 + whine + turboSig;

      const dcL = mixL - this.dcPrevInL + 0.995 * this.dcPrevOutL;
      this.dcPrevInL = mixL;
      this.dcPrevOutL = dcL;

      const dcR = mixR - this.dcPrevInR + 0.995 * this.dcPrevOutR;
      this.dcPrevInR = mixR;
      this.dcPrevOutR = dcR;

      outL[i] = Math.max(-0.98, Math.min(0.98, dcL * 0.68));
      outR[i] = Math.max(-0.98, Math.min(0.98, dcR * 0.68));
    }

    return true;
  }
}

registerProcessor('gt3-engine-processor', GT3EngineProcessor);
