"""Membuat part aero dan kap berventilasi yang dapat dipasang satu per satu di garasi, mengikuti bentuk bodi tiap mobil.
blender --factory-startup -b --python alat/part.py -- <id> <mobil.glb> <keluar.glb>
Masukan: berkas mobil hasil alat/rakit_mobil.py (hanya dibaca). Hasil: simpul Slot_<slot>_<pilihan>, dibaca js/cars.js bersama berkas mobilnya.
Cara kerja: bodi ditembak sinar dari luar untuk mendapat garis bumper, ambang, bibir spatbor, dan dek bagasi; tiap part lalu dibentang di atas garis itu.
Sumbu Blender: kanan = +x, depan = +y, tanah = z 0. Satuan meter."""
import sys, re, math, os, time
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, 'C:/Mirza Personal/3d-studio-lab/models/mobil_terbuka'); import umum
A = sys.argv[sys.argv.index('--')+1:]; ID, MASUK, KELUAR = A[:3]; T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.1f}s]', *a, flush=True)
# sayap: y ujung belakang dihitung dari bumper (sy), tinggi di atas dek (st) atau di bawah atap; kap: letak ventilasi pada panjang kap, 0 = depan
C = dict(sy=-.05, st=.30, sx=.30, sb=.27, kap=(.50, .215, .20, .27), bagian='sayap_gt3 sayap_gt sayap_ducktail bibir_gt3 kanard_gt3 skirt_gt3 difuser_gt3 kap_gt3'.split())
C.update({
  'bmw_m4': dict(bagian='sayap_gt sayap_ducktail kanard_gt3 skirt_gt3'.split()),
  'ferrari_296': dict(difuser_asli=True, st=.25, kap=(.48, .25, .22, .26)),
  'lamborghini_huracan': dict(difuser_asli=True, st=.27, kap=(.52, .24, .20, .24)),
  'mercedes_amg_gt': dict(landai=.12, tepi=((0, -2.160, .868), (.2, -2.148, .862), (.35, -2.118, .860), (.45, -2.090, .855), (.53, -2.060, .852)), st=.27, sb=.22, kap=(.52, .25, .20, .34)),
  'nissan_skyline_r34': dict(st=.30),
  'toyota_gr86': dict(ekor=.50, st=.28, sb=.24, bagian='sayap_gt3 sayap_ducktail bibir_gt3 kanard_gt3 skirt_gt3 difuser_gt3 kap_gt3'.split()),
  'bmw_m3_e30': dict(st=.30),
  'honda_brio_rs': dict(difuser_asli=True, st=.14, sb=.56, sy=.15, sx=.27, kap=(.50, .20, .18, .20), bagian='sayap_gt3 sayap_gt bibir_gt3 kanard_gt3 skirt_gt3 difuser_gt3 kap_gt3'.split()),
}.get(ID, {}))
umum.mulai(); S = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=MASUK, merge_vertices=True); bpy.context.view_layer.update()
HUB = {k: S.objects['Wheel_'+k].matrix_world.translation.copy() for k in ('FR', 'RR')}; BAN = {k: max((c.matrix_world@v.co).z for c in S.objects['Wheel_'+k].children for v in c.data.vertices)-HUB[k].z for k in HUB}
ISI = {o.name: o for o in S.objects if o.type == 'MESH' and (o.name == 'Bodi' or o.name.startswith('Slot_'))}
def badan(tanpa=()): return umum.pohon([o for n, o in ISI.items() if n == 'Bodi' or n.split('_')[1] not in tanpa and n.endswith(('_asli', '_standar'))])
def sinar(B, o, d, jauh=6.):
    h = B.ray_cast(Vector(o), Vector(d).normalized(), jauh); return (np.array(h[0]), np.array(h[1])) if h[0] is not None else None
OB = []
# ---------------------------------------------------------------- pembentuk dasar
def mesh(nama, V, F, bahan, sudut=38):
    me = bpy.data.meshes.new(nama); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.materials.append(umum.ambil_bahan(bahan)); me.validate()
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(sudut)); o = bpy.data.objects.new(nama, me); S.collection.objects.link(o); OB.append(o); return o
def bentang(nama, R, bahan, tutup=True, **k):
    """Permukaan tertutup dari daftar penampang (cincin dengan jumlah titik sama)."""
    n = len(R[0]); V = [p for r in R for p in r]; F = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(len(R)-1) for j in range(n)]
    if tutup: F += [tuple(range(n)), tuple((len(R)-1)*n+j for j in range(n))]
    return mesh(nama, V, F, bahan, **k)
