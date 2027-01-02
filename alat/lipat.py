"""Bidang kencang dan garis lipatan bodi: python alat/lipat.py <masuk.glb> <keluar.glb> <id mobil>
Pelat bodi sungguhan terdiri dari bidang kencang yang bertemu di garis tajam. Di sini tiap zona bodi dihitung ulang sebagai satu permukaan
lempeng tipis yang hanya boleh patah di garis lipatan, sehingga benjolan hilang dan pantulan mengalir lurus. Segitiga dipotong tepat di garisnya
supaya lipatannya tajam, lalu celah antarpanel dilebarkan dan diberi dasar gelap supaya tiap panel terbaca sendiri.
Sumbu glTF: kanan +x, atas +y, depan -z. Semua ditulis untuk sisi kanan; kiri selalu cermin persisnya."""
import sys, re, math
import numpy as np
from scipy.spatial import cKDTree
from haluskan_normal import baca, tulis, pandang, sebar, CAT, TIPE, LEBAR
# Zona: utama = panel yang dihitung penuh, ikut = panel tetangga (melandai 16 cm dari utama), kunci = panel yang sudah jadi (tepinya tidak digeser), pinggir = (panel, x mulai, x habis) bagian luar yang dibiarkan, biar = (x, y, z, r0, r1) bola yang bentuk aslinya dipertahankan, gel = gelombang terpendek yang boleh tersisa (m)
# Garis: titik (z, y) dari samping atau (z, x) dari atas; lebar bidang yang dikencangkan, kuat (1 = menurut bentuk aslinya), tambah (m), pudar di dua ujung (m)
ZONA = {
    'lamborghini_huracan': [
        dict(nama='depan', utama='kap|bemper', ikut='spatbor', arah=(0, .90, -.43), gel=2.6, batas=.46, pinggir=('bemper', .52, .76), biar=[(.46, .53, -2.06, .05, .20)], garis=[
            dict(nama='tepi kap', atas=True, titik=[(-2.05, .462), (-1.90, .505), (-1.74, .568), (-1.60, .655), (-1.45, .715), (-1.30, .775)], lebar=.15, kuat=1., tambah=.006, pudar=(.06, .03)),
            dict(nama='kap', atas=True, titik=[(-1.46, .335), (-1.75, .385), (-2.06, .445)], lebar=.20, kuat=1., tambah=.012, pudar=(.03, .10))]),
        dict(nama='samping', utama='pintu|samping|spatbor', ikut='atap|buritan', kunci='kap', arah=(.85, .53, 0), gel=2.1, batas=.35, bawah=(.27, .38), biar=[(.84, .86, .82, .14, .36)], garis=[
            dict(nama='bahu', titik=[(-1.66, .688), (-1.51, .716), (-1.35, .735), (-1.19, .728), (-1.02, .700), (-.80, .665), (-.53, .655), (-.13, .678), (.16, .706), (.44, .745), (.62, .800)], lebar=.18, kuat=1., tambah=.008, pudar=(.25, .12)),
            dict(nama='pilar', titik=[(.72, 1.005), (.90, .955), (1.02, .912), (1.25, .880), (1.50, .858), (1.74, .850)], lebar=.20, kuat=1., tambah=.006, pudar=(.14, .12)),
            dict(nama='sepatbor', titik=[(1.3+.447*math.sin(a), .336+.43*math.cos(a)) for a in np.radians(np.linspace(-78, 52, 12))], lebar=.10, kuat=1., tambah=.005, pudar=(.22, .16))]),
    ],
}
JALUR = .004                                                                     # setengah lebar lengkung kecil di puncak lipatan
PANEL = re.compile(r'Bodi|Slot_')
halus = lambda x: (lambda t: t*t*(3-2*t))(np.clip(x, 0, 1))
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
        a, b, c = (P[F[:, k]][:, ax] for k in range(3)); m = (np.minimum(np.minimum(a, b), c) <= (u, v)).all(1) & (np.maximum(np.maximum(a, b), c) >= (u, v)).all(1); f = F[m]
        if not len(f): continue
        a, b, c = (P[f[:, k]] for k in range(3)); A, B, Q = a[:, ax], b[:, ax], c[:, ax]; D = (B[:, 1]-Q[:, 1])*(A[:, 0]-Q[:, 0])+(Q[:, 0]-B[:, 0])*(A[:, 1]-Q[:, 1]); D[np.abs(D) < 1e-14] = np.nan
        l = ((B[:, 1]-Q[:, 1])*(u-Q[:, 0])+(Q[:, 0]-B[:, 0])*(v-Q[:, 1]))/D; h = ((Q[:, 1]-A[:, 1])*(u-Q[:, 0])+(A[:, 0]-Q[:, 0])*(v-Q[:, 1]))/D; ok = (l >= -1e-4) & (h >= -1e-4) & (l+h <= 1+1e-4)
        if ok.any(): z = np.where(ok, l*a[:, ad]+h*b[:, ad]+(1-l-h)*c[:, ad], -9); C[i, ad] = z.max(); ada[i] = True
    C[:, ax[0]], C[:, ax[1]] = L[:, 0], L[:, 1]; n = np.arange(len(L)); C[:, ad] = np.interp(n, n[ada], C[ada, ad]); C[:, ad] = rata(C[:, ad], 5); T = satuan(np.gradient(C, axis=0)); t = cKDTree(P); w = G['lebar']; M = np.zeros_like(C)
    luar = np.zeros(3); luar[ad] = 1
    for i in range(len(C)):
        k = np.array(t.query_ball_point(C[i], w)); k = k[N[k]@luar > .1]; M[i] = (N[k]*(1-np.linalg.norm(P[k]-C[i], axis=1)/w)[:, None]).sum(0) if len(k) else luar
    M = satuan(rata(satuan(M), 6)); M = satuan(M-(M*T).sum(1)[:, None]*T); S = np.cross(M, T)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; return dict(C=C, T=T, M=M, S=S, w=w, t=cKDTree(C), s=s, pudar=G['pudar'])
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
def puncak(H, P):
    """Nilai dan turunan bentuk lipatan di titik P: psi(d), dpsi/dd, indeks garis, arah melintang dan memanjang."""
    d, _, g = letak(H, P); m = np.isfinite(d) & (np.abs(d) < H['w']); d = np.where(m, d, 0.); a = np.abs(d); u = np.where(a < JALUR, d*d/(2*JALUR)+JALUR/2, a); du = np.where(a < JALUR, d/JALUR, np.sign(d)); v = np.clip(1-u/H['w'], 0, 1); i = np.minimum(g.astype(int), len(H['C'])-2); f = (g-i)[:, None]; at = lambda X: satuan(X[i]*(1-f)+X[i+1]*f)
    return v*v*m, -2/H['w']*v*du*m, g, at(H['S']), at(H['T'])
