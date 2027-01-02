"""Menghaluskan arah pantulan bodi mobil: python alat/haluskan_normal.py <masuk.glb> <keluar.glb> [jari-jari m] [batas derajat]
Bentuknya tidak berubah; hanya normal pada bahan cat yang diratakan supaya pantulan mengalir seperti pelat bodi sungguhan.
Gelombang yang lebih kecil dari jari-jari itu hilang, garis karakter dan tepi panel dipertahankan,
dan panel yang bersebelahan (pintu, spatbor, kap) dihitung bersama supaya pantulannya tidak patah di celah."""
import sys, json, struct, re, math
import numpy as np
from scipy.spatial import cKDTree
CAT = re.compile(r'^Cat(\.\d+)?$'); TIPE = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}; LEBAR = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def baca(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); m = struct.unpack('<I', b[20+n:24+n])[0]; return j, bytearray(b[28+n:28+n+m])
def tulis(f, j, B):
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' '*(-len(t) % 4); B = bytes(B)+b'\0'*(-len(B) % 4)
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(t)+len(B))+struct.pack('<I4s', len(t), b'JSON')+t+struct.pack('<I4s', len(B), b'BIN\0')+B)
def pandang(j, B, a):
    a = j['accessors'][a]; v = j['bufferViews'][a['bufferView']]; w = LEBAR[a['type']]; assert 'byteStride' not in v or v['byteStride'] == w*4
    return np.frombuffer(B, TIPE[a['componentType']], a['count']*w, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, w) if w > 1 else np.frombuffer(B, TIPE[a['componentType']], a['count'], v.get('byteOffset', 0)+a.get('byteOffset', 0))
def sebar(P, N, F, jarak):
    """Titik contoh tersebar rata di permukaan: kerapatannya tidak bergantung pada besar segitiga."""
    L = np.linalg.norm(np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), axis=1)/2; m = int(L.sum()/jarak**2); r = np.random.default_rng(7); i = np.searchsorted(np.cumsum(L), (np.arange(m)+r.random(m))/m*L.sum()).clip(0, len(F)-1)
    u, v = r.random(m), r.random(m); y = u+v > 1; u[y], v[y] = 1-u[y], 1-v[y]; B = np.c_[1-u-v, u, v][:, :, None]; n = (N[F[i]]*B).sum(1); return (P[F[i]]*B).sum(1), n/np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
def sumbu(m):
    a = np.cross(m, np.where(np.abs(m[:, :1]) < .7, [[1., 0, 0]], [[0, 1., 0]])); a /= np.linalg.norm(a, axis=1)[:, None]; return a, np.cross(m, a)
def tetangga(t, p, r):
    """Daftar tetangga dalam jari-jari r sebagai pasangan rata (baris, indeks)."""
    L = t.query_ball_point(p, r, workers=4); n = np.fromiter(map(len, L), 'i8', len(L)); return np.repeat(np.arange(len(L)), n), np.concatenate([np.asarray(l, 'i8') for l in L]) if n.sum() else np.zeros(0, 'i8')
def regresi(Q, M, D, jari, c, kuad, putaran=6, hitung=None):
    """Normal halus di tiap titik contoh Q. M normal asal (untuk memilih sisi), D normal yang diratakan."""
    t = cKDTree(Q); H = np.empty_like(D); e1, e2 = sumbu(M); mk = 6
    for s in range(0, hitung or len(Q), 1500):
        i = np.arange(s, min(hitung or len(Q), s+1500)); b, k = tetangga(t, Q[i], jari); ok = (M[k]*M[i[b]]).sum(1) > .5; b, k = b[ok], k[ok]; g = i[b]; d = Q[k]-Q[g]; x, y, h = (d*e1[g]).sum(1)/jari, (d*e2[g]).sum(1)/jari, (d*M[g]).sum(1); q = np.sqrt(x*x+y*y); W0 = np.clip(1-q**3, 0, 1)**2*(np.abs(h) < .5*jari)
        X = np.stack([np.ones_like(x), x, y, x*x, x*y, y*y], 1); z = np.maximum((D[k]*M[g]).sum(1), .3); Y = np.stack([(D[k]*e1[g]).sum(1)/z, (D[k]*e2[g]).sum(1)/z], 1); m = len(i)
        XX = np.einsum('ij,ik->ijk', X, X).reshape(-1, 36); XY = np.einsum('ij,ik->ijk', X, Y).reshape(-1, 12); jum = lambda V: np.add.reduceat(V, mula, 0); mula = np.searchsorted(b, np.arange(m)); rs = np.hypot(Y[:, 0], Y[:, 1])/(1+5*q); W = W0*np.exp(-(rs/(1.5*c))**2)+1e-9
        for _ in range(putaran):
            A = jum(XX*W[:, None]).reshape(-1, 6, 6); B = jum(XY*W[:, None]).reshape(-1, 6, 2); A = A+np.eye(6)*(1e-3+A[:, 0, 0]*np.array([0, 1e-3, 1e-3, kuad, kuad, kuad])[:, None]).transpose(1, 0)[:, None]; u = np.linalg.solve(A, B); rs = np.sqrt(((Y-np.einsum('ij,ijk->ik', X, u[b]))**2).sum(1)); W = W0*np.clip(1-(rs/(2.2*c))**2, 0, 1)**2+1e-9
        v = M[i]+e1[i]*u[:, 0, :1]+e2[i]*u[:, 0, 1:]; H[i] = v/np.linalg.norm(v, axis=1)[:, None]
    return H
