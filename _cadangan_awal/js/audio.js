/**
 * GT3 Audio Engine powered by our real-time 4-stroke AudioWorkletProcessor
 * + multi-band titanium exhaust formant EQ, highway expansion joints, road roll,
 * tire scrub, wind rush, and race start/lap cues.
 */

const FORMANT_PRESETS = {
  i6:  { lowFreq: 145, lowGain: 4.5, midFreq: 490, midGain: 3.6, hiFreq: 1350, hiGain: 3.2, lpBase: 1400, lpMax: 4400 },
  v6:  { lowFreq: 165, lowGain: 3.6, midFreq: 580, midGain: 4.4, hiFreq: 1650, hiGain: 4.5, lpBase: 1700, lpMax: 5200 },
  v8:  { lowFreq: 105, lowGain: 6.5, midFreq: 360, midGain: 4.0, hiFreq: 1080, hiGain: 2.8, lpBase: 1150, lpMax: 3700 },
  v10: { lowFreq: 175, lowGain: 3.2, midFreq: 640, midGain: 4.8, hiFreq: 1950, hiGain: 5.2, lpBase: 1900, lpMax: 5800 },
};

export class RacingAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.initializing = false;
    this.profile = 'i6';
    this.nodes = null;
    this.lastJointBucket = -1;
  }

  async init() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }
    if (this.initializing) return;
    this.initializing = true;

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.48;

      // Warm master compressor so loud pops & V10 scream never clip harsh
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      master.connect(comp).connect(ctx.destination);

      // Load our 4-stroke physical AudioWorklet
      await ctx.audioWorklet.addModule('./js/engine-worklet.js');
      const engineNode = new AudioWorkletNode(ctx, 'gt3-engine-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      // Multi-band exhaust formant & cabinet sculpting chain
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 38;

      const eqLow = ctx.createBiquadFilter();
      eqLow.type = 'peaking';
      eqLow.Q.value = 1.25;

      const eqMid = ctx.createBiquadFilter();
      eqMid.type = 'peaking';
      eqMid.Q.value = 1.5;

      const eqHi = ctx.createBiquadFilter();
      eqHi.type = 'peaking';
      eqHi.Q.value = 1.9;

      const loadLP = ctx.createBiquadFilter();
      loadLP.type = 'lowpass';
      loadLP.frequency.value = 1800;
      loadLP.Q.value = 0.9;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      engineNode
        .connect(hp)
        .connect(eqLow)
        .connect(eqMid)
        .connect(eqHi)
        .connect(loadLP)
        .connect(engineGain)
        .connect(master);

      // Shared stereo noise buffer for road tire roll, tire screech, and highway wind
      const noiseLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(2, noiseLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = noiseBuf.getChannelData(ch);
        for (let i = 0; i < noiseLen; i++) d[i] = Math.random() * 2 - 1;
      }

      // Asphalt road rolling tire hum (adds huge Forza-style speed weight!)
      const roadSrc = ctx.createBufferSource();
      roadSrc.buffer = noiseBuf;
      roadSrc.loop = true;
      const roadBP = ctx.createBiquadFilter();
      roadBP.type = 'bandpass';
      roadBP.frequency.value = 160;
      roadBP.Q.value = 0.7;
      const roadGain = ctx.createGain();
      roadGain.gain.value = 0;
      roadSrc.connect(roadBP).connect(roadGain).connect(master);
      roadSrc.start();

      // Tire scrub / drift squeal (dual resonant narrow bands, realistic rubber howl)
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechBP = ctx.createBiquadFilter();
      screechBP.type = 'bandpass';
      screechBP.frequency.value = 1180;
      screechBP.Q.value = 7.5;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechBP).connect(screechGain).connect(master);
      screechSrc.start();

      // Aerodynamic wind rush at high highway speeds (160–290 km/h)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windBP = ctx.createBiquadFilter();
      windBP.type = 'bandpass';
      windBP.frequency.value = 520;
      windBP.Q.value = 0.65;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windBP).connect(windGain).connect(master);
      windSrc.start();

      this.nodes = {
        master,
        engineNode,
        eqLow,
        eqMid,
        eqHi,
        loadLP,
        engineGain,
        roadBP,
        roadGain,
        screechBP,
        screechGain,
        windBP,
        windGain,
        noiseBuf,
      };
      this.ready = true;
      this.setProfile(this.profile);
    } catch (err) {
      console.warn('AudioWorklet init error:', err);
    } finally {
      this.initializing = false;
    }
  }

  setProfile(key) {
    this.profile = FORMANT_PRESETS[key] ? key : 'i6';
    if (!this.ready) return;
    const f = FORMANT_PRESETS[this.profile];
    const t = this.ctx.currentTime;
    this.nodes.eqLow.frequency.setValueAtTime(f.lowFreq, t);
    this.nodes.eqLow.gain.setValueAtTime(f.lowGain, t);
    this.nodes.eqMid.frequency.setValueAtTime(f.midFreq, t);
    this.nodes.eqMid.gain.setValueAtTime(f.midGain, t);
    this.nodes.eqHi.frequency.setValueAtTime(f.hiFreq, t);
    this.nodes.eqHi.gain.setValueAtTime(f.hiGain, t);
    this.nodes.engineNode.port.postMessage({ type: 'profile', profile: this.profile });
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ready) {
      this.nodes.master.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.04);
    }
  }

  silenceEngine() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.nodes.engineGain.gain.setTargetAtTime(0, t, 0.08);
    this.nodes.roadGain.gain.setTargetAtTime(0, t, 0.08);
    this.nodes.screechGain.gain.setTargetAtTime(0, t, 0.08);
    this.nodes.windGain.gain.setTargetAtTime(0, t, 0.08);
  }

  updateRaceSound({ rpm, throttle, speed, slipRatio, boost, kerbIntensity, trackS, onLimiter }) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const absSpd = Math.abs(speed);
    const rpmNorm = Math.max(0, Math.min(1.1, (rpm - 1100) / 7600));
    const f = FORMANT_PRESETS[this.profile];

    // Feed AudioWorklet parameters smoothly
    const params = this.nodes.engineNode.parameters;
    params.get('rpm').setTargetAtTime(rpm, t, 0.018);
    params.get('throttle').setTargetAtTime(throttle, t, 0.025);
    params.get('speed').setTargetAtTime(absSpd, t, 0.03);
    params.get('load').setTargetAtTime(0.25 + throttle * 0.85 + (boost ? 0.35 : 0), t, 0.03);
    params.get('boost').setTargetAtTime(boost ? 1 : 0, t, 0.04);
    params.get('limiter').setTargetAtTime(onLimiter ? 1 : 0, t, 0.01);

    // Exhaust muffler opens dramatically on full throttle & high RPM
    const cutoff = f.lpBase + (f.lpMax - f.lpBase) * (throttle * 0.58 + rpmNorm * 0.42) + (boost ? 650 : 0);
    this.nodes.loadLP.frequency.setTargetAtTime(Math.min(7200, cutoff), t, 0.035);

    const engVol = 0.56 + throttle * 0.34 + rpmNorm * 0.16;
    this.nodes.engineGain.gain.setTargetAtTime(engVol, t, 0.04);

    // Concrete tollway rolling tire hum
    const roadVol = Math.min(0.20, (absSpd / 75) * 0.18 + kerbIntensity * 0.14);
    this.nodes.roadGain.gain.setTargetAtTime(roadVol, t, 0.05);
    this.nodes.roadBP.frequency.setTargetAtTime(110 + absSpd * 3.2 + kerbIntensity * 90, t, 0.05);

    // Tire scrub / drift squeal
    const screech = absSpd > 14 ? Math.max(0, slipRatio - 0.34) * 0.24 : 0;
    this.nodes.screechGain.gain.setTargetAtTime(Math.min(0.18, screech), t, 0.05);
    this.nodes.screechBP.frequency.setTargetAtTime(980 + Math.min(540, absSpd * 6.5), t, 0.06);

    // Wind rush above 110 km/h (30 m/s)
    const windVol = Math.max(0, (absSpd - 28) / 55) * 0.22;
    this.nodes.windGain.gain.setTargetAtTime(Math.min(0.24, windVol), t, 0.08);
    this.nodes.windBP.frequency.setTargetAtTime(340 + absSpd * 9.5, t, 0.08);

    // Authentic Tol Trans Jawa concrete expansion joint "ba-dum" every 35 meters!
    if (absSpd > 16 && Number.isFinite(trackS)) {
      const bucket = Math.floor(trackS / 35);
      if (bucket !== this.lastJointBucket) {
        this.lastJointBucket = bucket;
        this.playExpansionJoint(Math.min(1, absSpd / 70));
      }
    }
  }

  playExpansionJoint(intensity) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Double axle thump (front axle -> 45ms later rear axle!)
    for (const delay of [0, 0.045]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76, t + delay);
      osc.frequency.exponentialRampToValueAtTime(36, t + delay + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085 * intensity, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.065);
      osc.connect(g).connect(this.nodes.master);
      osc.start(t + delay);
      osc.stop(t + delay + 0.07);
    }
  }

  playShiftPop() {
    if (!this.ready || this.muted) return;
    this.nodes.engineNode.port.postMessage({ type: 'shift' });
    // Add punchy external titanium crackle transient
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.nodes.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    src.connect(bp).connect(g).connect(this.nodes.master);
    src.start(t);
    src.stop(t + 0.095);
  }

  playImpact(intensity = 0.5) {
    if (!this.ready || this.muted || intensity < 0.08) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(105, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.45, intensity * 0.42), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
    osc.connect(g).connect(this.nodes.master);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  playBeep(freq = 540, duration = 0.14, gainVal = 0.22) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(this.nodes.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }
}
