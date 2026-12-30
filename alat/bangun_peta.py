# Mengubah data OpenStreetMap dan ketinggian tanah menjadi satu berkas per rute: python bangun_peta.py [rute]
# Koordinat permainan: x = timur, z = selatan (utara = -z), y = tinggi, satuan meter, asal = tengah rute.
import json, math, sys, glob, os, collections, random, struct, base64
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, median_filter, map_coordinates
from scipy.spatial import cKDTree
from rute import *

LK, RK = -8.6, 24.8           # tepi kiri jalur kita dan tepi kanan jalur seberang, dari as jalur kita
im = np.asarray(Image.open('mentah/dem.png')).astype(float); _h = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
Z, X0, Y0 = map(int, open('mentah/dem.txt').read().split()); HD = gaussian_filter(median_filter(np.clip(_h, 0, 90), 9), 5)

def buat(id):
    rnd = random.Random(7); P, F, ia, ib, _ = jalur(id); la0, lo0 = P[(ia + ib) // 2]; kx = KM * math.cos(math.radians(la0))
    xz = lambda la, lo: ((lo - lo0) * kx, -(la - la0) * KM)
    def dem(x, z):
        x, z = np.atleast_1d(x), np.atleast_1d(z); la = la0 - z / KM; lo = lo0 + x / kx; r = np.radians(la)
        return map_coordinates(HD, [((1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * 2 ** Z - Y0) * 256, ((lo + 180) / 360 * 2 ** Z - X0) * 256], order=1, mode='nearest')
    # ---------- Garis tengah: 170 m sebelum awal sampai 800 m sesudah akhir ----------
    a = ia; l = 0
    while a > 0 and l < 230: l += D(P[a], P[a - 1]); a -= 1
    b = ib; l = 0
    while b < len(P) - 1 and l < 820: l += D(P[b], P[b + 1]); b += 1
    Q = np.array([xz(*p) for p in P[a:b + 1]]); f = np.array(F[a:b + 1], float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; k = np.r_[True, np.diff(d) > 0.01]; Q, f, d = Q[k], f[k], d[k]
    t = np.arange(0, d[-1], 2.0); q = np.stack([np.interp(t, d, Q[:, 0]), np.interp(t, d, Q[:, 1])], 1); q = gaussian_filter1d(q, 12, axis=0, mode='nearest')
    for _ in range(60): # tikungan yang terlalu patah untuk mobil balap dilonggarkan sedikit
        v = np.gradient(q, axis=0); h = np.unwrap(np.arctan2(v[:, 0], -v[:, 1])); c = np.abs(np.gradient(gaussian_filter1d(h, 4))) / 2
        w = gaussian_filter1d((c > 1 / 95).astype(float), 25) > 0.02
        if not (c[30:-30] > 1 / 95).any(): break
        s = gaussian_filter1d(q, 10, axis=0, mode='nearest'); w = gaussian_filter1d(w.astype(float), 12)[:, None]; q = q * (1 - w) + s * w
    dd = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; S = np.arange(0, min(dd[-1], RUTE[id].get('batas', 1e9)), 2.0); q = np.stack([np.interp(S, dd, q[:, i]) for i in (0, 1)], 1); N = len(S)
    fl = np.interp(np.interp(S, dd, t), d, f, ) > 0.5 if len(f) else None
    fl = np.array([f[min(len(f) - 1, np.searchsorted(d, u))] > 0 for u in np.interp(S, dd, t)])
    T = np.gradient(q, axis=0); T /= np.hypot(*T.T)[:, None]; R = np.stack([-T[:, 1], T[:, 0]], 1) # kanan
    pohon = cKDTree(q)
    def proy(x, z): # s, lateral
        p = np.stack([np.ravel(x), np.ravel(z)], 1); _, i = pohon.query(p); e = p - q[i]; return S[i] + (e * T[i]).sum(1), (e * R[i]).sum(1), i
    jarak = lambda lat: np.maximum(np.maximum(LK - lat, lat - RK), 0)
    s_awal = float(proy(*xz(*P[ia]))[0][0]); xa, za = xz(*P[ib]); s_akhir = float(proy(xa, za)[0][0]); s_awal = max(s_awal, 130.0); s_akhir = min(s_akhir, S[-1] - 650)
    v = np.gradient(q, axis=0); hd = np.unwrap(np.arctan2(v[:, 0], -v[:, 1])); ck = np.abs(gaussian_filter1d(np.gradient(hd) / 2, 4)); print(id, 'panjang', round(S[-1]), 'awal', round(s_awal), 'akhir', round(s_akhir), 'radius terkecil', round(1 / ck[30:-30].max()))

    muat = lambda n: json.load(open(f'mentah/{id}_{n}.json', encoding='utf-8'))['elements']
    garis = lambda e: np.array([xz(p['lat'], p['lon']) for p in e['geometry'] if p])
    # ---------- Jalan lain ----------
    LEBAR = dict(motorway=15, trunk=14, primary=13, secondary=10.5, tertiary=8, unclassified=6, residential=5, living_street=3.6, motorway_link=7.5, trunk_link=7, primary_link=6.5, secondary_link=6, tertiary_link=5.5)
    JL, AIRG, AIRP, REL = [], [], [], []; sudah = set()
    for e in muat('jalan'):
        t = e['tags']
        if (e['type'], e['id']) in sudah: continue
        sudah.add((e['type'], e['id']))
        if e['type'] == 'relation':
            for m in e['members']:
                if m.get('role') == 'outer' and m.get('geometry') and len(m['geometry']) > 3: g = garis(m); (AIRP.append(g) if np.hypot(*(g[0] - g[-1])) < 1 else None)
            continue
        g = garis(e)
        if len(g) < 2: continue
        ly = int(t['layer']) if t.get('layer', '').lstrip('-').isdigit() else 0
        if t.get('bridge') and ly == 0: ly = 1
        if t.get('highway'): JL.append(dict(g=g, w=LEBAR.get(t['highway'], 5), j=t['highway'], ly=ly, nama=t.get('name')))
        elif t.get('railway'): REL.append(dict(g=g, w=4.4, j='rel', ly=ly, nama=None))
        elif t.get('waterway') in ('river', 'stream', 'canal', 'drain', 'ditch'): AIRG.append((g, dict(river=14, canal=9, stream=5).get(t['waterway'], 3)))
        elif t.get('natural') == 'water' and np.hypot(*(g[0] - g[-1])) < 1: AIRP.append(g)
    # Perpotongan dengan tol
    def rapat(g, m):
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; n = max(2, int(d[-1] / m) + 1); u = np.linspace(0, d[-1], n); return np.stack([np.interp(u, d, g[:, 0]), np.interp(u, d, g[:, 1])], 1), u
    bawah, atas = [], []
    for r in JL + REL:
        if r['j'] == 'motorway' : continue
        g, u = rapat(r['g'], 3); s, lat, i = proy(g[:, 0], g[:, 1]); near = np.hypot(*(g - q[i]).T) < 60; sg = np.sign(lat - 8)
        for k in np.where((sg[1:] != sg[:-1]) & near[1:] & near[:-1])[0]:
            arah = g[k + 1] - g[k]; arah /= np.hypot(*arah) + 1e-9
            if abs(arah @ R[i[k]]) < 0.35: continue # sejajar: jalur keluar-masuk
            ft = 1 if fl[max(0, i[k] - 8):i[k] + 8].any() else 0
            if r['ly'] > ft or (r['ly'] == ft == 1 and r['w'] >= 6): atas.append((float(s[k]), r, k * u[1] if len(u) > 1 else 0, arah))
            elif r['ly'] < 0 or ft > r['ly'] or r['w'] >= 7: bawah.append((float(s[k]), r['w'], r['j']))
    for g, w in AIRG:
        g2, u = rapat(g, 3); s, lat, i = proy(g2[:, 0], g2[:, 1]); sg = np.sign(lat - 8); near = np.hypot(*(g2 - q[i]).T) < 60
        for k in np.where((sg[1:] != sg[:-1]) & near[1:])[0]:
            if w >= 9: bawah.append((float(s[k]), w + 14, 'sungai'))
    # ---------- Tinggi jalan ----------
    tn = gaussian_filter1d(dem(q[:, 0] + R[:, 0] * 8, q[:, 1] + R[:, 1] * 8), 60, mode='nearest'); y = tn + 2.4
    lay = gaussian_filter1d(fl.astype(float), 3) > 0.4
    if lay.mean() > 0.4: y = np.where(gaussian_filter1d(lay.astype(float), 60) > 0.35, tn + 5.6, y) # tol di atas tiang
    for s, w, j in bawah:
        t = {'rel': 7.4, 'sungai': 3.4}.get(j, 6.3); y = np.maximum(y, tn + t - 0.026 * np.maximum(0, np.abs(S - s) - 22 - w))
    y = gaussian_filter1d(y, 22, mode='nearest')
    LY = lay & (y - tn > 3.2)
    for s, w, j in bawah: LY |= np.abs(S - s) < w / 2 + 9
    LY = gaussian_filter1d(LY.astype(float), 6) > 0.35
    ruas = []; i = 0
    while i < N:
        if LY[i]:
            j = i
            while j < N and LY[j]: j += 1
            if (j - i) * 2 > 14: ruas.append([round(i * 2.0), round(j * 2.0)])
            i = j
        else: i += 1
    # ---------- Jembatan penyeberangan di atas tol: ikuti jalan aslinya ke dua arah ----------
    simpul = collections.defaultdict(list); kk = lambda p: (round(p[0], 1), round(p[1], 1))
    for r in JL + REL: simpul[kk(r['g'][0])].append((r, 0)); simpul[kk(r['g'][-1])].append((r, 1))
    LAYANG = []; hapus = {}
    for s, r, u0, arah in sorted(atas, key=lambda a: -a[1]['w']):
        if any(abs(s - x['s']) < 16 for x in LAYANG): hapus.setdefault(id_ := builtins_id(r), None); continue
        def jalan(r, arahMaju, sisa):
            out = []; pakai = {builtins_id(r)}
            while sisa > 0:
                ujung = r['g'][-1] if arahMaju else r['g'][0]; pr = r['g'][-2] if arahMaju else r['g'][1]; a = ujung - pr; a = a / (np.hypot(*a) + 1e-9); c = None
                for r2, e in simpul[kk(ujung)]:
                    if builtins_id(r2) in pakai: continue
                    g = r2['g'] if e == 0 else r2['g'][::-1]; a2 = g[1] - g[0]; a2 = a2 / (np.hypot(*a2) + 1e-9); n = a @ a2
                    if n > 0.8 and (c is None or n > c[0]): c = (n, r2, e, g)
                if not c: break
                out.append(c[3][1:]); pakai.add(builtins_id(c[1])); hapus[builtins_id(c[1])] = None; sisa -= np.hypot(*np.diff(c[3], axis=0).T).sum(); r = dict(c[1], g=c[1]['g']); arahMaju = c[2] == 0
            return out
        g = r['g']; pj = np.hypot(*np.diff(g, axis=0).T).sum(); dep = jalan(r, True, 190 - (pj - u0)); bel = jalan(r, False, 190 - u0); hapus[builtins_id(r)] = None
        G = np.concatenate([np.concatenate(bel[::-1], 0)[:0]] + [x[::-1] for x in bel[::-1]] + [g] + dep) if bel else np.concatenate([g] + dep)
        G, u = rapat(G, 5); s2, lat, i = proy(G[:, 0], G[:, 1]); c = np.argmin(np.where(np.abs(s2 - s) < 80, np.abs(lat - 8), 1e9)); lu = np.abs(u - u[c]); tan = dem(G[:, 0], G[:, 1])
        for ax in (0, 1): G[:, ax] = gaussian_filter1d(G[:, ax], 1.5, mode='nearest')
        yy = np.minimum(y[i[c]] + 7.6 - 0.055 * np.maximum(0, lu - 30), 1e9); m = (yy > tan + 0.1) | (lu < 34); a0 = c
        while a0 > 0 and m[a0 - 1]: a0 -= 1
        b0 = c
        while b0 < len(G) - 1 and m[b0 + 1]: b0 += 1
        yy = gaussian_filter1d(np.maximum(yy, tan + 0.12), 2, mode='nearest'); LAYANG.append(dict(s=s, w=max(r['w'], 6) + (1 if r['j'] != 'rel' else 0), rel=r['j'] == 'rel', g=G[a0:b0 + 1], y=yy[a0:b0 + 1], tn=tan[a0:b0 + 1], nama=r['nama'], sisa=[G[:a0 + 1], G[b0:]], w0=r['w']))
    print('  di bawah tol', len(bawah), ' di atas tol', len(LAYANG), [x['nama'] for x in LAYANG][:12], ' ruas layang', len(ruas), sum(b - a for a, b in ruas), 'm')
    # ---------- Peta raster 2 m ----------
    M = 720; xa, xb, za, zb = q[:, 0].min() - M, q[:, 0].max() + M, q[:, 1].min() - M, q[:, 1].max() + M; xa, za = math.floor(xa / 256) * 256, math.floor(za / 256) * 256; nx, nz = math.ceil((xb - xa) / 256), math.ceil((zb - za) / 256)
    W2, H2 = nx * 128, nz * 128; px = lambda g: [((a - xa) / 2, (b - za) / 2) for a, b in g]
    kelas = Image.new('L', (W2, H2), 0); isi = Image.new('L', (W2, H2), 0); dk, di = ImageDraw.Draw(kelas), ImageDraw.Draw(isi) # kelas: 1 rumput, 2 sawah, 3 hutan, 4 air
    KL = dict(farmland=2, farmyard=2, grass=1, park=1, garden=1, golf_course=1, pitch=1, cemetery=1, meadow=1, village_green=1, grassland=1, recreation_ground=1, forest=3, wood=3, scrub=3, orchard=3, plant_nursery=3, landfill=1, brownfield=1, greenfield=1)
    IBADAH, SPBU = [], []
    for e in muat('lahan'):
        t = e['tags']
        if t.get('amenity') == 'place_of_worship' and t.get('religion') == 'muslim': IBADAH.append((garis(e).mean(0) if e['type'] == 'way' else np.array(xz(e['lat'], e['lon'])), t.get('name', '')))
        if t.get('amenity') == 'fuel': SPBU.append(garis(e).mean(0) if e['type'] == 'way' else np.array(xz(e['lat'], e['lon'])))
        c = KL.get(t.get('landuse') or t.get('leisure') or t.get('natural'))
        if c and e['type'] == 'way': dk.polygon(px(garis(e)), fill=c)
    for g in AIRP: dk.polygon(px(g), fill=4); di.polygon(px(g), fill=3)
    for g, w in AIRG: dk.line(px(g), fill=4, width=max(1, round(w / 2))); di.line(px(g), fill=3, width=max(1, round(w / 2)))
    for r in JL + REL: di.line(px(r['g']), fill=2, width=max(2, round(r['w'] / 2 + 1)))
    for x in LAYANG: di.line(px(x['g']), fill=2, width=round(x['w'] / 2 + 3))
    # ---------- Bangunan ----------
    B = {}; 
    for fn in sorted(glob.glob(f'mentah/{id}_[bc]?.json')):
        for e in json.load(open(fn, encoding='utf-8'))['elements']: B[e['id']] = e
    TG = {}
    for fn in ('mentah/tinggi.json', 'mentah/tinggi2.json'):
        for e in json.load(open(fn, encoding='utf-8'))['elements']: TG[e['id']] = e
    def obb(g):
        best = None
        for a, b in zip(g, np.roll(g, -1, 0)):
            e = b - a; n = np.hypot(*e)
            if n < 0.5: continue
            e /= n; p = np.stack([g @ e, g @ np.array([-e[1], e[0]])], 1); lo, hi = p.min(0), p.max(0); A = np.prod(hi - lo)
            if best is None or A < best[0]: c = (lo + hi) / 2; best = (A, c[0] * e + c[1] * np.array([-e[1], e[0]]), hi - lo, math.atan2(e[1], e[0]))
        return best
    angka = lambda v: float(''.join(c for c in v.replace(',', '.') if c.isdigit() or c == '.') or 0)
    RUMAH, BLOK, JAUH = [], [], []; buang = 0
    for eid, e in {**TG, **B}.items():
        g = garis(e)[:-1]; t = e['tags']
        if len(g) < 3: continue
        c = g.mean(0); s, lat, i = proy(g[:, 0], g[:, 1]); dj = jarak(lat); lv = angka(t.get('building:levels', '')); ht = angka(t.get('height', '')) or lv * 3.4; A = abs(np.dot(g[:, 0], np.roll(g[:, 1], 1)) - np.dot(g[:, 1], np.roll(g[:, 0], 1))) / 2; jr = np.hypot(*(c - q[i[0]]))
        if A < 12 or ht > 260: continue
        tinggi = ht > 24
        if jr > 470 and not (tinggi and jr < 3200 and ht * 40 > jr): continue
        if jr > 230 and A < 45: continue
        if dj.min() < 5 or (np.sign(lat - 8).min() != np.sign(lat - 8).max() and jr < 60): buang += 1; continue
        if any(np.hypot(*(np.array(x['g']) - c).T).min() < x['w'] / 2 + 4 for x in LAYANG): buang += 1; continue
        jn = t['building']
        if jn in ('mosque',) or (jn != 'yes' and 'mosque' in jn): continue
        if not ht:
            if A > 900 or jn in ('industrial', 'warehouse'): ht = 8 + (eid % 5)
            elif jn in ('school', 'university', 'government_office', 'hospital', 'commercial', 'office', 'bank'): ht = 7.6 + (eid % 3) * 3.4
            elif A > 260: ht = 5 + (eid % 3) * 2.2
            else: ht = [3.3, 3.5, 3.4, 6.4, 6.8, 3.6, 6.6][eid % 7]
        o = obb(g); y0 = float(dem(*c)[0]); jenis = 0 if (A < 340 and ht < 9.5) else (2 if (A > 900 and ht < 14) or jn in ('industrial', 'warehouse') else 1)
        if jenis == 0 or (A / o[0] > 0.9 and len(g) <= 6): RUMAH.append([round(o[1][0] * 10), round(o[1][1] * 10), round(y0 * 10), round(o[2][0] * 10), round(o[2][1] * 10), round(o[3] * 1000), round(ht * 10), jenis, eid % 997])
        else:
            if np.dot(g[:, 0], np.roll(g[:, 1], -1)) - np.dot(g[:, 1], np.roll(g[:, 0], -1)) < 0: g = g[::-1]
            BLOK.append([round(y0 * 10), round(ht * 10), jenis, eid % 997, *[round(v * 10) for v in g.ravel()]])
        if jr < 500: di.polygon(px(g), fill=1)
    print('  rumah', len(RUMAH), 'blok', len(BLOK), 'dibuang karena menindih jalan', buang)
    kl, ii = np.asarray(kelas), np.asarray(isi); padat = gaussian_filter((ii == 1).astype(np.float32), 14)
    # ---------- Medan: ubin 256 m ----------
    def tanah(x, z):
        x, z = np.ravel(x), np.ravel(z); s, lat, i = proy(x, z); dj = jarak(lat); g = dem(x, z); near = np.hypot(x - q[i, 0], z - q[i, 1]) < 420; yr = y[i]; tb = yr - 0.55
        lr = np.abs(yr - g) * 1.5 + 0.1; k = np.clip(1 - (dj - 3.0) / np.maximum(lr, 5.0), 0, 1); h = g + (tb - g) * k; h = np.where(dj < 3.5, tb - 0.35 - (3.5 - dj) * 0.12, h)
        ly = LY[i]; h = np.where(ly, np.minimum(g, yr - 4.2), h); return np.where(near & (dj < 80), h, g), dj, i
    ubin = []; HT = []; KT = []
    for j in range(nz):
        for i in range(nx):
            cx, cz = xa + i * 256 + 128, za + j * 256 + 128; dt = pohon.query([cx, cz])[0]
            if dt > 640: continue
            n = 32 if dt < 330 else 8; gx, gz = np.meshgrid(np.linspace(cx - 128, cx + 128, n + 1), np.linspace(cz - 128, cz + 128, n + 1)); h, dj, _ = tanah(gx, gz)
            ix = np.clip(((gx.ravel() - xa) / 2).astype(int), 0, W2 - 1); iz = np.clip(((gz.ravel() - za) / 2).astype(int), 0, H2 - 1); kc = kl[iz, ix]; pd = np.clip(padat[iz, ix] * 3.2, 0, 1)
            hj = np.where(kc == 2, 2, np.where(kc == 3, 3, np.where(kc == 1, 1, 0))); ubin.append([i, j, n]); HT.append(np.round(h * 20).astype(np.int16)); KT.append(np.stack([np.clip(dj, 0, 255), pd * 255, hj * 60], 1).astype(np.uint8))
    # ---------- Air, jalan darat ----------
    def tinggiTanah(x, z): return tanah(x, z)[0]
    air = []
    for g in AIRP:
        if np.hypot(*(g[:, None] - q[None, ::40]).transpose(2, 0, 1)).min() > 520: continue
        g = g[:-1]; y0 = dem(g[:, 0], g[:, 1]); air.append([v for p, h in zip(g, y0) for v in (round(p[0] * 10), round((h + 0.06) * 10), round(p[1] * 10))])
    JD = []
    def pita(g, w, j, tambah):
        g, u = rapat(g, 9 if w > 4 else 14); s, lat, i = proy(g[:, 0], g[:, 1]); dj = jarak(lat); near = np.hypot(*(g - q[i]).T) < 60
        ok = ~((dj < (2.0 if j == 'air' else 3.2)) & near) | LY[i]; h = tinggiTanah(g[:, 0], g[:, 1]) + tambah; k = 0
        while k < len(g):
            if not ok[k]: k += 1; continue
            m = k
            while m < len(g) and ok[m]: m += 1
            if m - k > 1: JD.append([dict(air=2, rel=1).get(j, 0), round(w * 10), *[round(v * 10) for p, hh in zip(g[k:m], h[k:m]) for v in (p[0], hh * 10, p[1])]])
            k = m
    for g, w in AIRG: pita(g, w, 'air', 0.05)
    for r in JL + REL:
        if builtins_id(r) in hapus or r['j'] == 'motorway': continue
        pita(r['g'], r['w'], 'rel' if r['j'] == 'rel' else 'jalan', 0.16 + min(r['w'], 14) * 0.006)
    for x in LAYANG:
        for g in x['sisa']:
            if len(g) > 2: pita(g, x['w0'], 'rel' if x['rel'] else 'jalan', 0.2)
    # ---------- Pohon: hanya di tempat kosong ----------
    TR = []; hij = collections.Counter()
    def kosong(x, z, r):
        i, j = int((x - xa) / 2), int((z - za) / 2); k = max(1, round(r / 2)); return 0 <= i - k and i + k < W2 and 0 <= j - k and j + k < H2 and not ii[j - k:j + k + 1, i - k:i + k + 1].any()
    kisi = {}
    def tanam(x, z, jn, k, jr):
        a, b = int(x // 6), int(z // 6)
        for u in (-1, 0, 1):
            for v in (-1, 0, 1):
                for p in kisi.get((a + u, b + v), ()):
                    if (p[0] - x) ** 2 + (p[1] - z) ** 2 < jr * jr: return
        kisi.setdefault((a, b), []).append((x, z)); TR.append([x, z, jn, k])
    for i in range(0, N, 6): # jalur hijau tepi tol
        for sisi in (-1, 1):
            if LY[max(0, i - 6):i + 6].any() or rnd.random() < 0.38 or any(abs(S[i] - x['s']) < 20 for x in LAYANG): continue
            lat = LK - 6.5 - rnd.random() * 7 if sisi < 0 else RK + 6.5 + rnd.random() * 7; x, z = q[i] + R[i] * lat; b = math.sin(S[i] * 0.004 + sisi) + rnd.random() * 0.8
            if kosong(x, z, 2): tanam(x, z, 0 if b > 0.9 else 1 if b > -0.1 else 2, 0.7 + rnd.random() * 0.4, 7.5)
    for _ in range(int(S[-1] * 7)):
        i = rnd.randrange(N); lat = (rnd.random() ** 1.7) * 230 + 12; lat = LK - lat if rnd.random() < 0.5 else RK + lat; x, z = q[i] + R[i] * lat; a, b = int((x - xa) / 2), int((z - za) / 2)
        if not (0 <= a < W2 and 0 <= b < H2): continue
        c = kl[b, a]; p = {0: 0.30 if padat[b, a] > 0.05 else 0.16, 1: 0.22, 2: 0.03, 3: 0.95}.get(int(c), 0)
        if rnd.random() < p and kosong(x, z, 2 if c != 3 else 1): tanam(x, z, rnd.choice([0, 1, 1, 2, 2] if c != 3 else [0, 1, 1, 0]), 0.55 + rnd.random() * 0.5, 6 if c != 3 else 5)
    TX = np.array([[t[0], t[1]] for t in TR]) if TR else np.zeros((0, 2)); th = tinggiTanah(TX[:, 0], TX[:, 1]) if len(TX) else []
    TR = [[round(t[0] * 10), round(h * 10), round(t[1] * 10), t[2], round(t[3] * 100)] for t, h in zip(TR, th)]
    # ---------- Simpang susun, gerbang, kilometer ----------
    SP = json.load(open('mentah/simpang.json', encoding='utf-8'))['elements']; ks = []; keluar = {}
    for e in SP:
        t = e['tags']
        if t.get('highway') != 'motorway_junction' or not t.get('name'): continue
        s, lat, i = proy(*xz(e['lat'], e['lon'])); 
        if abs(lat[0]) < 34 and s[0] < S[-1] - 5:
            if t.get('ref', '').isdigit(): ks.append((float(s[0]), int(t['ref'])))
            if abs(lat[0]) < 9 and s_awal + 250 < s[0] < s_akhir: keluar[t['name']] = [round(float(s[0])), t['name'], t.get('ref', '')]
    LK2 = [e for e in SP if e['type'] == 'way']
    for v in keluar.values():
        x = q[min(N - 1, int(v[0] / 2) + 25)]; c = sorted(LK2, key=lambda e: np.hypot(*(np.array(xz(e['center']['lat'], e['center']['lon'])) - x))); c = [e for e in c[:6] if (T[int(v[0] / 2)] @ (np.array(xz(e['center']['lat'], e['center']['lon'])) - q[int(v[0] / 2)])) > 0 and np.hypot(*(np.array(xz(e['center']['lat'], e['center']['lon'])) - x)) < 260]; c.sort(key=lambda e: v[1].lower() not in e['tags']['destination'].lower()); v.append(c[0]['tags']['destination'].replace(', Kota Surabaya', '').split(';')[:3] if c else [])
    ks.sort(); km = np.polyfit([a for a, _ in ks], [b for _, b in ks], 1).tolist() if len(ks) > 1 else [0.001, 0]; km[0] = 0.001 * (1 if km[0] > 0 else -1); km[1] = float(np.median([b - km[0] * a for a, b in ks])) if ks else 0
    gb = {}
    for e in SP:
        t = e['tags']
        if t.get('barrier') == 'toll_booth' and t.get('name'):
            s, lat, i = proy(*xz(e['lat'], e['lon']))
            if -12 < lat[0] < 28 and 60 < s[0] < S[-1] - 60: gb[t['name']] = round(float(s[0]))
    IB = []
    for c, n in IBADAH:
        s, lat, i = proy(*c); dj = jarak(lat)[0]
        if dj < 14 or np.hypot(*(c - q[i[0]])) > 320 and 'Akbar' not in n: continue
        IB.append([round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10), n])
    SB = [[round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10)] for c in SPBU if jarak(proy(*c)[1])[0] > 14]
    print('  pohon', len(TR), 'air', len(air), 'jalan', len(JD), 'ubin', len(ubin), '\n  keluar', sorted(keluar.values()), '\n  gerbang', gb, 'km', [round(x, 4) for x in km], ks, '\n  masjid', [x[3] for x in IB])
    luar = []; g0 = np.arange(-4096, 4097, 256.0); cx, cz = (q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2; ex, ez = (np.ptp(q[:, 0]) / 2 + 3400), (np.ptp(q[:, 1]) / 2 + 3400); nlx, nlz = int(2 * ex / 256), int(2 * ez / 256); gx, gz = np.meshgrid(np.linspace(cx - ex, cx + ex, nlx + 1), np.linspace(cz - ez, cz + ez, nlz + 1)); hl = dem(gx.ravel(), gz.ravel()) - 1.2; hl = np.where(pohon.query(np.stack([gx.ravel(), gz.ravel()], 1))[0] < 700, hl - 8, hl)
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    o = dict(id=id, sumber='© Kontributor OpenStreetMap (ODbL)', awal=round(s_awal, 1), akhir=round(s_akhir, 1), jalur=[round(float(v), 2) for i in range(0, N, 3) for v in (q[i, 0], y[i], q[i, 1])], langkah=6, layang=ruas, tanahRuas=[round(float(v), 1) for v in tn[::10]],
        medan=dict(x0=xa, z0=za, ubin=ubin, h=b64(np.concatenate(HT)), k=b64(np.concatenate(KT))), luar=dict(x0=cx - ex, z0=cz - ez, x1=cx + ex, z1=cz + ez, nx=nlx, nz=nlz, h=[round(float(v)) for v in hl]),
        air=air, jalan=JD, atas=[dict(s=round(x['s'], 1), w=x['w'], rel=x['rel'], nama=x['nama'], p=[round(float(v), 1) for g, h, t in zip(x['g'], x['y'], x['tn']) for v in (g[0], h, g[1], t)]) for x in LAYANG],
        rumah=[v for r in RUMAH for v in r], blok=BLOK, pohon=[v for t in TR for v in t], masjid=IB, spbu=SB, keluar=sorted(keluar.values()), gerbang=[[s, n] for n, s in gb.items()], km=km)
    os.makedirs('../assets/peta', exist_ok=True); fn = f'../assets/peta/{id}.json'; json.dump(o, open(fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print('  berkas', os.path.getsize(fn) // 1024, 'KB')
    return o
builtins_id = __builtins__.id if hasattr(__builtins__, 'id') else __builtins__['id']
if __name__ == '__main__':
    for k in (sys.argv[1:] or RUTE): buat(k)