def ruas(H, g, n):
    """Besar lipatan sepanjang garis = jumlah n fungsi atap; pudar di kedua ujung."""
    L = len(H['C'])-1; x = g/L*(n-1); B = np.clip(1-np.abs(x[:, None]-np.arange(n)), 0, 1); s = g*H['s'][1]; p0, p1 = H['pudar']; return B*(halus(s/p0)*halus((H['s'][-1]-s)/p1))[:, None]
def tps(u, c):
    r2 = ((u[:, None]-c)**2).sum(2); return .5*r2*np.log(np.maximum(r2, 1e-18))
def zona(Z, R, log):
    utama, ikut, kunci = (set(Z.get(k, '').split('|'))-{''} for k in ('utama', 'ikut', 'kunci')); D = satuan(np.array(Z['arah'], float)); e1 = satuan(np.cross((0, 1, 0), D)); e2 = np.cross(D, e1); E = np.array([e1, e2]); lo = Z['batas']
    def kumpul(nama): K = [r for r in R if r['cat'] and r['s'] in nama]; n = np.cumsum([0]+[len(r['P']) for r in K]); return K, n, *(np.vstack([r[k] for r in K]) for k in 'PN'), np.vstack([r['I']+m for r, m in zip(K, n)])
    K, _, P, N, F = kumpul(utama | ikut); garis = [dict(naikkan(G, P, N, F), G=G) for G in Z['garis']]
    for H in garis:
        for r in K: belah(r, H)
    K, n, P, N, F = kumpul(utama | ikut); nm = np.concatenate([np.full(len(r['P']), r['s']) for r in K]); besar = pulau(P, F) > .03
    bobot = np.ones(len(P)); m = ~np.isin(nm, list(utama)); bobot[m] = 1-halus(cKDTree(P[~m]).query(P[m])[0]/.16)
    if kunci: bobot *= halus((cKDTree(np.vstack([r['P'] for r in R if r['cat'] and r['s'] in kunci])).query(P)[0]-.004)/.16)
    if 'pinggir' in Z: t, a0, b0 = Z['pinggir']; bobot *= np.where(nm == t, 1-halus((P[:, 0]-a0)/(b0-a0)), 1)
    for x, y, z, r0, r1 in Z.get('biar', []): bobot *= halus((np.linalg.norm(P-[x, y, z], axis=1)-r0)/(r1-r0))
    if 'bawah' in Z: bobot *= halus((P[:, 1]-Z['bawah'][0])/(Z['bawah'][1]-Z['bawah'][0]))
    kulit = besar & ((N*D).sum(1) > lo) & (P[:, 0] > -1e-6); G0 = F[kulit[F].all(1)]; A = np.linalg.norm(np.cross(P[G0[:, 1]]-P[G0[:, 0]], P[G0[:, 2]]-P[G0[:, 0]]), axis=1).sum()/2; Q, _ = sebar(P, N, G0, math.sqrt(A/5000)); C = np.array([-1., 1, 1])
    Q = np.vstack([Q, Q[Q[:, 0] < .4]*C]) if Q[:, 0].min() < .05 else Q; M = np.abs(Q)*[1, 0, 0]+Q*[0, 1, 1]; u, y = Q@E.T, Q@D; lam = (5000/A)/(8*math.pi*(2*math.pi/Z['gel'])**4)
    pus = u[np.unique(np.round(u/.075).astype(int), axis=0, return_index=True)[1]]; W0 = np.c_[np.ones(len(pus)), pus]; O = np.linalg.qr(W0, 'complete')[0][:, 3:]; Kc = O.T@tps(pus, pus)@O; nk = [max(3, int(H['s'][-1]/.28)+2) for H in garis]; dasar = lambda u, M: np.hstack([tps(u, pus)@O, np.ones((len(u), 1)), u]); lip = lambda M: np.hstack([ruas(H, (q := puncak(H, M))[2], k)*q[0][:, None] for H, k in zip(garis, nk)]) if garis else np.zeros((len(M), 0))
    X, L = dasar(u, M), lip(M); a = X.shape[1]; w = np.ones(len(u)); J = np.zeros((a, a)); nb = Kc.shape[0]; J[:nb, :nb] = lam*(Kc+Kc.T)/2
    for p in range(5):                                                           # titik yang bukan kulit (lubang, lipatan tepi) tersingkir sendiri
        XX = np.hstack([X, L]); JJ = np.zeros((XX.shape[1],)*2); JJ[:a, :a] = J; JJ[a:, a:] = np.eye(L.shape[1])*1e-3*w.sum()/max(1, L.shape[1]); c = np.linalg.solve(XX.T@(XX*w[:, None])+JJ+np.eye(len(JJ))*1e-9, XX.T@(w*y)); rs = y-XX@c; w = np.clip(1-(rs/.03)**2, 0, 1)**2
    kL = np.concatenate([np.maximum(c[a+o:a+o+k], 0)*H['G']['kuat']+H['G']['tambah'] for H, k, o in zip(garis, nk, np.cumsum([0]+nk))]) if garis else c[a:]; XX = X.T@(X*w[:, None])+J+np.eye(a)*1e-9; c0 = np.linalg.solve(XX, X.T@(w*(y-L@kL)))
    def muka(P):
        u = P@E.T; t = lambda u: dasar(u, None)@c0; e = 1e-3; f = t(u); gu, gv = (t(u+[e, 0])-t(u-[e, 0]))/(2*e), (t(u+[0, e])-t(u-[0, e]))/(2*e); o = 0
        for H, k in zip(garis, nk):
            q, dq, g, Sx, Tx = puncak(H, P); z = kL[o:o+k]; o += k; am = ruas(H, g, k)@z; da = (ruas(H, np.minimum(g+.5, len(H['C'])-1), k)@z-ruas(H, np.maximum(g-.5, 0), k)@z)/H['s'][1]; f = f+am*q
            hu, hv = gu.copy(), gv.copy(); gu += am*dq*(Sx@e1+hu*(Sx@D))+da*q*(Tx@e1); gv += am*dq*(Sx@e2+hv*(Sx@D))+da*q*(Tx@e2)
        return f, satuan(D-gu[:, None]*e1-gv[:, None]*e2)
    f, V = muka(P); beda = f-P@D; ok = besar & ((N*D).sum(1) > lo-.1) & ((V*N).sum(1) > .80) & (np.abs(beda) < .03); w = bobot*halus(((V*D).sum(1)-lo)/.18)*halus((.026-np.abs(beda))/.014)*ok; g = np.where(ok, beda*w, 0); wn = w*halus(((V*N).sum(1)-.80)/.12)
    for H, k, o in zip(garis, nk, np.cumsum([0]+nk)): z = ruas(H, np.arange(len(H['C'])).astype(float), k)@kL[o:o+k]; log('  lipatan %-9s tinggi maks %.1f mm, sudut maks %.0f derajat' % (H['G']['nama'], z.max()*1e3, 2*math.degrees(math.atan(2*z.max()/H['w']))))
    s = g[ok & (w > .5)]*1e3; log('  zona %-8s contoh %d, geser rata %.1f, 95%% %.1f, maks %.1f mm' % (Z['nama'], len(Q), np.abs(s).mean(), np.percentile(np.abs(s), 95), np.abs(s).max())); t = cKDTree(P[ok]); go = g[ok]
    for r in R:                                                                  # bibir panel, lampu, kaca, gril: ikut geseran kulit terdekat, melandai sampai 9 cm
        d, k = t.query(r['P'], 6, distance_upper_bound=.13); m = np.isfinite(d[:, 0])
        if r in K: i = K.index(r); own = np.zeros(len(r['P']), bool); own |= ok[n[i]:n[i+1]]
        else: own = np.zeros(len(r['P']), bool)
        m &= ~own
        if m.any(): dd, kk = d[m], k[m]; q = np.where(np.isfinite(dd), 1/(dd+2e-3)**2, 0); r['P'][m] += ((go[np.minimum(kk, len(go)-1)]*q).sum(1)/q.sum(1)*np.clip(1-(dd[:, 0]-.03)/.09, 0, 1))[:, None]*D; r['ubah'] = True
        if own.any(): b = slice(n[i], n[i+1]); r['P'][own] += g[b][own][:, None]*D; r['N'][own] = satuan(r['N'][own]+(V[b][own]-r['N'][own])*wn[b][own][:, None]); r['ubah'] = True
