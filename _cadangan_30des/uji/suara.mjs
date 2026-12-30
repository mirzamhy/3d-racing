// Merender suara mesin tanpa browser lalu mengukur isinya: node uji/suara.mjs <folder keluaran>
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const out = process.argv[2] || path.join((await import('node:os')).tmpdir(), 'apex-suara'); fs.mkdirSync(out, { recursive: true });
globalThis.sampleRate = 48000; let Kelas; globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } }; globalThis.registerProcessor = (_, k) => { Kelas = k; };
await import('../js/engine-worklet.js');
const wav = (f, ch) => { const n = ch[0].length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(192000, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.max(-1, Math.min(1, ch[c][i])) * 32767 | 0, 44 + i * 4 + c * 2); fs.writeFileSync(f, b); };
// Skenario 14 dtk: langsam, tarikan gigi 2-4, lepas gas, pengereman turun gigi, pembatas putaran
const red = { i6: 7900, v6: 8400, v8: 7600, v10: 8600 };
function skenario(p) { const R = red[p], ev = []; return { ev, f(t) {
  if (t < 1.5) return [1200, 0, 0]; if (t < 3.6) { const u = (t - 1.5) / 2.1; return [R * (0.42 + 0.57 * Math.pow(u, 0.8)), 1, 12 + 22 * u]; }
  if (t < 5.9) { const u = (t - 3.6) / 2.3; return [R * (0.74 + 0.25 * u), 1, 34 + 12 * u]; } if (t < 8.2) { const u = (t - 5.9) / 2.3; return [R * (0.79 + 0.20 * u), 1, 46 + 11 * u]; }
  if (t < 9.2) return [R * (0.95 - 0.10 * (t - 8.2)), 0, 54]; if (t < 9.8) return [R * (0.95 - 0.35 * (t - 9.2)), 0, 46]; if (t < 10.6) return [R * (0.95 - 0.42 * (t - 9.8)), 0, 34]; if (t < 11.5) return [R * 0.45, 0.45, 20]; if (t < 12.5) return [R, 1, 5, 1]; return [1200, 0, 0]; } }; }
const naik = [3.6, 5.9], turun = [9.2, 9.8];
for (const p of process.argv[3] ? [process.argv[3]] : Object.keys(red)) {
  const k = new Kelas({ processorOptions: { profil: p } }), S = skenario(p), N = 48000 * 14, A = [new Float32Array(N), new Float32Array(N)], M = new Float32Array(N); const t0 = process.hrtime.bigint();
  for (let i = 0; i + 128 <= N; i += 128) { const t = i / 48000, [r, g, v, b] = S.f(t); for (const q of naik) if (t >= q && t < q + 128 / 48000) k.port.onmessage({ data: { jenis: 'naik' } }); for (const q of turun) if (t >= q && t < q + 128 / 48000) k.port.onmessage({ data: { jenis: 'turun' } }); k.process([], [[A[0].subarray(i, i + 128), A[1].subarray(i, i + 128)], [M.subarray(i, i + 128)]], { rpm: [r], gas: [g], laju: [v], boost: [0], batas: [b || 0], nada: [1] }); }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6; const rms = (a, x, y) => { let s = 0, m = 0; for (let i = x * 48000 | 0; i < y * 48000; i++) { s += a[i] * a[i]; m = Math.max(m, Math.abs(a[i])); } return [Math.sqrt(s / ((y - x) * 48000)).toFixed(3), m.toFixed(2)]; };
  console.log(p, 'beban CPU', (ms / 140).toFixed(1) + '%', 'langsam', rms(A[0], 0.5, 1.4), 'tarik', rms(A[0], 4, 5.8), 'lepas', rms(A[0], 8.5, 9.1), 'mekanis', rms(M, 4, 5.8));
  const mix = A.map((a) => a.map((s, i) => s * 0.8 + M[i] * 0.35)); wav(path.join(out, p + '.wav'), mix);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(out, p + '.wav'), '-lavfi', 'showspectrumpic=s=1100x360:legend=0:scale=log:fscale=lin:stop=6000:win_func=hann:gain=3', path.join(out, p + '.png')]);
}
