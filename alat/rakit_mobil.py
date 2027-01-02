"""Merakit mobil jalan raya untuk game dari berkas rinci di 3d-studio-lab (berkas asalnya hanya dibaca).
blender --factory-startup -b --python alat/rakit_mobil.py -- <id> <keluar.glb>
Hasil: simpul Bodi, Slot_<slot>_<pilihan> (bagian yang dapat diganti di garasi), Wheel_XX (isi Velg_X + Ban_X), Brake_XX, Steering_Wheel.
Langkah: buang benda yang tidak pernah terlihat, sederhanakan menurut kelas, buang muka tersembunyi, seragamkan bahan lampu, kecilkan gambar."""
import sys, re, math, time, os, random
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import panel
ASAL = 'C:/Mirza Personal/3d-studio-lab/models/'
KABIN = {'nissan_skyline_r34': 'r34', 'toyota_gr86': 'gr86', 'bmw_m3_e30': 'e30', 'bmw_m4': 'm4', 'honda_brio_rs': 'brio', 'ferrari_296': 'f296', 'lamborghini_huracan': 'huracan', 'mercedes_amg_gt': 'amg'}   # kabin baru dari 3d-studio-lab/models/kabin_jalan
UMUM = dict(target=118000, jatah=(1800, 2800), buang=r'$^', slot=[], ganti={}, polos={}, kaca=r'Kaca|Lensa_Bening|^Lensa$')
MOBIL = {
  'nissan_skyline_r34': dict(asal='skyline_r34_v2/skyline_r34_v2.glb', setir=r'^Setir_', hub='Wheel_', rem=('Steering_', 'Axle_'), target=112000,
    slot=[('kap_standar', r'^Kap_Mesin'), ('sayap_asli', r'^Sayap_'), ('bibir_asli', r'^Front_Lip'), ('difuser_asli', r'^Diffuser_')],
    ganti={'LED_Putih': 'LED', 'Lampu_Merah': 'LED_Merah'}),
  'toyota_gr86': dict(asal='toyota_gr86_custom/toyota_gr86_custom.glb', setir=r'^Setir_(?!Kolom)', hub='Wheel_', rem=('Steering_', 'Axle_'),
    buang=r'_Baut|_Bolts|Hardware|Plat_Nomor_(Footer|Header|Tag)|Brake_Logo|Brake_Shield|Rim_CapLogo|Valve_Stem|Tire_Txt|Jahitan|Eyelets|Suspension|Exhaust_Midpipe|Subframe|Drivetrain',
    slot=[('kap_standar', r'^Kap_'), ('sayap_gt', r'^GT_Wing'), ('sayap_ducktail', r'^Ducktail'), ('lebar_asli', r'^Overfender'), ('bibir_asli', r'^Splitter_Depan'), ('skirt_asli', r'^Side_Skirt_(Carbon|Winglet)'), ('difuser_asli', r'^Diffuser_')],
    ganti={'LED_Putih': 'LED', 'LED_F1': 'LED_Merah'}),
  'bmw_m3_e30': dict(asal='bmw_m3_e30_sport_evo/bmw_m3_e30_sport_evo.glb', setir=r'^Setir_MTech', hub='Roda_', rem=('Setir_F', 'Kaliper_Roda'), buang=r'Luar__Hook|Lapisan_Dalam_Bagasi|Ruang_Bagasi|Rangka_Dalam',
    slot=[('kap_standar', r'^Kap_Mesin'), ('sayap_asli', r'^Sayap_'), ('bibir_asli', r'^Splitter_Depan')], ganti={'Bohlam': 'LED', 'Lensa_Merah': 'LED_Merah', 'Cat_Dalam': 'Cat'}),
  **{i: dict(asal=f'gt_jalan/keluar/{b}.glb', setir=r'^Setir_', hub='Wheel_', rem=('Brake_',), target=62000,
    slot=[('kap_standar', r'^Kap_Mesin'), ('sayap_asli', r'^Sayap_'), ('bibir_asli', r'^(Bibir|Sirip)_Depan'), ('skirt_asli', r'^Rok_Samping'), ('difuser_asli', r'^Difuser_')])
    for i, b in (('bmw_m4', 'm4'), ('ferrari_296', 'f296'), ('lamborghini_huracan', 'huracan'), ('mercedes_amg_gt', 'amg'))},
  'honda_brio_rs': dict(target=70000, asal='honda_brio/honda_brio.glb', setir=r'^Setir_(?!SRS|AIRBAG)', hub='Wheel_', rem=('Kemudi_', 'As_'),
    buang=r'Huruf_(AIRBAG|SRS)|Setir_(SRS|AIRBAG)|Ban_Huruf|Jahitan|Gesper|Isofix|Karet_Bagasi|Jok_Belakang.*Punggung|Tutup_Derek(_Celah)?$|Peredam|Katalis|Knuckle|Bak_|Blok_Mesin|Aki|Gril_Latar_',
    slot=[('kap_standar', r'^Kap_Mesin'), ('sayap_asli', r'^Spoiler'), ('bibir_asli', r'^Bibir_Depan'), ('difuser_asli', r'^(Pelindung_Belakang|Sirip_Belakang)')],
    ganti={'Lampu_DRL': 'LED', 'Merah_Kaca': 'Lensa_Merah'}, jatah=(5200, 4600), polos={'Kain': (.035, .035, .038), 'Kain_Sisi': (.02, .02, .022)}),
}
# bodi luar dari model berlisensi terbuka (3d-studio-lab/models/mobil_terbuka): benda luar bernama Luar__x atau Slot_<slot>_<pilihan>__x, sudah ringkas, dan dipakai utuh
TERBUKA = {'bmw_m4': {}, 'nissan_skyline_r34': dict(acuan_kiri=r'Bodi_Belakang'), 'bmw_m3_e30': dict(ganti={'Bohlam': 'LED', 'Cat_Dalam': 'Cat'}), 'toyota_gr86': {}, 'mercedes_amg_gt': {}}
for i, k in TERBUKA.items(): MOBIL[i] = {**MOBIL[i], 'asal': f'mobil_terbuka/keluar/{i}.glb', 'target': 62000, 'slot': [], **k}
A = sys.argv[sys.argv.index('--')+1:]; ID, KELUAR = A[0], A[1]; C = {**UMUM, **MOBIL[ID]}; T0 = time.time(); random.seed(7)
def log(*a): print(f'[{time.time()-T0:5.1f}s]', *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ASAL+C['asal'], merge_vertices=True); S = bpy.context.scene
nama = lambda o: re.sub(r'\.\d+$', '', o.name)
def induk(o):
    while o: yield o; o = o.parent
