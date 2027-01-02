"""Garis lipatan tajam pada bodi: python alat/lipat.py <masuk.glb> <keluar.glb> <id mobil>
Pelat bodi sungguhan terdiri dari bidang kencang yang bertemu di garis tajam. Kisi segitiga yang rata tidak punya titik di garis itu,
sehingga lipatannya menyebar jadi punggung bulat. Di sini segitiga dipotong tepat di garisnya, lalu lengkung di dua sisinya dikencangkan
sampai kedua bidang bertemu di garis. Besarnya dihitung dari lengkung bodi itu sendiri; `tambah` untuk garis yang belum ada sama sekali.
Sumbu glTF: kanan +x, atas +y, depan -z. Garis ditulis untuk sisi kanan; kiri selalu cermin persisnya."""
import sys, re, math
import numpy as np
from scipy.spatial import cKDTree
from haluskan_normal import baca, tulis, pandang, CAT, TIPE, LEBAR
# titik (z, y) dari samping atau (z, x) dari atas; lebar bidang yang dikencangkan, kuat, tambah (m), pudar di dua ujung (m)
GARIS = {
    'lamborghini_huracan': [
        dict(nama='bahu', titik=[(-1.02, .676), (-.80, .640), (-.53, .645), (-.13, .678), (.16, .706), (.44, .745)], lebar=.11, kuat=.55, tambah=.002, pudar=(.22, .10)),
        dict(nama='pilar', titik=[(.72, 1.005), (.90, .955), (1.02, .912), (1.25, .880), (1.50, .858), (1.74, .850)], lebar=.12, kuat=.6, tambah=.002, pudar=(.14, .12)),
        dict(nama='sepatbor', titik=[(1.3+.447*math.sin(a), .336+.43*math.cos(a)) for a in np.radians(np.linspace(-78, 52, 12))], lebar=.07, kuat=.3, tambah=.004, pudar=(.22, .16)),
        dict(nama='kap', atas=True, titik=[(-1.46, .335), (-1.75, .385), (-2.06, .445)], lebar=.13, kuat=.3, tambah=.006, pudar=(.10, .08)),
    ],
}
JALUR = .005                                                                     # setengah lebar lengkung kecil di puncak lipatan
PANEL = re.compile(r'Bodi|Slot_')
def licin(P, n):
    """Lengkung Catmull-Rom lewat titik P, n titik berjarak sama."""
    P = np.array(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); o = []
    for i in range(1, len(Q)-2):
        t = np.linspace(0, 1, 40, endpoint=i == len(Q)-3)[:, None]; a, b, c, d = Q[i-1:i+3]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o = np.vstack(o); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]; u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, o[:, k]) for k in range(o.shape[1])], 1)
def rata(v, k):
    w = np.hanning(2*k+3)[1:-1]; w /= w.sum(); v = np.asarray(v, float); e = np.pad(v, [(k, k)]+[(0, 0)]*(v.ndim-1), 'edge'); return np.apply_along_axis(lambda x: np.convolve(x, w, 'valid'), 0, e)
