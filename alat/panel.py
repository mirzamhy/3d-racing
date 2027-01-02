"""Menata bodi luar menjadi panel terpisah, dipakai alat/rakit_mobil.py.
- SLOT: nama benda ke panel (bemper, buritan, kap, spatbor, pintu, samping, bagasi, atap, spion, lampu, lampublk, knalpot).
- buang_serpih: keping kecil yang lepas dari panelnya (sisa potongan) dibuang.
- cerminkan: sisi kiri dibuat dari cermin sisi kanan, termasuk arah pantulannya. Tulisan, emblem, dan benda yang memang satu sisi dibiarkan.
- sekat: dinding gelap di belakang gril dan di depan roda, supaya jalan tidak terlihat menembus mulut bumper.
Sumbu Blender: kanan = +x, depan = +y, tanah = z 0."""
import re
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
SLOT = [
    ('spion', r'Spion(?!_Dalam)|Side_mirror|mirror$|Lampu_Sein_Spion'),
    ('knalpot', r'Knalpot|Exhaust|Heated_Metal'),
    ('bemper', r'Bumper_Depan|Front_bumper|Ginjal|Gril|Kisi_Gril|Emblem_Depan|GTR_|Radiator|Inti_Radiator|Mulut|Bintang|Bibir_Lubang|Bilah_(A|B|Depan)$|Lubang_Dasar|Sein_Depan|Bmw_(grid|logo_front)|Backgrid|Front_(grid|plastic|rubber)|Grid_detail|Tulisan_(Depan|Alas)|Pelat_(Depan|Alas)|Radar|Sensor_Depan|Celah_Dagu|Lidah_Depan|Tutup_Derek(?!_Belakang)|Plat_(Nomor_)?Depan|Bilah_Mulut|Lampu_Kabut|Bingkai_Kabut'),
    ('buritan', r'Bumper_Belakang|Tutup_Derek_Belakang|Plat_Belakang|Pelat_Salin|Back_(bumper|body)|Difuser_Rumah|Rok_Belakang|Pantul_|Reflektor_(Belakang|Bumper)|Rongga_Belakang|Pelat_(Belakang|Rongga)|Ceruk(?!_Gagang)|Sensor_B|Hook|Pita_Ekor|Sarang_Ekor|Lis_Belakang|Panel_(Lampu|Ekor)|Kabut_Merah|Mundur|Palung_Lampu|Kamera_Mundur'),
    ('lampublk', r'Lampu_(Belakang|Blk|Rem)|Back_light'),
    ('lampu', r'Lampu_|Front_lig'),
    ('bagasi', r'Bagasi(?!_Dalam)|Trunk|Tulisan_(Belakang|Ekor|Bagasi)|Emblem_(Belakang|Nissan)|Huruf_|Bmw_logo_back|Kunci_Bagasi|Number_plate|Ekor|Bar_Ekor|Pintu_Bagasi|Ceruk_Gagang'),
    ('spatbor', r'Spatbor|Front_fender|Insang|Sein_Samping|Perisai'),
    ('pintu', r'Pintu$|Pintu_(Depan_|Belakang_)?Kulit|Gagang(?!_Dalam)|Kunci$|Door(_handle|_lock)?$|Bingkai_Pintu|Tutup_Kunci'),
    ('skirt', r'Rok_Samping|Skirt$'),
    ('atap', r'Atap|Bodi_Atap|Roof(?!_front)|Sunroof|Antena'),
    ('samping', r'Samping|Bodi_(Belakang|Samping)|Back_fender|Ambang$|Side_plate$|Rok_Bawah|Lubang_Samping|Tutup_Bensin'),
]
SLOT = [(s, re.compile(r'^('+r+')')) for s, r in SLOT]
inti = lambda n: re.sub(r'\.\d+$', '', re.sub(r'^(Luar|Slot_lebar_asli)__', '', n))
def golong(o):
    """Panel tempat benda luar ini menempel, atau None bila tetap bagian rangka."""
    n = inti(o.name); y = sum(b[1] for b in o.bound_box)/8
    if re.match(r'Emblem_Baru|Emblem_Kaca|Lubang_Samping$', n): return ('bemper' if y > 1.2 else 'samping' if n.startswith('Lubang') else 'bagasi')
    if re.match(r'Pelat_|Plat_', n): return 'bemper' if y > 0 else 'buritan'
    return next((s for s, r in SLOT if r.match(n)), None)
