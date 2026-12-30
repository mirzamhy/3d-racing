"""Mengukur suara mesin hasil uji/suara.mjs: nada pengapian, sebaran energi, dan rasio nada terhadap derau."""
import sys, wave, numpy as np
d = sys.argv[1]; red = dict(i6=7900, v6=8400, v8=7600, v10=8600); sil = dict(i6=6, v6=6, v8=8, v10=10)
for p in red:
    w = wave.open(f'{d}/{p}.wav'); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(float) / 32768; L = x[:, 0]; sr = 48000
    for nama, a, b, rpm in [('langsam', 0.6, 1.4, 1200), ('tarik', 5.0, 5.8, None), ('putar45%', 10.7, 11.4, red[p] * .45)]:
        s = L[int(a * sr):int(b * sr)]; rms = np.sqrt((s**2).mean()); S = np.abs(np.fft.rfft(s * np.hanning(len(s))))**2; f = np.fft.rfftfreq(len(s), 1 / sr); T = S.sum()
        band = [float(round(10 * np.log10(S[(f >= lo) & (f < hi)].sum() / T + 1e-9), 1)) for lo, hi in [(20, 120), (120, 400), (400, 1000), (1000, 2500), (2500, 6000), (6000, 16000)]]
        # nada terhadap derau: puncak spektrum terhadap median setempat, 200-3000 Hz, jendela pendek supaya perubahan rpm tidak mengaburkan
        N = 8192; hnr = []
        for i in range(0, len(s) - N, N // 2):
            q = 20 * np.log10(np.abs(np.fft.rfft(s[i:i + N] * np.hanning(N))) + 1e-7); ff = np.fft.rfftfreq(N, 1 / sr)
            for lo in range(200, 3000, 400): m = (ff >= lo) & (ff < lo + 400); hnr.append(np.sort(q[m])[-3:].mean() - np.median(q[m]))
        print(f'{p:4s}{nama:9s} rms {20*np.log10(rms+1e-9):6.1f} dB  pita(20/120/400/1k/2.5k/6k-16k) {band}  nada-derau {np.mean(hnr):.1f} dB')