satuan = lambda v: v/np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def naikkan(G, P, N, F):
    """Garis 2D -> garis di permukaan cat: titik, arah muka, arah melintang, tinggi lipatan."""
    atas = G.get('atas'); ax = (2, 0) if atas else (2, 1); ad = 1 if atas else 0; L = licin(G['titik'], 160); C = np.zeros((len(L), 3)); ada = np.zeros(len(L), bool)
    for i, (u, v) in enumerate(L):                                               # tembusan terluar segitiga cat di titik itu
        a, b, c = (P[F[:, k]][:, ax] for k in range(3)); m = ((a.min(1) if 0 else np.minimum(np.minimum(a, b), c)) <= (u, v)).all(1) & (np.maximum(np.maximum(a, b), c) >= (u, v)).all(1); f = F[m]
        if not len(f): continue
        a, b, c = (P[f[:, k]] for k in range(3)); A, B, Q = a[:, ax], b[:, ax], c[:, ax]; D = (B[:, 1]-Q[:, 1])*(A[:, 0]-Q[:, 0])+(Q[:, 0]-B[:, 0])*(A[:, 1]-Q[:, 1]); D[np.abs(D) < 1e-14] = np.nan
        l = ((B[:, 1]-Q[:, 1])*(u-Q[:, 0])+(Q[:, 0]-B[:, 0])*(v-Q[:, 1]))/D; h = ((Q[:, 1]-A[:, 1])*(u-Q[:, 0])+(A[:, 0]-Q[:, 0])*(v-Q[:, 1]))/D; ok = (l >= -1e-4) & (h >= -1e-4) & (l+h <= 1+1e-4)
        if ok.any(): z = np.where(ok, l*a[:, ad]+h*b[:, ad]+(1-l-h)*c[:, ad], -9); C[i, ad] = z.max(); ada[i] = True
    C[:, ax[0]], C[:, ax[1]] = L[:, 0], L[:, 1]; n = np.arange(len(L)); C[:, ad] = np.interp(n, n[ada], C[ada, ad]); C[:, ad] = rata(C[:, ad], 5); T = satuan(np.gradient(C, axis=0)); t = cKDTree(P); w = G['lebar']; M = np.zeros_like(C); K = np.zeros(len(C))
    luar = np.zeros(3); luar[ad] = 1
    for i in range(len(C)):
        k = np.array(t.query_ball_point(C[i], w)); k = k[N[k]@luar > .1]; M[i] = (N[k]*(1-np.linalg.norm(P[k]-C[i], axis=1)/w)[:, None]).sum(0) if len(k) else luar
    M = satuan(rata(satuan(M), 6)); M = satuan(M-(M*T).sum(1)[:, None]*T); S = np.cross(M, T)
    for i in range(len(C)):
        k = np.array(t.query_ball_point(C[i], w*1.15)); v = P[k]-C[i]; d, s, h = v@S[i], v@T[i], v@M[i]; ok = (np.abs(s) < .05) & (np.abs(h) < .06) & (N[k]@M[i] > .5); d, h = d[ok], h[ok]
        if ok.sum() > 12 and d.min() < -.4*w and d.max() > .4*w: K[i] = -np.linalg.lstsq(np.stack([np.ones_like(d), d, d*d], 1), h, rcond=None)[0][2]
        else: K[i] = np.nan
    K = np.interp(n, n[~np.isnan(K)], K[~np.isnan(K)]) if (~np.isnan(K)).any() else K*0; A = np.clip(rata(K, 12)*w*w*G['kuat'], 0, .2*w)+G['tambah']
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; p0, p1 = G['pudar']; e = np.clip(s/p0, 0, 1)*np.clip((s[-1]-s)/p1, 0, 1); A *= e*e*(3-2*e); return dict(C=C, T=T, M=M, S=S, A=A, w=w, t=cKDTree(C), s=s)
def letak(H, P):
    """Jarak melintang d, tinggi dari permukaan h, dan indeks garis (pecahan) untuk tiap titik P; d = inf di luar jangkauan."""
    jauh, i = H['t'].query(P, distance_upper_bound=H['w']*1.5); d = np.full(len(P), np.inf); h = np.zeros(len(P)); g = np.zeros(len(P)); k = np.flatnonzero(np.isfinite(jauh)); i = i[k]; v = P[k]-H['C'][i]; a = (v*H['T'][i]).sum(1)/(H['s'][1]); n = len(H['C'])-1; ok = (i+a > -.5) & (i+a < n+.5); g[k] = np.clip(i+a, 0, n)
    j = np.minimum(g[k].astype(int), n-1); f = (g[k]-j)[:, None]; at = lambda X: X[j]*(1-f)+X[j+1]*f; v = P[k]-at(H['C']); d[k] = np.where(ok, (v*satuan(at(H['S']))).sum(1), np.inf); h[k] = (v*satuan(at(H['M']))).sum(1); return d, h, g