MESH = [o for o in S.objects if o.type == 'MESH']; tri = lambda me: sum(len(p.vertices)-2 for p in me.polygons); log('segitiga asal', sum(tri(o.data) for o in MESH), 'mesh', len(MESH))
for o in list(MESH):
    if re.search(C['buang'], nama(o)): MESH.remove(o); bpy.data.objects.remove(o)
# ---------- kabin baru: plafon, pilar, spion, dan seterusnya; bagian lamanya dibuang
SERAGAM = ('Cat', 'Cermin', 'Klaster_GTR', 'MFD_Layar', 'Emblem_GTR'); KABIN_BARU = set()
if ID in KABIN:
    sys.path.insert(0, ASAL+'kabin_jalan'); import lama; MESH = lama.bersihkan(KABIN[ID], MESH); ada = set(S.objects); bahan0 = set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=f"{ASAL}kabin_jalan/keluar/{KABIN[ID]}{'b' if ID in TERBUKA else ''}.glb", merge_vertices=True); baru = [o for o in S.objects if o not in ada and o.type == 'MESH']
    sys.path.insert(0, ASAL+'mobil_terbuka'); import umum; bpy.context.view_layer.update(); umum.S = S                                           # isi kabin yang menembus kulit bodi ditarik masuk
    if ID not in TERBUKA: umum.muatkan_kabin(None, .012, None, [o for o in baru if not o.name.startswith('Spion')]+[o for o in MESH if re.match(r'Pintu_Dalam|Kabin_|Bagasi_Dalam|Jok_|Sabuk|Karpet|Trim_Dalam', o.name)], [o for o in MESH if re.match(r'Kap_Mesin|Bodi_|Atap$|Bumper_|Spatbor_|Pintu_(Kulit|Luar|Depan|Belakang|Bagasi)|Spoiler', o.name) and any(m and m.name.startswith('Cat') for m in o.data.materials) or ID == 'honda_brio_rs' and o.name.startswith('Lampu_')], -1.5 if ID == 'honda_brio_rs' else None)
    else:                                                                   # spion luar ikut bodi baru
        for o in [o for o in baru if re.match(r'Spion(?!_Dalam)', o.name)]: baru.remove(o); bpy.data.objects.remove(o)
        umum.muatkan_kabin(None, .012, None, baru, [o for o in MESH if '__' in o.name and re.match(r'Luar__(?!Rangka|Kolong|carpaint_X)|Slot_[a-z]+_(asli|standar)__', o.name)])
    MESH += baru; KABIN_BARU = {o.name for o in baru}
    for m in [m for m in bpy.data.materials if m not in bahan0]:
        d = re.sub(r'\.\d+$', '', m.name)
        if d not in SERAGAM: m.name = 'Kb_'+d
    C['target'] += int(.8*sum(tri(o.data) for o in baru)); log('kabin baru', len(baru), 'benda', sum(tri(o.data) for o in baru), 'segitiga')
