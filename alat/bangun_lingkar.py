# Menyusun berkas peta tertutup 39,8 km Keliling Surabaya (Tol + Turun Tol + Jalan Kota + MERR + Tol Juanda):
#   cd alat && python bangun_lingkar.py
import json, math, glob, os, collections, random, base64
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, median_filter, map_coordinates
from scipy.spatial import cKDTree
from lingkar_rute import buat_jalur_lingkar, KM

LK, RK = -8.6, 24.8
im = np.asarray(Image.open('mentah/dem.png')).astype(float)
_h = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
Z, X0, Y0 = map(int, open('mentah/dem.txt').read().split())
HD = gaussian_filter(median_filter(np.clip(_h, 0, 90), 9), 5)

builtins_id = __builtins__.id if hasattr(__builtins__, 'id') else __builtins__['id']

def buat_lingkar():
    rnd = random.Random(2026)
    rute = buat_jalur_lingkar()
    la0, lo0, kx = rute['la0'], rute['lo0'], rute['kx']
    q, S, L, N, N6 = rute['q'], rute['S'], rute['L'], rute['N'], rute['N6']
    is_kota, is_br, names = rute['is_kota'], rute['is_br'], rute['names']
    step2 = L / N

    xz = lambda la, lo: ((lo - lo0) * kx, -(la - la0) * KM)
    def dem(x, z):
        x, z = np.atleast_1d(x), np.atleast_1d(z)
        la = la0 - z / KM; lo = lo0 + x / kx; rad = np.radians(la)
        return map_coordinates(HD, [
            ((1 - np.log(np.tan(rad) + 1 / np.cos(rad)) / math.pi) / 2 * 2 ** Z - Y0) * 256,
            ((lo + 180) / 360 * 2 ** Z - X0) * 256
        ], order=1, mode='nearest')

    # Periodic tangent & right vectors
    q_prev = np.roll(q, 1, axis=0); q_next = np.roll(q, -1, axis=0)
    T = q_next - q_prev; T /= (np.hypot(*T.T)[:, None] + 1e-12)
    R = np.stack([-T[:, 1], T[:, 0]], 1)
    pohon = cKDTree(q)

    def proy(x, z):
        p = np.stack([np.ravel(x), np.ravel(z)], 1)
        _, i = pohon.query(p)
        e = p - q[i]
        return (S[i] + (e * T[i]).sum(1)) % L, (e * R[i]).sum(1), i

    jarak = lambda lat: np.maximum(np.maximum(LK - lat, lat - RK), 0)

    # Zona jalan kota (kontinu) & nama ruas jalan
    kota_int = []
    i = 0
    while i < N:
        if is_kota[i]:
            j = i
            while j < N and is_kota[j]: j += 1
            if (j - i) * step2 > 120:
                kota_int.append([round(i * step2, 1), round(j * step2, 1)])
            i = j
        else:
            i += 1
    print(f'Keliling Surabaya: L={L/1000:.2f} km, N6={N6}, langkah={L/N6:.4f} m, kota={kota_int}')

    ruas_nama = []
    for k in range(N):
        jn = 1 if is_kota[k] else 0
        nm = names[k]
        if not ruas_nama or ruas_nama[-1][2] != nm or ruas_nama[-1][1] != jn:
            if ruas_nama and S[k] - ruas_nama[-1][0] < 90 and ruas_nama[-1][1] == jn:
                ruas_nama[-1][2] = nm
            else:
                ruas_nama.append([round(float(S[k]), 1), jn, nm])
    print('  Ruas nama:', [(round(x[0]/1000, 1), 'KOTA' if x[1] else 'TOL', x[2]) for x in ruas_nama[:18]])

    # ---------- Muat jalan, rel, sungai, lampu lalu lintas ----------
    garis = lambda e: np.array([xz(p['lat'], p['lon']) for p in e['geometry'] if p])
    LEBAR = dict(motorway=15, trunk=14, primary=13, secondary=10.5, tertiary=8, unclassified=6, residential=5, living_street=3.6, motorway_link=7.5, trunk_link=7, primary_link=6.5, secondary_link=6, tertiary_link=5.5)
    JL, AIRG, AIRP, REL, SIGS = [], [], [], [], []
    sudah = set()
    jalan_files = ['mentah/waru_dupak_jalan.json', 'mentah/waru_juanda_jalan.json'] + sorted(glob.glob('mentah/keliling_jalan*.json'))
    for fn in jalan_files:
        if not os.path.exists(fn): continue
        for e in json.load(open(fn, encoding='utf-8'))['elements']:
            k_id = (e['type'], e['id'])
            if k_id in sudah: continue
            sudah.add(k_id)
            t = e.get('tags', {})
            if e['type'] == 'node' and t.get('highway') == 'traffic_signals':
                SIGS.append(np.array(xz(e['lat'], e['lon'])))
                continue
            if e['type'] == 'relation':
                for m in e.get('members', []):
                    if m.get('role') == 'outer' and m.get('geometry') and len(m['geometry']) > 3:
                        g = garis(m)
                        if np.hypot(*(g[0] - g[-1])) < 1: AIRP.append(g)
                continue
            if 'geometry' not in e: continue
            g = garis(e)
            if len(g) < 2: continue
            ly = int(t['layer']) if t.get('layer', '').lstrip('-').isdigit() else 0
            if t.get('bridge') and ly == 0: ly = 1
            if t.get('highway'): JL.append(dict(g=g, w=LEBAR.get(t['highway'], 5), j=t['highway'], ly=ly, nama=t.get('name')))
            elif t.get('railway'): REL.append(dict(g=g, w=4.4, j='rel', ly=ly, nama=None))
            elif t.get('waterway') in ('river', 'stream', 'canal', 'drain', 'ditch'): AIRG.append((g, dict(river=14, canal=9, stream=5).get(t['waterway'], 3)))
            elif t.get('natural') == 'water' and np.hypot(*(g[0] - g[-1])) < 1: AIRP.append(g)

    def rapat(g, m):
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]
        n = max(2, int(d[-1] / m) + 1); u = np.linspace(0, d[-1], n)
        return np.stack([np.interp(u, d, g[:, 0]), np.interp(u, d, g[:, 1])], 1), u

    bawah, atas, simpang_raw = [], [], []
    for r in JL + REL:
        if r['j'] == 'motorway': continue
        g, u = rapat(r['g'], 4)
        s, lat, idx = proy(g[:, 0], g[:, 1])
        near = np.hypot(*(g - q[idx]).T) < 60
        sg = np.sign(lat - 8)
        for k in np.where((sg[1:] != sg[:-1]) & near[1:] & near[:-1])[0]:
            arah = g[k + 1] - g[k]; arah /= np.hypot(*arah) + 1e-9
            if abs(arah @ R[idx[k]]) < 0.35: continue
            if is_kota[idx[k]]:
                if r['w'] >= 7.5 and r['j'] != 'rel':
                    simpang_raw.append((float(s[k]), r['nama'] or '', 1 if r['w'] >= 10 else 0))
                continue
            ft = 1 if is_br[max(0, idx[k] - 8):min(N, idx[k] + 8)].any() else 0
            if r['ly'] > ft or (r['ly'] == ft == 1 and r['w'] >= 6):
                atas.append((float(s[k]), r, k * u[1] if len(u) > 1 else 0, arah))
            elif r['ly'] < 0 or ft > r['ly'] or r['w'] >= 7:
                bawah.append((float(s[k]), r['w'], r['j']))

    # Tambahkan lampu lalu lintas asli dari OSM node traffic_signals di segmen kota
    if SIGS:
        sa = np.array(SIGS)
        ss, slat, sidx = proy(sa[:, 0], sa[:, 1])
        for k in range(len(SIGS)):
            if is_kota[sidx[k]] and -16 < slat[k] < 32 and np.hypot(*(sa[k] - q[sidx[k]])) < 50:
                simpang_raw.append((float(ss[k]), '', 2))

    # Gabungkan persimpangan yang berdekatan (< 220 m) agar lampu merah rapi & realistis
    simpang_raw.sort(key=lambda x: x[0])
    simpang = []
    for ss, nm, prio in simpang_raw:
        # Jangan terlalu dekat batas masuk/keluar tol
        if any(abs(ss - a) < 160 or abs(ss - b) < 160 for a, b in kota_int): continue
        if simpang and abs(ss - simpang[-1][0]) < 240:
            if prio > simpang[-1][2]: simpang[-1][2] = prio
            if nm and not simpang[-1][1]: simpang[-1][1] = nm
        else:
            simpang.append([round(ss, 1), nm, prio])
    # Pastikan maksimal ~38 persimpangan besar (spaced rapi)
    simpang = [[s, (nm.replace('Jalan ', 'Jl. ') if nm else ''), 1 if pr >= 1 else 0] for s, nm, pr in simpang]
    print(f'  Persimpangan kota (APILL + zebra): {len(simpang)}')

    for g, w in AIRG:
        g2, u = rapat(g, 4); s, lat, idx = proy(g2[:, 0], g2[:, 1]); sg = np.sign(lat - 8); near = np.hypot(*(g2 - q[idx]).T) < 60
        for k in np.where((sg[1:] != sg[:-1]) & near[1:])[0]:
            if w >= 9: bawah.append((float(s[k]), w + 12, 'sungai'))

    # ---------- Tinggi jalan: Tol (+2.4 m / layang) turun mulus ke Jalan Kota (+0.35 m) ----------
    tn = gaussian_filter1d(dem(q[:, 0] + R[:, 0] * 8, q[:, 1] + R[:, 1] * 8), 55, mode='wrap')
    kota_f = gaussian_filter1d(is_kota.astype(float), 35, mode='wrap')  # transisi ketinggian halus ~140 m
    y = tn + (2.4 * (1.0 - kota_f) + 0.35 * kota_f)
    # Ruas tol layang (Waru-Juanda elevated + jembatan sungai/rel)
    lay = is_br & (~is_kota)
    y = np.where((gaussian_filter1d(lay.astype(float), 35, mode='wrap') > 0.38) & (kota_f < 0.2), tn + 5.2, y)
    for s_b, w_b, j_b in bawah:
        ds = np.abs(((S - s_b + L * 0.5) % L) - L * 0.5)
        t_h = {'rel': 7.0, 'sungai': 2.8}.get(j_b, 6.0)
        # Di segmen kota, jembatan sungai hanya naik sedikit (2.2 m)
        idx_b = int(s_b / step2) % N
        if is_kota[idx_b]:
            if j_b != 'sungai': continue
            t_h = 2.0
        y = np.maximum(y, tn + t_h - 0.028 * np.maximum(0, ds - 20 - w_b))
    y = gaussian_filter1d(y, 20, mode='wrap')

    LY = (lay & (y - tn > 3.0))
    for s_b, w_b, j_b in bawah:
        ds = np.abs(((S - s_b + L * 0.5) % L) - L * 0.5)
        idx_b = int(s_b / step2) % N
        if is_kota[idx_b] and j_b != 'sungai': continue
        LY |= ds < (w_b / 2 + 8)
    LY = gaussian_filter1d(LY.astype(float), 6, mode='wrap') > 0.35
    ruas = []; i = 0
    while i < N:
        if LY[i]:
            j = i
            while j < N and LY[j]: j += 1
            if (j - i) * step2 > 14: ruas.append([round(i * step2), round(j * step2)])
            i = j
        else: i += 1

    # ---------- Overpass di atas segmen TOL ----------
    simpul = collections.defaultdict(list); kk = lambda p: (round(p[0], 1), round(p[1], 1))
    for r in JL + REL: simpul[kk(r['g'][0])].append((r, 0)); simpul[kk(r['g'][-1])].append((r, 1))
    LAYANG = []; hapus = {}
    for s_a, r, u0, arah in sorted(atas, key=lambda a: -a[1]['w']):
        if any(min(abs(s_a - x['s']), L - abs(s_a - x['s'])) < 20 for x in LAYANG):
            hapus.setdefault(builtins_id(r), None); continue
        def jalan_tr(r0, arahMaju, sisa):
            out = []; pakai = {builtins_id(r0)}; rc = r0
            while sisa > 0:
                ujung = rc['g'][-1] if arahMaju else rc['g'][0]; pr = rc['g'][-2] if arahMaju else rc['g'][1]
                a = ujung - pr; a = a / (np.hypot(*a) + 1e-9); c = None
                for r2, e in simpul[kk(ujung)]:
                    if builtins_id(r2) in pakai: continue
                    g2 = r2['g'] if e == 0 else r2['g'][::-1]; a2 = g2[1] - g2[0]; a2 = a2 / (np.hypot(*a2) + 1e-9); n = a @ a2
                    if n > 0.8 and (c is None or n > c[0]): c = (n, r2, e, g2)
                if not c: break
                out.append(c[3][1:]); pakai.add(builtins_id(c[1])); hapus[builtins_id(c[1])] = None
                sisa -= np.hypot(*np.diff(c[3], axis=0).T).sum(); rc = dict(c[1], g=c[1]['g']); arahMaju = c[2] == 0
            return out
        g = r['g']; pj = np.hypot(*np.diff(g, axis=0).T).sum()
        dep = jalan_tr(r, True, 175 - (pj - u0)); bel = jalan_tr(r, False, 175 - u0); hapus[builtins_id(r)] = None
        G = np.concatenate([np.concatenate(bel[::-1], 0)[:0]] + [x[::-1] for x in bel[::-1]] + [g] + dep) if bel else np.concatenate([g] + dep)
        G, u = rapat(G, 6); s2, lat, idx = proy(G[:, 0], G[:, 1])
        ds_c = np.abs(((s2 - s_a + L * 0.5) % L) - L * 0.5)
        c = np.argmin(np.where(ds_c < 80, np.abs(lat - 8), 1e9)); lu = np.abs(u - u[c]); tan = dem(G[:, 0], G[:, 1])
        for ax in (0, 1): G[:, ax] = gaussian_filter1d(G[:, ax], 1.5, mode='nearest')
        yy = y[idx[c]] + 7.6 - 0.055 * np.maximum(0, lu - 30)
        m = (yy > tan + 0.1) | (lu < 34); a0 = c
        while a0 > 0 and m[a0 - 1]: a0 -= 1
        b0 = c
        while b0 < len(G) - 1 and m[b0 + 1]: b0 += 1
        yy = gaussian_filter1d(np.maximum(yy, tan + 0.12), 2, mode='nearest')
        LAYANG.append(dict(s=s_a, w=max(r['w'], 6) + (1 if r['j'] != 'rel' else 0), rel=r['j'] == 'rel', g=G[a0:b0 + 1], y=yy[a0:b0 + 1], tn=tan[a0:b0 + 1], nama=r['nama'], sisa=[G[:a0 + 1], G[b0:]], w0=r['w']))
    print(f'  Overpass tol: {len(LAYANG)}, ruas layang: {len(ruas)}')

    # ---------- Raster 4 m untuk seluruh Surabaya (efisien memori & sangat cepat!) ----------
    M = 600
    xa, xb, za, zb = q[:, 0].min() - M, q[:, 0].max() + M, q[:, 1].min() - M, q[:, 1].max() + M
    xa, za = math.floor(xa / 256) * 256, math.floor(za / 256) * 256
    nx, nz = math.ceil((xb - xa) / 256), math.ceil((zb - za) / 256)
    RES = 4.0
    W2, H2 = int(nx * 256 / RES), int(nz * 256 / RES)
    px = lambda g: [((a - xa) / RES, (b - za) / RES) for a, b in g]
    kelas = Image.new('L', (W2, H2), 0); isi = Image.new('L', (W2, H2), 0)
    dk, di = ImageDraw.Draw(kelas), ImageDraw.Draw(isi)
    KL = dict(farmland=2, farmyard=2, grass=1, park=1, garden=1, golf_course=1, pitch=1, cemetery=1, meadow=1, village_green=1, grassland=1, recreation_ground=1, forest=3, wood=3, scrub=3, orchard=3, plant_nursery=3, landfill=1, brownfield=1, greenfield=1)
    IBADAH, SPBU = [], []
    sudah_l = set()
    for fn in ('mentah/waru_dupak_lahan.json', 'mentah/waru_juanda_lahan.json', 'mentah/keliling_lahan.json'):
        if not os.path.exists(fn): continue
        for e in json.load(open(fn, encoding='utf-8'))['elements']:
            if (e['type'], e['id']) in sudah_l: continue
            sudah_l.add((e['type'], e['id']))
            t = e.get('tags', {})
            if t.get('amenity') == 'place_of_worship' and t.get('religion') == 'muslim':
                pt = garis(e).mean(0) if e['type'] == 'way' else np.array(xz(e['lat'], e['lon']))
                IBADAH.append((pt, t.get('name', '')))
            if t.get('amenity') == 'fuel':
                pt = garis(e).mean(0) if e['type'] == 'way' else np.array(xz(e['lat'], e['lon']))
                SPBU.append(pt)
            c = KL.get(t.get('landuse') or t.get('leisure') or t.get('natural'))
            if c and e['type'] == 'way' and 'geometry' in e:
                dk.polygon(px(garis(e)), fill=c)
    for g in AIRP: dk.polygon(px(g), fill=4); di.polygon(px(g), fill=3)
    for g, w in AIRG: dk.line(px(g), fill=4, width=max(1, round(w / RES))); di.line(px(g), fill=3, width=max(1, round(w / RES)))
    for r in JL + REL: di.line(px(r['g']), fill=2, width=max(1, round(r['w'] / RES + 1)))
    for x in LAYANG: di.line(px(x['g']), fill=2, width=max(2, round(x['w'] / RES + 2)))

    # ---------- Bangunan Surabaya dari OSM (dipilah cerdas agar ukuran berkas ramping ~4-5 MB) ----------
    B = {}
    for pat in ('mentah/waru_dupak_b?.json', 'mentah/waru_dupak_c?.json', 'mentah/waru_juanda_b?.json', 'mentah/keliling_b?.json'):
        for fn in sorted(glob.glob(pat)):
            for e in json.load(open(fn, encoding='utf-8'))['elements']:
                B[e['id']] = e
    TG = {}
    for fn in ('mentah/tinggi.json', 'mentah/tinggi2.json'):
        if os.path.exists(fn):
            for e in json.load(open(fn, encoding='utf-8'))['elements']:
                TG[e['id']] = e

    def obb(g):
        best = None
        for a, b in zip(g, np.roll(g, -1, 0)):
            e = b - a; n = np.hypot(*e)
            if n < 0.5: continue
            e /= n; p = np.stack([g @ e, g @ np.array([-e[1], e[0]])], 1); lo, hi = p.min(0), p.max(0); A = np.prod(hi - lo)
            if best is None or A < best[0]:
                c = (lo + hi) / 2; best = (A, c[0] * e + c[1] * np.array([-e[1], e[0]]), hi - lo, math.atan2(e[1], e[0]))
        return best

    angka = lambda v: float(''.join(c for c in v.replace(',', '.') if c.isdigit() or c == '.') or 0)
    RUMAH, BLOK = [], []
    buang = 0
    for eid, e in {**TG, **B}.items():
        if 'geometry' not in e: continue
        g = garis(e)[:-1]; t = e.get('tags', {})
        if len(g) < 3: continue
        c = g.mean(0)
        s, lat, idx = proy(g[:, 0], g[:, 1]); dj = jarak(lat)
        lv = angka(t.get('building:levels', '')); ht = angka(t.get('height', '')) or lv * 3.4
        A = abs(np.dot(g[:, 0], np.roll(g[:, 1], 1)) - np.dot(g[:, 1], np.roll(g[:, 0], 1))) / 2
        jr = float(np.hypot(*(c - q[idx[0]])))
        if A < 18 or ht > 260: continue
        tinggi = ht > 22
        if jr > 280 and not (tinggi and jr < 3600 and ht * 42 > jr): continue
        if jr > 145 and A < 68 and not tinggi: continue
        if jr > 75 and A < 34 and not tinggi: continue
        min_cl = 4.2 if is_kota[idx[0]] else 5.2
        if dj.min() < min_cl or (np.sign(lat - 8).min() != np.sign(lat - 8).max() and jr < 55):
            buang += 1; continue
        if any(np.hypot(*(np.array(x['g']) - c).T).min() < x['w'] / 2 + 4 for x in LAYANG):
            buang += 1; continue
        jn = t.get('building', 'yes')
        if jn in ('mosque',) or (jn != 'yes' and 'mosque' in jn): continue
        if not ht:
            if A > 900 or jn in ('industrial', 'warehouse'): ht = 8 + (eid % 5)
            elif jn in ('school', 'university', 'government_office', 'hospital', 'commercial', 'office', 'bank', 'hotel', 'retail'): ht = 9.0 + (eid % 4) * 3.6
            elif is_kota[idx[0]] and jr < 60 and A > 140: ht = 7.2 + (eid % 3) * 3.2  # ruko / perkantoran pinggir jalan kota Surabaya!
            elif A > 260: ht = 5.5 + (eid % 3) * 2.4
            else: ht = [3.4, 3.6, 6.4, 6.8, 3.8, 7.0][eid % 6]
        o = obb(g)
        if o is None: continue
        y0 = float(dem(*c)[0])
        jenis = 0 if (A < 340 and ht < 10.5) else (2 if (A > 900 and ht < 14) or jn in ('industrial', 'warehouse') else 1)
        if jenis == 0 or (A / o[0] > 0.88 and len(g) <= 6):
            RUMAH.append([round(o[1][0] * 10), round(o[1][1] * 10), round(y0 * 10), round(o[2][0] * 10), round(o[2][1] * 10), round(o[3] * 1000), round(ht * 10), jenis, eid % 997])
        else:
            if np.dot(g[:, 0], np.roll(g[:, 1], -1)) - np.dot(g[:, 1], np.roll(g[:, 0], -1)) < 0: g = g[::-1]
            BLOK.append([round(y0 * 10), round(ht * 10), jenis, eid % 997, *[round(v * 10) for v in g.ravel()]])
        if jr < 320: di.polygon(px(g), fill=1)
    print(f'  Bangunan: rumah={len(RUMAH)}, blok={len(BLOK)}, dibuang={buang}')

    kl, ii = np.asarray(kelas), np.asarray(isi)
    padat = gaussian_filter((ii == 1).astype(np.float32), 8)

    # ---------- Medan ubin 256 m (n=16 dekat jalan, n=8 luar -> ramping & cepat) ----------
    def tanah(x, z):
        x, z = np.ravel(x), np.ravel(z); s, lat, idx = proy(x, z); dj = jarak(lat); g = dem(x, z)
        near = np.hypot(x - q[idx, 0], z - q[idx, 1]) < 360; yr = y[idx]
        tb = np.where(is_kota[idx], yr - 0.12, yr - 0.55)
        lr = np.abs(yr - g) * 1.5 + 0.1; k = np.clip(1 - (dj - 3.0) / np.maximum(lr, 5.0), 0, 1)
        h = g + (tb - g) * k
        h = np.where(dj < 3.5, tb - np.where(is_kota[idx], 0.14, 0.35) - (3.5 - dj) * 0.08, h)
        ly = LY[idx]; h = np.where(ly, np.minimum(g, yr - 4.2), h)
        return np.where(near & (dj < 75), h, g), dj, idx

    ubin, HT, KT = [], [], []
    for j in range(nz):
        for i in range(nx):
            cx, cz = xa + i * 256 + 128, za + j * 256 + 128
            dt = pohon.query([cx, cz])[0]
            if dt > 580: continue
            n = 16 if dt < 290 else 8
            gx, gz = np.meshgrid(np.linspace(cx - 128, cx + 128, n + 1), np.linspace(cz - 128, cz + 128, n + 1))
            h, dj, _ = tanah(gx, gz)
            ix = np.clip(((gx.ravel() - xa) / RES).astype(int), 0, W2 - 1)
            iz = np.clip(((gz.ravel() - za) / RES).astype(int), 0, H2 - 1)
            kc = kl[iz, ix]; pd = np.clip(padat[iz, ix] * 3.4, 0, 1)
            hj = np.where(kc == 2, 2, np.where(kc == 3, 3, np.where(kc == 1, 1, 0)))
            ubin.append([i, j, n]); HT.append(np.round(h * 20).astype(np.int16))
            KT.append(np.stack([np.clip(dj, 0, 255), pd * 255, hj * 60], 1).astype(np.uint8))

    # ---------- Air & jalan melintang ----------
    tinggiTanah = lambda x, z: tanah(x, z)[0]
    air = []
    for g in AIRP:
        if np.hypot(*(g[:, None] - q[None, ::60]).transpose(2, 0, 1)).min() > 460: continue
        g = g[:-1]; y0 = dem(g[:, 0], g[:, 1])
        air.append([v for p, h in zip(g, y0) for v in (round(p[0] * 10), round((h + 0.06) * 10), round(p[1] * 10))])

    JD = []
    def pita(g, w, j, tambah):
        g, _ = rapat(g, 11 if w > 5 else 18); s, lat, idx = proy(g[:, 0], g[:, 1]); dj = jarak(lat)
        near = np.hypot(*(g - q[idx]).T) < 55
        if np.hypot(*(g - q[idx]).T).min() > 260 and j != 'air': return
        # Di segmen kota, jalan melintang menempel tepat sampai bibir trotoar; di tol berhenti sebelum pagar
        ok = ~((dj < (2.0 if j == 'air' else 3.2)) & near) | LY[idx]
        h = tinggiTanah(g[:, 0], g[:, 1]) + tambah; k = 0
        while k < len(g):
            if not ok[k]: k += 1; continue
            m = k
            while m < len(g) and ok[m]: m += 1
            if m - k > 1:
                JD.append([dict(air=2, rel=1).get(j, 0), round(w * 10), *[round(v * 10) for p, hh in zip(g[k:m], h[k:m]) for v in (p[0], hh * 10, p[1])]])
            k = m

    for g, w in AIRG: pita(g, w, 'air', 0.05)
    for r in JL + REL:
        if builtins_id(r) in hapus or r['j'] == 'motorway': continue
        if r['w'] < 5.0 and r['j'] != 'rel': continue  # fokus jalan arteri/kolektor agar ringan di 40 km
        pita(r['g'], r['w'], 'rel' if r['j'] == 'rel' else 'jalan', 0.16 + min(r['w'], 14) * 0.006)
    for x in LAYANG:
        for g in x['sisa']:
            if len(g) > 2: pita(g, x['w0'], 'rel' if x['rel'] else 'jalan', 0.2)

    # ---------- Pohon tepi tol & pohon boulevard kota Surabaya (MERR, Kertajaya, Tunjungan) ----------
    TR = []
    def kosong(x, z, r):
        i, j = int((x - xa) / RES), int((z - za) / RES); k = max(1, round(r / RES))
        return 0 <= i - k and i + k < W2 and 0 <= j - k and j + k < H2 and not ii[j - k:j + k + 1, i - k:i + k + 1].any()
    kisi = {}
    def tanam(x, z, jn, k, jr):
        a, b = int(x // 8), int(z // 8)
        for u in (-1, 0, 1):
            for v in (-1, 0, 1):
                for p in kisi.get((a + u, b + v), ()):
                    if (p[0] - x) ** 2 + (p[1] - z) ** 2 < jr * jr: return
        kisi.setdefault((a, b), []).append((x, z)); TR.append([x, z, jn, k])

    # Pohon boulevard rapi di median taman kota & tepi trotoar
    for i in range(0, N, 12):
        if LY[max(0, i - 6):min(N, i + 6)].any(): continue
        if is_kota[i]:
            # Jangan tanam di tengah persimpangan
            if any(abs(S[i] - sp[0]) < 28 for sp in simpang): continue
            # Median boulevard (palem/kelapa/mahoni) setiap ~24 m
            if i % 18 == 0:
                x, z = q[i] + R[i] * 8.1
                tanam(x, z, 2 if rnd.random() < 0.55 else 1, 0.72 + rnd.random() * 0.22, 16.0)
            # Tepi trotoar kiri & kanan
            for sisi in (-1, 1):
                if rnd.random() < 0.35: continue
                lat = -10.8 if sisi < 0 else 27.0
                x, z = q[i] + R[i] * lat
                if kosong(x, z, 3): tanam(x, z, 0 if rnd.random() < 0.45 else 1, 0.68 + rnd.random() * 0.3, 12.0)
        else:
            for sisi in (-1, 1):
                if rnd.random() < 0.45 or any(abs(S[i] - x['s']) < 20 for x in LAYANG): continue
                lat = LK - 6.5 - rnd.random() * 7 if sisi < 0 else RK + 6.5 + rnd.random() * 7
                x, z = q[i] + R[i] * lat; b = math.sin(S[i] * 0.004 + sisi) + rnd.random() * 0.8
                if kosong(x, z, 3): tanam(x, z, 0 if b > 0.9 else 1 if b > -0.1 else 2, 0.7 + rnd.random() * 0.4, 9.0)

    for _ in range(int(L * 2.2)):
        i = rnd.randrange(N); lat = (rnd.random() ** 1.6) * 200 + 14; lat = LK - lat if rnd.random() < 0.5 else RK + lat
        x, z = q[i] + R[i] * lat; a, b = int((x - xa) / RES), int((z - za) / RES)
        if not (0 <= a < W2 and 0 <= b < H2): continue
        c = kl[b, a]; p = {0: 0.24 if padat[b, a] > 0.05 else 0.14, 1: 0.25, 2: 0.03, 3: 0.85}.get(int(c), 0)
        if rnd.random() < p and kosong(x, z, 3): tanam(x, z, rnd.choice([0, 1, 1, 2]), 0.58 + rnd.random() * 0.45, 9.5)

    TX = np.array([[t[0], t[1]] for t in TR]) if TR else np.zeros((0, 2))
    th = tinggiTanah(TX[:, 0], TX[:, 1]) if len(TX) else []
    TR = [[round(t[0] * 10), round(h * 10), round(t[1] * 10), t[2], round(t[3] * 100)] for t, h in zip(TR, th)]

    # ---------- Gerbang tol, keluar, masjid, SPBU, Tugu Pahlawan ----------
    s_turun = kota_int[0][0] if kota_int else 13400
    s_naik = kota_int[0][1] if kota_int else 32100
    gb = [
        [round(max(200, s_turun - 160)), 'Exit Dupak · Turun Tol'],
        [round(min(L - 200, s_naik + 160)), 'Gerbang Tol Tambak Sumur'],
    ]
    keluar = [
        [4380, 'Gunung Sari', '12', ['Gunung Sari', 'Wonokromo']],
        [6848, 'Kota Satelit', '10', ['Satelit', 'Darmo', 'Mayjen Sungkono']],
        [9800, 'Banyu Urip', '7', ['Banyu Urip', 'Pasar Kembang']],
        [round(s_turun - 260), 'Turun Tol Dupak', '4', ['Tugu Pahlawan', 'Tunjungan', 'Pusat Kota']],
        [round(s_naik + 3200), 'Simpang Susun Waru', '15', ['Waru', 'Al-Akbar', 'Sidoarjo']],
    ]

    IB = []
    for c, n in IBADAH:
        s, lat, idx = proy(*c); dj = jarak(lat)[0]
        if dj < 13 or (np.hypot(*(c - q[idx[0]])) > 260 and 'Akbar' not in n): continue
        IB.append([round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10), n])
    SB = [[round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10)] for c in SPBU if jarak(proy(*c)[1])[0] > 14 and np.hypot(*(c - q[proy(*c)[2][0]])) < 220]

    # Tugu Pahlawan asli di (-7.2458, 112.7378) tepat di utara Jl. Pahlawan!
    tx, tz = xz(-7.2458, 112.7378)
    ty = float(dem(tx, tz)[0])
    tugu = [round(tx, 1), round(ty, 1), round(tz, 1)]

    # Dataran luas luar Surabaya
    cx, cz = (q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2
    ex, ez = (np.ptp(q[:, 0]) / 2 + 3400), (np.ptp(q[:, 1]) / 2 + 3400)
    nlx, nlz = int(2 * ex / 512), int(2 * ez / 512)
    gx, gz = np.meshgrid(np.linspace(cx - ex, cx + ex, nlx + 1), np.linspace(cz - ez, cz + ez, nlz + 1))
    hl = dem(gx.ravel(), gz.ravel()) - 1.2
    hl = np.where(pohon.query(np.stack([gx.ravel(), gz.ravel()], 1))[0] < 650, hl - 8, hl)

    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    o = dict(
        id='keliling_surabaya',
        tutup=True,
        sumber='© Kontributor OpenStreetMap (ODbL)',
        awal=0.0,
        akhir=round(L, 1),
        jalur=[round(float(v), 2) for i in range(0, N, 3) for v in (q[i, 0], y[i], q[i, 1])],
        langkah=round(L / N6, 5),
        kota=kota_int,
        ruasNama=ruas_nama,
        simpang=simpang,
        tugu=tugu,
        layang=ruas,
        tanahRuas=[round(float(v), 1) for v in tn[::10]],
        medan=dict(x0=xa, z0=za, ubin=ubin, h=b64(np.concatenate(HT)), k=b64(np.concatenate(KT))),
        luar=dict(x0=cx - ex, z0=cz - ez, x1=cx + ex, z1=cz + ez, nx=nlx, nz=nlz, h=[round(float(v)) for v in hl]),
        air=air,
        jalan=JD,
        atas=[dict(s=round(x['s'], 1), w=x['w'], rel=x['rel'], nama=x['nama'], p=[round(float(v), 1) for g, h, t in zip(x['g'], x['y'], x['tn']) for v in (g[0], h, g[1], t)]) for x in LAYANG],
        rumah=[v for r in RUMAH for v in r],
        blok=BLOK,
        pohon=[v for t in TR for v in t],
        masjid=IB,
        spbu=SB,
        keluar=keluar,
        gerbang=gb,
        km=[0.001, 0.0],
    )
    os.makedirs('../assets/peta', exist_ok=True)
    fn = '../assets/peta/keliling_surabaya.json'
    json.dump(o, open(fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'  pohon={len(TR)} air={len(air)} jalan={len(JD)} ubin={len(ubin)} masjid={len(IB)} spbu={len(SB)}')
    print(f'  SUKSES: {fn} = {os.path.getsize(fn) / 1024:.0f} KB')
    return o

if __name__ == '__main__':
    buat_lingkar()
