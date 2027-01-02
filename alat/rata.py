"""Meratakan bentuk pelat bodi di daerah yang penyok atau terjepit: python alat/rata.py <masuk.glb> <keluar.glb> <id mobil>
Di tiap daerah, kulit bodi diganti satu permukaan spline lempeng tipis: lengkung yang lebih pendek dari `gel` hilang, bentuk besarnya tetap.
Tepi panel, lampu, gril, dan emblem di dekatnya ikut bergeser supaya celahnya tetap sama.
Sumbu glTF: kanan +x, atas +y, depan -z. Daerah ditulis untuk sisi kanan dan dikerjakan sama persis di kiri."""
import sys, re, math
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from haluskan_normal import baca, tulis, pandang, sebar, CAT
def dalam(poli, y, z):
    """Titik (z, y) di dalam poligon tampak samping."""
    c = np.zeros(len(y), bool); p = np.array(poli)
    for (za, ya), (zb, yb) in zip(p, np.roll(p, -1, 0)): c ^= ((ya > y) != (yb > y)) & (z < (zb-za)*(y-ya)/(yb-ya+1e-12)+za)
    return c
# simpul, arah pandang, pusat, jari penuh, jari nol, gelombang terpendek, syarat titik kulit, garis yang dikunci
DAERAH = {
    'ferrari_296': [
        dict(simpul='bemper|spatbor', arah=(.45, 0, -.9), pusat=(.45, .40, -2.1), a=.62, b=.85, gel=.42),
        dict(simpul='samping|pintu', arah=(1, 0, 0), pusat=(.93, .62, .46), a=.12, b=.26, gel=.34, syarat=lambda P, N, s: (P[:, 0] > .895) & (N[:, 0] > .6)),
    ],
    'honda_brio_rs': [dict(simpul='bemper', arah=(.5, .1, -.85), pusat=(.60, .56, -1.70), a=.22, b=.36, gel=.26)],
    'lamborghini_huracan': [dict(simpul='bemper|kap', arah=(0, .5, -.86), pusat=(.25, .55, -2.1), a=.50, b=.75, gel=.50), dict(simpul='kap', arah=(0, .93, -.36), pusat=(.15, .74, -1.72), a=.48, b=.72, gel=1.0), dict(simpul='samping', arah=(.45, .85, .25), pusat=(.60, .85, 1.93), a=.07, b=.17, gel=.30)],
}
PANEL = re.compile(r'Bodi|Slot_(?!lebar)[a-z]+_'); C = np.array([-1., 1, 1])
def ratakan_tengah(P, F, log):
    """Titik di garis tengah disejajarkan dengan tetangganya: takik runcing di tengah kap dan dagu hilang."""
    _, asal, W = np.unique(np.round(P*2e4).astype('i8'), axis=0, return_index=True, return_inverse=True); W = W.ravel(); V = P[asal].copy(); G = W[F]; E = np.unique(np.vstack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]], G[:, [1, 0]], G[:, [2, 1]], G[:, [0, 2]]]), axis=0); E = E[(V[E[:, 0], 0] < 4e-4) & (V[E[:, 1], 0] > 4e-4) & (V[E[:, 1], 0] < .045)]
    d = np.linalg.norm(V[E[:, 1], 1:]-V[E[:, 0], 1:], axis=1); nilai = d/V[E[:, 1], 0]; u = np.argsort(nilai); pakai = set(); sudah = set(); n = 0
    for i in u:
        a, b = E[i]
        if a in sudah or b in pakai or nilai[i] > .5 or d[i] > .009: continue
        sudah.add(a); pakai.add(b); n += d[i] > 1e-3; V[a, 1:] = V[b, 1:]
    P[:] = V[W]; log('  garis tengah: takik', n)