BARU_K = lambda o: o.name in KABIN_BARU
KULIT = re.compile(r'^(Kap_Mesin|Bodi_|Atap$|Bumper_|Spatbor_|Bibir_|Sirip_|Difuser|Rok_|Spoiler|Pintu_(Depan_|Belakang_)?Kulit|Pintu_Bagasi|Bingkai_Pintu|Ceruk_|Gagang|Pelapis_Ambang|Ambang_|Tutup_|Dek_|Ekor$|Panel_Ekor|Palung_|Lubang_Samping$|Gril_(Balok|Krom|Pita|Bingkai)|Bingkai_Kaca|Pilar_A|Sayap_|Pelindung_Belakang|Lampu_|Emblem|Huruf_|Pelat_|Tulisan)')   # kulit luar tidak disederhanakan: bibir dan celah panelnya langsung bergerigi
UTUH = lambda o: '__' in o.name or ID not in TERBUKA and not BARU_K(o) and bool(KULIT.match(o.name)); CARI_SLOT = re.compile(r'^Slot_([a-z]+_[a-z0-9]+)__')
# ---------- kelompok tiap benda
for o in [o for o in MESH if o.name.startswith('Slot_lebar_gt3__')]: MESH.remove(o); bpy.data.objects.remove(o)        # bodi lebar kini dihitung di js/lebar.js dari panel yang sama
if ID == 'toyota_gr86': panel.pecah_gt86(MESH, S)
bpy.context.view_layer.update()
hub = {k: next(o for o in S.objects if nama(o) == C['hub']+k) for k in ('FL', 'FR', 'RL', 'RR')}; P_HUB = {k: o.matrix_world.translation.copy() for k, o in hub.items()}
setirL = [o for o in MESH if re.search(C['setir'], nama(o))]
def kel(o):
    L = [nama(q) for q in induk(o)][1:]
    for k in hub:
        if C['hub']+k in L: return 'roda', k
    if any(n.startswith(C['rem']) for n in L) or re.search(r'Kaliper|Brake_Caliper|Brake_Pad', nama(o)):
        p = sum((o.matrix_world@Vector(b) for b in o.bound_box), Vector())/8; k = min(P_HUB, key=lambda k: (P_HUB[k]-p).length)
        return 'rem', k
    if o in setirL: return 'setir', ''
    c = CARI_SLOT.match(o.name)
    if c and c[1] != 'lebar_asli': return 'slot', c[1]
    for s, r in C['slot']:
        if re.search(r, nama(o)): return 'slot', s
    g = None if BARU_K(o) and not o.name.startswith('Spion') else panel.golong(o)
    return ('slot', g+'_asli') if g else ('bodi', '')
K = {o: kel(o) for o in MESH}
# benda roda: cukup sisi kanan (simpul kanan tanpa putaran); sisi kiri memakai mesh yang sama diputar 180 derajat
for o in list(MESH):
    if K[o][0] == 'roda' and K[o][1][1] == 'L': MESH.remove(o); K.pop(o); bpy.data.objects.remove(o)
for o in MESH:                                                              # bakar semua perpindahan ke titik-titiknya
    if o.data.users > 1: o.data = o.data.copy()
    M = o.matrix_world.copy()
    if K[o][0] == 'roda': M = hub[K[o][1]].matrix_world.inverted()@M
    o.data.transform(M); o.data.flip_normals() if M.determinant() < 0 else None
for o in MESH: o.parent = None; o.matrix_world = Matrix()
log('benda', len(MESH))
if ID == 'honda_brio_rs':                 # latar gelap di balik gril asalnya lebih lebar dari gril sehingga menembus rumah lampu
    for o in MESH:
        if panel.inti(o.name) in ('Latar_Depan', 'Palang_Radiator_Atas'):
            for v in o.data.vertices: v.co.x *= .62
LUAR = [o for o in MESH if K[o][0] == 'slot' or '__' in o.name]; panel.buang_serpih(LUAR, .4e-4 if ID == 'toyota_gr86' else 2.1e-4, log); panel.cerminkan(LUAR, r'Insang_Lis|Back_light|mirror', log, MOBIL[ID].get('acuan_kiri', r'$^'))
T = [o for o in LUAR if K[o] == ('slot', 'bagasi_asli')]                     # mobil tanpa panel bagasi (Huracan): tulisannya ikut bumper belakang
if all(re.match(r'Tulisan|Emblem', panel.inti(o.name)) for o in T): K.update({o: ('slot', 'buritan_asli') for o in T})
for g in sorted({K[o] for o in LUAR}): print('  PANEL', *g, sorted({panel.inti(o.name) for o in LUAR if K[o] == g})[:60])
print('  PANEL sisa', sorted({nama(o) for o in MESH if K[o][0] == 'bodi' and not BARU_K(o) and any(m and m.name.startswith(('Cat', 'T_')) for m in o.data.materials)}))
# ---------- buang benda yang tidak pernah terlihat dari luar maupun dari kursi pengemudi
def mat_tembus(m): return bool(m and re.search(C['kaca'], m.name) and m.node_tree and next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) and next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value < .95)
def pohon(L):
    V, F = [], []
    for o in L:
        b = len(V); V += [v.co.copy() for v in o.data.vertices]; T = [mat_tembus(m) for m in o.data.materials] or [False]
        F += [[b+i for i in p.vertices] for p in o.data.polygons if not T[min(p.material_index, len(T)-1)]]
    return BVHTree.FromPolygons(V, F)