def potong(at, I, d, L):
    """Belah segitiga di garis d = L. at: daftar larik atribut, d ikut sebagai atribut."""
    D = d-L; D[np.abs(D) < 1e-9] = 0; s = np.sign(D); q = s[I]; aman = np.isfinite(d[I]).all(1); b = aman & (q.min(1) < 0) & (q.max(1) > 0)
    if not b.any(): return at, I, d
    T = I[b]; q = q[b]; n = len(d); E = {}; baru = []; o = []
    def titik(i, k):
        e = (i, k) if i < k else (k, i)
        if e not in E: E[e] = n+len(baru); baru.append((*e, D[e[0]]/(D[e[0]]-D[e[1]])))
        return E[e]
    for t, r in zip(T.tolist(), q.tolist()):
        if 0 in r: k = r.index(0); a, b_, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; m = titik(b_, c); o += [(a, b_, m), (a, m, c)]; continue
        k = next(k for k in range(3) if r[k] != r[(k+1) % 3] and r[k] != r[(k+2) % 3]); a, b_, c = t[k], t[(k+1) % 3], t[(k+2) % 3]; x, y = titik(a, b_), titik(a, c); o += [(a, x, y), (x, b_, c), (x, c, y)]
    u = np.array([(x[0], x[1]) for x in baru]); f = np.array([x[2] for x in baru]); mix = lambda X: np.concatenate([X, (X[u[:, 0]]*(1-f.reshape((-1,)+(1,)*(X.ndim-1)))+X[u[:, 1]]*f.reshape((-1,)+(1,)*(X.ndim-1)))]); d = np.r_[d, np.full(len(u), L)]
    return [mix(X) for X in at], np.vstack([I[~b], np.array(o)]), d