# ---------- mesh sebagai larik: titik per sudut segitiga, supaya normal dan UV ikut terbawa saat dipotong
def baca(o):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); L = np.empty(n*3, 'i4'); me.loop_triangles.foreach_get('loops', L); V = np.empty(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', V); I = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', I); N = np.empty(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', N)
    M = np.empty(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', M); T = np.empty(n, 'i4'); me.loop_triangles.foreach_get('polygon_index', T); W = np.zeros((len(me.loops), 2), 'f4')
    if len(me.uv_layers): u = np.empty(len(me.loops)*2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); W = u.reshape(-1, 2)
    return dict(p=V.reshape(-1, 3)[I[L]].reshape(-1, 3, 3), n=N.reshape(-1, 3)[L].reshape(-1, 3, 3), u=W[L].reshape(-1, 3, 2), m=M[T], v=I[L].reshape(-1, 3))
def susun(nama, d, bahan):
    """Mesh baru; titik seletak disatukan, normal per sudut disimpan."""
    p = d['p'].reshape(-1, 3); q, asal, idx = np.unique(np.round(p*1e5).astype('i8'), axis=0, return_index=True, return_inverse=True); F = idx.reshape(-1, 3); ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    k = np.sort(F, 1); _, satu = np.unique(k*np.array([1, 1, 1]), axis=0, return_index=True); pakai = np.zeros(len(F), bool); pakai[satu] = True; kembar = ~pakai      # muka kembar persis membuat galat pada normal; muka yang saling membelakangi tetap perlu titik sendiri
    V = p[asal]; F = F.copy()
    if kembar.any(): b = len(V); V = np.vstack([V, d['p'][kembar].reshape(-1, 3)]); F[kembar] = b+np.arange(kembar.sum()*3).reshape(-1, 3)
    F, n, u, m = F[ok], d['n'][ok], d['u'][ok], d['m'][ok]; me = bpy.data.meshes.new(nama); me.from_pydata(V.tolist(), [], F.tolist()); [me.materials.append(x) for x in bahan]; me.polygons.foreach_set('material_index', m.astype('i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); w = me.uv_layers.new(name='UVMap', do_init=False); w.data.foreach_set('uv', u.reshape(-1).astype('f4')); me.update(); me.normals_split_custom_set(n.reshape(-1, 3).tolist()); return me
def pulau(d, nomor=False):
    """Nomor pulau tiap segitiga: segitiga yang berbagi letak titik (atau nomor titik) dianggap satu keping."""
    F = d['v'] if nomor else np.unique(np.round(d['p'].reshape(-1, 3)*2e4).astype('i8'), axis=0, return_inverse=True)[1].reshape(-1, 3); U = np.arange(F.max()+1)
    while True:
        m = U[F].min(1); A = U.copy(); [np.minimum.at(A, F[:, k], m) for k in range(3)]; A = A[A]
        if (A == U).all(): return U[F[:, 0]]
        U = A
luas = lambda p: np.linalg.norm(np.cross(p[:, 1]-p[:, 0], p[:, 2]-p[:, 0]), axis=1)/2
ambil = lambda d, k: {a: b[k] for a, b in d.items()}
def buang_serpih(L, batas=2.1e-4, log=print):
    """Keping bercat atau hitam yang lepas dan lebih kecil dari `batas` m2: sisa potongan, tampak seperti sobekan kertas."""
    n = 0
    for o in L:
        if re.search(r'Gagang|Emblem|Huruf|Tulisan|GTR|Baut|Bolts|Gril|Jala|Sarang|Lampu|Sensor|Kunci|light|lock|Ginjal|Knalpot|Spion|mirror', o.name) or not any(m and re.match(r'(Cat|Hitam|Karbon)', m.name) for m in o.data.materials): continue
        d = baca(o)
        if not len(d['m']): continue
        P = pulau(d); A = luas(d['p']); ids, idx, c = np.unique(P, return_inverse=True, return_counts=True); a = np.bincount(idx, A); buang = (a < batas) & (c <= 24)
        if len(ids) < 2 or not buang.any() or buang.sum() > 40: continue
        o.data = susun(o.data.name, ambil(d, ~buang[idx]), list(o.data.materials)); n += int(buang.sum())
    log('serpihan dibuang', n)
SATU_SISI = re.compile(r'Tulisan|Plat_|Huruf|Emblem|GTR|Kunci_Bagasi|fuel_door|Hook|Wiper|Kabut_Merah|Mundur|Exhaust|Pelat|plate_l|Tutup_(Bensin|Derek)|logo|Bottom|Rangka|Radiator|Gril_|Back_fender|Knalpot$|Nama|Sein_Spion')
def potong(d):
    """Sisakan x >= 0. Segitiga yang memotong bidang tengah dibelah, normal dan UV-nya ikut diinterpolasi."""
    x = d['p'][:, :, 0]; utuh = (x >= -1e-5).all(1); lintas = ~utuh & (x > 1e-5).any(1); out = [ambil(d, utuh)]; B = {k: [] for k in d}
    for i in np.flatnonzero(lintas):
        K = []
        for a in range(3):
            b = (a+1) % 3; xa, xb = x[i, a], x[i, b]
            if xa >= 0: K.append([d[k][i, a] for k in 'pnu'])
            if (xa > 0) != (xb > 0) and xa != xb:
                t = xa/(xa-xb); q = [d[k][i, a]*(1-t)+d[k][i, b]*t for k in 'pnu']; q[0][0] = 0; K.append(q)
        for j in range(1, len(K)-1):
            for c, k in enumerate('pnu'): B[k].append([K[0][c], K[j][c], K[j+1][c]])
            B['m'].append(d['m'][i]); B['v'].append([0, 0, 0])
    if B['m']: out.append({k: np.array(v, d[k].dtype) for k, v in B.items()})
    return {k: np.concatenate([q[k] for q in out]) for k in d}
def cerminkan(L, paksa=r'$^', log=print, kiri=r'$^'):
    """Tiap keping yang punya kembaran di seberang dibuat ulang dari sisi kanannya; benda yang cocok dengan pola kiri memakai sisi kirinya."""
    D = {o: baca(o) for o in L if len(o.data.polygons)}; T = np.concatenate([d['p'] for d in D.values()]); B = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T)*3).reshape(-1, 3).tolist()); r = np.random.default_rng(3); n = lewat = 0
    for o, d in D.items():
        if SATU_SISI.search(o.name) and not re.search(paksa, o.name): continue
        if re.search(kiri, o.name): d = {k: v[:, ::-1].copy() if v.ndim > 1 else v.copy() for k, v in d.items()}; d['p'][:, :, 0] *= -1; d['n'][:, :, 0] *= -1
        P = pulau(d); ids, idx = np.unique(P, return_inverse=True); tengah = d['p'].mean(1); sim = np.zeros(len(ids), bool); kanan = np.zeros(len(ids), bool); lx = np.full(len(ids), 9.); np.minimum.at(lx, idx, d['p'][:, :, 0].min(1)); hx = np.full(len(ids), -9.); np.maximum.at(hx, idx, d['p'][:, :, 0].max(1)); urut = np.argsort(idx, kind='stable'); mula = np.searchsorted(idx[urut], np.arange(len(ids)+1))
        for i in range(len(ids)):
            F = urut[mula[i]:mula[i+1]]; q = tengah[r.choice(F, min(40, len(F)), replace=False)]*[-1, 1, 1]; j = [.05 if t is None else t for t in (B.find_nearest(Vector(a), .05)[3] for a in q)]; sim[i] = np.median(j) < .0055 and np.percentile(j, 90) < .012 or bool(re.search(paksa, o.name)) and hx[i] > 0
        lurus = (lx > -.002) | (hx < .002); satu = idx[:] ; pilih = sim[satu]
        if not pilih.any(): lewat += 1; continue
        R = potong(ambil(d, pilih)); t = np.abs(R['p'][:, :, 0]) < 4e-4; R['p'][:, :, 0][t] = 0; dekat = t & (np.abs(R['n'][:, :, 0]) < .5); R['n'][:, :, 0][dekat] = 0; R['n'] /= np.maximum(1e-9, np.linalg.norm(R['n'], axis=2))[:, :, None]
        K = {k: v[:, ::-1].copy() if v.ndim > 1 else v.copy() for k, v in R.items()}; K['p'][:, :, 0] *= -1; K['n'][:, :, 0] *= -1; A = [R, K, ambil(d, ~pilih)]; o.data = susun(o.data.name, {k: np.concatenate([a[k] for a in A]) for k in d}, list(o.data.materials)); n += 1
    log('benda dicerminkan', n, 'tetap', lewat)
def angkat(L, log=print):
    """Emblem dan tulisan yang sebagian tenggelam di cat: kemiringannya disamakan dengan cat di bawahnya lalu dinaikkan sampai seluruh mukanya terlihat."""
    V, F, T = [], [], []
    for o in L:
        lambang = re.search(r'Emblem|Huruf|Tulisan|GTR|logo', o.name)
        if lambang: T.append(o); continue
        c = {i for i, m in enumerate(o.data.materials) if m and re.match(r'(Cat|Hitam|Karbon)', m.name)}; b = len(V)
        if c: V += [v.co.copy() for v in o.data.vertices]; F += [[b+i for i in p.vertices] for p in o.data.polygons if p.material_index in c]
    if not F: return
    B = BVHTree.FromPolygons(V, F); kel = {}
    for o in T: kel.setdefault(re.sub(r'_(Cincin|Dasar|Kaki|Latar)$', '', inti(o.name)), []).append(o)
    for k, G in kel.items():
        P = np.array([v.co for o in G for v in o.data.vertices]); c = Vector(P.mean(0)); q = B.find_nearest(c, .05)
        if q[0] is None or np.ptp(P, axis=0).max() > .7: continue
        S = [B.find_nearest(Vector(p), .05) for p in P[::max(1, len(P)//60)]]; n = sum((a[1] for a in S if a[0] is not None), Vector()).normalized(); n = -n if n.y*c.y < 0 and abs(n.y) > .3 or n.z < -.5 else n
        H = [B.ray_cast(Vector(p)+n*.04, -n, .08)[0] for p in P]; ada = np.array([h is not None for h in H])
        if ada.sum() < 8: continue
        N = np.array(n); z = P@N; s = np.array([h.dot(n) if h is not None else 0 for h in H]); e = n.orthogonal().normalized(); X = np.c_[np.ones(len(P)), (P-np.array(c))@np.array(e), (P-np.array(c))@np.array(n.cross(e))]; cat = np.linalg.lstsq(X[ada], s[ada], rcond=None)[0]
        dasar = z-X@cat; muka = ada & (dasar >= np.percentile(dasar, 55)-1e-5); kurang = s-z
        if not muka.any() or kurang[muka].max() < -.0004: continue
        letak = np.linalg.lstsq(X, z, rcond=None)[0]; z2 = z-X@letak+X@cat; atas = z-X@letak; depan = ada & (atas >= np.percentile(atas, 50)); z2 += np.clip((s-z2)[depan].max()+.0012, 0, .012); geser = np.clip(z2-z, -.012, .016); i = 0; log('emblem dinaikkan', k, 'maks %.1f mm' % (np.abs(geser).max()*1e3))
        for o in G:
            NL = [l.normal.copy() for l in o.data.loops]
            for v in o.data.vertices: v.co += n*float(geser[i]); i += 1
            o.data.update(); o.data.normals_split_custom_set(NL)
def pecah_gt86(L, S):
    """Bodi GT86 asalnya satu mesh per bahan; tiap keping ditempatkan ke panelnya menurut letak."""
    def panel(n, a, b):
        c = (a+b)/2; x = abs(c[0]) if b[0]*a[0] >= 0 else 0; besar = b-a
        if n == 'carpaint':
            if x > .85 and a[2] > .84: return 'Spion'
            if a[2] > 1.1: return 'Atap'
            if c[1] > 1.55: return 'Bumper_Depan'
            if c[1] < -1.45: return ('Bumper_Belakang' if c[2] < .62 and a[2] < .5 else 'Samping_Bensin' if x > .75 and besar[0] < .1 else 'Bagasi')
            if x > .7 and a[1] > .5: return 'Spatbor'
            if x > .7 and a[1] > -.7 and b[1] < .75: return 'Pintu'
            return 'Samping'
        if n == 'Emblem': return 'Emblem_Depan' if c[1] > 0 else 'Emblem_Belakang'
        if n == 'BlinkerGlass': return 'Sein_Samping'
        if n in ('Black_Glass', 'Clear_Plastic', 'ClearPlastic', 'WhiteLight', 'RedLight'): return ('Lampu_' if c[1] > 0 and c[2] > .45 else 'Bumper_Depan_' if c[1] > 0 else 'Lampu_Belakang_' if c[2] > .45 else 'Bumper_Belakang_')+n
        if n == 'Mesh_drill': return 'Gril_Jala'
        if n == 'PlasticBlack': return 'Spion_Kaki' if x > .8 and a[2] > .8 else 'Bumper_Depan_Gril' if a[1] > 1.55 and b[2] < .8 else 'Bumper_Belakang_Hitam' if b[1] < -1.5 and b[2] < .62 else None
    for o in list(L):
        n = inti(o.name)
        if n not in ('carpaint', 'Emblem', 'BlinkerGlass', 'Black_Glass', 'Clear_Plastic', 'ClearPlastic', 'WhiteLight', 'RedLight', 'Mesh_drill', 'PlasticBlack') or not o.name.startswith('Luar__'): continue
        o.data = o.data.copy() if o.data.users > 1 else o.data; o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity(); d = baca(o); P = pulau(d, True); G = {}
        for i in np.unique(P): k = P == i; q = d['p'][k].reshape(-1, 3); G.setdefault(panel(n, q.min(0), q.max(0)), []).append(i)
        for g, ids in G.items(): me = susun(g or n, ambil(d, np.isin(P, ids)), list(o.data.materials)); b = bpy.data.objects.new(f'Luar__{g or "Rangka_"+n}', me); S.collection.objects.link(b); L.append(b)
        L.remove(o); bpy.data.objects.remove(o)
def sekat(luar, hub, jari, S, bahan):
    """Dinding dan lantai gelap di ujung depan dan belakang, hanya pada titik yang benar-benar berada di dalam bodi."""
    V, F = [], []
    for o in luar: b = len(V); V += [v.co for v in o.data.vertices]; F += [[b+i for i in p.vertices] for p in o.data.polygons]
    B = BVHTree.FromPolygons(V, F); A = np.array(V); W, G = [], []
    def dalam(x, y, z):
        p = Vector((x, y, z)); s = 1 if x >= 0 else -1; return B.ray_cast(p, Vector((0, 0, 1)), 1.2)[0] is not None and B.ray_cast(p, Vector((s, 0, 0)), 1.2)[0] is not None and (B.find_nearest(p)[3] or 0) > (.038 if y > 0 and z < .22 else .018)
    def kisi(titik, dua):
        for Q in titik:
            if all(dalam(*q) for q in Q): b = len(W); W.extend(Q); G.append([b, b+1, b+2, b+3]); dua and G.append([b+3, b+2, b+1, b])
    h = .05; X = np.arange(-.85, .8501, h)
    for d, t in ((1, hub[0]+jari+.07), (-1, hub[1]-jari-.07)):
        kisi([[(x, t, z), (x+h, t, z), (x+h, t, z+h), (x, t, z+h)][::-d] for x in X[:-1] for z in np.arange(.17, .9, h)], True)
        ujung = A[:, 1].max()-.1 if d > 0 else A[:, 1].min()+.1; kisi([[(x, y, .20), (x+h, y, .20), (x+h, y+h, .20), (x, y+h, .20)] for x in X[:-1] for y in np.arange(min(t, ujung), max(t, ujung)-h, h)], True)
    if not G: return None
    me = bpy.data.meshes.new('Sekat'); me.from_pydata(W, [], G); me.materials.append(bahan); me.update(); o = bpy.data.objects.new('Sekat', me); S.collection.objects.link(o); return o