sV = [v.co for o in setirL for v in o.data.vertices]; cS = sum(sV, Vector())/len(sV); MATA = cS+Vector((0, -.46, .26)); log('setir', [round(v, 3) for v in cS], 'mata', [round(v, 3) for v in MATA])
ARAH = [Vector((math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e))) for e, n in ((-.10, 12), (.06, 20), (.28, 20), (.60, 14), (1.05, 8), (1.5, 2)) for a in [2*math.pi*(i+.5*(e > .2))/n for i in range(n)]]
TITIK = [MATA+Vector((x, y, z)) for x in (-.09, .09) for y in (-.06, .08) for z in (-.03, .05)]
def terlihat(B, p, n, dua=True):
    for d in ARAH:
        c = d.dot(n)
        if abs(c) < .03 or (not dua and c < 0): continue
        q = p+(n if c > 0 else -n)*.0012
        if B.ray_cast(q, d, 9)[0] is None: return True
    for t in TITIK:
        d = t-p; l = d.length; d /= l; c = d.dot(n)
        if abs(c) < .03: continue
        if B.ray_cast(p+(n if c > 0 else -n)*.0012, d, l)[0] is None: return True
    return False
BD = [o for o in MESH if K[o][0] != 'roda']; B = pohon(BD); hilang = []
for o in BD:
    if K[o][0] != 'bodi' or UTUH(o): continue
    F = o.data.polygons; n = max(1, min(60, len(F))); pil = random.sample(range(len(F)), n); hit = sum(terlihat(B, F[i].center.copy(), F[i].normal.copy()) for i in pil)
    if hit == 0: hilang.append(o)
log('tak terlihat', len(hilang), sum(tri(o.data) for o in hilang), 'segitiga')
for o in hilang: MESH.remove(o); K.pop(o); bpy.data.objects.remove(o)
# ---------- sederhanakan: bobot menurut kelas, satu pengali untuk mencapai sasaran
def bobot(o):
    if BARU_K(o): return 9.
    n, (g, k) = nama(o), K[o]; m = o.data.materials[0].name if o.data.materials else ''
    if re.search(r'^Gril_(Jala|Sarang)|Kisi_Gril|Mesh$', n): return .30
    if g == 'roda': return .17 if re.search(r'Ban|Tire', n) else .42 if re.search(r'Spoke|Batang|Muka|Velg(_Roda)?$', n) else .20
    if g == 'rem': return .25
    if m in ('Cat', 'Cat_Hitam'): return 1.1
    if re.search(r'Frit|Karet_Jendela|^Trim_Eksterior', n): return 1.6
    if re.search(r'^Bingkai_(Dalam|Jendela)|^Pilar_', n): return .7
    if re.search(r'Kaca', n): return .22
    if n.startswith('Spion'): return 1.3                                     # dilihat dari dekat oleh pengemudi
    if re.search(r'Lampu_.*(LED|Atas|Bawah|Tengah|Luar|Pita|DRL)', n): return 4.                # pita lampu tipis: kalau disederhanakan jadi bergerigi
    if re.search(r'Lampu|Lensa|Taillight|DRL|Reflektor|Knalpot', n): return .55
    if re.search(r'Jok|Sabuk|Karpet|Pedal|Plafon|Rollcage|Konsol|Shifter|Speaker', n): return .14
    if g == 'setir': return .5
    if re.search(r'^Ventilasi_.*(Bingkai|Naf)$', n): return 1.2              # lingkaran ventilasi dekat mata, harus tetap bulat
    if re.search(r'Dasbor|Meter|AC_|Vent_|Pintu_Dalam|DoorCard|Kabin', n): return .22
    return .45
N = {o: tri(o.data) for o in MESH}; kali = lambda o: (2 if K[o][0] == 'roda' else 1)
# roda dan rem punya jatah tetap: velg 2800, ban dan cakram 1800, kaliper 420 segitiga; sisanya untuk badan, paling banyak 9000 per benda
JATAH = {}
for o in MESH:
    if K[o][0] in ('roda', 'rem'): q = (K[o], bool(re.search(r'Ban|Tire|Rotor|Tromol', nama(o)))); JATAH.setdefault(q, []).append(o)
TETAP = {}
for (k, ban), L in JATAH.items():
    a = 420 if k[0] == 'rem' else C['jatah'][0] if ban else C['jatah'][1]; lo, hi = 1e-4, 50.
    for _ in range(40): m = (lo+hi)/2; lo, hi = (m, hi) if sum(min(N[o], max(min(N[o], 12), N[o]**.72*m)) for o in L) < a else (lo, m)
    for o in L: TETAP[o] = min(1, max(min(1, 12/max(1, N[o])), N[o]**.72*lo/max(1, N[o])))
rasio = lambda o, f: TETAP[o] if o in TETAP else (1 if N[o] < 260 or nama(o).startswith(('Kabin_', 'Spion')) else .74) if BARU_K(o) else min(1, max(24/max(1, N[o]), min(bobot(o)*f, 9000/max(1, N[o]))))
def hasil(f): return sum(kali(o)*min(N[o], N[o]*rasio(o, f)) for o in MESH if not UTUH(o))
lo, hi = .01, 12.
for _ in range(50): f = (lo+hi)/2; lo, hi = (f, hi) if hasil(f) < C['target']*1.22 else (lo, f)
log('pengali', round(f, 3), 'perkiraan', round(hasil(f)))
# semua pengubah dipasang dulu lalu dihitung sekali jalan; memakai bpy.ops per benda 10 kali lebih lama pada mobil berbenda ratusan
def pasang(o, tipe, **k):
    m = o.modifiers.new('x', tipe)
    for a, v in k.items(): setattr(m, a, v)