def pulau(P, F):
    """Luas (m2) bagian tersambung tempat tiap titik berada; gagang pintu dan hiasan kecil bukan kulit bodi."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, W = np.unique(np.round(P*2e4).astype('i8'), axis=0, return_inverse=True); G = W.ravel()[F]; n = W.max()+1; k = connected_components(coo_matrix((np.ones(len(G)*2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (n, n)), False)[1]; A = np.linalg.norm(np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), axis=1)/2; return np.bincount(k[G[:, 0]], A, k.max()+1)[k[W.ravel()]]
def belah(r, H):
    d, h, g = letak(H, r['P']); d = np.where(np.isfinite(d) & (np.abs(d) < .06) & (np.abs(h) < .03) & (r['N']@H['M'].mean(0) > 0), d, np.inf)
    if not np.isfinite(d).any(): return
    for L in (0, -JALUR, JALUR):                                                  # titik yang nyaris di garis digeser ke garis supaya tidak lahir segitiga pipih
        m = np.abs(d-L) < (.0018 if L else .0022); k = np.clip(np.rint(g[m]).astype(int), 0, len(H['C'])-1); r['P'][m] += (L-d[m])[:, None]*H['S'][k]; d[m] = L
    X = [r['P'], r['N'], r['S'].astype('f8')]+[a.astype('f8') for a in r['lain'].values()]
    for L in (0, -JALUR, JALUR): X, r['I'], d = potong(X, r['I'], d, L)
    r['P'], r['N'], r['S'] = X[0], satuan(X[1]), np.where(X[2] < 0, -1., 1.); r['lain'] = dict(zip(r['lain'], X[3:])); r['ubah'] = True
def celah(R, log, lebar=.0016, serong=.0011, rentang=.0075):
    """Celah antarpanel: tepi tiap panel mundur `lebar`, pinggirnya dibuat menyerong supaya menangkap cahaya, dan di dasar celah dipasang pita gelap."""
    K = {}; gelap = next(r['q']['material'] for r in R if r.get('hitam')); ada = []; total = 0
    for r in R:
        if r['cat'] and r['s'] not in ('bodi', 'spion'): K.setdefault(r['s'], []).append(r)
    for s, L in K.items():                                                       # rusuk terbuka = ujung dalam bibir panel
        n = np.cumsum([0]+[len(r['P']) for r in L]); P = np.vstack([r['P']*r['S'] for r in L]); F = np.vstack([r['I']+m for r, m in zip(L, n)]); _, a, W = np.unique(np.round(P*2e4).astype('i8'), axis=0, return_index=True, return_inverse=True); W = W.ravel(); G = W[F]; E = np.vstack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]); E = E[E[:, 0] != E[:, 1]]; k = np.sort(E, 1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True); E = E[i[c == 1]]; V = P[a]; E = E[(V[E][:, :, 0] > 1e-3).all(1)]
        A, B = V[E[:, 0]], V[E[:, 1]]; m = np.maximum(1, np.ceil(np.linalg.norm(B-A, axis=1)/.004).astype(int)); q = np.repeat(np.arange(len(E)), m); t = (np.concatenate([np.arange(x) for x in m])+.5)/np.repeat(m, m); ada.append((s, L, A[q]+(B-A)[q]*t[:, None], satuan((B-A)[q]), A, B, q))
    T = {s: cKDTree(np.vstack([r['P'] for r in L])) for s, L, *_ in ada}
    for s, L, X, t, A, B, q in ada:
        dekat = {o: T[o].query(X)[0] < .0095 for o in T if o != s}; sela = np.any(list(dekat.values()), axis=0)
        if not sela.any(): continue
        P = np.vstack([r['P'] for r in L]); N = np.vstack([r['N'] for r in L]); tr = cKDTree(P); M = np.zeros_like(X); pj = tr.query_ball_point(X, .024)
        for i in np.flatnonzero(sela): k = np.array(pj[i]); h = P[k]-X[i]; u = satuan(h.mean(0)); c = satuan(N[k][np.argsort(-np.linalg.norm(h, axis=1))[:8]].sum(0)) if len(k) else u; M[i] = c
        X, t, M, q = X[sela], t[sela], M[sela], q[sela]; M = satuan(M-(M*t).sum(1)[:, None]*t); tx = cKDTree(X)
        # arah ke dalam panel: dari bibir ke kulit terdekat di panel sendiri
        D = satuan(np.cross(M, t)); k = tr.query(X+M*.012, 12)[1]; sg = np.sign(((P[k]-X[:, None])*D[:, None]).sum((1, 2))); sg[sg == 0] = 1; D *= sg[:, None]; kk = tx.query(X, 9)[1]; Dr, Mr = satuan(D[kk].sum(1)), satuan(M[kk].sum(1)); baik = ((Dr*D).sum(1) > .8) & ((Mr*M).sum(1) > .8); D, M = Dr, Mr
        for r in L:
            def ukur(P): d, k = tx.query(P, 5, distance_upper_bound=.04); ok = np.isfinite(d[:, 0]); w = np.where(np.isfinite(d), 1/(d+1e-3)**2, 0); k = np.minimum(k, len(X)-1); w /= np.maximum(w.sum(1), 1e-9)[:, None]; v = ((P[:, None]-X[k])*w[..., None]).sum(1); d_, m_ = satuan((D[k]*w[..., None]).sum(1)), satuan((M[k]*w[..., None]).sum(1)); return np.where(ok, (v*d_).sum(1), np.inf), (v*m_).sum(1), d_, m_
            d, h, _, _ = ukur(r['P']); d = np.where((h > .004) & (h < .025) & (d < .03), d, np.inf)
            if not np.isfinite(d).any(): continue
            m = np.abs(d-rentang) < .002; _, _, d_, _ = ukur(r['P']); r['P'][m] += (rentang-d[m])[:, None]*d_[m]; d[m] = rentang; Y = [r['P'], r['N'], r['S'].astype('f8')]+[a.astype('f8') for a in r['lain'].values()]; Y, r['I'], d = potong(Y, r['I'], d, rentang); r['P'], r['N'], r['S'] = Y[0], satuan(Y[1]), np.where(Y[2] < 0, -1., 1.); r['lain'] = dict(zip(r['lain'], Y[3:])); r['ubah'] = True
            d, h, d_, m_ = ukur(r['P']); ok = np.isfinite(d) & (d < .02) & (h < .025) & (h > -.006); z = np.where(ok, np.clip(1-d/.02, 0, 1), 0); e = np.where(ok & (h > .004), np.clip(1-d/rentang, 0, 1), 0); r['P'] += (lebar*np.minimum(1, z*1.3))[:, None]*d_-(serong*e)[:, None]*m_; miring = (ok & (h > .004) & ((r['N']*m_).sum(1) > .8) & (d < rentang*.9))[:, None]; r['N'] = satuan(np.where(miring, r['N']-d_*.30, r['N']))
        # pita gelap di dasar celah, menempel pada panel yang namanya lebih dulu
        mm = np.any([dekat[o] for o in dekat if o > s] or [np.zeros(len(sela), bool)], axis=0)[sela]; seg = np.unique(q[mm & baik])
        if not len(seg): continue
        ia = {k: i for i, k in enumerate(q)}; Pp, Nn, Ii = [], [], []
        for k in seg: i = ia[k]; a0, b0 = A[k]+D[i]*.003-M[i]*.002, B[k]+D[i]*.003-M[i]*.002; o = -D[i]*.012; z = len(Pp)*4; Pp.append([a0, b0, b0+o, a0+o]); Nn.append([M[i]]*4); Ii.append([[0, 1, 2], [0, 2, 3]]+np.array(z))
        Pp, Nn, Ii = np.vstack(Pp), np.vstack(Nn), np.vstack(Ii); w = np.cross(Pp[Ii[:, 1]]-Pp[Ii[:, 0]], Pp[Ii[:, 2]]-Pp[Ii[:, 0]]); b = (w*Nn[Ii[:, 0]]).sum(1) < 0; Ii[b] = Ii[b][:, ::-1]; L[0].setdefault('pita', []).append((Pp, Nn, Ii, gelap)); total += len(seg)
    log('  celah panel: pita gelap', total, 'ruas')
def lipat(j, B, daftar, log=print):
    R = []
    for k in j['nodes']:
        if 'mesh' not in k or any(x in k for x in ('translation', 'rotation', 'scale', 'matrix')) or not PANEL.match(k['name']): continue
        for q in j['meshes'][k['mesh']]['primitives']:
            at = {n: pandang(j, B, a) for n, a in q['attributes'].items()}; P = at['POSITION'].astype('f8'); S = np.where(P[:, :1] < 0, -1., 1.)*[1, 0, 0]+[0, 1, 1]; s = k['name'].split('_')[1] if k['name'].startswith('Slot') else 'bodi'
            R.append(dict(q=q, s=s, hitam='material' in q and j['materials'][q['material']]['name'] == 'Gelap', cat=bool(CAT.match(j['materials'][q['material']]['name'])) if 'material' in q else False, P=P*S, N=satuan(at['NORMAL'].astype('f8'))*S, S=S, lain={n: a for n, a in at.items() if n not in ('POSITION', 'NORMAL')}, tipe={n: a.dtype for n, a in at.items()}, I=pandang(j, B, q['indices']).reshape(-1, 3).astype('i8'), ubah=False))
    for Z in daftar: zona(Z, R, log)
    celah(R, log)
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
    for r in R:
        for P, N, I, bahan in r.get('pita', []):
            C = np.array([-1., 1, 1]); n = len(P); X = {'POSITION': np.vstack([P, P*C]).astype('f4'), 'NORMAL': np.vstack([N, N*C]).astype('f4'), 'TEXCOORD_0': np.zeros((2*n, 2), 'f4')}; I = np.vstack([I, I[:, ::-1]+n]).astype('u4').reshape(-1); at = {}
            for k, x in X.items(): j['accessors'].append(dict(bufferView=simpan(x.tobytes(), {'target': 34962}), componentType=5126, count=len(x), type='VEC%d' % x.shape[1], **(dict(min=x.min(0).tolist(), max=x.max(0).tolist()) if k == 'POSITION' else {}))); at[k] = len(j['accessors'])-1
            j['accessors'].append(dict(bufferView=simpan(I.tobytes(), {'target': 34963}), componentType=5125, count=len(I), type='SCALAR')); next(m for m in j['meshes'] if r['q'] in m['primitives'])['primitives'].append(dict(attributes=at, indices=len(j['accessors'])-1, material=bahan))
    for im in j.get('images', []):
        if 'bufferView' in im: v = j['bufferViews'][im['bufferView']]; im['bufferView'] = simpan(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']], v)
    j['bufferViews'] = V; j['buffers'] = [{'byteLength': len(Z)}]; return Z
if __name__ == '__main__':
    j, B = baca(sys.argv[1]); g = ZONA.get(sys.argv[3], []); print(sys.argv[3], len(g)); tulis(sys.argv[2], j, lipat(j, B, g) if g else B)