def pelat(nama, P, bahan, tebal, ke, serong=.0016, **k):
    """Lempeng datar: P titik tepi dua dimensi, ke(u, v, w) memetakan ke ruang, w = arah tebal. Tepinya diserong supaya menangkap cahaya."""
    P = np.array(P, float); n = len(P); t = np.roll(P, -1, 0)-np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9; luas = .5*sum(P[i, 0]*P[(i+1)%n, 1]-P[(i+1)%n, 0]*P[i, 1] for i in range(n)); N = np.c_[t[:, 1], -t[:, 0]]*(1 if luas > 0 else -1); K = P-N*serong; h = tebal/2
    return bentang(nama, [[ke(*q, w) for q in r] for r, w in ((K, -h), (P, -h+serong), (P, h-serong), (K, h))], bahan, **k)
def cermin(L):
    for o in list(L):
        me = o.data.copy(); [setattr(v, 'co', (-v.co.x, v.co.y, v.co.z)) for v in me.vertices]; me.flip_normals(); q = bpy.data.objects.new(o.name+'_L', me); S.collection.objects.link(q); OB.append(q)
def baut(nama, p, n, r=.0052, t=.003, bahan='Krom_Gelap'):
    n = np.array(n, float); n /= np.linalg.norm(n); a = np.cross(n, (0, 0, 1.)); a = a/np.linalg.norm(a) if np.linalg.norm(a) > .1 else np.array((1., 0, 0)); b = np.cross(n, a); p = np.array(p, float)
    return bentang(nama, [[p+n*h+(a*math.cos(q)+b*math.sin(q))*r*k for q in np.linspace(0, 2*math.pi, 9)[:-1]] for h, k in ((-.004, 1), (t*.55, 1), (t, .62))], bahan, sudut=50)