KERJA = []
for o in MESH:
    r = rasio(o, f)
    if UTUH(o) or r > .97 or N[o] < 40: continue
    src = bpy.data.objects.new('src', o.data.copy()); S.collection.objects.link(src); KERJA.append((o, src))
    pasang(o, 'DECIMATE', ratio=r, use_collapse_triangulate=True); pasang(o, 'DATA_TRANSFER', object=src, use_loop_data=True, data_types_loops={'CUSTOM_NORMAL'}, loop_mapping='POLYINTERP_NEAREST')
dg = bpy.context.evaluated_depsgraph_get(); dg.update(); BARU = {o: bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg) for o, _ in KERJA}
for o, src in KERJA: o.modifiers.clear(); o.data = BARU[o]; bpy.data.objects.remove(src)
LUAR = [o for o in LUAR if o in K]; panel.cerminkan(LUAR, r'Insang_Lis|Back_light|mirror', log); panel.angkat(LUAR, log)          # penyederhanaan tidak simetris, jadi dicerminkan sekali lagi
log('sesudah sederhana', sum(kali(o)*tri(o.data) for o in MESH))
# ---------- balik panel yang mukanya menghadap ke dalam (model asal memakai bahan dua sisi, di game bahannya satu sisi)
B = pohon([o for o in MESH if K[o][0] != 'roda']); nb = 0
def sisi(p, n): # berapa arah yang bebas dari sisi depan dan dari sisi belakang
    d = [0, 0]
    for v in ARAH[::3]:
        c = v.dot(n)
        if abs(c) > .1 and B.ray_cast(p+(n if c > 0 else -n)*.0012, v, 9)[0] is None: d[c < 0] += 1
    return d
for o in MESH:
    if K[o][0] == 'roda' or BARU_K(o) or '__' in o.name: continue
    me = o.data; U = list(range(len(me.vertices)))
    def akar(i):
        while U[i] != i: U[i] = U[U[i]]; i = U[i]
        return i
    for p in me.polygons:
        a = akar(p.vertices[0])
        for v in p.vertices[1:]: U[akar(v)] = a
    KEL = {}; [KEL.setdefault(akar(p.vertices[0]), []).append(p.index) for p in me.polygons]; balik = set()
    for L in KEL.values():
        s = [sisi(me.polygons[i].center.copy(), me.polygons[i].normal.copy()) for i in random.sample(L, min(16, len(L)))]; a, b = sum(x[0] for x in s), sum(x[1] for x in s)
        if b > a*1.6+1: balik.update(L)
    if not balik: continue
    NL = [l.normal.copy() for l in me.loops]; PN = {(p.index, me.loops[l].vertex_index): NL[l] for p in me.polygons for l in p.loop_indices}
    for i in balik: me.polygons[i].flip()
    me.update(); baru = []
    for p in me.polygons:
        for l in p.loop_indices: n = PN[(p.index, me.loops[l].vertex_index)]; baru.append(-n if n.dot(p.normal) < 0 and p.index in balik else n)
    me.normals_split_custom_set(baru); nb += len(balik); log('dibalik', nama(o), len(balik), 'dari', len(me.polygons))
log('muka dibalik', nb)
# ---------- buang muka yang tidak terlihat (badan saja; bagian yang dapat dilepas tidak ikut menghalangi)
B = pohon([o for o in MESH if K[o][0] == 'bodi']); n0 = n1 = 0
for o in MESH:
    if K[o][0] != 'bodi' or UTUH(o): continue
    me = o.data; lihat = [terlihat(B, p.center.copy(), p.normal.copy()) for p in me.polygons]; titik = set()
    for p, y in zip(me.polygons, lihat):
        if y: titik.update(p.vertices)
    buang = [i for i, p in enumerate(me.polygons) if not lihat[i] and not any(v in titik for v in p.vertices)]; n0 += len(me.polygons); n1 += len(buang)
    if buang:
        NL = {(p.index, v): me.loops[l].normal.copy() for p in me.polygons for v, l in zip(p.vertices, p.loop_indices)}
        ATR = me.attributes.new('asal', 'INT', 'FACE'); [setattr(ATR.data[i], 'value', i) for i in range(len(me.polygons))]
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); lay = bm.verts.layers.int.new('v0'); [v.__setitem__(lay, v.index) for v in bm.verts]
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in buang], context='FACES'); bm.to_mesh(me); bm.free()
        a, w = me.attributes['asal'].data, me.attributes['v0'].data
        me.normals_split_custom_set([NL[(a[p.index].value, w[v].value)] for p in me.polygons for v in p.vertices]); me.attributes.remove(me.attributes['asal']); me.attributes.remove(me.attributes['v0'])
