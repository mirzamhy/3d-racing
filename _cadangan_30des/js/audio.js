/**
 * Tata suara balap. Semua sumber masuk ke satu ruang yang sama:
 *   mesin pemain, mesin lawan, kendaraan tol, ban, angin, benturan -> pantulan jalan -> perekat (kompresor) -> pembatas.
 * Kamera ikut menentukan telinga: di luar knalpot dominan, di kokpit induksi dan gigi menonjol dan dunia luar teredam.
 */
const LUAR = { knalpot: 1.0, mekanis: 0.34, redam: 17000, angin: 0.75, luar: 1, ruang: 1 };
const DALAM = { knalpot: 0.80, mekanis: 1.9, redam: 1700, angin: 0.55, luar: 0.42, ruang: 0.35 };
const KAP = { knalpot: 1.0, mekanis: 1.2, redam: 7500, angin: 0.75, luar: 0.8, ruang: 0.7 };
const N_LAWAN = 3, N_LALIN = 3, C_SUARA = 340;
const jepit = (x, a, b) => (x < a ? a : x > b ? b : x);

export class RacingAudio {
  constructor() { this.ctx = null; this.muted = false; this.ready = false; this.initializing = false; this.profile = 'i6'; this.volume = 0.9; this.telinga = { x: 0, z: 0, vx: 0, vz: 0 }; }