def lipat(j, B, garis, log=print):
    R = []
    for k in j['nodes']:
        if 'mesh' not in k or any(x in k for x in ('translation', 'rotation', 'scale', 'matrix')) or not PANEL.match(k['name']): continue
        for q in j['meshes'][k['mesh']]['primitives']:
            at = {n: pandang(j, B, a) for n, a in q['attributes'].items()}; P = at['POSITION'].astype('f8'); S = np.where(P[:, :1] < 0, -1., 1.)*[1, 0, 0]+[0, 1, 1]
            R.append(dict(q=q, nama=k['name'], cat=bool(CAT.match(j['materials'][q['material']]['name'])) if 'material' in q else False, P=P*S, N=satuan(at['NORMAL'].astype('f8'))*S, S=S, lain={n: a for n, a in at.items() if n not in ('POSITION', 'NORMAL')}, tipe={n: a.dtype for n, a in at.items()}, I=pandang(j, B, q['indices']).reshape(-1, 3).astype('i8'), ubah=False))
    for G in garis:
        K = [r for r in R if r['cat'] and 'lebar' not in r['nama'] and 'spion' not in r['nama']]; n = np.cumsum([0]+[len(r['P']) for r in K]); P, N = np.vstack([r['P'] for r in K]), np.vstack([r['N'] for r in K]); F = np.vstack([r['I']+m for r, m in zip(K, n)]); H = naikkan(G, P, N, F); w = H['w']; tb = 0
        for r in R:
            d, h, g = letak(H, r['P']); dekat = np.isfinite(d) & (np.abs(d) < w*1.3) & (np.abs(h) < .09)
            if not dekat.any(): continue
            d = np.where(dekat, d, np.inf); r['ubah'] = True
            if r['cat']:
                d = np.where(np.abs(h) < .03, d, np.inf)
                for L in (0, -JALUR, JALUR):                                      # titik yang nyaris di garis digeser ke garis supaya tidak lahir segitiga pipih
                    m = np.abs(d-L) < (.0022 if L else .0027); k = np.clip(np.rint(g[m]).astype(int), 0, len(H['C'])-1); r['P'][m] += (L-d[m])[:, None]*H['S'][k]; d[m] = L
                X = [r['P'], r['N'], r['S'].astype('f8')]+[a.astype('f8') for a in r['lain'].values()]; a0 = len(r['I'])
                for L in (0, -JALUR, JALUR): X, r['I'], d = potong(X, r['I'], d, L)
                tb += len(r['I'])-a0; r['P'], r['N'], r['S'] = X[0], satuan(X[1]), np.where(X[2] < 0, -1., 1.); r['lain'] = dict(zip(r['lain'], X[3:])); _, h, g = letak(H, r['P']); dd, _, _ = letak(H, r['P']); d = np.where(np.isfinite(d), d, dd)
            m = np.isfinite(d) & (np.abs(d) < w) & (np.abs(h) < .09); d, h, g = d[m], h[m], g[m]; i = np.minimum(g.astype(int), len(H['C'])-2); f = g-i; mix = lambda Y: Y[i]*(1-f).reshape((-1,)+(1,)*(Y.ndim-1))+Y[i+1]*f.reshape((-1,)+(1,)*(Y.ndim-1)); M, Sx, A = satuan(mix(H['M'])), satuan(mix(H['S'])), mix(H['A'])
            a = np.abs(d); u = np.where(a < JALUR, d*d/(2*JALUR)+JALUR/2, a); du = np.where(a < JALUR, d/JALUR, np.sign(d)); v = np.clip(1-u/w, 0, 1); z = A*v*v*np.clip((.09-np.abs(h))/.05, 0, 1); dz = -2*A/w*v*du
            n = r['N'][m]; c = (n*M).sum(1); gr = dz[:, None]*(Sx-(Sx*n).sum(1)[:, None]*n); r['P'][m] += z[:, None]*M; r['N'][m] = np.where((c > .35)[:, None], satuan(n-gr*c[:, None]), n)
        log('  lipatan %-9s panjang %.2f m, tinggi rata %.1f maks %.1f mm, sudut maks %.0f derajat, +%d segitiga' % (G['nama'], H['s'][-1], H['A'].mean()*1e3, H['A'].max()*1e3, 2*math.degrees(math.atan(2*H['A'].max()/w)), tb))
    # tulis ulang: larik yang berubah diganti, sisanya disalin apa adanya
    ganti = {}
    for r in R:
        if not r['ubah']: continue
        q = r['q']; ganti[q['indices']] = r['I'].astype('u4').reshape(-1)
        for n, a in q['attributes'].items(): X = r['P']*r['S'] if n == 'POSITION' else r['N']*r['S'] if n == 'NORMAL' else r['lain'][n]; ganti[a] = (np.rint(X) if r['tipe'][n].kind != 'f' else X).astype(r['tipe'][n])
    Z = bytearray(); V = []; pakai = {}
    def simpan(b, lama): Z.extend(b'\0'*(-len(Z) % 4)); v = {k: x for k, x in lama.items() if k in ('target', 'byteStride')}; v.update(buffer=0, byteOffset=len(Z), byteLength=len(b)); Z.extend(b); V.append(v); return len(V)-1
    for i, a in enumerate(j['accessors']):
        v = j['bufferViews'][a['bufferView']]
        if i in ganti:
            X = ganti[i]; a['count'] = len(X); a['bufferView'] = simpan(X.tobytes(), {k: x for k, x in v.items() if k == 'target'}); a.pop('byteOffset', None)
            if X.dtype == np.dtype('u4'): a['componentType'] = 5125
            if 'min' in a: a['min'], a['max'] = (X.min(0).tolist(), X.max(0).tolist()) if X.ndim > 1 else ([float(X.min())], [float(X.max())])
        else:
            if a['bufferView'] not in pakai: pakai[a['bufferView']] = simpan(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']], v)
            a['bufferView'] = pakai[a['bufferView']]
    for im in j.get('images', []):
        if 'bufferView' in im: v = j['bufferViews'][im['bufferView']]; im['bufferView'] = simpan(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']], v)
    j['bufferViews'] = V; j['buffers'] = [{'byteLength': len(Z)}]; return Z
if __name__ == '__main__':
    j, B = baca(sys.argv[1]); g = GARIS.get(sys.argv[3], []); print(sys.argv[3], len(g)); tulis(sys.argv[2], j, lipat(j, B, g) if g else B)