log('muka tersembunyi dibuang', n1, 'dari', n0)
# ---------- tambal kulit yang hanya punya sisi luar: dari kursi pengemudi atau lewat kaca sisi belakangnya terlihat, di game itu jadi lubang
def tambal(pilih):
    L = [o for o in MESH if K[o][0] == 'bodi' or K[o][0] == 'slot' and pilih(*K[o][1].split('_'))]; V, F, I = [], [], []
    for o in L:
        b = len(V); V += [v.co.copy() for v in o.data.vertices]; T = [mat_tembus(m) for m in o.data.materials] or [False]
        for p in o.data.polygons:
            if not T[min(p.material_index, len(T)-1)]: F.append([b+i for i in p.vertices]); I.append((o, p.index))
    B = BVHTree.FromPolygons(V, F); kena = set()
    def tembak(q, d, jauh):
        h = B.ray_cast(q, d, jauh)
        if h[0] is not None and d.dot(I[h[2]][0].data.polygons[I[h[2]][1]].normal) > .01: kena.add(h[2])
    def arah(a, e): a, e = math.radians(a), math.radians(e); return Vector((math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e)))
    for q in (MATA, MATA+Vector((-.07, .06, .03)), MATA+Vector((.07, -.05, -.03))):
        for i in range(-150, 151):
            for j in range(-60, 75): tembak(q, arah(i*.8+random.random()*.6, j*.8+random.random()*.6), 6)
    KABIN = [Vector((x, y, z)) for x in (-.5, -.25, 0, .25, .5) for y in (-.9, -.5, -.1, .3, .6) for z in (.55, .8, 1.0)]
    for a in range(0, 360, 12):
        for e in (4, 16, 34): q = Vector((0, 0, .7))+arah(a, e)*5; [tembak(q, (t+Vector([random.uniform(-.12, .12) for _ in range(3)])-q).normalized(), 9) for t in KABIN for _ in range(3)]
    if not kena: return
    # segitiga kecil sering luput dari sinar: lebarkan ke tetangga pada benda yang sama selama sisi belakangnya menghadap salah satu titik lihat
    kunci = lambda k, v: (I[k][0].name, round(v[0]*2000), round(v[1]*2000), round(v[2]*2000)); dekat = {}; asli = len(kena); tepi = set(kena); Q = [MATA, Vector((0, -.1, .85))]
    for k, f in enumerate(F): [dekat.setdefault(kunci(k, V[i]), []).append(k) for i in f]
    for _ in range(3):
        baru = {j for k in tepi for i in F[k] for j in dekat[kunci(k, V[i])]}-kena; tepi = set()
        for j in baru:
            p = I[j][0].data.polygons[I[j][1]]
            if any((q-p.center).dot(p.normal) < .02*(q-p.center).length for q in Q): tepi.add(j)
        kena |= tepi
    # keping lepas yang sangat kecil tidak menutup apa pun dan hanya tampak seperti serpihan kertas
    sisa = set(kena)
    while sisa:
        L = [sisa.pop()]
        for k in L:
            for j in {j for i in F[k] for j in dekat[kunci(k, V[i])]} & sisa: sisa.discard(j); L.append(j)
        if sum(I[k][0].data.polygons[I[k][1]].area for k in L) < 2.5e-4: kena -= set(L)
    m = bpy.data.materials.new('Kb_Lapis'); m.node_tree or setattr(m, 'use_nodes', True); b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.011, .011, .012, 1); b.inputs['Roughness'].default_value = .88
    for g in sorted({K[I[k][0]] for k in kena}):
      me = bpy.data.meshes.new('Tambal'); W, G, M, ids = [], [], [], []
      for k in kena:
        if K[I[k][0]] != g: continue
        o, i = I[k]; p = o.data.polygons[i]; n = p.normal; b0 = len(W); W += [o.data.vertices[v].co-n*.0015 for v in reversed(p.vertices)]; G.append(list(range(b0, len(W)))); a = o.data.materials[p.material_index]; a = m if a is None or re.match(r'Cat|LED|Lampu|Lensa', a.name) or a.node_tree and any(x.type == 'TEX_IMAGE' for x in a.node_tree.nodes) else a
        if a not in M: M.append(a)
        ids.append(M.index(a))
      me.from_pydata(W, [], G); [me.materials.append(a) for a in M]; me.polygons.foreach_set('material_index', ids); me.update(); o = bpy.data.objects.new('Tambal', me); S.collection.objects.link(o); MESH.append(o); K[o] = g
    A = {}
    for k in kena: A[nama(I[k][0])] = A.get(nama(I[k][0]), 0)+1
    log('ditambal', asli, 'jadi', len(kena), 'muka', sorted(A.items(), key=lambda q: -q[1])[:12])