  async init() {
    if (this.ready) { if (this.ctx.state === 'suspended') await this.ctx.resume(); return; }
    if (this.initializing) return this.initializing;
    this.initializing = (async () => {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); await this.bangun(this.ctx); this.ready = true; this.ctx.resume(); } catch (e) { console.warn('Audio gagal dimulai:', e); }
    })();
    await this.initializing; this.initializing = false;
  }

  /** Menyusun graf. Dipisah agar bisa dirender luring oleh skrip uji. */
  async bangun(ctx) {
    this.ctx = ctx; await ctx.audioWorklet.addModule(new URL('./engine-worklet.js', import.meta.url));
    const G = (v = 0, ke = null) => { const g = ctx.createGain(); g.gain.value = v; if (ke) g.connect(ke); return g; };
    const F = (type, f, q = 0.7, gain = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; };
    const n = (this.n = {});

    n.master = G(this.muted ? 0 : this.volume); const batas = ctx.createDynamicsCompressor(); Object.assign(batas.threshold, { value: -3 }); batas.knee.value = 0; batas.ratio.value = 20; batas.attack.value = 0.001; batas.release.value = 0.09;
    const lem = ctx.createDynamicsCompressor(); lem.threshold.value = -17; lem.knee.value = 12; lem.ratio.value = 2.6; lem.attack.value = 0.018; lem.release.value = 0.22;
    const bawah = F('lowshelf', 90, 0.7, 2.0), atas = F('highshelf', 7500, 0.7, -1.5), potong = F('highpass', 28);
    n.bus = G(1); n.bus.connect(potong).connect(bawah).connect(atas).connect(lem).connect(batas).connect(n.master).connect(ctx.destination);
    n.luar = G(1, n.bus); // semua yang terjadi di luar kabin

    // Pantulan: aspal dan pembatas beton (pendek), gerbang dan kolong jembatan (panjang)
    n.kirim = G(1); const pendek = ctx.createConvolver(), lorong = ctx.createConvolver(); pendek.buffer = this._gema(ctx, 0.42, [[0.011, 0.55], [0.019, 0.42], [0.034, 0.30], [0.052, 0.20]], 0.12, 4200); lorong.buffer = this._gema(ctx, 1.7, [[0.013, 0.7], [0.021, 0.62], [0.031, 0.5], [0.044, 0.42], [0.061, 0.34]], 0.42, 3000);
    n.gPendek = G(0.20, n.bus); n.gLorong = G(0, n.bus); n.kirim.connect(pendek).connect(n.gPendek); n.kirim.connect(lorong).connect(n.gLorong);

    const derau = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = derau.getChannelData(c); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a += (w - a) * 0.02; b += (w - b) * 0.2; d[i] = w * 0.42 + b * 0.8 + a * 3.0; } } n.derau = derau;
    const sumber = (rate = 1) => { const s = ctx.createBufferSource(); s.buffer = derau; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2.5); return s; };
    const lapis = (type, f, q, ke = n.bus, rate = 1) => { const b = F(type, f, q), g = G(0, ke); sumber(rate).connect(b).connect(g); return { b, g }; };

    // Mesin pemain
    n.mesin = new AudioWorkletNode(ctx, 'mesin-gt3', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 1], processorOptions: { profil: this.profile } });
    n.knalpot = G(0); n.redam = F('lowpass', 17000, 0.6); n.badan = F('peaking', 210, 0.9, 0); n.mekanis = G(0); n.mesin.connect(n.knalpot, 0).connect(n.redam).connect(n.badan).connect(n.bus); n.mesin.connect(n.mekanis, 1).connect(n.bus); n.knalpot.connect(n.kirim);

    // Ban, jalan, angin
    n.guling = lapis('bandpass', 170, 0.6); n.desis = lapis('bandpass', 1100, 0.5); n.basah = lapis('highpass', 2600, 0.4); n.angin = lapis('bandpass', 460, 0.45); n.siul = lapis('bandpass', 1900, 1.6);
    n.gesek = lapis('bandpass', 2300, 1.2, n.bus, 0.8); n.gesekB = lapis('bandpass', 620, 2.5, n.bus, 0.6);
    // Decit: dua nada karet yang saling bergeser, dikabur derau; bukan derau tersaring semata
    n.decit = [0, 1].map((i) => { const g = G(0, n.luar), h = F('bandpass', 900, 2.2), bentuk = ctx.createWaveShaper(); bentuk.curve = Float32Array.from({ length: 257 }, (_, k) => Math.tanh((k / 128 - 1) * 2.4)); const o = [1, 1.013, 2.02].map((r, j) => { const s = ctx.createOscillator(); s.type = 'sawtooth'; const a = G([0.5, 0.42, 0.16][j], bentuk); s.connect(a); s.start(); return { s, r }; }); const am = G(0.35); const mod = sumber(0.05 + i * 0.02), mg = G(140); mod.connect(mg); for (const q of o) mg.connect(q.s.detune); bentuk.connect(h).connect(am).connect(g); const kasar = F('bandpass', 1500, 1.1); sumber(1.1).connect(kasar).connect(G(0.32, g)); g.connect(n.kirim); return { g, h, o, kasar }; });
    // Marka getar: denyut menurut laju
    n.getar = G(0, n.bus); const gf = F('lowpass', 420, 1.1); n.getarO = ctx.createOscillator(); n.getarO.type = 'square'; n.getarO.connect(G(0.5, gf)); gf.connect(n.getar); n.getarO.start();

    // Lawan dan kendaraan tol: letak kiri-kanan, jarak, dan doppler
    const spasial = () => { const pan = ctx.createStereoPanner(), lp = F('lowpass', 12000, 0.5), g = G(0); g.connect(lp).connect(pan); pan.connect(n.luar); g.connect(n.kirim); return { g, lp, pan }; };
    n.lawan = Array.from({ length: N_LAWAN }, () => { const w = new AudioWorkletNode(ctx, 'mesin-gt3', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { profil: 'i6', ringan: true } }), s = spasial(); w.connect(s.g); return { w, ...s, id: null }; });
    n.lalin = Array.from({ length: N_LALIN }, () => { const s = spasial(), b = F('bandpass', 420, 0.6), src = sumber(1), d = ctx.createOscillator(), dg = G(0.16, s.g), dl = F('lowpass', 260, 0.8); d.type = 'sawtooth'; d.frequency.value = 38; d.connect(dl).connect(dg); d.start(); src.connect(b).connect(s.g); return { ...s, b, src, d, dg, id: null }; });
    this.setProfile(this.profile);
  }

  _gema(ctx, dur, awal, ekor, terang) {
    const sr = ctx.sampleRate, N = Math.floor(dur * sr), b = ctx.createBuffer(2, N, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; const k = 1 - Math.exp(-2 * Math.PI * terang / sr); for (let i = 0; i < N; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = t > 0.008 ? lp * ekor * Math.exp(-t * 6.2 / dur) * 0.30 : 0; } for (const [t, g] of awal) { const i0 = Math.floor((t * (1 + (c ? 0.13 : 0))) * sr); for (let j = 0; j < 40; j++) if (i0 + j < N) d[i0 + j] += g * Math.exp(-j / 9) * (j % 2 ? -0.22 : 0.42); } }
    return b;
  }

  setProfile(p) { this.profile = p; if (this.n?.mesin) this.n.mesin.port.postMessage({ jenis: 'profil', profil: p }); }
  setMuted(m) { this.muted = m; if (this.ready) this.n.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.04); }

  _set(p, v, tc = 0.03) { p.setTargetAtTime(v, this.ctx.currentTime, tc); }

  silenceEngine() {
    if (!this.ready) return; const n = this.n; for (const g of [n.knalpot, n.mekanis, n.guling.g, n.desis.g, n.basah.g, n.angin.g, n.siul.g, n.gesek.g, n.gesekB.g, n.getar, ...n.decit.map((d) => d.g), ...n.lawan.map((l) => l.g), ...n.lalin.map((l) => l.g)]) this._set(g.gain, 0, 0.08);
  }

  /**
   * s: keadaan fisika pemain. dunia: { kamera:{x,z,vx,vz,kx,kz}, mode, lawan:[state], lalin:[kendaraan], track }.
   */
  updateRaceSound(s, dunia = {}) {
    if (!this.n || (this.ready && this.muted)) return; const n = this.n, v = Math.abs(s.speed || 0), red = s.spec?.physics.redlineRpm || 8000, x = jepit(s.rpm / red, 0, 1.05), gas = s.bebanMesin ?? s.throttle ?? 0;
    const M = dunia.mode === 'KOKPIT' ? DALAM : dunia.mode === 'KAP' ? KAP : LUAR, basah = dunia.track?.basah || 0;
    const P = n.mesin.parameters; this._set(P.get('rpm'), s.rpm, 0.008); this._set(P.get('gas'), gas, 0.012); this._set(P.get('laju'), v, 0.03); this._set(P.get('boost'), s.boost ? 1 : 0, 0.05); P.get('batas').setValueAtTime(s.onLimiter ? 1 : 0, this.ctx.currentTime);
    this._set(n.knalpot.gain, 1.15 * M.knalpot, 0.05); this._set(n.mekanis.gain, 0.62 * M.mekanis, 0.05); this._set(n.redam.frequency, M.redam, 0.06); this._set(n.badan.gain, M === DALAM ? 5 : 0, 0.1); this._set(n.luar.gain, M.luar, 0.06);

    // Ruang di sekitar: kolong jembatan, gerbang, atau jalan terbuka
    let tutup = 0; if (dunia.track) { const T = dunia.track, d = (a) => Math.abs(T.deltaS ? T.deltaS(s.trackS, a) : s.trackS - a); for (const a of T.jalan.lintasAtas) tutup = Math.max(tutup, 1 - jepit((d(a) - 8) / 16, 0, 1)); for (const a of T.jalan.gerbang) tutup = Math.max(tutup, 0.75 * (1 - jepit((d(a) - 9) / 18, 0, 1))); }
    this._set(n.gLorong.gain, tutup * 0.75 * M.ruang, 0.05); this._set(n.gPendek.gain, (0.16 + 0.10 * jepit(Math.abs(s.lateral || 0) / 6, 0, 1)) * M.ruang, 0.1);

    const u = v / 75, bahu = s.surface === 'BAHU JALAN' ? 1 : 0;
    this._set(n.guling.g.gain, Math.min(0.55, 0.42 * u ** 1.1 + bahu * u * 0.35) * (M === DALAM ? 1.25 : 1), 0.06); this._set(n.guling.b.frequency, 95 + v * 2.2 + bahu * 120, 0.06);
    this._set(n.desis.g.gain, 0.09 * u * (1 + bahu) * M.luar, 0.06); this._set(n.desis.b.frequency, 700 + v * 9, 0.06); this._set(n.basah.g.gain, basah > 0.5 ? 0.22 * u ** 1.2 * M.luar : 0, 0.08);
    this._set(n.angin.g.gain, 0.50 * u * u * M.angin * (s.slipstream ? 0.7 : 1), 0.08); this._set(n.angin.b.frequency, 260 + v * 7, 0.1); this._set(n.siul.g.gain, 0.055 * u ** 3 * M.angin, 0.1); this._set(n.siul.b.frequency, 1300 + v * 14, 0.1);

    [s.slipF || 0, s.slipR || 0].forEach((sl, i) => { const d = n.decit[i], k = v > 4 || (i && (s.wR || 0) * 0.35 - v > 3) ? jepit((sl - 0.90) / 1.0, 0, 1) : 0, f = (i ? 640 : 780) + 210 * jepit(1.6 - sl, -0.6, 0.6) + v * 2.6; this._set(d.g.gain, k ** 1.3 * 0.20 * (basah > 0.5 ? 0.12 : 1), k > 0 ? 0.035 : 0.09); for (const o of d.o) this._set(o.s.frequency, f * o.r, 0.05); this._set(d.h.frequency, f * 1.35, 0.05); this._set(d.kasar.frequency, f * 1.9, 0.05); });
    this._set(n.getar.gain, (s.kerbIntensity || 0) * 0.30, 0.02); this._set(n.getarO.frequency, jepit(v / 0.6, 8, 130), 0.03);
    const gs = (s.wallScrape || 0) * jepit(v / 25, 0, 1); this._set(n.gesek.g.gain, gs * 0.42, 0.03); this._set(n.gesekB.g.gain, gs * 0.5, 0.03);
    if (s.sambungan) { this._sambungan(jepit(v / 70, 0, 1), v, s.spec); s.sambungan = 0; }
    if (dunia.kamera) this._sekitar(dunia, M);
  }

  _letak(node, k, x, z, vx, vz, kuat, dekat, tc = 0.03) {
    const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz) + 0.1, sisi = (dx * k.kx + dz * k.kz) / d, vr = ((vx - k.vx) * dx + (vz - k.vz) * dz) / d;
    this._set(node.g.gain, kuat * dekat / (dekat + d) * (d > 260 ? Math.max(0, 1 - (d - 260) / 120) : 1), tc); this._set(node.pan.pan, jepit(sisi * 0.85, -0.9, 0.9), tc); this._set(node.lp.frequency, jepit(16000 * Math.exp(-d / 90), 700, 15000), tc); return jepit(C_SUARA / (C_SUARA + vr), 0.6, 1.7);
  }
  _sekitar({ kamera: k, lawan = [], lalin = [] }) {
    const n = this.n; n.lawan.forEach((l, i) => { const s = lawan[i]; if (!s) { this._set(l.g.gain, 0, 0.1); return; } if (l.id !== s) { l.id = s; l.w.port.postMessage({ jenis: 'profil', profil: s.spec.soundProfile }); l.lama = s.shiftPopTimer; }
      const dop = this._letak(l, k, s.pos.x, s.pos.z, s.vel.x, s.vel.z, 1.5, 7), P = l.w.parameters; this._set(P.get('rpm'), s.rpm, 0.012); this._set(P.get('gas'), s.bebanMesin, 0.02); this._set(P.get('nada'), dop, 0.03); if (s.shiftPopTimer > 0.2 && !(l.lama > 0.2)) l.w.port.postMessage({ jenis: s.shiftDir > 0 ? 'naik' : 'turun' }); l.lama = s.shiftPopTimer; });
    n.lalin.forEach((l, i) => { const t = lalin[i]; if (!t) { this._set(l.g.gain, 0, 0.1); return; } const vx = -Math.sin(t.yaw) * t.v, vz = -Math.cos(t.yaw) * t.v, besar = t.jenis.m > 5000 ? 1 : 0; const ganti = l.id !== t; if (ganti) l.id = t;
      const rel = Math.hypot(vx - k.vx, vz - k.vz), dop = this._letak(l, k, t.pos.x, t.pos.z, vx, vz, (0.10 + 0.013 * rel) * (besar ? 1.5 : 1), 3.2, ganti ? 0.12 : 0.025); this._set(l.b.frequency, (besar ? 300 : 460) * dop + rel * 3, 0.03); this._set(l.src.playbackRate, dop, 0.03); this._set(l.d.frequency, (besar ? 36 : 62) * dop * (0.8 + t.v / 60), 0.03); this._set(l.dg.gain, besar ? 0.55 : 0.12, 0.1); });
  }

  _pukul(t, { f0 = 90, f1 = 40, dur = 0.08, kuat = 0.2, derau = 0, fd = 400, q = 0.8, ke = null }) {
    const c = this.ctx, tuju = ke || this.n.bus;
    if (f0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(kuat, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(tuju); o.start(t); o.stop(t + dur + 0.02); }
    if (derau) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.n.derau; b.type = 'bandpass'; b.frequency.value = fd; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(derau, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0008, t + dur * 1.3); s.connect(b).connect(g); g.connect(tuju); g.connect(this.n.kirim); s.start(t, Math.random() * 2.5); s.stop(t + dur * 1.3 + 0.03); }
  }
  _sambungan(k, v, spec) { const t = this.ctx.currentTime; for (const [d, a] of [[0, 1], [(spec?.physics.wheelbase || 2.7) / Math.max(12, v), 0.85]]) this._pukul(t + d, { f0: 82, f1: 44, dur: 0.075, kuat: 0.17 * k * a, derau: 0.16 * k * a, fd: 330 }); }

  playShiftPop(arah = 1) { if (!this.n || this.muted) return; const t = this.ctx.currentTime; this.n.mesin.port.postMessage({ jenis: arah > 0 ? 'naik' : 'turun' }); this._pukul(t, { f0: 140, f1: 70, dur: 0.045, kuat: 0.10, derau: 0.10, fd: 1900, q: 1.4 }); }
  playImpact(k = 0.5) {
    if (!this.n || this.muted || k < 0.04) return; const t = this.ctx.currentTime; if (t - (this._akhir || -1) < 0.09) return; this._akhir = t; const a = Math.min(1, 0.25 + k);
    this._pukul(t, { f0: 120, f1: 34, dur: 0.24, kuat: 0.55 * a, derau: 0.65 * a, fd: 260, q: 0.6 }); this._pukul(t + 0.006, { f0: 0, dur: 0.16, derau: 0.45 * a, fd: 1500, q: 0.9 });
    if (k > 0.2) for (let i = 0; i < 4 + k * 6; i++) this._pukul(t + 0.03 + Math.random() * 0.35, { f0: 0, dur: 0.03 + Math.random() * 0.05, derau: 0.16 * k, fd: 2500 + Math.random() * 3500, q: 5 });
  }
  /** Desir saat menyalip tipis: pan bergerak dari depan ke belakang lewat sisi yang dilewati. */
  playWhoosh(sisi = 1, k = 1) {
    if (!this.n || this.muted) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.n.derau; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(260, t + 0.42); p.pan.value = 0.75 * sisi; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.8 * k, t + 0.07); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.5); s.connect(b).connect(g).connect(p).connect(this.n.luar); s.start(t, Math.random() * 2); s.stop(t + 0.55);
  }
  playBeep(f = 540, dur = 0.14, k = 0.22) {
    if (!this.n || this.muted) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(); o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = 0.18; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + 0.006); g.gain.setValueAtTime(k, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.12); o.connect(g); o2.connect(g2).connect(g); g.connect(this.n.bus); g.connect(this.n.kirim); for (const q of [o, o2]) { q.start(t); q.stop(t + dur + 0.14); }
  }
}
