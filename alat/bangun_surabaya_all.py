# Menyusun SEMUA 7 berkas peta sirkuit tertutup Surabaya Raya (Tol + Jalan Kota + Perempatan Terbuka + Flyover Kota + 12 Landmark Ikonik)
#   cd alat && python bangun_surabaya_all.py
import json, math, glob, os, collections, random, base64
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, median_filter, map_coordinates
from scipy.spatial import cKDTree
from peta_rute_surabaya import SEMUA_MAP, buat_rute, hitung_semua_koneksi, LANDMARK_GPS, UNAIR_GPS, KHUSUS_GLB_GPS, cari_s_gps, KM

LK, RK = -8.6, 24.8
im = np.asarray(Image.open('mentah/dem.png')).astype(float)
_h = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
Z, X0, Y0 = map(int, open('mentah/dem.txt').read().split())
HD = gaussian_filter(median_filter(np.clip(_h, 0, 90), 9), 5)

builtins_id = __builtins__.id if hasattr(__builtins__, 'id') else __builtins__['id']

MAP_META = {
    'waru_dupak': dict(
        seed=2021,
        jal=['mentah/waru_dupak_jalan.json', 'mentah/keliling_jalan*.json', 'mentah/darmo_jalan*.json'],
        lah=['mentah/waru_dupak_lahan.json', 'mentah/keliling_lahan.json', 'mentah/darmo_lahan.json'],
        bgn=['mentah/waru_dupak_b?.json', 'mentah/waru_dupak_c?.json', 'mentah/keliling_b*.json', 'mentah/darmo_b*.json'],
        keluar=[
            [4380, 'Gunung Sari', '12', ['Gunung Sari', 'Wonokromo']],
            [6848, 'Kota Satelit', '10', ['Satelit', 'Darmo', 'Mayjen Sungkono']],
            [9800, 'Banyu Urip', '7', ['Banyu Urip', 'Pasar Kembang']],
        ],
    ),
    'waru_juanda': dict(
        seed=2022,
        jal=['mentah/waru_juanda_jalan.json', 'mentah/keliling_jalan*.json', 'mentah/darmo_jalan*.json', 'mentah/selatan_jalan*.json'],
        lah=['mentah/waru_juanda_lahan.json', 'mentah/keliling_lahan.json', 'mentah/darmo_lahan.json', 'mentah/selatan_lahan.json'],
        bgn=['mentah/waru_juanda_b?.json', 'mentah/keliling_b*.json', 'mentah/darmo_b*.json', 'mentah/selatan_b*.json'],
        keluar=[
            [4800, 'Tambak Sumur', '3', ['MERR Selatan', 'Rungkut', 'Jemursari']],
        ],
    ),
    'warugunung_krian': dict(
        seed=2023,
        jal=['mentah/warugunung_krian_jalan.json', 'mentah/waru_dupak_jalan.json', 'mentah/barat_jalan*.json', 'mentah/wiyung_jalan*.json'],
        lah=['mentah/warugunung_krian_lahan.json', 'mentah/waru_dupak_lahan.json', 'mentah/barat_lahan.json', 'mentah/wiyung_lahan.json'],
        bgn=['mentah/warugunung_krian_b?.json', 'mentah/waru_dupak_b?.json', 'mentah/waru_dupak_c?.json', 'mentah/barat_b*.json', 'mentah/wiyung_b*.json'],
        keluar=[
            [3900, 'Karangpilang', '18', ['Wiyung', 'Pakuwon Mall', 'Citraland']],
        ],
    ),
    'keliling_surabaya': dict(
        seed=2026,
        jal=['mentah/waru_dupak_jalan.json', 'mentah/waru_juanda_jalan.json', 'mentah/keliling_jalan*.json'],
        lah=['mentah/waru_dupak_lahan.json', 'mentah/waru_juanda_lahan.json', 'mentah/keliling_lahan.json'],
        bgn=['mentah/waru_dupak_b?.json', 'mentah/waru_dupak_c?.json', 'mentah/waru_juanda_b?.json', 'mentah/keliling_b*.json'],
        keluar=[
            [4380, 'Gunung Sari', '12', ['Gunung Sari', 'Wonokromo']],
            [6848, 'Kota Satelit', '10', ['Satelit', 'Darmo', 'Mayjen Sungkono']],
            [9800, 'Banyu Urip', '7', ['Banyu Urip', 'Pasar Kembang']],
        ],
    ),
    'tp_darmo_ayani': dict(
        seed=2027,
        jal=['mentah/waru_dupak_jalan.json', 'mentah/keliling_jalan*.json', 'mentah/darmo_jalan*.json'],
        lah=['mentah/waru_dupak_lahan.json', 'mentah/keliling_lahan.json', 'mentah/darmo_lahan.json'],
        bgn=['mentah/waru_dupak_b?.json', 'mentah/waru_dupak_c?.json', 'mentah/keliling_b*.json', 'mentah/darmo_b*.json'],
        keluar=[
            [16800, 'Gunung Sari', '12', ['Gunung Sari', 'Wonokromo']],
            [19300, 'Kota Satelit', '10', ['Satelit', 'Flyover Pasar Kembang', 'TP']],
        ],
    ),
    'surabaya_barat': dict(
        seed=2028,
        jal=['mentah/waru_dupak_jalan.json', 'mentah/darmo_jalan*.json', 'mentah/barat_jalan*.json', 'mentah/keliling_jalan*.json'],
        lah=['mentah/waru_dupak_lahan.json', 'mentah/darmo_lahan.json', 'mentah/barat_lahan.json', 'mentah/keliling_lahan.json'],
        bgn=['mentah/waru_dupak_b?.json', 'mentah/darmo_b*.json', 'mentah/barat_b*.json', 'mentah/keliling_b*.json'],
        keluar=[],
    ),
    'suramadu_kenjeran': dict(
        seed=2029,
        jal=['mentah/keliling_jalan*.json', 'mentah/utara_jalan*.json'],
        lah=['mentah/keliling_lahan.json', 'mentah/utara_lahan.json'],
        bgn=['mentah/keliling_b*.json', 'mentah/utara_b*.json'],
        keluar=[],
    ),
}