def gelapkan_dalam():
    """Cat bodi yang hanya terlihat dari kursi pengemudi (kusen dan kulit pintu sebelah dalam) dijadikan hitam, seperti lapisan pintu sungguhan."""
    L = [o for o in MESH if K[o][0] in ('bodi', 'slot')]; B = pohon([o for o in L if K[o][0] == 'bodi' or K[o][1].endswith(('_asli', '_standar'))]); n = 0; m = bpy.data.materials.new('Kb_Lapis_Dalam'); m.node_tree or setattr(m, 'use_nodes', True); b = next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.012, .012, .013, 1); b.inputs['Roughness'].default_value = .8
    for o in L:
        i = next((i for i, q in enumerate(o.data.materials) if q and q.name == 'Cat'), None)
        if i is None: continue
        j = None
        for p in o.data.polygons:
            c, w = p.center, p.normal
            if p.material_index != i or not (MATA.y-.9 < c.y < MATA.y+1.1 and c.z < MATA.z+.25): continue
            if not any((t-c).dot(w) > 0 and B.ray_cast(c+w*.0012, (t-c).normalized(), (t-c).length-.01)[0] is None for t in TITIK): continue
            if any(d.dot(w) > .03 and B.ray_cast(c+w*.0012, d, 9)[0] is None for d in ARAH): continue
            if j is None: o.data.materials.append(m); j = len(o.data.materials)-1
            p.material_index = j; n += 1
    log('cat di dalam kabin dihitamkan', n)
m = bpy.data.materials.get('Gelap') or bpy.data.materials.new('Gelap'); o = panel.sekat([o for o in MESH if K[o][0] == 'slot' and K[o][1].endswith(('_asli', '_standar'))], (P_HUB['FL'].y, P_HUB['RL'].y), P_HUB['FL'].z, S, m)
if o: MESH.append(o); K[o] = ('bodi', ''); log('sekat', len(o.data.polygons))
ADA = {}
for g, s in {K[o] for o in MESH}:
    if g == 'slot': a, b = s.split('_'); ADA.setdefault(a, set()).add(b)
BAKU = lambda s: 'asli' if 'asli' in ADA[s] else 'standar' if 'standar' in ADA[s] else sorted(ADA[s])[0]
tambal(lambda s, p: p == BAKU(s))
gelapkan_dalam()
if any('gt3' in v for v in ADA.values()): tambal(lambda s, p: p == ('gt3' if 'gt3' in ADA[s] else BAKU(s)) and s in ('kap', 'bodi'))
for o in [o for o in MESH if not len(o.data.polygons)]: MESH.remove(o); K.pop(o); bpy.data.objects.remove(o)
# ---------- bahan
bs = lambda m: next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.node_tree else None
def polosi(m, warna=None):
    b = bs(m)
    for k in ('Base Color', 'Normal', 'Roughness', 'Metallic', 'Coat Normal') if warna else ('Normal', 'Coat Normal', 'Roughness', 'Metallic'):
        for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
    if warna: b.inputs['Base Color'].default_value = (*warna, 1)
for m in list(bpy.data.materials):
    if not bs(m): continue
    dasar = re.sub(r'\.\d+$', '', m.name); polosi(m, C['polos'].get(dasar))
    if dasar in C['ganti']: m.name = 'X_'+dasar; m['jadi'] = C['ganti'][dasar]
    elif dasar != m.name and dasar in bpy.data.materials: m['jadi'] = dasar
def bahan(n):
    m = bpy.data.materials.get(n)
    if not m: m = bpy.data.materials.new(n); m.node_tree or setattr(m, 'use_nodes', True)
    return m
for n, w, e, k in (('LED', (.84, .9, 1), (.84, .905, 1), 5), ('LED_Merah', (.5, .004, .006), (1, .006, .009), 3.4), ('Lensa_Merah', (.35, .004, .006), (1, .01, .01), .3)):
    if n == 'Lensa_Merah' and n not in bpy.data.materials and n not in C['ganti'].values(): continue
    m = bahan(n); b = bs(m)
    for i in ('Base Color', 'Emission Color', 'Emission Strength', 'Alpha'):
        for l in list(b.inputs[i].links): m.node_tree.links.remove(l)
    b.inputs['Base Color'].default_value = (*w, 1); b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = k; b.inputs['Roughness'].default_value = .16; b.inputs['Metallic'].default_value = 0; b.inputs['Alpha'].default_value = 1
for o in MESH:
    for s in o.material_slots:
        if s.material and 'jadi' in s.material: s.material = bahan(s.material['jadi'])
