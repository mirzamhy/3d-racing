/**
 * Mesin dari pulsa pembuangan, bukan dari osilator.
 * Tiap silinder melepas pulsa tekanan pada sudut engkolnya sendiri -> header dengan panjang berbeda ->
 * pipa per bank (waveguide, pantulan terbalik di ujung terbuka) -> knalpot -> radiasi ke udara.
 * Deru gas, induksi, girboks gigi lurus, dan turbo menempel pada pulsa dan putaran yang sama.
 * Keluaran 0 = knalpot (stereo), keluaran 1 = induksi + mekanis (mono, menonjol di kokpit).
 */
const MESIN = {
  // api: sudut pengapian (derajat engkol), bank, header (ms), pipa (m), balik = kekuatan pantulan
  i6: { api: [0, 120, 240, 360, 480, 600], bank: [0, 1, 0, 1, 0, 1], header: [1.9, 2.3, 2.0, 2.2, 1.8, 2.4], pipa: [1.55, 1.63], ekor: 0.52, balik: 0.62, tajam: 0.42, kasar: 0.42, tabrak: 1.5, campur: [1, 0.86], turbo: 0.8, induksi: 0.45, gigi: 0.8, resInd: 330, lv: 1.45 },
  v6: { api: [0, 120, 240, 360, 480, 600], bank: [0, 1, 0, 1, 0, 1], header: [1.3, 1.35, 1.5, 1.42, 1.38, 1.55], pipa: [1.10, 1.14], ekor: 0.40, balik: 0.66, tajam: 0.62, kasar: 0.58, tabrak: 1.8, campur: [1, 0.92], turbo: 0.9, induksi: 0.5, gigi: 0.9, resInd: 460, lv: 0.95 },
  v8: { api: [0, 90, 180, 270, 360, 450, 540, 630], bank: [0, 1, 0, 0, 1, 0, 1, 1], header: [1.7, 1.9, 1.75, 2.1, 1.8, 2.0, 1.65, 2.05], pipa: [1.95, 2.10], ekor: 0.58, balik: 0.70, tajam: 0.70, kasar: 0.62, tabrak: 2.1, campur: [1, 0.72], turbo: 0, induksi: 0.75, gigi: 0.85, resInd: 260, lv: 0.95 },
  v10: { api: [0, 54, 144, 198, 288, 342, 432, 486, 576, 630], bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], header: [1.25, 1.3, 1.35, 1.28, 1.4, 1.33, 1.22, 1.37, 1.3, 1.42], pipa: [0.98, 1.02], ekor: 0.36, balik: 0.66, tajam: 1.0, kasar: 0.42, tabrak: 2.0, campur: [1, 0.74], turbo: 0, induksi: 1.0, gigi: 0.95, resInd: 520, lv: 0.85 },
  // RB26: enam silinder segaris, dua turbo kecil. flat4: header kiri dan kanan tidak sama panjang, jadi pulsanya pincang dan bergemuruh.
  rb26: { api: [0, 120, 240, 360, 480, 600], bank: [0, 0, 0, 1, 1, 1], header: [1.6, 1.75, 1.68, 1.66, 1.78, 1.62], pipa: [1.30, 1.36], ekor: 0.60, balik: 0.66, tajam: 0.58, kasar: 0.36, tabrak: 1.6, campur: [1, 0.95], turbo: 1.0, induksi: 0.55, gigi: 0.45, resInd: 380, lv: 1.25 },
  flat4: { api: [0, 180, 360, 540], bank: [0, 0, 1, 1], header: [1.8, 2.1, 3.9, 4.3], pipa: [1.75, 1.90], ekor: 0.62, balik: 0.60, tajam: 0.50, kasar: 0.50, tabrak: 1.7, campur: [1, 0.80], turbo: 0.7, induksi: 0.45, gigi: 0.40, resInd: 300, lv: 1.35 },
  i4s: { api: [0, 180, 360, 540], bank: [0, 1, 0, 1], header: [1.5, 1.6, 1.55, 1.48], pipa: [1.25, 1.30], ekor: 0.45, balik: 0.62, tajam: 0.80, kasar: 0.46, tabrak: 1.8, campur: [1, 0.90], turbo: 0, induksi: 1.0, gigi: 0.45, resInd: 420, lv: 1.15 },
  i4: { api: [0, 180, 360, 540], bank: [0, 1, 0, 1], header: [1.3, 1.4, 1.35, 1.32], pipa: [1.60, 1.64], ekor: 0.70, balik: 0.48, tajam: 0.35, kasar: 0.34, tabrak: 1.1, campur: [1, 0.96], turbo: 0, induksi: 0.65, gigi: 0.30, resInd: 340, lv: 1.10 },
};
const NT = 2048, C_GAS = 560;