halus = lambda y, k: np.array([np.mean(y[max(0, i-min(k, i, len(y)-1-i)):i+min(k, i, len(y)-1-i)+1], axis=0) for i in range(len(y))])
def lenting(P, n):
    """Kurva Catmull-Rom lewat titik P, n titik per ruas."""
    P = np.array(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); O = []
    for i in range(1, len(Q)-2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = Q[i-1:i+3]; O.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(O+[P[-1]])
def tumpul(P, r, n=5):
    """Segi banyak dengan sudut dibulatkan; r satu angka atau satu per sudut."""
    P = np.array(P, float); O = []; r = np.broadcast_to(r, len(P))
    for i, p in enumerate(P):
        a, b = P[i-1]-p, P[(i+1)%len(P)]-p; la, lb = np.linalg.norm(a), np.linalg.norm(b); k = min(r[i], la*.48, lb*.48); q0, q1 = p+a/la*k, p+b/lb*k
        O += [(1-t)**2*q0+2*t*(1-t)*p+t*t*q1 for t in np.linspace(0, 1, n)]
    return np.array(O)
# ---------------------------------------------------------------- garis bodi
def kontur(B, ke, z0, z1, n=49):
    """Setengah garis denah bumper (kanan saja): dari tengah sampai tepi lengkung roda. ke = 1 depan, -1 belakang. Kembalikan titik, arah luar, dan panjang busur."""
    k = 'FR' if ke > 0 else 'RR'; yc = HUB[k].y; batas = yc+ke*(BAN[k]+.045); H = []
    for z in np.linspace(z0, z1, 9):
        for a in np.radians(np.linspace(0, 86, 90)):
            d = np.array((math.sin(a), ke*math.cos(a), 0)); h = sinar(B, np.array((0, yc, z))+d*4, -d, 4)
            if h and (h[0][1]-batas)*ke > 0: H.append((h[0][0], h[0][1]*ke))
    H = sorted({(round(x, 4), round(y, 4)) for x, y in H}|{(-round(x, 4), round(y, 4)) for x, y in H}); U = []
    for p in H:                                                                 # selubung cembung: lubang angin bumper tidak ikut melekukkan part
        while len(U) > 1 and (U[-1][0]-U[-2][0])*(p[1]-U[-2][1])-(U[-1][1]-U[-2][1])*(p[0]-U[-2][0]) >= 0: U.pop()
        U.append(p)
    U = np.array([p for p in U if p[0] >= 0 or p[0] > -1e9]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(U, axis=0), axis=1))]; m = (s[-1])/2; f = lambda q: np.c_[np.interp(q, s, U[:, 0]), np.interp(q, s, U[:, 1])]
    P = halus(f(np.linspace(0, s[-1], 2*n-1)), 4); P = (P+P[::-1]*(-1, 1))/2; P = P[n-1:]; P[0, 0] = 0; t = np.gradient(P, axis=0); t[0] = (1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; N = np.c_[-t[:, 1], t[:, 0]]; P[:, 1] *= ke; N[:, 1] *= ke; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return P, N, L
def bawah(B, P, N, masuk=(.02, .04, .07, .10)):
    """Tinggi tepi bawah bumper di sepanjang garis denah."""
    Z = []
    for p, n in zip(P, N):
        h = [q[0][2] for m in masuk for q in [sinar(B, (*(p-n*m), 0), (0, 0, 1), 1)] if q]; Z.append(min(h) if h else np.nan)
    Z = np.array(Z); i = np.arange(len(Z)); ok = ~np.isnan(Z); return np.interp(i, i[ok], Z[ok]) if ok.any() else np.full(len(Z), .15)
def rendah(B, ke):
    """Titik terendah kulit bumper di luar roda."""
    k = 'FR' if ke > 0 else 'RR'; y = HUB[k].y+ke*(BAN[k]+.10); Z = []
    for z in np.arange(.06, .40, .01):
        n = sum(1 for x in np.linspace(.05, .75, 15) for h in [sinar(B, (x, ke*4, z), (0, -ke, 0), 5)] if h and (h[0][1]-y)*ke > 0)
        if n >= 5: return float(z)
    return .15
penuh = lambda L: [r for r in [[(-x, y, z) for x, y, z in q] for q in L[:0:-1]]]+L
# ---------------------------------------------------------------- bagian-bagian
def bibir_gt3():
    """Splitter serat karbon: pelat rata di bawah bumper, pagar samping, dua batang penahan."""
    B = badan(('bibir',)); z0 = rendah(B, 1); P, N, L = kontur(B, 1, z0, z0+.12); Z = bawah(B, P, N); zp = max(.072, min(z0, float(np.percentile(Z, 30)))-.012); s = L/L[-1]; log('splitter: bumper bawah', round(z0, 3), 'pelat', round(zp, 3), 'panjang', round(L[-1], 2), 'depan', round(P[0, 1], 3))
    keluar = .068*np.interp(s, (0, .45, .75, .93, 1), (1, 1, .95, .62, .35)); R = []
    for p, n, k in zip(P, N, keluar):
        t = lambda d, z: (*(p+n*d), zp+z); R.append([t(-.20, 0), t(k-.009, 0), t(k-.002, .0025), t(k, .006), t(k-.002, .0095), t(k-.009, .012), t(-.20, .012)])
    R[0] = [(0, y, z) for _, y, z in R[0]]
    for r, n in zip(R, N):                                                      # tepi dalam jangan melewati tengah mobil
        for j in (0, 6): r[j] = (max(0, r[j][0]), r[j][1], r[j][2])
    bentang('Bibir_Pelat', penuh(R), 'Karbon', sudut=30)
    D = []                                                                      # dinding hitam di belakang bibir bumper: menutup celah antara pelat dan bumper
    for p, n, z in zip(P, N, Z): t = lambda d, h: (*(p+n*d), h); D.append([t(-.028, zp+.008), t(-.028, max(zp+.02, min(z, zp+.16)+.03)), t(-.045, max(zp+.02, min(z, zp+.16)+.03)), t(-.045, zp+.008)])
    D[0] = [(0, y, z) for _, y, z in D[0]]; bentang('Bibir_Dinding', penuh(D), 'Hitam_Satin'); a = len(OB)
    i0 = int(np.searchsorted(s, .80)); G = []                                   # pagar samping melengkung naik ke arah roda
    for i in range(i0, len(P)): u = (i-i0)/(len(P)-1-i0); h = .012+.050*math.sin(min(1, u*1.25)*math.pi/2); d = keluar[i]-.004; t = lambda o, z: (*(P[i]+N[i]*o), zp+z); G.append([t(d-.005, .008), t(d+.000, .008), t(d+.004, h), t(d-.001, h)])
    bentang('Bibir_Pagar', G, 'Karbon'); j = int(np.searchsorted(P[:, 0], .30)); p, n = P[j], N[j]
    for dz in (.16, .20, .24, .13):                                             # batang penahan, hanya kalau ada kulit bumper tempat menempel
        h = sinar(B, (*(p+n*.5), zp+dz), (*-n, 0), 1)
        if h and np.linalg.norm(h[0][:2]-p) < .07:
            a0 = np.array((*(p+n*(keluar[j]-.022)), zp+.010)); a1 = h[0]-np.array((*n, 0))*.004; d = a1-a0; l = np.linalg.norm(d); d /= l; u = np.cross(d, (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u)
            bentang('Bibir_Batang', [[a0+d*q*l+(u*math.cos(w)+v*math.sin(w))*r for w in np.linspace(0, 2*math.pi, 11)[:-1]] for q, r in ((0, .0042), (.10, .0042), (.12, .0066), (.20, .0066), (.22, .0042), (.78, .0042), (.80, .0066), (.88, .0066), (.90, .0042), (1, .0042))], 'Alumunium'); baut('Bibir_Dudukan', a1, (*n, 0), .012, .006, 'Hitam_Satin'); break
    cermin(OB[a:])
def kanard_gt3():
    """Dua sirip menukik di tiap sudut bumper, menempel mengikuti lengkung permukaannya."""
    B = badan(('bibir',)); z0 = rendah(B, 1); best = None
    for zk in np.arange(z0+.13, z0+.40, .02):
        P, N, L = kontur(B, 1, zk-.01, zk+.01, 65); u = L[-1]-L; I = np.where((u > .015) & (u < .36))[0]; T = []
        for i in I:
            h = sinar(B, (*(P[i]+N[i]*.4), zk+.05*(1-u[i]/.36)), (*-N[i], 0), 1); T.append(np.dot(P[i]-h[0][:2], N[i]) if h else 1)
        T = np.array(T); nilai = np.mean(np.minimum(T, .2))+np.abs(np.diff(T)).clip(0, .1).sum()
        if best is None or nilai < best[0]: best = (nilai, zk, P, N, u, I)
    nilai, zk, P, N, u, I = best; log('canard: tinggi', round(float(zk), 3), 'nilai', round(float(nilai), 3)); a = len(OB)
    for c, (dz, pj, lb) in enumerate(((0, .34, .088), (.105, .25, .068))):
        R = []; J = [i for i in I if u[i] < pj]
        H = []
        for i in J:
            z = zk+dz+.060*(1-u[i]/pj)+.0; h = sinar(B, (*(P[i]+N[i]*.4), z), (*-N[i], 0), 1); H.append(np.dot(h[0][:2]-P[i], N[i]) if h else -.05)
        H = halus(np.maximum(np.array(H), -.06), 2)
        for i, h in zip(J, H):
            q = 1-u[i]/pj; w = lb*min(1, (q*1.9))**.8*(1-.25*max(0, (q-.8)/.2)**2)+.002; z = zk+dz+.060*q; t = lambda d, e: (*(P[i]+N[i]*(h+d)), z+e); up = w*.20; pg = .020*min(1, q*2)
            R.append([t(-.016, -.003), t(w-.004, up-.003), t(w, up-.001), t(w+.002, up+pg), t(w-.002, up+pg), t(w-.006, up+.003), t(-.016, .003)])
        bentang(f'Kanard_{c}', R, 'Karbon', sudut=30)
    cermin(OB[a:])
def skirt_gt3():
    """Bilah ambang samping dengan sirip naik di depan roda belakang."""
    B = badan(('skirt',)); yF, yR = HUB['FR'].y-BAN['FR']-.055, HUB['RR'].y+BAN['RR']+.055; Y = np.linspace(yF, yR, 41); X, Z = [], []
    for y in Y:
        zz = None
        for z in np.arange(.05, .45, .006):
            h = sinar(B, (1.7, y, z), (-1, 0, 0), 1.2)
            if h and h[0][0] > .66: zz = z; break
        zz = zz or .2; Z.append(zz); q = [h[0][0] for d in (.01, .03, .05, .07) for h in [sinar(B, (1.7, y, zz+d), (-1, 0, 0), 1.2)] if h]; X.append(max(q) if q else .8)
    X = halus(np.array(X), 5); Zb = halus(np.array(Z), 5); zp = max(.085, float(np.percentile(Zb, 25))-.010); log('skirt: ambang', round(float(X.mean()), 3), 'bawah', round(float(Zb.min()), 3), 'pelat', round(zp, 3)); R, D = [], []; a = len(OB)
    for i, y in enumerate(Y):
        s = i/(len(Y)-1); w = float(np.interp(s, (0, .05, .5, .9, 1), (.012, .030, .046, .062, .050))); x = X[i]; R.append([(x-.14, y, zp), (x+w-.008, y, zp), (x+w-.0015, y, zp+.0025), (x+w, y, zp+.006), (x+w-.0015, y, zp+.0095), (x+w-.008, y, zp+.012), (x-.14, y, zp+.012)]); t = max(zp+.02, min(Zb[i], zp+.14)+.03); D.append([(x-.022, y, zp+.008), (x-.022, y, t), (x-.040, y, t), (x-.040, y, zp+.008)])
    bentang('Skirt_Bilah', R, 'Karbon', sudut=30); bentang('Skirt_Dinding', D, 'Hitam_Satin')
    f = lambda y: (float(np.interp(-y, -Y, X))+float(np.interp((yF-y)/(yF-yR), (0, .05, .5, .9, 1), (.012, .030, .046, .062, .050))))      # sirip tegak di ujung belakang, mengikuti tepi bilah
    G = []
    for q in np.linspace(0, 1, 15): y = yR+.30*(1-q)+.004; h = .012+.105*q**1.7; x = f(y)-.006; G.append([(x-.003, y, zp+.008), (x+.003, y, zp+.008), (x+.003+.010*q, y-.0*q, zp+h), (x-.002+.010*q, y, zp+h)])
    bentang('Skirt_Sirip', G, 'Karbon')
    for y in np.linspace(yF-.12, yR+.40, 5): i = int(np.argmin(abs(Y-y))); baut('Skirt_Baut', (X[i]+.016, y, zp+.012), (0, 0, 1), .006, .003)
    cermin(OB[a:])
def difuser_gt3():
    """Difuser belakang: landai naik ke belakang dengan tujuh sirip tegak."""
    asli = ISI.get('Slot_difuser_asli') if C.get('difuser_asli') else None                 # pada bodi yang bumper bawahnya menyatu dengan difuser, difuser asli ikut dipasang
    if asli: o = bpy.data.objects.new('Difuser_Asli', asli.data.copy()); S.collection.objects.link(o); OB.append(o)
    B = badan(() if asli else ('difuser',)); z0 = rendah(B, -1); P, N, L = kontur(B, -1, z0, z0+.14); xr = HUB['RR'].x-.15; xw = min(.64, xr-.02); yb = lambda x: float(np.interp(abs(x), P[:, 0], P[:, 1])); Xs = np.linspace(0, xw, 15); Z = []
    for x in Xs: h = [q[0][2] for m in (.03, .06, .10) for q in [sinar(B, (x, yb(x)+m, 0), (0, 0, 1), 1)] if q]; Z.append(min(h) if h else .25)
    zr = float(np.clip(np.median(Z)-.010, .17, .31)); zd, pj = .100, .52; log('difuser: bumper bawah', round(z0, 3), 'tengah', [round(float(z), 2) for z in Z[::4]], 'tepi belakang', round(zr, 3), 'y', round(yb(0), 3)); U = np.linspace(0, 1, 13); kl = .035
    ramp = lambda x, u: (yb(x)+pj-(pj+kl)*u, zd+(zr-zd)*u**1.55); R = []
    for u in U: a = [(x, *ramp(x, u)) for x in np.linspace(-xw, xw, 25)]; R.append(a+[(x, y, z+.009) for x, y, z in a[::-1]])
    bentang('Difuser_Landai', R, 'Karbon', sudut=30)
    D = []
    for x in np.linspace(-xw, xw, 29): z = float(np.interp(abs(x), Xs, Z)); t = max(zr+.02, min(z, zr+.14)+.03); y = yb(x)+.022; D.append([(x, y, zr-.02), (x, y, t), (x, y+.02, t), (x, y+.02, zr-.02)])
    bentang('Difuser_Dinding', D, 'Hitam_Satin')
    for x, h in ((0, 1), (.155, 1), (.31, 1), (.465, 1), (xw-.004, 1.12)):
        for sx in ((1,) if x == 0 else (1, -1)):
            at = [(ramp(x, u)[0], ramp(x, u)[1]+.004) for u in np.linspace(.18, 1, 10)]; y1, z1 = at[-1]; bw = [(y1-.014, z1-.012), (y1-.030, z1-.085*h), (y1-.018, z1-.100*h)]; y2 = at[0][0]; bw += [(y1+.16, zd+.012-.02*(h > 1)), (y2, at[0][1]-.008)]
            pelat('Difuser_Sirip', at+bw, 'Karbon' if h > 1 else 'Hitam_Satin', .007, lambda a, b, w, x=x*sx: (x+w, a, b))
def dek(B, x, y): h = sinar(B, (x, y, 2.2), (0, 0, -1), 2.2); return float(h[0][2]) if h else None
def sisi_sayap(c, tebal=.115, lengkung=.055, n=15):
    """Penampang sayap terbalik (gaya ke bawah), tali busur c, dari tepi belakang lewat atas ke depan lalu bawah."""
    t = (1-np.cos(np.linspace(0, math.pi, n)))/2; yt = 5*tebal*(.2969*np.sqrt(t)-.126*t-.3516*t**2+.2843*t**3-.1036*t**4); yc = -4*lengkung*t*(1-t); return np.r_[np.c_[t, yc+yt][::-1], np.c_[t, yc-yt][1:]]*c
def bilah(nama, yt, zt, setengah, c, sudut, bahan, ujung=4.):
    """Bilah sayap; (yt, zt) tepi belakang di tengah. Kembalikan fungsi letak permukaan atas."""
    K = sisi_sayap(c); R = []
    def titik(k, x): a = math.radians(sudut+ujung*(abs(x)/setengah)**2); d = (1-k[:, 0]/c)*c; return np.c_[np.full(len(k), x), yt+d*math.cos(a)+k[:, 1]*math.sin(a), zt-d*math.sin(a)+k[:, 1]*math.cos(a)]
    for x in np.linspace(-setengah, setengah, 19): R.append([tuple(p) for p in titik(K, x)])
    bentang(nama, R, bahan, sudut=45); g = [[(x, y-.000+d, z+e) for d, e in ((-.0035, -.002), (-.0035+.002, .014), (.002, .014), (.003, -.002))] for x in np.linspace(-setengah, setengah, 19) for y, z in [titik(np.array([[c, 0.]]), x)[0][1:]]]; bentang(nama+'_Gurney', g, bahan); return lambda k, x: titik(np.array([[k*c, float(np.interp(k, *(sisi_sayap(c)[:15][::-1]/c).T))*c]]), x)[0]
def sayap(jenis):
    B = badan(('sayap',)); yr = min(float(h[0][1]) for z in np.arange(.35, 1.0, .04) for h in [sinar(B, (0.1, -4, z), (0, 1, 0), 5)] if h); xs = C['sx']; zt = max(dek(B, 0, y) or 0 for y in np.linspace(yr+1., yr+2.2, 12)); gt3 = jenis == 'gt3'
    lb = min(.92, HUB['RR'].x+.10) if gt3 else min(.80, HUB['RR'].x+.02); c = .30 if gt3 else .235; yb = yr+C['sb']-(.02 if not gt3 else 0); zd = dek(B, xs, yb); zs = min(zd+C['st'], zt-.02) if C['st'] > .15 else zd+C['st']; zs = zs if gt3 else zd+(zs-zd)*.66; te = yr+C['sy']+(0 if gt3 else .05); log('sayap', jenis, 'belakang', round(yr, 3), 'dek', round(zd, 3), 'atap', round(zt, 3), 'sayap', round(zs, 3), 'lebar', round(lb, 2))
    atas = bilah('Sayap_Bilah', te, zs, lb, c, 9 if gt3 else 7, 'Karbon'); a = len(OB); le = te+c
    if gt3:
        m = atas(.42, xs); p = atas(.0, xs); q = lenting([(m[1], m[2]-.004), (m[1]+.020, m[2]+.045), (p[1]-.030, p[2]+.085), (p[1]+.055, p[2]+.045), (max(p[1]+.060, yb+.03), (p[2]+zd)/2), (yb, zd-.012)], 9); t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; s = np.linspace(0, 1, len(q)); w = np.interp(s, (0, .12, .3, .6, .88, 1), (.050, .026, .024, .030, .042, .070))[:, None]
        pelat('Sayap_Leher', np.r_[q+n*w, (q-n*w)[::-1]], 'Alumunium', .009, lambda y, z, d: (xs+d, y, z))
    else:
        m, p = atas(.72, xs), atas(.16, xs); pelat('Sayap_Tiang', [(p[1], p[2]-.012), (m[1], m[2]-.012), (yb-.060, zd-.012), (yb+.060, zd-.012), (yb+.030, zd+.05)], 'Alumunium', .009, lambda y, z, d: (xs+d, y, z))
    F = []                                                                      # kaki mengikuti permukaan dek
    for y in np.linspace(yb-.075, yb+.075, 7): z = [dek(B, xs+d, y) or zd for d in (-.026, .026)]; F.append([(xs-.026, y, z[0]-.004), (xs+.026, y, z[1]-.004), (xs+.026, y, z[1]+.005), (xs+.022, y, z[1]+.0075), (xs-.022, y, z[0]+.0075), (xs-.026, y, z[0]+.005)])
    bentang('Sayap_Kaki', F, 'Hitam_Satin'); [baut('Sayap_Baut', (xs+d, y, (dek(B, xs+d, y) or zd)+.0075), (0, 0, 1), .0055, .003) for d in (-.016, .016) for y in (yb-.055, yb+.055)]
    if gt3: P = tumpul([(le+.045, zs-.150), (le+.045, zs-.020), (le-.020, zs+.022), (te-.045, zs+.040), (te-.045, zs-.060), (te+.035, zs-.165), (le-.010, zs-.175)], (.035, .03, .05, .018, .03, .05, .04))
    else: P = tumpul([(le+.022, zs-.075), (le+.022, zs-.010), (te+.060, zs+.030), (te-.020, zs+.030), (te-.020, zs-.050), (te+.040, zs-.085)], .018)
    pelat('Sayap_Ujung', P, 'Karbon', .006, lambda y, z, d: (lb+.002+d, y, z), sudut=30); cermin(OB[a:])
def sayap_gt3(): sayap('gt3')
def sayap_gt(): sayap('gt')
def sayap_ducktail():
    """Bibir bagasi naik (ducktail) sewarna bodi, pangkalnya rata dengan dek."""
    B = badan(('sayap',)); xm = None; E = {}
    def tepi(x):                                                                # tepi belakang dek: turun curam atau sinar meleset
        yr = [h[0][1] for z in np.arange(.5, 1.6, .03) for h in [sinar(B, (x, -4, z), (0, 1, 0), 5)] if h]
        if not yr: return None
        q = [(y, dek(B, x, y)) for y in np.arange(min(yr)+.30, min(yr)-.01, -.005)]; q = [(y, z) for y, z in q if z]
        if not q: return None
        zm = max(z for y, z in q if y < min(yr)+.17); return [(y, z) for y, z in q if z > zm-.030]           # tepi = titik paling belakang yang masih setinggi dek
    L = []
    for x in np.linspace(0, C.get('ekor', .74), 25):
        k = tepi(x)
        if not k: break
        L.append((x, *k[-1]))
    if 'tepi' in C: q = np.array(C['tepi']); x = np.linspace(0, q[-1, 0], 24); L = np.c_[x, np.interp(x, q[:, 0], q[:, 1]), np.interp(x, q[:, 0], q[:, 2])]     # dek yang masih berdudukan sayap pabrik: garis tepinya ditulis tangan
    L = np.array(L); d = np.where(np.abs(np.diff(L[:, 1])) > .060)[0]; L = L[:d[0]+1] if len(d) else L; L = L[:-1] if len(L) > 8 else L; xm = L[-1, 0]; Ls = halus(L, 3); log('ducktail: lebar', round(float(xm), 2), 'tepi', np.round(Ls[0], 3).tolist()); R = []
    XS, US = np.linspace(0, xm, 29), np.linspace(0, 1, 12); G = np.zeros((29, 12))                 # tinggi dek di bawah ekor, diratakan melintang: emblem dan celah panel jangan ikut tercetak
    for i, x in enumerate(XS):
        ye, ze = float(np.interp(x, L[:, 0], Ls[:, 1])), float(np.interp(x, L[:, 0], Ls[:, 2])); k = max(0., 1-(x/xm)**6)**.5
        for j, u in enumerate(US): G[i, j] = min(dek(B, x, max(ye+.17-(.17+.030*k)*u, ye+.008)) or ze, ze+C.get('landai', .05))
    for j in range(12): g = G[:, j]; G[:, j] = np.minimum(g, halus(np.r_[g[8:0:-1], g], 4)[8:]+.0015)
    for i, x in enumerate(XS):
        ye, ze = float(np.interp(x, L[:, 0], Ls[:, 1])), float(np.interp(x, L[:, 0], Ls[:, 2])); k = max(0., 1-(x/xm)**6)**.5; h = .012+.060*k; p = .17; r = []
        for j, u in enumerate(US): r.append((x, ye+p-(p+.030*k)*u, G[i, j]-.005*max(0, 1-2.2*u)+h*u**2.1))
        y1, z1 = r[-1][1:]; r += [(x, y1-.004, z1-.003), (x, y1-.002, z1-.009), (x, y1+.018, ze+h*.35), (x, ye+.006, ze-.022), (x, ye+.05, ze-.030), (x, ye+p, r[0][2]-.012)]; R.append(r)
    bentang('Ducktail', penuh(R), 'Cat', sudut=40)
def kap_gt3():
    """Kap standar ditambah dua kisi panas bersirip dan pengunci kap."""
    asal = next((o for n, o in ISI.items() if n == 'Slot_kap_standar'), None)
    if not asal: return
    o = bpy.data.objects.new('Kap', asal.data.copy()); S.collection.objects.link(o); OB.append(o); B = umum.pohon([asal]); V = np.array([v.co for v in asal.data.vertices]); y0, y1 = V[:, 1].min(), V[:, 1].max(); ky, kx, lx, ly = C['kap']; yc = y1-(y1-y0)*ky
    def pt(x, y, t):
        h = sinar(B, (x, y, 2), (0, 0, -1), 2); z = h[0][2] if h else 0; return (x, y, z+t) if h else None
    if pt(kx, yc, 0) is None: log('kap: sinar meleset'); return
    a = len(OB); hx, hy = lx/2, ly/2; mr = lambda x, y: (kx+x*(1-.16*(y/hy)), yc+y)                       # menyempit sedikit ke depan
    def bidang(nama, X, Y, T, tb, bahan): bentang(nama, [[pt(*mr(x, y), T(x, y)) for x in X]+[pt(*mr(x, y), T(x, y)-tb) for x in X[::-1]] for y in Y], bahan, sudut=40)
    X = np.linspace(-hx, hx, 9); bidang('Kap_Dasar', X, np.linspace(-hy, hy, 9), lambda x, y: .0015, .004, 'Gelap')
    n = max(4, round(ly/.052)); p = ly/n
    for i in range(n): y = hy-p*(i+.10); bidang('Kap_Sirip', X*.985, [y-p*q for q in (0, .08, .35, .70, .90, .94)], lambda x, yy, y=y: .003+.017*min(1, max(0, (y-yy)/(p*.90)))**1.4, .0025, 'Karbon')
    for s, (xa, xb, ya, yb) in enumerate(((-hx-.014, -hx+.002, -hy-.014, hy+.014), (hx-.002, hx+.014, -hy-.014, hy+.014), (-hx-.014, hx+.014, hy-.002, hy+.014), (-hx-.014, hx+.014, -hy-.014, -hy+.002))):        # bingkai
        if xb-xa < .05: bidang(f'Kap_Bingkai_{s}', [xa, xa+.004, xb-.004, xb], np.linspace(ya, yb, 11), lambda x, y, m=(xa+xb)/2, l=(xb-xa)/2: .007 if abs(x-m) < l-.001 else .002, .006, 'Karbon')
        else: bidang(f'Kap_Bingkai_{s}', np.linspace(xa, xb, 11), [ya, ya+.004, yb-.004, yb], lambda x, y, m=(ya+yb)/2, l=(yb-ya)/2: .007 if abs(y-m) < l-.001 else .002, .006, 'Karbon')
    for y in np.linspace(y1-.03, y1-.22, 12):                                   # pengunci dekat hidung
        q = pt(min(.50, V[:, 0].max()*.62), y, 0)
        if q and pt(q[0], y+.03, 0) and pt(q[0], y-.03, 0): baut('Kap_Kunci', q, sinar(B, (q[0], y, 2), (0, 0, -1), 2)[1], .022, .005, 'Alumunium'); baut('Kap_Kunci_Tombol', q, sinar(B, (q[0], y, 2), (0, 0, -1), 2)[1], .009, .008, 'Hitam_Satin'); break
    cermin(OB[a:])
for n in C['bagian']:
    OB = []
    try: globals()[n]()
    except Exception as e:
        import traceback; log('GAGAL', n, e); traceback.print_exc(); continue
    if not OB: continue
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OB]; bpy.context.view_layer.objects.active = OB[0]
    for o in OB:
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    if len(OB) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = 'Slot_'+n; o['jadi'] = 1; log(n, umum.tri(o.data), 'segitiga')
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in S.objects if o.get('jadi')]
bpy.ops.export_scene.gltf(filepath=KELUAR, export_format='GLB', use_selection=True, export_yup=True, export_extras=False); log('MB', round(os.path.getsize(KELUAR)/1e6, 2))