if 'Cat' in bpy.data.materials: b = bs(bpy.data.materials['Cat']); b.inputs['Roughness'].default_value = .24; b.inputs['Metallic'].default_value = .0; b.inputs['Coat Weight'].default_value = 1
for i in bpy.data.images:
    if i.size[0] > 512: i.scale(512, max(1, 512*i.size[1]//i.size[0])); i.pack()
# ---------- gabung per kelompok
def gabung(L, n, induk=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L:
        u = o.data.uv_layers
        if not any(m and m.node_tree and any(x.type == 'TEX_IMAGE' for x in m.node_tree.nodes) for m in o.data.materials):     # tanpa gambar: UV nol semua, kalau tidak tiap muka memecah titiknya
            for k in list(u): u.remove(k)
        if not len(u): u.new(name='UVMap', do_init=False)
        for k in list(u)[1:]: u.remove(k)
        u[0].name = 'UVMap'; o.select_set(True)
        for a in [a.name for a in o.data.color_attributes]: o.data.color_attributes.remove(o.data.color_attributes[a])
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = n; o.parent = induk; o.matrix_parent_inverse = Matrix(); o.matrix_basis = Matrix(); return o
def kosong(n, M): e = bpy.data.objects.new(n, None); S.collection.objects.link(e); e.matrix_world = M; return e
for o in list(S.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o)
AKHIR = [gabung([o for o in MESH if K[o][0] == 'bodi'], 'Bodi')]
for s in sorted({s for g, s in K.values() if g == 'slot'}):
    L = [o for o in MESH if K.get(o) == ('slot', s)]
    if L: AKHIR.append(gabung(L, 'Slot_'+s))
# setir: sumbu kolom = arah simpangan terkecil, menjauhi pengemudi
L = [o for o in MESH if K.get(o, ('',))[0] == 'setir']; import numpy as np
V = np.array([v.co for o in L for v in o.data.vertices]); c = (V.max(0)+V.min(0))/2; w, E = np.linalg.eigh(np.cov((V-V.mean(0)).T)); z = E[:, 0]; z = z if z[1] > 0 else -z; z[0] = 0; z /= np.linalg.norm(z); x = np.array([1., 0, 0]); y = np.cross(z, x)
M = Matrix([[x[i], y[i], z[i], c[i]] for i in range(3)]+[[0, 0, 0, 1]]); log('kolom setir', [round(float(v), 3) for v in z]); [o.data.transform(M.inverted()) for o in L]; e = kosong('Steering_Wheel', M); AKHIR += [e, gabung(L, 'Steering_Wheel_Mesh', e)]
PUTAR = Matrix.Rotation(math.pi, 4, 'Z')
for d in 'FR':
    L = [o for o in MESH if K.get(o) == ('roda', d+'R')]; ban = [o for o in L if re.search(r'Ban|Tire|Rotor|Tromol', nama(o))]; velg = [o for o in L if o not in ban]; a = gabung(ban, 'Ban_'+d); b = gabung(velg, 'Velg_'+d)
    for s in 'RL':
        e = kosong('Wheel_'+d+s, Matrix.Translation(P_HUB[d+s])@(PUTAR if s == 'L' else Matrix())); AKHIR.append(e)
        for q in (a, b):
            p = q if s == 'R' else bpy.data.objects.new(q.name+'L', q.data)
            if s == 'L': S.collection.objects.link(p)
            p.parent = e; p.matrix_parent_inverse = Matrix(); p.matrix_basis = Matrix(); AKHIR.append(p)
        R = [o for o in MESH if K.get(o) == ('rem', d+s)]
        if R: [o.data.transform(Matrix.Translation(-P_HUB[d+s])) for o in R]; e = kosong('Brake_'+d+s, Matrix.Translation(P_HUB[d+s])); AKHIR += [e, gabung(R, 'Brake_'+d+s+'_Mesh', e)]
def satukan_normal(me, sudut=9):
    """Normal sudut yang hampir sama pada satu titik disatukan, supaya titiknya tidak terpecah dan berkas tiga kali lebih kecil."""
    n = len(me.loops); A = np.empty(n*3, 'f4'); me.corner_normals.foreach_get('vector', A); A = A.reshape(-1, 3); V = np.empty(n, 'i4'); me.loops.foreach_get('vertex_index', V); urut = np.argsort(V, kind='stable'); batas = np.flatnonzero(np.r_[True, np.diff(V[urut]) > 0, True]); c = math.cos(math.radians(sudut)); O = A.copy()
    for a, b in zip(batas[:-1], batas[1:]):
        I = urut[a:b]; sisa = list(I)
        while sisa:
            p = A[sisa[0]]; k = [i for i in sisa if A[i]@p > c]; k = k or [sisa[0]]; m = A[k].sum(0); O[k] = m/max(1e-9, np.linalg.norm(m)); sisa = [i for i in sisa if i not in k]
    me.normals_split_custom_set(O.tolist())
for me in {o.data for o in AKHIR if o.type == 'MESH'}: satukan_normal(me)
log('normal disatukan')
for o in AKHIR:
    if o.type == 'MESH': print('   ', o.name, tri(o.data), [m.name for m in o.data.materials][:30] if o.name.startswith(('Velg', 'Ban', 'Slot')) else len(o.data.materials))
T = sum(tri(o.data) for o in AKHIR if o.type == 'MESH'); log('AKHIR segitiga', T)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in AKHIR]; os.makedirs(os.path.dirname(os.path.abspath(KELUAR)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=KELUAR, export_format='GLB', use_selection=True, export_yup=True, export_extras=False); log('MB', round(os.path.getsize(KELUAR)/1e6, 2), 'mata (three)', [round(MATA.x, 3), round(MATA.z, 3), round(-MATA.y, 3)], 'hub', {k: [round(v.x, 3), round(v.z, 3), round(-v.y, 3)] for k, v in P_HUB.items()})