def haluskan(j, B, jari=.24, batas=4., kuad=.02, maks=10., rapat=None):
    """Regresi lokal yang tahan pencilan: tiap normal diganti nilai dari permukaan halus terbaik dalam jari-jari itu.
    Yang menyimpang jauh dari `batas` derajat (garis karakter, lipatan tepi) dianggap bagian dari bentuk dan tidak ikut diratakan."""
    rapat = rapat or max(jari/14, .0095); P, N, F, T, G = [], [], [], [], []; n = 0
    for k in j['nodes']:
        if 'mesh' not in k or any(x in k for x in ('translation', 'rotation', 'scale', 'matrix')) or not re.match(r'Bodi|Slot_(kap|atap|bodi|bemper|buritan|spatbor|pintu|samping|bagasi|skirt)_', k['name']): continue
        for q in j['meshes'][k['mesh']]['primitives']:
            if 'material' not in q or not CAT.match(j['materials'][q['material']]['name']): continue
            p = pandang(j, B, q['attributes']['POSITION']); P.append(p); N.append(pandang(j, B, q['attributes']['NORMAL'])); F.append(pandang(j, B, q['indices']).reshape(-1, 3).astype('i8')+n); G.append((k['name'], n, n+len(p))); T.append((q['attributes']['NORMAL'], n, len(p))); n += len(p)
    P, N, F = np.vstack(P).astype('f8'), np.vstack(N).astype('f8'), np.vstack(F); N /= np.linalg.norm(N, axis=1)[:, None]; H = N.copy(); c = math.radians(batas)
    gt = lambda g: bool(re.match(r'Slot_[a-z]+_(?!asli|standar)', g))           # Bodi dihaluskan bersama pilihan baku; pilihan lain dihaluskan bersama Bodi
    for lain in (False, True):
        pakai = np.zeros(n, bool); hitung = np.zeros(n, bool)
        for g, a, b in G: pakai[a:b] = g == 'Bodi' or gt(g) == lain; hitung[a:b] = gt(g) == lain and (g != 'Bodi' or not lain)
        if not hitung.any(): continue
        G0 = F[pakai[F[:, 0]]]; Q, M = sebar(P, N, G0[P[G0][:, :, 0].mean(1) >= 0], rapat); cermin = np.array([-1., 1, 1]); m = len(Q); Q, M = np.vstack([Q, Q*cermin]), np.vstack([M, M*cermin])      # contoh kiri = cermin contoh kanan, jadi pantulan kedua sisi persis sama
        D = regresi(Q, M, M, jari, c, kuad, hitung=m); D[m:] = D[:m]*cermin; t = cKDTree(Q); idx = np.flatnonzero(hitung)
        # beda (halus - asal) di titik contoh dibawa ke titik mesh yang letak dan arahnya mirip
        for s in range(0, len(idx), 8000):
            i = idx[s:s+8000]; b, k = tetangga(t, P[i], 2.4*rapat); g = i[b]; d = ((Q[k]-P[g])**2).sum(1); w = np.exp(-d/(1.1*rapat)**2)*np.clip(1-((1-(M[k]*N[g]).sum(1))/(1-math.cos(math.radians(7)))), 0, 1)**2; A = np.bincount(b, w, len(i)); R = np.stack([np.bincount(b, w*(D[k, a]-M[k, a]), len(i)) for a in range(3)], 1)/np.maximum(A, 1e-6)[:, None]; u = np.linalg.norm(R, axis=1)
            v = N[i]+R*(np.clip(A/.4, 0, 1)*np.minimum(1, math.radians(maks)/np.maximum(u, 1e-9)))[:, None]; H[i] = v/np.linalg.norm(v, axis=1)[:, None]
    sud = np.degrees(np.arccos(np.clip((H*N).sum(1), -1, 1))); H = H.astype('f4')
    for acc, m, c in T: a = j['accessors'][acc]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); B[o:o+c*12] = H[m:m+c].tobytes()
    return n, round(float(sud.mean()), 2), round(float(np.percentile(sud, 95)), 2)
if __name__ == '__main__':
    j, B = baca(sys.argv[1]); print(sys.argv[1].replace('\\', '/').split('/')[-1], haluskan(j, B, *map(float, sys.argv[3:]))); tulis(sys.argv[2], j, B)