def perluas_glob(pola_list):
    out = []
    for p in pola_list:
        out.extend(sorted(glob.glob(p)))
    return out

def bangun_satu_loop(map_id, rute, koneksi_list):
    meta = MAP_META[map_id]
    rnd = random.Random(meta['seed'])
    la0, lo0, kx = rute['la0'], rute['lo0'], rute['kx']
    q, S, L, N, N6 = rute['q'], rute['S'], rute['L'], rute['N'], rute['N6']
    is_kota, is_br, names = rute['is_kota'], rute['is_br'], rute['names']
    is_ow = rute.get('is_ow', np.zeros(N, dtype=bool))
    is_neon = rute.get('is_neon', np.zeros(N, dtype=bool))
    step2 = L / N

    xz = lambda la, lo: ((lo - lo0) * kx, -(la - la0) * KM)
    def dem(x, z):
        x, z = np.atleast_1d(x), np.atleast_1d(z)
        la = la0 - z / KM; lo = lo0 + x / kx; rad = np.radians(la)
        return map_coordinates(HD, [
            ((1 - np.log(np.tan(rad) + 1 / np.cos(rad)) / math.pi) / 2 * 2 ** Z - Y0) * 256,
            ((lo + 180) / 360 * 2 ** Z - X0) * 256
        ], order=1, mode='nearest')

    q_prev = np.roll(q, 1, axis=0); q_next = np.roll(q, -1, axis=0)
    T = q_next - q_prev; T /= (np.hypot(*T.T)[:, None] + 1e-12)
    R = np.stack([-T[:, 1], T[:, 0]], 1)
    pohon = cKDTree(q)

    def proy(x, z):
        p = np.stack([np.ravel(x), np.ravel(z)], 1)
        _, i = pohon.query(p)
        e = p - q[i]
        return (S[i] + (e * T[i]).sum(1)) % L, (e * R[i]).sum(1), i

    jarak = lambda lat, idx=None: np.maximum(np.maximum(LK - lat, lat - (np.where(is_ow[idx], 8.6, RK) if idx is not None else RK)), 0)

    def buat_selang(mask, min_m=90):
        out = []
        ii_m = 0
        while ii_m < N:
            if mask[ii_m]:
                jj_m = ii_m
                while jj_m < N and mask[jj_m]: jj_m += 1
                if (jj_m - ii_m) * step2 > min_m:
                    out.append([round(ii_m * step2, 1), round(jj_m * step2, 1)])
                ii_m = jj_m
            else:
                ii_m += 1
        return out

    # Zona jalan kota, jalan 1-arah pusat kota, & koridor neon Tunjungan Romansa
    kota_int = [[0.0, round(L, 1)]] if is_kota.all() else buat_selang(is_kota, 120)
    satu_arah_int = buat_selang(is_ow & (~is_br), 80)
    neon_kota_int = buat_selang(is_neon & (~is_br), 80)

    print(f'\n=== MEMBANGUN {map_id}: L={L/1000:.2f} km, N6={N6}, kota={len(kota_int)}, 1-arah={len(satu_arah_int)}, neon={len(neon_kota_int)} ===')

    ruas_nama = []
    for k in range(N):
        jn = 1 if is_kota[k] else 0
        nm = names[k]
        if not ruas_nama or ruas_nama[-1][2] != nm or ruas_nama[-1][1] != jn:
            if ruas_nama and S[k] - ruas_nama[-1][0] < 90 and ruas_nama[-1][1] == jn:
                ruas_nama[-1][2] = nm
            else:
                ruas_nama.append([round(float(S[k]), 1), jn, nm])

    # ---------- Muat jalan, rel, sungai, lampu lalu lintas ----------
    garis = lambda e: np.array([xz(p['lat'], p['lon']) for p in e['geometry'] if p])
    LEBAR = dict(motorway=15, trunk=14, primary=13, secondary=10.5, tertiary=8, unclassified=6, residential=5, living_street=3.6, motorway_link=7.5, trunk_link=7, primary_link=6.5, secondary_link=6, tertiary_link=5.5)
    JL, AIRG, AIRP, REL, SIGS = [], [], [], [], []
    sudah = set()
    for fn in perluas_glob(meta['jal']):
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
    # 1) Deteksi jalan melintang penuh (perempatan 4 arah) dan jembatan/rel
    for r in JL + REL:
        if r['j'] == 'motorway': continue
        g, u = rapat(r['g'], 4)
        s, lat, idx = proy(g[:, 0], g[:, 1])
        near = np.hypot(*(g - q[idx]).T) < 75
        sg = np.sign(lat - 8)
        for k in np.where((sg[1:] != sg[:-1]) & near[1:] & near[:-1])[0]:
            arah = g[k + 1] - g[k]; arah /= np.hypot(*arah) + 1e-9
            if abs(arah @ R[idx[k]]) < 0.35: continue
            ft = 1 if is_br[max(0, idx[k] - 10):min(N, idx[k] + 10)].any() else 0
            if is_kota[idx[k]]:
                if r['j'] == 'rel' or ft > 0:
                    # Jembatan layang / flyover kota melintas DI ATAS rel atau jalan silang!
                    bawah.append((float(s[k]), max(r['w'], 10.0), 'rel' if r['j'] == 'rel' else 'jalan'))
                elif r['w'] >= 6.5:
                    # Perempatan / pertigaan nyata di jalan kota! Cek apakah ada lengan kiri (lat < -11) & kanan (lat > 27)
                    win = near & (np.abs(((s - s[k] + L * 0.5) % L) - L * 0.5) < 42)
                    kiri = 1 if (lat[win] < -11.0).any() else 0
                    kanan = 1 if (lat[win] > 27.0).any() else 0
                    if not kiri and not kanan: kiri = kanan = 1
                    simpang_raw.append([float(s[k]), r['nama'] or '', 1 if r['w'] >= 10 else 0, round(min(18.0, max(9.0, r['w'] * 1.15)), 1), kiri, kanan])
                continue
            if r['ly'] > ft or (r['ly'] == ft == 1 and r['w'] >= 6):
                atas.append((float(s[k]), r, k * u[1] if len(u) > 1 else 0, arah))
            elif r['ly'] < 0 or ft > r['ly'] or r['w'] >= 7:
                bawah.append((float(s[k]), r['w'], r['j']))
        # 2) Deteksi pertigaan (T-junction) jalan kota yang hanya masuk dari sisi kiri ATAU sisi kanan!
        if r['j'] != 'rel' and r['w'] >= 7.5:
            masuk_kiri = np.where((lat[:-1] < -11) & (lat[1:] >= -11) & (lat[1:] < 6) & near[1:])[0]
            masuk_kanan = np.where((lat[:-1] > 27) & (lat[1:] <= 27) & (lat[1:] > 10) & near[1:])[0]
            for arr, is_l, is_r in ((masuk_kiri, 1, 0), (masuk_kanan, 0, 1)):
                for k in arr[:1]:
                    arah = g[k + 1] - g[k]; arah /= np.hypot(*arah) + 1e-9
                    if abs(arah @ R[idx[k]]) < 0.45: continue
                    if is_kota[idx[k]] and not is_br[max(0, idx[k] - 10):min(N, idx[k] + 10)].any():
                        simpang_raw.append([float(s[k]), r['nama'] or '', 0, round(min(15.0, max(8.5, r['w'] * 1.1)), 1), is_l, is_r])

    if SIGS:
        sa = np.array(SIGS)
        ss, slat, sidx = proy(sa[:, 0], sa[:, 1])
        for k in range(len(SIGS)):
            if is_kota[sidx[k]] and not is_br[max(0, sidx[k] - 10):min(N, sidx[k] + 10)].any() and -16 < slat[k] < 32 and np.hypot(*(sa[k] - q[sidx[k]])) < 50:
                simpang_raw.append([float(ss[k]), '', 2, 14.0, 1, 1])

    for g, w in AIRG:
        g2, u = rapat(g, 4); s, lat, idx = proy(g2[:, 0], g2[:, 1]); sg = np.sign(lat - 8); near = np.hypot(*(g2 - q[idx]).T) < 60
        for k in np.where((sg[1:] != sg[:-1]) & near[1:])[0]:
            if w >= 9: bawah.append((float(s[k]), w + 12, 'sungai'))

    # ---------- Tinggi jalan: TOL + FLYOVER DALAM KOTA (jembatan layang kota asli OSM!) ----------
    tn = gaussian_filter1d(dem(q[:, 0] + R[:, 0] * 8, q[:, 1] + R[:, 1] * 8), 55, mode='wrap')
    kota_f = gaussian_filter1d(is_kota.astype(float), 35, mode='wrap')
    y = tn + (2.4 * (1.0 - kota_f) + 0.38 * kota_f)

    # Tol layang (Waru-Juanda / jembatan tol)
    lay_tol = is_br & (~is_kota)
    y = np.where((gaussian_filter1d(lay_tol.astype(float), 35, mode='wrap') > 0.35) & (kota_f < 0.2), tn + 5.4, y)

    # Jembatan layang / FLYOVER DALAM KOTA (Flyover Pasar Kembang, Flyover Wonokromo, Jembatan Suroboyo, Jembatan MERR!)
    lay_kota = is_br & is_kota
    if map_id == 'suramadu_kenjeran':
        s_sby, dist_sby = cari_s_gps(rute, *LANDMARK_GPS['suroboyo'])
        if dist_sby < 250:
            ds_sby = np.abs(((S - s_sby + L * 0.5) % L) - L * 0.5)
            lay_kota = lay_kota | (ds_sby < 210.0)
    # Bentuk tanjakan mulus naik ke +6,2 m di setiap segmen flyover kota (panjang >= 36 m)
    i = 0
    fo_spans = []
    while i < N:
        if lay_kota[i]:
            j = i
            while j < N and lay_kota[j]: j += 1
            if (j - i) * step2 >= 32:
                s_mid = ((i + j) * 0.5) * step2
                half_w = ((j - i) * 0.5) * step2 + 24.0
                fo_spans.append((s_mid, half_w))
                ds = np.abs(((S - s_mid + L * 0.5) % L) - L * 0.5)
                y = np.maximum(y, tn + 6.2 - 0.036 * np.maximum(0.0, ds - half_w))
            i = j
        else:
            i += 1

    for s_b, w_b, j_b in bawah:
        ds = np.abs(((S - s_b + L * 0.5) % L) - L * 0.5)
        idx_b = int(s_b / step2) % N
        if is_kota[idx_b]:
            t_h = {'rel': 6.6, 'sungai': 2.5, 'jalan': 6.0}.get(j_b, 5.6)
        else:
            t_h = {'rel': 7.0, 'sungai': 2.8}.get(j_b, 6.0)
        y = np.maximum(y, tn + t_h - 0.032 * np.maximum(0, ds - 20 - w_b))
    y = gaussian_filter1d(y, 18, mode='wrap')

    LY = ((lay_tol | lay_kota) & (y - tn > 2.2))
    for s_b, w_b, j_b in bawah:
        ds = np.abs(((S - s_b + L * 0.5) % L) - L * 0.5)
        idx_b = int(s_b / step2) % N
        if is_kota[idx_b] and j_b == 'sungai' and (y[idx_b] - tn[idx_b]) < 1.8: continue
        LY |= (ds < (w_b / 2 + 10)) & (y - tn > 2.2)
    LY = gaussian_filter1d(LY.astype(float), 6, mode='wrap') > 0.35
    ruas = []; i = 0
    while i < N:
        if LY[i]:
            j = i
            while j < N and LY[j]: j += 1
            if (j - i) * step2 > 16: ruas.append([round(i * step2), round(j * step2)])
            i = j
        else: i += 1

    # Gabungkan perempatan / pertigaan kota yang berdekatan (hindari area start s<180m dan area flyover!)
    simpang_raw.sort(key=lambda x: x[0])
    simpang = []
    for ss, nm, prio, w_sp, kl_sp, kr_sp in simpang_raw:
        if ss < 180 or ss > L - 180: continue
        idx_s = int(ss / step2) % N
        if LY[max(0, idx_s - 18):min(N, idx_s + 18)].any(): continue  # tidak ada lampu merah di atas jembatan layang!
        if not is_kota.all() and any(abs(ss - a) < 150 or abs(ss - b) < 150 for a, b in kota_int): continue
        if simpang and abs(ss - simpang[-1][0]) < 190:
            if prio > simpang[-1][2]: simpang[-1][2] = prio
            if nm and not simpang[-1][1]: simpang[-1][1] = nm
            simpang[-1][3] = max(simpang[-1][3], w_sp)
            simpang[-1][4] = max(simpang[-1][4], kl_sp)
            simpang[-1][5] = max(simpang[-1][5], kr_sp)
        else:
            simpang.append([round(ss, 1), nm, prio, w_sp, kl_sp, kr_sp])
    simpang = [[s, (nm.replace('Jalan ', 'Jl. ') if nm else ''), 1 if pr >= 1 else 0, round(w_sp, 1), kl_sp, kr_sp] for s, nm, pr, w_sp, kl_sp, kr_sp in simpang]
    print(f'  Persimpangan terbuka (perempatan/pertigaan): {len(simpang)} | Flyover/Layang: {len(ruas)} (kota FO spans: {len(fo_spans)})')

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

    # ---------- 15 Landmark Ikonik Surabaya + UNAIR Kampus C (6 GLB asli!) ----------
    LMK_RAD = dict(tp=56, pakuwon=62, ciputra=46, tugu=28, bambu_runcing=15, majapahit=24, siola=24, grahadi=26, monkasel=28, bungkul=26, surabaya=24, bundaran_satelit=22, suroboyo_tugu=20)
    landmarks = {}
    landmark_clear = []
    for lmk, (lla, llo) in LANDMARK_GPS.items():
        s_lm, dist_lm = cari_s_gps(rute, lla, llo)
        if dist_lm < 1350:
            lx, lz = xz(lla, llo)
            _, lat_a, idx_a = proy(lx, lz)
            lat0 = float(lat_a[0]); i0 = int(idx_a[0])
            yaw_j = math.atan2(-T[i0, 0], -T[i0, 1])
            if lmk == 'suroboyo':
                # Jembatan Suroboyo mengangkangi tepat di atas badan jembatan 2-arah (lat=+8.1, elevasi dek jalan!)
                lx, lz = float(q[i0, 0] + R[i0, 0] * 8.1), float(q[i0, 1] + R[i0, 1] * 8.1)
                ly = float(y[i0])
                landmarks[lmk] = [round(lx, 1), round(ly, 1), round(lz, 1), round(yaw_j, 3)]
                continue
            if lmk in LMK_RAD and dist_lm < 95:
                rad = LMK_RAD[lmk]
                aman_kiri = -11.5 - rad * 0.55
                aman_kanan = (11.5 if is_ow[i0] else 27.5) + rad * 0.55
                tengah = 0.0 if is_ow[i0] else 8.0
                if aman_kiri < lat0 < aman_kanan:
                    target_lat = aman_kiri if lat0 < tengah else aman_kanan
                    geser = target_lat - lat0
                    lx += float(R[i0, 0]) * geser
                    lz += float(R[i0, 1]) * geser
            ly = float(dem(lx, lz)[0])
            landmarks[lmk] = [round(lx, 1), round(ly, 1), round(lz, 1), round(yaw_j, 3)]
            if lmk in LMK_RAD:
                landmark_clear.append((lx, lz, LMK_RAD[lmk]))

    # 6 Gedung UNAIR Kampus C asli (aktif saat rute melewati MERR Utara < 950 m)
    unair_list = []
    _, dist_unair = cari_s_gps(rute, UNAIR_GPS[0][1], UNAIR_GPS[0][2])
    if dist_unair < 950:
        for uid, ula, ulo, uyaw in UNAIR_GPS:
            ux, uz = xz(ula, ulo)
            _, lat_u, idx_u = proy(ux, uz)
            i0 = int(idx_u[0]); lat0 = float(lat_u[0])
            # Pastikan gedung UNAIR (di sisi timur MERR) tidak menyentuh aspal jalan
            if -22 < lat0 < 36:
                geser = (38.0 - lat0) if lat0 >= 0 else (-28.0 - lat0)
                ux += float(R[i0, 0]) * geser; uz += float(R[i0, 1]) * geser
            uy = float(dem(ux, uz)[0])
            unair_list.append([uid, round(ux, 1), round(uy, 1), round(uz, 1), round(uyaw, 3)])
            landmark_clear.append((ux, uz, 42))

    # Fasilitas publik & mal Surabaya memakai model GLB lokal (RSUD Dr. Soetomo, Stasiun Gubeng/Wonokromo, Galaxy Mall, Royal Plaza, Cito)
    RUKO_JENIS = {'ruko': 0, 'minimarket': 1, 'gedung_kolonial': 2, 'warung': 3, 'rumah_sakit': 4, 'stasiun': 5, 'mal': 6, 'gapura': 7}
    ruko_list = []
    for kjenis, kla, klo, _knama in KHUSUS_GLB_GPS:
        _, dist_k = cari_s_gps(rute, kla, klo)
        if dist_k < 290:
            kx0, kz0 = xz(kla, klo)
            _, lat_k, idx_k = proy(kx0, kz0)
            i0 = int(idx_k[0]); lat0 = float(lat_k[0])
            yaw_j = math.atan2(-T[i0, 0], -T[i0, 1])
            rad_k = 34.0 if kjenis == 'mal' else 26.0
            aman_kr = -12.0 - rad_k; aman_kn = (12.0 if is_ow[i0] else 28.0) + rad_k
            tengah = 0.0 if is_ow[i0] else 8.0
            if aman_kr < lat0 < aman_kn:
                tgt = aman_kr if lat0 < tengah else aman_kn
                kx0 += float(R[i0, 0]) * (tgt - lat0); kz0 += float(R[i0, 1]) * (tgt - lat0)
                lat0 = tgt
            ky0 = float(dem(kx0, kz0)[0])
            hadap = yaw_j + (math.pi / 2 if lat0 < tengah else -math.pi / 2)
            ruko_list.append([round(kx0 * 10), round(ky0 * 10), round(kz0 * 10), round(hadap * 1000), RUKO_JENIS[kjenis]])
            landmark_clear.append((kx0, kz0, rad_k))
    print(f'  Landmarks 3D aktif ({len(landmarks)}): {list(landmarks.keys())} | UNAIR={len(unair_list)} | KhususGLB={len(ruko_list)}')

    # ---------- Raster 4 m ----------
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
    for fn in perluas_glob(meta['lah']):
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

    # ---------- Bangunan OSM ----------
    B = {}
    for fn in perluas_glob(meta['bgn']):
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
        if any((c[0] - lx) ** 2 + (c[1] - lz) ** 2 < rad * rad for lx, lz, rad in landmark_clear):
            buang += 1; continue
        s, lat, idx = proy(g[:, 0], g[:, 1]); dj = jarak(lat, idx)
        lv = angka(t.get('building:levels', '')); ht = angka(t.get('height', '')) or lv * 3.4
        A = abs(np.dot(g[:, 0], np.roll(g[:, 1], 1)) - np.dot(g[:, 1], np.roll(g[:, 0], 1))) / 2
        jr = float(np.hypot(*(c - q[idx[0]])))
        if A < 20 or ht > 260: continue
        tinggi = ht > 22
        if jr > 270 and not (tinggi and jr < 3600 and ht * 42 > jr): continue
        if jr > 140 and A < 72 and not tinggi: continue
        if jr > 72 and A < 36 and not tinggi: continue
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
            elif is_kota[idx[0]] and jr < 60 and A > 140: ht = 7.4 + (eid % 3) * 3.4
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

    # ---------- Medan ubin 256 m (kawasan jalan kota dipaksa padat perkotaan, tanpa rumput liar/sawah di trotoar!) ----------
    def tanah(x, z):
        x, z = np.ravel(x), np.ravel(z); s, lat, idx = proy(x, z); dj = jarak(lat, idx); g = dem(x, z)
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
            if dt > 560: continue
            n = 16 if dt < 280 else 8
            gx, gz = np.meshgrid(np.linspace(cx - 128, cx + 128, n + 1), np.linspace(cz - 128, cz + 128, n + 1))
            h, dj, idx_t = tanah(gx, gz)
            ix = np.clip(((gx.ravel() - xa) / RES).astype(int), 0, W2 - 1)
            iz = np.clip(((gz.ravel() - za) / RES).astype(int), 0, H2 - 1)
            kc = kl[iz, ix]; pd = np.clip(padat[iz, ix] * 3.4, 0, 1)
            dekat_kota = is_kota[idx_t] & (dj < 115)
            pd = np.where(dekat_kota, np.maximum(pd, 0.80), pd)
            hj = np.where(kc == 2, 2, np.where(kc == 3, 3, np.where(kc == 1, 1, 0)))
            hj = np.where(dekat_kota & (hj == 2), 0, hj)
            ubin.append([i, j, n]); HT.append(np.round(h * 20).astype(np.int16))
            KT.append(np.stack([np.clip(dj, 0, 255), pd * 255, hj * 60], 1).astype(np.uint8))

    # ---------- Air & jalan melintang (MASUK SAMPAI TENGAH PEREMPATAN di jalan kota!) ----------
    tinggiTanah = lambda x, z: tanah(x, z)[0]
    air = []
    for g in AIRP:
        if np.hypot(*(g[:, None] - q[None, ::60]).transpose(2, 0, 1)).min() > 460: continue
        g = g[:-1]; y0 = dem(g[:, 0], g[:, 1])
        air.append([v for p, h in zip(g, y0) for v in (round(p[0] * 10), round((h + 0.06) * 10), round(p[1] * 10))])
    if map_id == 'suramadu_kenjeran':
        laut_poly = [
            xz(-7.2055, 112.7650), xz(-7.1850, 112.7650), xz(-7.1850, 112.8300),
            xz(-7.2550, 112.8300), xz(-7.2550, 112.8015), xz(-7.2410, 112.7985),
            xz(-7.2345, 112.7955), xz(-7.2245, 112.7905), xz(-7.2140, 112.7850),
            xz(-7.2065, 112.7795),
        ]
        air.append([v for (lx, lz) in laut_poly for v in (round(lx * 10), 4, round(lz * 10))])

    # Array posisi perempatan kota agar ruas jalan silang masuk rapi tepat di mulut perempatan
    simp_s = np.array([sp[0] for sp in simpang]) if simpang else np.zeros(0)
    simp_hw = np.array([max(10.0, sp[3] * 0.72) for sp in simpang]) if simpang else np.zeros(0)

    JD = []
    def pita(g, w, j, tambah):
        g, _ = rapat(g, 9 if w > 5 else 16); s, lat, idx = proy(g[:, 0], g[:, 1]); dj = jarak(lat, idx)
        near = np.hypot(*(g - q[idx]).T) < 55
        if np.hypot(*(g - q[idx]).T).min() > 260 and j != 'air': return
        # Cek apakah titik berada di perempatan kota terbuka (jalan silang menyambung mulus ke badan jalan utama!)
        di_mulut_simp = np.zeros(len(g), dtype=bool)
        if j == 'jalan' and len(simp_s):
            for k_pt in range(len(g)):
                if is_kota[idx[k_pt]] and not LY[idx[k_pt]] and near[k_pt]:
                    ds_m = np.abs(((s[k_pt] - simp_s + L * 0.5) % L) - L * 0.5)
                    if (ds_m < simp_hw + 6.0).any():
                        di_mulut_simp[k_pt] = True
        # Di mulut perempatan kota: aspal jalan melintang masuk hingga rata tepi jalan utama (dj >= 0 -> menyatu di perempatan!)
        ok = ~((dj < (2.0 if j == 'air' else 3.2)) & near) | LY[idx] | di_mulut_simp
        h = tinggiTanah(g[:, 0], g[:, 1]) + tambah
        # Ratakan elevasi lengan perempatan agar bertemu mulus 2 cm di bawah permukaan jalan utama (tanpa celah / Z-fighting)
        if di_mulut_simp.any():
            blend = np.clip(1.0 - dj / 14.0, 0.0, 1.0)
            y_utama = y[idx] - 0.025
            h = np.where(di_mulut_simp, h * (1.0 - blend) + y_utama * blend, h)
        k = 0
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
        if r['w'] < 5.0 and r['j'] != 'rel': continue
        pita(r['g'], r['w'], 'rel' if r['j'] == 'rel' else 'jalan', 0.16 + min(r['w'], 14) * 0.006)
    for x in LAYANG:
        for g in x['sisa']:
            if len(g) > 2: pita(g, x['w0'], 'rel' if x['rel'] else 'jalan', 0.2)

    # ---------- Pohon boulevard & tepi tol ----------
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

    for i in range(0, N, 12):
        if LY[max(0, i - 6):min(N, i + 6)].any(): continue
        if is_kota[i]:
            if any(abs(S[i] - sp[0]) < max(24, sp[3] + 10) for sp in simpang): continue
            if not is_ow[i] and i % 18 == 0:
                x, z = q[i] + R[i] * 8.1
                tanam(x, z, 2 if rnd.random() < 0.55 else 1, 0.72 + rnd.random() * 0.22, 16.0)
            for sisi in (-1, 1):
                if rnd.random() < 0.38: continue
                lat = -10.8 if sisi < 0 else (10.8 if is_ow[i] else 27.0)
                x, z = q[i] + R[i] * lat
                if kosong(x, z, 3): tanam(x, z, 0 if rnd.random() < 0.45 else 1, 0.68 + rnd.random() * 0.3, 12.0)
        else:
            for sisi in (-1, 1):
                if rnd.random() < 0.45 or any(abs(S[i] - x['s']) < 20 for x in LAYANG): continue
                lat = LK - 6.5 - rnd.random() * 7 if sisi < 0 else RK + 6.5 + rnd.random() * 7
                x, z = q[i] + R[i] * lat; b = math.sin(S[i] * 0.004 + sisi) + rnd.random() * 0.8
                if kosong(x, z, 3): tanam(x, z, 0 if b > 0.9 else 1 if b > -0.1 else 2, 0.7 + rnd.random() * 0.4, 9.0)

    # ---------- JPO, Halte Suroboyo Bus, Ruko/Heritage pengisi trotoar kota & Kapal Selat Madura ----------
    jpo_list, halte_list, kapal_list = [], [], []
    kon_s = [kn['s'] for kn in koneksi_list]
    def dekat_any(sv, arr, rad):
        return any(min(abs(sv - x), L - abs(sv - x)) < rad for x in arr)

    # JPO (Jembatan Penyeberangan Orang) di koridor arteri kota Surabaya (Basuki Rahmat, Darmo, Ahmad Yani, MERR, Sungkono)
    last_jpo = -9999
    for i in range(90, N - 90, 25):
        if not is_kota[i] or LY[max(0, i - 16):min(N, i + 16)].any(): continue
        sv = float(S[i])
        if sv - last_jpo < 1250: continue
        if dekat_any(sv, [sp[0] for sp in simpang], 95) or dekat_any(sv, kon_s, 110): continue
        jpo_list.append([round(sv, 1), 1 if is_ow[i] else 0])
        last_jpo = sv

    # Halte Suroboyo Bus di tepi trotoar kiri sepanjang koridor kota
    last_halte = -9999
    for i in range(55, N - 55, 18):
        if not is_kota[i] or LY[max(0, i - 12):min(N, i + 12)].any(): continue
        sv = float(S[i])
        if sv - last_halte < 620: continue
        if dekat_any(sv, [sp[0] for sp in simpang], 55) or dekat_any(sv, [j[0] for j in jpo_list], 55): continue
        hx, hz = q[i] + R[i] * (-9.85)
        if any((hx - lx) ** 2 + (hz - lz) ** 2 < rad * rad for lx, lz, rad in landmark_clear): continue
        hy = float(y[i]) + 0.21
        yaw_j = math.atan2(-T[i, 0], -T[i, 1]) + math.pi / 2
        halte_list.append([round(hx * 10), round(hy * 10), round(hz * 10), round(yaw_j * 1000)])
        last_halte = sv

    # Ruko, Minimarket, Gedung Kolonial Heritage, & Warung mengisi fasad kosong tepat di tepi trotoar kota
    HERITAGE_KEYS = ('tunjungan', 'pahlawan', 'kembang jepun', 'gubernur suryo', 'pemuda', 'rajawali')
    for i in range(35, N - 35, 24):
        if len(ruko_list) >= 135: break
        if not is_kota[i] or LY[max(0, i - 10):min(N, i + 10)].any(): continue
        sv = float(S[i])
        if dekat_any(sv, [sp[0] for sp in simpang], 38) or dekat_any(sv, [j[0] for j in jpo_list], 32): continue
        nm_lo = names[i].lower()
        is_her = any(hk in nm_lo for hk in HERITAGE_KEYS)
        yaw_j = math.atan2(-T[i, 0], -T[i, 1])
        for sisi in (-1, 1):
            if rnd.random() < 0.42: continue
            lat_r = -17.5 if sisi < 0 else (17.5 if is_ow[i] else 33.8)
            rx, rz = q[i] + R[i] * lat_r
            if not kosong(rx, rz, 7.5): continue
            if any((rx - lx) ** 2 + (rz - lz) ** 2 < (rad + 14) ** 2 for lx, lz, rad in landmark_clear): continue
            if any((rx - rk[0] / 10) ** 2 + (rz - rk[2] / 10) ** 2 < 26 * 26 for rk in ruko_list): continue
            ry = float(tinggiTanah(rx, rz)[0])
            if abs(ry - float(y[i])) > 4.5: continue
            r_val = rnd.random()
            if is_her and r_val < 0.42: jn_r = RUKO_JENIS['gedung_kolonial']
            elif r_val < 0.52: jn_r = RUKO_JENIS['ruko']
            elif r_val < 0.78: jn_r = RUKO_JENIS['minimarket']
            else: jn_r = RUKO_JENIS['warung']
            hadap = yaw_j + (math.pi / 2 if sisi < 0 else -math.pi / 2)
            ruko_list.append([round(rx * 10), round(ry * 10), round(rz * 10), round(hadap * 1000), jn_r])

    # Maritim Pantai Kenjeran & Selat Madura (khusus suramadu_kenjeran)
    if map_id == 'suramadu_kenjeran':
        # 0=perahu_nelayan, 1=kapal_feri, 2=kapal_kontainer, 3=mercusuar, 4=derek_sts, 5=pinisi
        nelayan_gps = [
            (-7.2435, 112.8012, 0.8), (-7.2418, 112.8022, 1.1), (-7.2392, 112.8015, 0.5),
            (-7.2368, 112.8002, 1.4), (-7.2342, 112.7990, 0.9), (-7.2315, 112.7975, 2.1),
            (-7.2288, 112.7955, 0.4), (-7.2258, 112.7940, 1.2), (-7.2225, 112.7920, 0.7),
            (-7.2190, 112.7905, 1.5), (-7.2355, 112.8040, 2.4), (-7.2295, 112.8025, 1.9),
            (-7.2155, 112.7875, 0.6), (-7.2125, 112.7865, 1.3),
        ]
        for nla, nlo, nyaw in nelayan_gps:
            px_k, pz_k = xz(nla, nlo)
            kapal_list.append([round(px_k * 10), 4, round(pz_k * 10), round(nyaw * 1000), 0])
        # Mercusuar pesisir Kenjeran Utara
        mx, mz = xz(-7.2268, 112.7918)
        kapal_list.append([round(mx * 10), 6, round(mz * 10), 0, 3])
        # Kapal Feri, Kapal Kontainer, & Pinisi melintas di Selat Madura dekat Jembatan Suramadu
        for fla, flo, fyaw, fjn in [
            (-7.2020, 112.7865, 1.42, 1), (-7.1985, 112.7735, -1.52, 1),
            (-7.1945, 112.7895, 1.55, 2), (-7.1965, 112.7690, -1.48, 2),
            (-7.2055, 112.7930, 0.95, 5),
        ]:
            px_k, pz_k = xz(fla, flo)
            kapal_list.append([round(px_k * 10), 4, round(pz_k * 10), round(fyaw * 1000), fjn])
        # 3 Derek STS Pelabuhan di kejauhan arah barat laut (Tanjung Perak)
        for dla, dlo in [(-7.2060, 112.7660), (-7.2072, 112.7642), (-7.2084, 112.7624)]:
            px_k, pz_k = xz(dla, dlo)
            kapal_list.append([round(px_k * 10), 8, round(pz_k * 10), 400, 4])
    print(f'  POI GLB: jpo={len(jpo_list)}, halte={len(halte_list)}, ruko={len(ruko_list)}, unair={len(unair_list)}, kapal={len(kapal_list)}')

    for _ in range(int(L * 2.0)):
        i = rnd.randrange(N); lat = (rnd.random() ** 1.6) * 190 + 14; lat = LK - lat if rnd.random() < 0.5 else RK + lat
        x, z = q[i] + R[i] * lat; a, b = int((x - xa) / RES), int((z - za) / RES)
        if not (0 <= a < W2 and 0 <= b < H2): continue
        c = kl[b, a]; p = {0: 0.22 if padat[b, a] > 0.05 else 0.14, 1: 0.25, 2: 0.03, 3: 0.85}.get(int(c), 0)
        if rnd.random() < p and kosong(x, z, 3): tanam(x, z, rnd.choice([0, 1, 1, 2]), 0.58 + rnd.random() * 0.45, 9.5)

    TX = np.array([[t[0], t[1]] for t in TR]) if TR else np.zeros((0, 2))
    th = tinggiTanah(TX[:, 0], TX[:, 1]) if len(TX) else []
    TR = [[round(t[0] * 10), round(h * 10), round(t[1] * 10), t[2], round(t[3] * 100)] for t, h in zip(TR, th)]

    # ---------- Gerbang tol (otomatis di setiap transisi Tol <-> Kota) ----------
    gb = []
    keluar = list(meta['keluar'])
    if kota_int and not is_kota.all():
        for a_k, b_k in kota_int:
            if a_k > 350 and not is_kota[max(0, int((a_k - 160) / step2) % N)]:
                gb.append([round(a_k - 160), 'Gerbang Exit · Turun Tol'])
            if b_k < L - 350 and not is_kota[min(N - 1, int((b_k + 160) / step2) % N)]:
                gb.append([round(b_k + 160), 'Gerbang Masuk Tol'])

    IB = []
    for c, n in IBADAH:
        s, lat, idx = proy(*c); dj = jarak(lat)[0]
        if dj < 13 or (np.hypot(*(c - q[idx[0]])) > 260 and 'Akbar' not in n): continue
        IB.append([round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10), n])
    SB = [[round(c[0] * 10), round(float(dem(*c)[0]) * 10), round(c[1] * 10)] for c in SPBU if jarak(proy(*c)[1])[0] > 14 and np.hypot(*(c - q[proy(*c)[2][0]])) < 220]

    koneksi_bersih = []
    for kn in koneksi_list:
        kn2 = dict(kn)
        if kn2['s'] < 240: kn2['s'] = 260.0
        koneksi_bersih.append(kn2)

    cx, cz = (q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2
    ex, ez = (np.ptp(q[:, 0]) / 2 + 3400), (np.ptp(q[:, 1]) / 2 + 3400)
    nlx, nlz = int(2 * ex / 512), int(2 * ez / 512)
    gx, gz = np.meshgrid(np.linspace(cx - ex, cx + ex, nlx + 1), np.linspace(cz - ez, cz + ez, nlz + 1))
    hl = dem(gx.ravel(), gz.ravel()) - 1.2
    hl = np.where(pohon.query(np.stack([gx.ravel(), gz.ravel()], 1))[0] < 850, hl - 12, hl)
    if map_id == 'suramadu_kenjeran':
        # Pastikan laut Selat Madura & pesisir Kenjeran (+0.4 m) tidak pernah tertutup bidang peta.luar!
        di_laut = ((gx.ravel() > 1400) & (gz.ravel() < 600)) | (gz.ravel() < -3800)
        hl = np.where(di_laut, np.minimum(hl, -8.0), hl)

    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    o = dict(
        id=map_id,
        tutup=True,
        sumber='© Kontributor OpenStreetMap (ODbL)',
        awal=0.0,
        akhir=round(L, 1),
        jalur=[round(float(v), 2) for i in range(0, N, 3) for v in (q[i, 0], y[i], q[i, 1])],
        langkah=round(L / N6, 5),
        kota=kota_int,
        satuArah=satu_arah_int,
        neonKota=neon_kota_int,
        ruasNama=ruas_nama,
        simpang=simpang,
        landmarks=landmarks,
        unair=unair_list,
        jpo=jpo_list,
        halte=halte_list,
        ruko=[v for rk in ruko_list for v in rk],
        kapal=[v for kp in kapal_list for v in kp],
        tugu=landmarks.get('tugu'),
        koneksi=koneksi_bersih,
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
    fn = f'../assets/peta/{map_id}.json'
    json.dump(o, open(fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'  pohon={len(TR)} air={len(air)} jalan={len(JD)} ubin={len(ubin)} koneksi={len(koneksi_bersih)}')
    print(f'  SUKSES: {fn} = {os.path.getsize(fn) / 1024:.0f} KB')
    return o

if __name__ == '__main__':
    rutes = {mid: buat_rute(mid) for mid in SEMUA_MAP}
    K = hitung_semua_koneksi(rutes)
    for mid in SEMUA_MAP:
        bangun_satu_loop(mid, rutes[mid], K[mid])
    print('\nSEMUA 7 SIRKUIT TERTUTUP SURABAYA RAYA SELESAI DIBANGUN!')