function buatTabel(naik, turun, dorong) { // pulsa buang dalam derajat engkol: letupan awal lalu dorongan piston
  const t = new Float32Array(NT + 1); let r = 0;
  for (let i = 0; i < NT; i++) { const x = i / NT * 720; t[i] = (x < naik ? Math.sin(Math.PI * x / (2 * naik)) ** 2 : Math.exp(-(x - naik) / turun)) + (x > 20 && x < 220 ? dorong * Math.sin(Math.PI * (x - 20) / 200) : 0); r += t[i] / NT; }
  for (let i = 0; i < NT; i++) t[i] -= r; t[NT] = t[0]; return t;
}
const T_HALUS = buatTabel(34, 46, 0.30), T_TAJAM = buatTabel(9, 30, 0.22);

class Pipa { // waveguide dengan tunda pecahan dan redaman di pantulan
  constructor(n = 2048) { this.b = new Float32Array(n); this.m = n - 1; this.i = 0; this.lp = 0; }
  langkah(x, tunda, balik, redam) { const r = this.i - tunda, k = Math.floor(r), f = r - k, a = this.b[k & this.m], b = this.b[(k + 1) & this.m], y = a + (b - a) * f; this.lp += (y - this.lp) * redam; const v = x - this.lp * balik; this.b[this.i & this.m] = v > 6 ? 6 : v < -6 ? -6 : v; this.i++; return y; }
}
class Biquad { constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.a1 = this.a2 = this.b0 = 0; }
  bp(f, q, sr) { const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; this.b0 = al / a0; this.a1 = -2 * Math.cos(w) / a0; this.a2 = (1 - al) / a0; }
  p(x) { const y = this.b0 * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }

class MesinGT3 extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue, minValue, maxValue) => ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' });
    return [p('rpm', 1200, 200, 12000), p('gas', 0, 0, 1), p('laju', 0, 0, 120), p('boost', 0, 0, 1), p('batas', 0, 0, 1), p('nada', 1, 0.5, 2)];
  }
  constructor(o) {
    super(); const s = o?.processorOptions || {}; this.m = MESIN[s.profil] || MESIN.i6; this.ringan = !!s.ringan; this.th = Math.random() * 720;
    this.amp = new Float32Array(12).fill(0.3); this.pA = new Pipa(); this.pB = new Pipa(); this.eA = new Pipa(1024); this.eB = new Pipa(1024);
    this.rpm = 1200; this.gas = 0; this.potong = 0; this.ledak = 0; this.letus = new Float32Array(2); this.lt = new Float32Array(2); this.sd = 0x2f6b1a3; this.n1 = 0; this.n2 = 0; this.pk = 0;
    this.l1 = this.l2 = this.r1 = this.r2 = 0; this.dA = this.dB = this.hA = this.hB = this.hoA = this.hoB = 0; this.fw = 0; this.fk = 0; this.spul = 0; this.ft = 0; this.bov = 0; this.gasLama = 0; this.goyang = 0; this.goyangT = 0;
    this.bi = new Biquad(); this.bi2 = new Biquad(); this.br = new Biquad(); this.br2 = new Biquad(); this.bt = new Biquad(); this.hidup = true;
    this.port.onmessage = (e) => { const d = e.data; if (d.jenis === 'profil') { this.m = MESIN[d.profil] || this.m; } else if (d.jenis === 'naik') { this.potong = 0.055 * sampleRate; this.ledak = 1; if (this.m.turbo) this.bov = Math.max(this.bov, this.spul * 0.35); } else if (d.jenis === 'turun') { this.potong = 0.02 * sampleRate; this.ledak = 0.45; } else if (d.jenis === 'mati') this.hidup = false; };
  }
  acak() { let x = this.sd; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.sd = x; return x * 4.656612873e-10; }
  process(_, out, P) {
    const L = out[0][0], Rr = out[0][1] || L, M = out[1]?.[0], n = L.length, sr = sampleRate, m = this.m, api = m.api, nc = api.length;
    const rpmT = P.rpm[0], gasT = P.gas[0], laju = P.laju[0], boost = P.boost[0], batas = P.batas[0] > 0.5, nada = P.nada[0];
    const x = Math.min(1.1, this.rpm / 8000), g0 = this.gas;
    // turbo: berputar naik pelan, turun lebih pelan
    if (m.turbo) { const t = (0.12 + 0.88 * g0) * Math.min(1, x * 1.35); this.spul += (t - this.spul) * (t > this.spul ? 0.0035 : 0.0016) * (n / 128); if (this.gasLama - gasT > 0.10 && this.spul > 0.45) this.bov = Math.min(1, this.bov + this.spul * 0.5); }
    this.gasLama += (gasT - this.gasLama) * 0.2;
    const balik = m.balik * (0.80 + 0.20 * g0), redam = 0.30 + 0.34 * g0 + 0.10 * x, dA = m.pipa[0] * 2 / C_GAS * sr / nada, dB = m.pipa[1] * 2 / C_GAS * sr / nada, dE = m.ekor * 2 / C_GAS * sr / nada;
    const drv = 0.75 + m.tabrak * (0.25 + 0.75 * g0) * (0.55 + 0.45 * x), rendah = Math.max(0, 1 - 2.4 * x), cepat = 1 + 1.8 * Math.max(0, 1 - 1.6 * x), langsung = 0.40 - 0.24 * Math.max(0, 1 - 1.3 * x), tj = Math.min(1, m.tajam * (0.60 + 0.40 * g0) + 0.22 * x + 0.40 * rendah);
    const kLP = 1 - Math.exp(-2 * Math.PI * (3300 + 2200 * g0 + 900 * x) / sr);
    this.br.bp(1500 + 900 * x, 0.7, sr); this.br2.bp(3400 + 1500 * x, 0.9, sr); this.bi.bp(m.resInd * (0.8 + 0.5 * x), 1.6, sr); this.bi2.bp(m.resInd * 2.4 * (0.85 + 0.3 * x), 1.8, sr); this.bt.bp(3600 + 4200 * this.spul, 9, sr);
    const kp = Math.exp(-1 / (0.0035 * sr)), kpc = Math.exp(-1 / (0.011 * sr));
    for (let i = 0; i < n; i++) {
      this.rpm += (rpmT - this.rpm) * 0.0016; this.gas += (gasT - this.gas) * 0.0011; const g = this.gas;
      if ((i & 31) === 0) { this.goyangT = this.acak(); } this.goyang += (this.goyangT - this.goyang) * 0.002; // putaran tidak pernah rata sempurna
      const dps = this.rpm * nada * 6 / sr * (1 + this.goyang * (0.016 - 0.012 * Math.min(1, x * 1.5))), sebelum = this.th; this.th += dps; let lewat = false; if (this.th >= 720) { this.th -= 720; lewat = true; }
      const w = this.acak(); this.n1 += (w - this.n1) * 0.32; this.n2 = w - this.n1;
      if (this.potong > 0) this.potong--;
      let a = 0, b = 0, ind = 0; const dpms = this.rpm * nada * 0.006;
      for (let c = 0; c < nc; c++) {
        const f = api[c];
        if (lewat ? f >= sebelum || f < this.th : f >= sebelum && f < this.th) { // silinder ini menyala: tentukan kekuatan siklusnya
          const mati = this.potong > 0 || (batas && ((this.th * 0.0139 | 0) + c) % 3 !== 0); let k = mati ? 0.10 : (0.17 + 0.30 * rendah * (1 - g) + 0.83 * g + 0.22 * boost) * (1 + 0.13 * this.acak() * (1.25 - 0.6 * g));
          if (!mati && this.ledak > 0.03) { k *= 1 + 0.9 * this.ledak; this.letus[m.bank[c]] += this.ledak * 1.3; this.ledak *= 0.52; }
          if (g < 0.12 && this.rpm > 3600 && Math.abs(this.acak()) < 0.10 * Math.min(1, (this.rpm - 3600) / 2200)) this.letus[m.bank[c]] += 0.5 + 0.9 * Math.abs(this.acak()); // letupan saat gas dilepas
          if (batas && !mati && Math.abs(this.acak()) < 0.4) this.letus[m.bank[c]] += 0.7;
          this.amp[c] = k;
        }
        let d = this.th - f - m.header[c] * dpms; d -= Math.floor(d / 720) * 720; const q = d * (NT / 720), j = q | 0, fr = q - j, h = T_HALUS[j] + (T_HALUS[j + 1] - T_HALUS[j]) * fr, q2 = Math.min(NT - 1, q * cepat), j2 = q2 | 0, t = T_TAJAM[j2] + (T_TAJAM[j2 + 1] - T_TAJAM[j2]) * (q2 - j2), s = (h + (t - h) * tj) * this.amp[c];
        if (m.bank[c]) b += s; else a += s;
        if (M && !this.ringan) { const di = d - 380 - 0; if (di > 0 && di < 200) ind += Math.sin(Math.PI * di / 200) * this.amp[c]; }
      }
      // letupan: kerakan pendek berisi derau, masuk ke pipa sehingga ikut beresonansi
      for (let s = 0; s < 2; s++) { this.lt[s] += (this.letus[s] - this.lt[s]) * 0.09; this.letus[s] *= s ? kp : kp; const v = this.lt[s] * (0.75 + 1.1 * w); if (s) b += v * 1.7; else a += v * 1.7; }
      // deru gas mengikuti aliran
      const al = Math.abs(a) + Math.abs(b), der = (this.br.p(w) * 0.62 + this.br2.p(w) * 0.20) * m.kasar * (0.22 + 0.95 * g) * (0.25 + Math.min(2.2, al)) * (0.35 + 0.65 * x); a += der * 0.55; b += der * 0.5;
      let yA = this.pA.langkah(Math.tanh(a * drv) / Math.sqrt(drv) + a * 0.12, dA, balik, redam), yB = this.pB.langkah(Math.tanh(b * drv) / Math.sqrt(drv) + b * 0.12, dB, balik, redam);
      yA = this.eA.langkah(yA, dE, 0.34, 0.6) * 0.8 + yA * 0.35; yB = this.eB.langkah(yB, dE * 1.04, 0.34, 0.6) * 0.8 + yB * 0.35;
      // radiasi dari ujung pipa: nada tinggi memancar lebih kuat
      const rA = yA - this.dA * 0.86, rB = yB - this.dB * 0.86; this.dA = yA; this.dB = yB; let oA = yA * langsung + rA * 1.15, oB = yB * langsung + rB * 1.15;
      const hA = oA - this.hA + 0.9965 * this.hoA, hB = oB - this.hB + 0.9965 * this.hoB; this.hA = oA; this.hoA = hA; this.hB = oB; this.hoB = hB; oA = hA * m.campur[0]; oB = hB * m.campur[1];
      // dinding knalpot dan udara menelan desis di atas beberapa kHz
      this.l1 += (oA - this.l1) * kLP; this.l2 += (this.l1 - this.l2) * kLP; this.r1 += (oB - this.r1) * kLP; this.r2 += (this.r1 - this.r2) * kLP; oA = this.l2; oB = this.r2;
      const kuat = (0.52 + 3.0 * rendah * (1 - g) + 0.62 * g + 0.22 * x) * m.lv, kiri = (oA * 0.80 + oB * 0.52) * kuat, kanan = (oB * 0.80 + oA * 0.52) * kuat; L[i] = Math.tanh(kiri * 0.62); if (Rr !== L) Rr[i] = Math.tanh(kanan * 0.62);
      if (M) {
        let k = 0;
        if (!this.ringan) { // induksi: hisapan yang menggeram saat gas dibuka
          const id = (ind - 0.8) * (0.7 + 0.5 * this.n1) * (0.12 + 0.88 * g); k += (this.bi.p(id) * 1.1 + this.bi2.p(id + w * 0.22 * g) * 0.8) * m.induksi * (0.4 + 0.7 * x);
          // gigi lurus: dengung menurut putaran poros dan beban, dengan sedikit getar
          this.fw += (laju * 14.2 * nada + 1) / sr; if (this.fw > 1) this.fw -= 1; const p = this.fw * 6.2831853, bb = Math.min(1, laju / 26) * (0.30 + 0.70 * Math.abs(g * 1.25 - 0.25)); k += (Math.sin(p) * 0.45 + Math.sin(p * 2 + 0.6) * 0.30 + Math.sin(p * 3 + this.goyang * 6) * 0.16 + Math.sin(p * 0.5) * 0.18) * (0.80 + 0.35 * this.n1) * bb * m.gigi * 0.075;
          // rantai katup dan rumah mesin
          this.fk += this.rpm * nada * 13.5 / 60 / sr; if (this.fk > 1) this.fk -= 1; k += Math.sin(this.fk * 6.2831853) * this.n2 * 0.035 * (0.3 + x);
        }
        if (m.turbo) { this.ft += (2100 + 6400 * this.spul) * nada / sr; if (this.ft > 1) this.ft -= 1; k += (this.bt.p(w) * 0.20 + Math.sin(this.ft * 6.2831853) * 0.013) * this.spul * this.spul * m.turbo; if (this.bov > 0.003) { this.bov *= 0.99986; k += this.n2 * this.bov * this.bov * 0.30 * (0.62 + 0.38 * Math.sin(this.bov * 95)) * m.turbo; } }
        M[i] = Math.tanh(k * 0.9);
      }
    }
    return this.hidup;
  }
}
registerProcessor('mesin-gt3', MesinGT3);