def normal_wajar(P, N, F, cat, log):
    """Titik di bibir panel sering membawa arah lengkung tepinya ke segitiga besar di sebelahnya, tampak seperti sobekan kertas mengilap. Arahnya dikembalikan ke muka yang paling luas."""
    G = F[cat[F[:, 0]]]; c = np.cross(P[G[:, 1]]-P[G[:, 0]], P[G[:, 2]]-P[G[:, 0]]); A = np.zeros_like(P); [np.add.at(A, G[:, k], c) for k in range(3)]; l = np.linalg.norm(A, axis=1); ok = l > 1e-10; A[ok] /= l[ok][:, None]; d = (A*N).sum(1); A[d < 0] *= -1; s = np.degrees(np.arccos(np.clip(np.abs(d), 0, 1))); w = np.where(ok & cat & (d > -.2), np.clip((s-14)/12, 0, 1), 0)
    H = N+(A-N)*w[:, None]; H /= np.linalg.norm(H, axis=1)[:, None]; log('  arah titik dibetulkan', int((w > .2).sum())); return H
def perata(j, B, daerah, log=print):
    T, P, N, F, cat, sim = [], [], [], [], [], []; n = 0
    for k in j['nodes']:
        if 'mesh' not in k or any(x in k for x in ('translation', 'rotation', 'scale', 'matrix')) or not PANEL.match(k['name']): continue
        s = k['name'].split('_')[1] if k['name'].startswith('Slot') else 'bodi'
        for q in j['meshes'][k['mesh']]['primitives']:
            p = pandang(j, B, q['attributes']['POSITION']); P.append(p); N.append(pandang(j, B, q['attributes']['NORMAL'])); F.append(pandang(j, B, q['indices']).reshape(-1, 3).astype('i8')+n)
            cat.append(np.full(len(p), bool(CAT.match(j['materials'][q['material']]['name'])))); sim.append(np.full(len(p), s)); T.append((q['attributes'], n, len(p))); n += len(p)
    P, N, F, cat, sim = np.vstack(P).astype('f8'), np.vstack(N).astype('f8'), np.vstack(F), np.concatenate(cat), np.concatenate(sim); N /= np.linalg.norm(N, axis=1)[:, None]; S = np.where(P[:, 0] < 0, -1., 1.)
    P[:, 0] *= S; N[:, 0] *= S; t = np.einsum('ij,ij->i', *(np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), N[F].mean(1))); FC = F[cat[F[:, 0]] & (S[F].sum(1) > 0) & (t > 0)]                # semuanya dihitung di sisi kanan
    ratakan_tengah(P, F, log)
    N0 = N; N = normal_wajar(P, N, F, cat, log)
    for g in daerah:
        D = np.array(g['arah'], float); D /= np.linalg.norm(D); e1 = np.cross((0, 1, 0), D); e1 /= np.linalg.norm(e1); e2 = np.cross(D, e1); R = np.array([e1, e2]); c, a, b = np.array(g['pusat']), g['a'], g['b']; syarat = g.get('syarat', lambda P, N, s: np.ones(len(P), bool))
        boleh = np.isin(sim, g['simpul'].split('|')) & cat & syarat(P, N, sim) & ((N0*D).sum(1) > .2); jauh = np.linalg.norm(P-c, axis=1); G = FC[boleh[FC].all(1) & (jauh[FC[:, 0]] < b+g['gel']*.6)]; A = np.linalg.norm(np.cross(P[G[:, 1]]-P[G[:, 0]], P[G[:, 2]]-P[G[:, 0]]), axis=1).sum()/2
        Q, M = sebar(P, N, G, math.sqrt(A/2600)); dekat = Q[(Q[:, 0] < .3)]*C if c[0]-b < .15 else Q[:0]; Q = np.vstack([Q, dekat]); Q[:, 0] = g['bentuk'](Q) if 'bentuk' in g else Q[:, 0]; uv, h = Q@R.T, Q@D
        lam = np.full(len(Q), (2600/A)/(8*math.pi*(2*math.pi/g['gel'])**4))
        if 'kunci' in g: L = np.array(g['kunci']); L = L[0]+(L[1]-L[0])*np.linspace(-.1, 1.1, 14)[:, None]; d, i = cKDTree(P[boleh]).query(L*1.); L = P[boleh][i]; uv, h, lam = np.vstack([uv, L@R.T]), np.r_[h, L@D], np.r_[lam, np.full(len(L), lam[0]*.01)]; _, u = np.unique(np.round(uv*2e3), axis=0, return_index=True); uv, h, lam = uv[u], h[u], lam[u]
        f = RBFInterpolator(uv, h, smoothing=lam, kernel='thin_plate_spline'); idx = np.flatnonzero(jauh < b+.05); kulit = idx[boleh[idx]]; e = 2e-3; lurus = lambda p: ((f(p+[e, 0])-f(p-[e, 0]))/(2*e), (f(p+[0, e])-f(p-[0, e]))/(2*e))
        gx, gy = lurus(P[kulit]@R.T); V = D-gx[:, None]*e1-gy[:, None]*e2; V /= np.linalg.norm(V, axis=1)[:, None]; rata = ((V*N0[kulit]).sum(1) > .86) & (np.abs(f(P[kulit]@R.T)-P[kulit]@D) < .03); tepi, VT = kulit[~rata], V[~rata]; boleh[tepi] = False; kulit = kulit[rata]; p = P[kulit]@R.T      # lengkung tepi panel bukan kulit: ikut geseran di dekatnya
        w = np.clip((b-jauh[kulit])/(b-a), 0, 1); w = w*w*(3-2*w); z0 = f(p); gx, gy = lurus(p); geser = (z0-P[kulit]@D)*w; V = D-gx[:, None]*e1-gy[:, None]*e2; V /= np.linalg.norm(V, axis=1)[:, None]
        # titik lain di sekitar (bibir tepi, lampu, gril) memakai geseran kulit terdekat, melandai sampai 9 cm
        lain = idx[~boleh[idx]]; d, k = cKDTree(P[kulit]).query(P[lain], 6); W = 1/(d+2e-3)**2; U = (geser[k]*W).sum(1)/W.sum(1)*np.clip(1-(d[:, 0]-.03)/.09, 0, 1)
        cocok = np.clip(((V*N[kulit]).sum(1)-.5)/.15, 0, 1)*w; log('  daerah', g['simpul'], 'contoh', len(h), 'geser maks %.1f rata %.2f mm' % (np.abs(geser).max()*1e3, np.abs(geser).mean()*1e3))
        t0 = P[:, 0] < 4e-4; P[kulit] += geser[:, None]*D; P[lain] += U[:, None]*D; P[t0, 0] = 0; N[kulit] += (V-N[kulit])*cocok[:, None]; wt = np.clip((b-jauh[tepi])/(b-a), 0, 1); N[tepi] += (VT-N[tepi])*(np.clip(((VT*N[tepi]).sum(1)-.5)/.2, 0, 1)*wt*wt*(3-2*wt))[:, None]; N[kulit[t0[kulit]], 0] *= 1-w[t0[kulit]]; N /= np.linalg.norm(N, axis=1)[:, None]
    P[:, 0] *= S; N[:, 0] *= S
    for at, m, c in T:
        for nama, X in (('POSITION', P), ('NORMAL', N)):
            a = j['accessors'][at[nama]]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); B[o:o+c*12] = X[m:m+c].astype('f4').tobytes()
            if nama == 'POSITION': a['min'], a['max'] = X[m:m+c].astype('f4').min(0).tolist(), X[m:m+c].astype('f4').max(0).tolist()
if __name__ == '__main__':
    j, B = baca(sys.argv[1]); d = DAERAH.get(sys.argv[3], []); print(sys.argv[3], len(d)); perata(j, B, d); tulis(sys.argv[2], j, B)
