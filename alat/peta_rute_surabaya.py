# Definisi SEMUA 7 rute lingkar tertutup Surabaya Raya (Tol + Jalan Kota + Jembatan Layang + Landmark Ikonik)
# Setiap peta adalah sirkuit putaran penuh (tutup=True) DAN saling tersambung melalui persimpangan nyata Surabaya!
import json, math, heapq, collections
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

KM = 111194.9

def D(a, b):
    return math.hypot((a[0] - b[0]) * KM, (a[1] - b[1]) * KM * math.cos(math.radians(7.3)))

def pendek_nama(nama, hw):
    if not nama:
        return 'TOL SURABAYA' if hw in ('motorway', 'motorway_link') else 'JALAN KOTA SURABAYA'
    ganti = [
        ('Jalan Doktor Insinyur Haji Soekarno', 'MERR · Jl. Ir. Soekarno'),
        ('Jalan Profesor Doktor Moestopo', 'Jl. Prof. Dr. Moestopo'),
        ('Jalan Jenderal Basuki Rachmat', 'Jl. Basuki Rahmat (TP)'),
        ('Jalan Panglima Besar Sudirman', 'Jl. Panglima Sudirman'),
        ('Jalan Jenderal Urip Sumoharjo', 'Jl. Urip Sumoharjo'),
        ('Jalan Jenderal Achmad Yani', 'Jl. Ahmad Yani'),
        ('Jalan Jenderal Ahmad Yani', 'Jl. Ahmad Yani'),
        ('Jalan Mayor Jenderal Sungkono', 'Jl. Mayjen Sungkono'),
        ('Jalan Mayjend Sungkono', 'Jl. Mayjen Sungkono'),
        ('Jalan Mayor Jenderal HR. Muhammad', 'Jl. HR. Muhammad'),
        ('Jalan Mayor Jenderal Jonosewojo', 'Jl. Mayjen Jonosewojo (Pakuwon)'),
        ('Jalan Haji Mohammad Noer', 'Jl. M. Noer · Akses Suramadu'),
        ('Jalan Tol Surabaya–Gempol', 'Tol Surabaya – Gempol'),
        ('Jalan Tol Surabaya–Mojokerto', 'Tol Warugunung – Mojokerto'),
        ('Jalan Tol Waru–Juanda', 'Tol Waru – Juanda'),
        ('Fly Over Pasar Kembang', 'Flyover Pasar Kembang'),
        ('Jalan ', 'Jl. '),
    ]
    n = nama
    for a, b in ganti:
        n = n.replace(a, b)
    return n

# 15 Landmark Ikonik Surabaya (koordinat GPS asli!)
LANDMARK_GPS = {
    'tp':               (-7.2624, 112.7393),   # Tunjungan Plaza 1-6 (Jl. Basuki Rahmat / Embong Malang)
    'tugu':             (-7.2458, 112.7378),   # Tugu Pahlawan (41,15 m) & Museum 10 Nopember
    'bambu_runcing':    (-7.2677, 112.7445),   # Monumen Bambu Runcing (Jl. Panglima Sudirman)
    'majapahit':        (-7.2598, 112.7393),   # Hotel Majapahit (Jl. Tunjungan Heritage)
    'siola':            (-7.2563, 112.7379),   # Gedung Siola / Museum Surabaya (ujung utara Jl. Tunjungan)
    'grahadi':          (-7.2636, 112.7422),   # Gedung Negara Grahadi (Jl. Gubernur Suryo)
    'monkasel':         (-7.2654, 112.7503),   # Monumen Kapal Selam KRI Pasopati 410 (Jl. Pemuda)
    'bungkul':          (-7.2913, 112.7398),   # Taman Bungkul (Jl. Raya Darmo)
    'surabaya':         (-7.2956, 112.7380),   # Patung Sura & Baya · KBS Wonokromo
    'bundaran_satelit': (-7.2880, 112.7078),   # Monumen Patung Kuda Bundaran Satelit (HR Muhammad / Sungkono)
    'suroboyo_tugu':    (-7.2406, 112.7976),   # Tugu Suro & Boyo Kenjeran (Taman Suroboyo 25,6 m)
    'suroboyo':         (-7.2375, 112.7968),   # Jembatan Suroboyo · Pantai Kenjeran (+ Air Mancur Menari)
    'suramadu':         (-7.2035, 112.7794),   # Jembatan Nasional Suramadu (Selat Madura)
    'pakuwon':          (-7.2892, 112.6752),   # Pakuwon Mall & Supermal PTC (Surabaya Barat)
    'ciputra':          (-7.2928, 112.7195),   # Ciputra World Surabaya (Jl. Mayjen Sungkono)
}

# 6 Gedung Asli UNAIR Kampus C (Mulyorejo, persis di sisi timur MERR Utara!)
UNAIR_GPS = [
    ('rektorat',         -7.2683, 112.7850, 0.0),
    ('masjid_ulul_azmi', -7.2686, 112.7876, 0.12),
    ('gkb_nano',         -7.2670, 112.7854, 0.0),
    ('acc',              -7.2696, 112.7862, 0.0),
    ('rsua',             -7.2699, 112.7844, 0.0),
    ('itd',              -7.2659, 112.7864, 0.0),
]

# Fasilitas publik & mal Surabaya memakai aset GLB Indonesia asli
KHUSUS_GLB_GPS = [
    ('rumah_sakit', -7.2682, 112.7582, 'RSUD Dr. Soetomo'),
    ('stasiun',     -7.2652, 112.7524, 'Stasiun Gubeng'),
    ('stasiun',     -7.3059, 112.7380, 'Stasiun Wonokromo'),
    ('mal',         -7.2756, 112.7805, 'Galaxy Mall'),
    ('mal',         -7.3087, 112.7346, 'Royal Plaza'),
    ('mal',         -7.3422, 112.7289, 'City of Tomorrow'),
]

# Koridor pusat kota Surabaya yang benar-benar SATU ARAH (one-way 4 lajur tanpa jalur lawan!)
ONEWAY_KOTA_KEYS = (
    'tunjungan', 'basuki rahmat', 'gubernur suryo', 'panglima sudirman',
    'pemuda', 'urip sumoharjo', 'embong malang', 'bubutan', 'gemblongan', 'kembang jepun',
)
# Koridor wisata malam Tunjungan Romansa & Pusat Neon Surabaya
NEON_KOTA_KEYS = (
    'tunjungan', 'basuki rahmat', 'gubernur suryo', 'panglima sudirman', 'embong malang',
)

SEMUA_MAP = (
    'waru_dupak',
    'waru_juanda',
    'warugunung_krian',
    'keliling_surabaya',
    'tp_darmo_ayani',
    'surabaya_barat',
    'suramadu_kenjeran',
)

_GRAF_CACHE = None

def muat_graf():
    global _GRAF_CACHE
    if _GRAF_CACHE is not None:
        return _GRAF_CACHE
    d = json.load(open('mentah/surabaya_raya_arteri.json', encoding='utf-8'))
    PENALTY = {
        'motorway': 1.0, 'motorway_link': 1.02, 'trunk': 1.05, 'trunk_link': 1.08,
        'primary': 1.12, 'primary_link': 1.16, 'secondary': 1.30, 'secondary_link': 1.36, 'tertiary': 1.65,
    }
    adj = collections.defaultdict(list)
    coords = {}
    def key(p): return (round(p['lat'], 6), round(p['lon'], 6))
    for e in d['elements']:
        if e['type'] != 'way' or 'geometry' not in e: continue
        t = e.get('tags', {}); hw = t.get('highway', '')
        if hw not in PENALTY: continue
        g = e['geometry']; ow = t.get('oneway', 'no')
        if hw in ('motorway', 'motorway_link') and 'oneway' not in t: ow = 'yes'
        name = t.get('name', '')
        br = 1 if ('bridge' in t and t['bridge'] != 'no') else 0
        for i in range(len(g) - 1):
            u, v = key(g[i]), key(g[i + 1]); coords[u] = u; coords[v] = v; dist = D(u, v)
            if dist < 0.05: continue
            if ow != '-1': adj[u].append((v, dist * PENALTY[hw], dist, hw, name, br))
            if ow not in ('yes', '1', 'true'): adj[v].append((u, dist * PENALTY[hw], dist, hw, name, br))
    _GRAF_CACHE = (adj, list(coords.keys()))
    return _GRAF_CACHE

def _bangun_loop_dari_segmen(map_id, segments):
    adj, all_nodes = muat_graf()

    def nearest(lat, lon, hw_filter=None, dir_vec=None, name_sub=None):
        best = None
        for u in all_nodes:
            ok = False
            for v, _, _, hw, nm, _ in adj[u]:
                if hw_filter and hw not in hw_filter: continue
                if name_sub and name_sub.lower() not in nm.lower(): continue
                if dir_vec:
                    dy = (v[0] - u[0]) * KM; dx = (v[1] - u[1]) * KM * math.cos(math.radians(7.3))
                    l = math.hypot(dx, dy) + 1e-9
                    if (dx * dir_vec[0] + dy * dir_vec[1]) / l < 0.30: continue
                ok = True; break
            if not ok: continue
            dd = D(u, (lat, lon))
            if best is None or dd < best[0]: best = (dd, u)
        return best[1] if best else None

    def shortest(start, goal, allow_hw=None, forbid_hw=None):
        pq = [(0.0, start)]; dist = {start: 0.0}; prev = {}
        while pq:
            c, u = heapq.heappop(pq)
            if c > dist.get(u, 1e18): continue
            if u == goal:
                path = []; cur = goal
                while cur in prev: p, edge = prev[cur]; path.append((p, cur, edge)); cur = p
                path.reverse(); return path
            for v, cost, raw_d, hw, name, br in adj[u]:
                if allow_hw and hw not in allow_hw: continue
                if forbid_hw and hw in forbid_hw: continue
                nc = c + cost
                if nc < dist.get(v, 1e18): dist[v] = nc; prev[v] = (u, (raw_d, hw, name, br)); heapq.heappush(pq, (nc, v))
        return None

    snap = lambda sp: nearest(*sp) or nearest(sp[0], sp[1], sp[2], sp[3], None) or nearest(sp[0], sp[1], None, None, None)

    pts, meta = [], []
    for lbl, a_sp, b_sp, mode, alw, frb in segments:
        na, nb = snap(a_sp), snap(b_sp)
        if mode == 'osm':
            path = shortest(na, nb, alw, frb)
            assert path, f'NO PATH ({map_id}): {lbl} ({na} -> {nb})'
            for u, v, (raw_d, hw, nm, br) in path:
                if not pts:
                    pts.append(u); meta.append((hw, pendek_nama(nm, hw), br))
                pts.append(v); meta.append((hw, pendek_nama(nm, hw), br))
        else:
            p0 = np.array(na); p1 = np.array(nb)
            d_ch = p1 - p0; chord = np.hypot(*d_ch) + 1e-12; cdir = d_ch / chord
            prev_p = np.array(pts[-2]) if len(pts) >= 2 else p0 - cdir * 1e-4
            t0 = p0 - prev_p; t0 /= (np.hypot(*t0) + 1e-12)
            if float(np.dot(t0, cdir)) < 0.25:
                t0 = cdir
            t1 = np.array([b_sp[3][1], b_sp[3][0]], float); t1 /= (np.hypot(*t1) + 1e-12)
            if float(np.dot(t1, cdir)) < 0.15:
                t1 = cdir
            for k in range(1, 25):
                u = k / 24.0
                h00 = 2*u**3 - 3*u**2 + 1; h10 = u**3 - 2*u**2 + u
                h01 = -2*u**3 + 3*u**2;     h11 = u**3 - u**2
                p = h00*p0 + h10*(chord*0.75)*t0 + h01*p1 + h11*(chord*0.75)*t1
                pts.append((float(p[0]), float(p[1])))
                if mode == 'ramp_tol':
                    hw = 'motorway_link'; br = 1
                elif mode == 'ramp_exit':
                    hw = 'motorway_link' if u < 0.72 else 'primary'; br = 1 if u < 0.45 else 0
                else:
                    hw = 'primary'; br = 0
                meta.append((hw, lbl, br))

    pts = pts[:-1]; meta = meta[:-1]
    la0 = sum(p[0] for p in pts) / len(pts); lo0 = sum(p[1] for p in pts) / len(pts)
    kx = KM * math.cos(math.radians(la0))
    Q = np.array([((lo - lo0) * kx, -(la - la0) * KM) for la, lo in pts])
    d_raw = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([Q, Q[0]]), axis=0).T))]
    L_raw = d_raw[-1]
    S_raw = np.arange(0, L_raw, 2.0)
    Q_ext = np.vstack([Q, Q[0]])
    q = np.stack([np.interp(S_raw, d_raw, Q_ext[:, 0]), np.interp(S_raw, d_raw, Q_ext[:, 1])], 1)
    q = gaussian_filter1d(q, 8, axis=0, mode='wrap')
    for _ in range(95):
        v = np.gradient(q, axis=0); v[0] = (q[1] - q[-1]) * 0.5; v[-1] = (q[0] - q[-2]) * 0.5
        h = np.unwrap(np.arctan2(v[:, 0], -v[:, 1]))
        dh = (np.diff(np.r_[h[-1], h]) + np.pi) % (2 * np.pi) - np.pi
        c = np.abs(gaussian_filter1d(dh / 2.0, 3, mode='wrap'))
        if not (c > 1 / 46.0).any(): break
        w = np.clip(gaussian_filter1d((c > 1 / 46.0).astype(float), 14, mode='wrap') * 2.5, 0, 1)[:, None]
        q = q * (1 - w) + gaussian_filter1d(q, 7, axis=0, mode='wrap') * w

    for _pass in range(2):
        dd = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([q, q[0]]), axis=0).T))]
        L = dd[-1]
        N6 = max(100, round(L / 6.0))
        N = N6 * 3
        S = np.linspace(0, L, N, endpoint=False)
        q_ext = np.vstack([q, q[0]])
        q = np.stack([np.interp(S, dd, q_ext[:, 0]), np.interp(S, dd, q_ext[:, 1])], 1)
        if _pass == 0:
            for _ in range(120):
                v = np.gradient(q, axis=0); v[0] = (q[1] - q[-1]) * 0.5; v[-1] = (q[0] - q[-2]) * 0.5
                h = np.unwrap(np.arctan2(v[:, 0], -v[:, 1]))
                dh = (np.diff(np.r_[h[-1], h]) + np.pi) % (2 * np.pi) - np.pi
                c = np.abs(gaussian_filter1d(dh / (L / N), 3, mode='wrap'))
                if not (c > 1 / 46.0).any(): break
                w = np.clip(gaussian_filter1d((c > 1 / 46.0).astype(float), 16, mode='wrap') * 2.5, 0, 1)[:, None]
                q = q * (1 - w) + gaussian_filter1d(q, 8, axis=0, mode='wrap') * w
    q_uni = q

    frac_idx = np.clip(np.searchsorted(d_raw, S * (L_raw / L), side='right') - 1, 0, len(meta) - 1)
    is_kota = np.array([meta[i][0] not in ('motorway', 'motorway_link') for i in frac_idx], bool)
    is_br = np.array([meta[i][2] > 0 for i in frac_idx], bool)
    names = [meta[i][1] for i in frac_idx]
    is_ow = np.array([
        is_kota[k] and any(key in names[k].lower() for key in ONEWAY_KOTA_KEYS)
        for k in range(N)
    ], bool)
    is_neon = np.array([
        is_kota[k] and any(key in names[k].lower() for key in NEON_KOTA_KEYS)
        for k in range(N)
    ], bool)
    latlon = [(la0 - q_uni[i, 1] / KM, lo0 + q_uni[i, 0] / kx) for i in range(N)]

    v = np.gradient(q_uni, axis=0); v[0] = (q_uni[1] - q_uni[-1]) * 0.5; v[-1] = (q_uni[0] - q_uni[-2]) * 0.5
    h = np.unwrap(np.arctan2(v[:, 0], -v[:, 1])); dh = (np.diff(np.r_[h[-1], h]) + np.pi) % (2 * np.pi) - np.pi
    curv = np.abs(gaussian_filter1d(dh / (L / N), 3, mode='wrap'))
    R10 = q_uni[::5]; tree = cKDTree(R10); pairs = tree.query_pairs(48.0)
    bad = [(i * 10, j * 10) for i, j in pairs if min(abs(j - i), len(R10) - abs(j - i)) * 10 > 240]
    clusters = []
    for a, b in bad:
        if not any(abs(a - x) < 300 and abs(b - y) < 300 for x, y in clusters):
            clusters.append((a, b))

    return dict(
        id=map_id, la0=la0, lo0=lo0, kx=kx, q=q_uni, S=S, L=L, N=N, N6=N6,
        is_kota=is_kota, is_br=is_br, is_ow=is_ow, is_neon=is_neon, names=names, latlon=latlon,
        min_r=float(1.0 / max(curv.max(), 1e-6)),
        overlaps=clusters,
    )


def definisi_segmen():
    return {
        # 1. Sirkuit Tol Waru-Dupak + Pusat Kota (28,7 km): Tol Al-Akbar -> Dupak -> Tugu Pahlawan -> Hotel Majapahit -> TP -> Bambu Runcing -> Taman Bungkul -> Patung Sura Baya -> Flyover Wonokromo -> Ahmad Yani -> Tol Waru
        'waru_dupak': [
            ('Tol Waru -> Dupak',
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2485, 112.7110, {'motorway'}, (0, 1), 'Gempol'),
             'osm', {'motorway'}, None),
            ('Exit Dupak · Turun Tol',
             (-7.2485, 112.7110, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2462, 112.7215, {'primary', 'trunk'}, (1, 0), 'Dupak'),
             'ramp_exit', None, None),
            ('Dupak -> Tugu Pahlawan',
             (-7.2462, 112.7215, {'primary', 'trunk'}, (1, 0), 'Dupak'),
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tugu Pahlawan -> Jl. Tunjungan',
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             (-7.2595, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tunjungan (TP) -> Bambu Runcing',
             (-7.2595, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             (-7.2695, 112.7438, {'primary', 'trunk'}, (0, -1), 'Sudirman'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Bambu Runcing -> Taman Bungkul',
             (-7.2695, 112.7438, {'primary', 'trunk'}, (0, -1), 'Sudirman'),
             (-7.2950, 112.7385, {'primary', 'trunk'}, (0, -1), 'Darmo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('KBS · Flyover Wonokromo -> Ahmad Yani',
             (-7.2950, 112.7385, {'primary', 'trunk'}, (0, -1), 'Darmo'),
             (-7.3440, 112.7285, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Bundaran Waru · Naik Tol Waru',
             (-7.3440, 112.7285, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             'ramp_tol', None, None),
        ],

        # 2. Sirkuit Tol Layang Juanda + MERR + Jemursari (18,1 km): Tol Layang Waru-Juanda -> Tambak Sumur -> MERR Selatan -> Kalirungkut -> Jl. Jemursari -> Ahmad Yani -> Simpang Waru
        'waru_juanda': [
            ('Tol Layang Waru -> Tambak Sumur',
             (-7.3447, 112.7335, {'motorway'}, (1, 0), 'Juanda'),
             (-7.3560, 112.7820, {'motorway'}, (1, 0), 'Juanda'),
             'osm', {'motorway'}, None),
            ('Exit Tambak Sumur · MERR Selatan',
             (-7.3560, 112.7820, {'motorway'}, (1, 0), 'Juanda'),
             (-7.3380, 112.7848, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             'ramp_exit', None, None),
            ('MERR Selatan -> Kalirungkut',
             (-7.3380, 112.7848, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             (-7.3205, 112.7820, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Kalirungkut -> Jl. Jemursari',
             (-7.3205, 112.7820, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             (-7.3195, 112.7430, {'primary', 'secondary'}, (-1, 0), 'Jemursari'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Jemursari -> Jl. Ahmad Yani',
             (-7.3195, 112.7430, {'primary', 'secondary'}, (-1, 0), 'Jemursari'),
             (-7.3410, 112.7295, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Simpang Waru · Naik Tol Juanda',
             (-7.3410, 112.7295, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             (-7.3447, 112.7335, {'motorway'}, (1, 0), 'Juanda'),
             'ramp_tol', None, None),
        ],

        # 3. Sirkuit Tol Warugunung + Pakuwon + Tol Al-Akbar (23,0 km): Tol Warugunung WB -> Karangpilang -> Wiyung -> Pakuwon Mall -> HR Muhammad -> Ciputra World -> Tol Gunungsari SB -> Warugunung
        'warugunung_krian': [
            ('Tol Warugunung -> Karangpilang',
             (-7.3395, 112.7070, {'motorway'}, (-1, 0), 'Mojokerto'),
             (-7.3405, 112.6680, {'motorway'}, (-1, 0), 'Mojokerto'),
             'osm', {'motorway'}, None),
            ('Exit Karangpilang -> Jl. Raya Wiyung',
             (-7.3405, 112.6680, {'motorway'}, (-1, 0), 'Mojokerto'),
             (-7.3150, 112.6710, {'primary', 'secondary'}, (0, 1), None),
             'ramp_exit', None, None),
            ('Wiyung -> Pakuwon Mall',
             (-7.3150, 112.6710, {'primary', 'secondary'}, (0, 1), None),
             (-7.2895, 112.6768, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Jonosewojo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Pakuwon Mall -> Jl. HR Muhammad',
             (-7.2895, 112.6768, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Jonosewojo'),
             (-7.2855, 112.6960, {'primary', 'trunk'}, (1, 0), 'Muhammad'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('HR Muhammad -> Mayjen Sungkono (Ciputra)',
             (-7.2855, 112.6960, {'primary', 'trunk'}, (1, 0), 'Muhammad'),
             (-7.2888, 112.7160, {'primary', 'trunk'}, (1, 0), 'Sungkono'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Simpang Satelit · Naik Tol Gunungsari',
             (-7.2888, 112.7160, {'primary', 'trunk'}, (1, 0), 'Sungkono'),
             (-7.3090, 112.7100, {'motorway'}, (0, -1), 'Gempol'),
             'ramp_tol', None, None),
            ('Tol Gunungsari -> Masjid Al-Akbar -> Warugunung',
             (-7.3090, 112.7100, {'motorway'}, (0, -1), 'Gempol'),
             (-7.3395, 112.7070, {'motorway'}, (-1, 0), 'Mojokerto'),
             'osm', {'motorway', 'motorway_link'}, None),
        ],

        # 4. Keliling Surabaya (39,6 km): Tol Waru-Dupak -> Tugu Pahlawan -> Hotel Majapahit -> TP -> Monkasel -> Moestopo -> Kertajaya -> MERR -> Tol Waru-Juanda
        'keliling_surabaya': [
            ('Tol Waru -> Dupak',
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2485, 112.7110, {'motorway'}, (0, 1), 'Gempol'),
             'osm', {'motorway'}, None),
            ('Exit Dupak · Turun Tol',
             (-7.2485, 112.7110, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2462, 112.7215, {'primary', 'trunk'}, (1, 0), 'Dupak'),
             'ramp_exit', None, None),
            ('Dupak -> Tugu Pahlawan',
             (-7.2462, 112.7215, {'primary', 'trunk'}, (1, 0), 'Dupak'),
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tugu Pahlawan -> Jl. Tunjungan',
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             (-7.2595, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tunjungan -> Gubernur Suryo -> Monkasel',
             (-7.2595, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             (-7.2642, 112.7435, {'primary', 'trunk'}, (1, 0), 'Suryo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Gubernur Suryo -> Moestopo',
             (-7.2642, 112.7435, {'primary', 'trunk'}, (1, 0), 'Suryo'),
             (-7.2666, 112.7565, {'primary', 'trunk'}, (1, 0), 'Moestopo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Moestopo -> Kertajaya',
             (-7.2666, 112.7565, {'primary', 'trunk'}, (1, 0), 'Moestopo'),
             (-7.2782, 112.7620, {'primary', 'trunk'}, (1, 0), 'Kertajaya'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Kertajaya -> MERR Utara',
             (-7.2782, 112.7620, {'primary', 'trunk'}, (1, 0), 'Kertajaya'),
             (-7.2830, 112.7808, {'primary', 'trunk'}, (0, -1), 'Soekarno'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('MERR Utara -> MERR Selatan',
             (-7.2830, 112.7808, {'primary', 'trunk'}, (0, -1), 'Soekarno'),
             (-7.3400, 112.7845, {'primary', 'trunk'}, (0, -1), 'Soekarno'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('MERR Selatan -> Tol Juanda',
             (-7.3400, 112.7845, {'primary', 'trunk'}, (0, -1), 'Soekarno'),
             (-7.3505, 112.7600, {'motorway'}, (-1, 0), 'Juanda'),
             'osm', None, None),
            ('Tol Waru-Juanda (Barat)',
             (-7.3505, 112.7600, {'motorway'}, (-1, 0), 'Juanda'),
             (-7.3455, 112.7240, {'motorway'}, (-1, 0), 'Juanda'),
             'osm', {'motorway'}, None),
            ('Simpang Susun Waru',
             (-7.3455, 112.7240, {'motorway'}, (-1, 0), 'Juanda'),
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             'ramp_tol', None, None),
        ],

        # 5. TP - Bambu Runcing - Darmo - Flyover Wonokromo - Tol - Flyover Pasar Kembang - TP (25,0 km!)
        'tp_darmo_ayani': [
            ('Tunjungan Plaza (TP) -> Bambu Runcing',
             (-7.2640, 112.7412, {'primary', 'trunk'}, (0, 1), 'Basuki'),
             (-7.2695, 112.7438, {'primary', 'trunk'}, (0, -1), 'Sudirman'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Bambu Runcing -> Taman Bungkul (Raya Darmo)',
             (-7.2695, 112.7438, {'primary', 'trunk'}, (0, -1), 'Sudirman'),
             (-7.2950, 112.7385, {'primary', 'trunk'}, (0, -1), 'Darmo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('KBS · Flyover Wonokromo -> Ahmad Yani',
             (-7.2950, 112.7385, {'primary', 'trunk'}, (0, -1), 'Darmo'),
             (-7.3440, 112.7285, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Bundaran Waru · Naik Tol Waru',
             (-7.3440, 112.7285, {'primary', 'trunk'}, (0, -1), 'Ahmad Yani'),
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             'ramp_tol', None, None),
            ('Tol Waru -> Satelit (Al-Akbar)',
             (-7.3405, 112.7131, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2870, 112.7070, {'motorway'}, (0, 1), 'Gempol'),
             'osm', {'motorway'}, None),
            ('Exit Satelit -> Flyover Pasar Kembang',
             (-7.2870, 112.7070, {'motorway'}, (0, 1), 'Gempol'),
             (-7.2750, 112.7275, {'trunk', 'primary'}, (0, 1), 'Fly Over Pasar Kembang'),
             'ramp_exit', None, None),
            ('Flyover Pasar Kembang -> Jl. Arjuno -> TP',
             (-7.2750, 112.7275, {'trunk', 'primary'}, (0, 1), 'Fly Over Pasar Kembang'),
             (-7.2640, 112.7412, {'primary', 'trunk'}, (0, 1), 'Basuki'),
             'osm', None, {'motorway', 'motorway_link'}),
        ],

        # 6. Surabaya Barat: TP -> Bambu Runcing -> Darmo -> Ciputra World -> HR Muhammad -> Pakuwon Mall -> Lontar -> Tandes -> Banyu Urip -> TP (27,1 km)
        'surabaya_barat': [
            ('Tunjungan Plaza (TP) -> Bambu Runcing',
             (-7.2640, 112.7412, {'primary', 'trunk'}, (0, 1), 'Basuki'),
             (-7.2740, 112.7405, {'primary', 'trunk'}, (0, -1), 'Urip'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Darmo -> Diponegoro -> Mayjen Sungkono',
             (-7.2740, 112.7405, {'primary', 'trunk'}, (0, -1), 'Urip'),
             (-7.2885, 112.7180, {'primary', 'trunk'}, (-1, 0), 'Sungkono'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Mayjen Sungkono (Ciputra World) -> HR Muhammad',
             (-7.2885, 112.7180, {'primary', 'trunk'}, (-1, 0), 'Sungkono'),
             (-7.2855, 112.6950, {'primary', 'trunk'}, (-1, 0), 'Muhammad'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('HR Muhammad -> Pakuwon Mall',
             (-7.2855, 112.6950, {'primary', 'trunk'}, (-1, 0), 'Muhammad'),
             (-7.2885, 112.6775, {'primary', 'secondary', 'tertiary'}, (0, -1), 'Jonosewojo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Boulevard Pakuwon Mall -> Jl. Raya Lontar',
             (-7.2885, 112.6775, {'primary', 'secondary', 'tertiary'}, (0, -1), 'Jonosewojo'),
             (-7.2795, 112.6685, {'primary', 'secondary', 'tertiary'}, (-1, 0.5), 'Lontar'),
             'ramp_kota', None, None),
            ('Jl. Raya Lontar -> Wonorejo',
             (-7.2795, 112.6685, {'primary', 'secondary', 'tertiary'}, (-1, 0.5), 'Lontar'),
             (-7.2665, 112.6700, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Wonorejo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Simpang Manukan -> Manukan Wetan',
             (-7.2665, 112.6700, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Wonorejo'),
             (-7.2602, 112.6788, {'primary', 'secondary', 'tertiary'}, (1, 0), 'Manukan Wetan'),
             'ramp_kota', None, None),
            ('Manukan -> Raya Tandes -> Tanjungsari',
             (-7.2602, 112.6788, {'primary', 'secondary', 'tertiary'}, (1, 0), 'Manukan Wetan'),
             (-7.2575, 112.7010, {'primary', 'secondary', 'trunk'}, (1, 0), None),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tanjungsari -> Banyu Urip -> Kedungdoro',
             (-7.2575, 112.7010, {'primary', 'secondary', 'trunk'}, (1, 0), None),
             (-7.2675, 112.7250, {'primary', 'secondary', 'trunk'}, (1, 0), None),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Kedungdoro -> Tunjungan Plaza (TP)',
             (-7.2675, 112.7250, {'primary', 'secondary', 'trunk'}, (1, 0), None),
             (-7.2640, 112.7412, {'primary', 'trunk'}, (0, 1), 'Basuki'),
             'osm', None, {'motorway', 'motorway_link'}),
        ],

        # 7. Suramadu & Pantai Kenjeran: TP -> Monkasel -> Kertajaya -> MERR Utara -> Jembatan Suroboyo -> Tugu Suro Boyo Kenjeran -> Suramadu -> Kota Tua -> Tugu Pahlawan -> Hotel Majapahit -> TP (29,1 km)
        'suramadu_kenjeran': [
            ('Tunjungan Plaza (TP) -> Gubernur Suryo -> Monkasel',
             (-7.2610, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             (-7.2666, 112.7565, {'primary', 'trunk'}, (1, 0), 'Moestopo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Moestopo -> Kertajaya -> MERR',
             (-7.2666, 112.7565, {'primary', 'trunk'}, (1, 0), 'Moestopo'),
             (-7.2750, 112.7810, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('MERR Utara · Galaxy Mall -> Kenjeran',
             (-7.2750, 112.7810, {'primary', 'trunk'}, (0, 1), 'Soekarno'),
             (-7.2485, 112.7910, {'primary', 'secondary', 'trunk'}, (1, 0), 'Kenjeran'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Kenjeran -> Jembatan Suroboyo · Tugu Suro Boyo',
             (-7.2485, 112.7910, {'primary', 'secondary', 'trunk'}, (1, 0), 'Kenjeran'),
             (-7.2375, 112.7965, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Suroboyo'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Pantai Kenjeran -> Cumpat -> Nambangan',
             (-7.2375, 112.7965, {'primary', 'secondary', 'tertiary'}, (0, 1), 'Suroboyo'),
             (-7.2223, 112.7820, {'primary', 'secondary', 'tertiary'}, (-1, 0), 'Nambangan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Akses Jembatan Suramadu',
             (-7.2223, 112.7820, {'primary', 'secondary', 'tertiary'}, (-1, 0), 'Nambangan'),
             (-7.2165, 112.7783, {'trunk', 'primary', 'secondary'}, (0, 1), 'Kedung Cowek'),
             'ramp_kota', None, None),
            ('Jl. Kedung Cowek · Jembatan Suramadu',
             (-7.2165, 112.7783, {'trunk', 'primary', 'secondary'}, (0, 1), 'Kedung Cowek'),
             (-7.2110, 112.7785, {'trunk', 'primary', 'secondary'}, (0, 1), 'Kedung Cowek'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Pangkal Suramadu -> Tambak Wedi',
             (-7.2110, 112.7785, {'trunk', 'primary', 'secondary'}, (0, 1), 'Kedung Cowek'),
             (-7.2070, 112.7720, {'primary', 'secondary', 'tertiary'}, (-1, 0), 'Tambak Wedi Lama'),
             'ramp_kota', None, None),
            ('Bulak Banteng -> Wonokusumo -> Kapasan',
             (-7.2070, 112.7720, {'primary', 'secondary', 'tertiary'}, (-1, 0), 'Tambak Wedi Lama'),
             (-7.2415, 112.7510, {'primary', 'secondary', 'trunk'}, (-1, 0), 'Kapasan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Kapasan -> Kembang Jepun -> Tugu Pahlawan',
             (-7.2415, 112.7510, {'primary', 'secondary', 'trunk'}, (-1, 0), 'Kapasan'),
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             'osm', None, {'motorway', 'motorway_link'}),
            ('Tugu Pahlawan -> Jl. Tunjungan -> TP',
             (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
             (-7.2610, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
             'osm', None, {'motorway', 'motorway_link'}),
        ],
    }

def buat_rute(map_id):
    return _bangun_loop_dari_segmen(map_id, definisi_segmen()[map_id])

def cari_s_gps(rute, lat, lon):
    ll = rute['latlon']
    bi = min(range(len(ll)), key=lambda i: D(ll[i], (lat, lon)))
    return float(rute['S'][bi]), D(ll[bi], (lat, lon))

def hitung_semua_koneksi(rutes):
    """Menghitung portal koneksi antar-map berbasis persimpangan Surabaya nyata (SEMUA 7 sirkuit tersambung!)."""
    NAMA = {
        'waru_dupak':        'Tol Waru–Dupak · Pusat Kota',
        'waru_juanda':       'Tol Layang Juanda · MERR',
        'warugunung_krian':  'Tol Warugunung · Pakuwon',
        'keliling_surabaya': 'Keliling Surabaya (Tol + Kota)',
        'tp_darmo_ayani':    'TP · Bambu Runcing · Flyover',
        'surabaya_barat':    'Surabaya Barat · Pakuwon',
        'suramadu_kenjeran': 'Suramadu · Kenjeran · MERR',
    }
    HUB = {
        'tp':         ('Tunjungan Plaza (TP)',          (-7.2624, 112.7406)),
        'tugu':       ('Tugu Pahlawan',                 (-7.2490, 112.7378)),
        'darmo':      ('Simpang Darmo · Diponegoro',    (-7.2830, 112.7385)),
        'merr':       ('Simpang MERR · Kertajaya',      (-7.2785, 112.7808)),
        'merr_sel':   ('MERR Selatan · Kalirungkut',    (-7.3260, 112.7830)),
        'satelit':    ('Simpang Satelit · Sungkono',    (-7.2882, 112.7082)),
        'banyuurip':  ('Simpang Pasar Kembang · Arjuno',(-7.2740, 112.7275)),
        'waru':       ('Simpang Susun Waru',            (-7.3405, 112.7131)),
        'gunungsari': ('Simpang Gunungsari · Al-Akbar', (-7.3160, 112.7105)),
        'pakuwon':    ('Boulevard Pakuwon Mall',        (-7.2892, 112.6768)),
        'ayani':      ('Jl. Ahmad Yani · Jemursari',    (-7.3230, 112.7310)),
    }
    def s_di(mid, hub_id):
        s, _ = cari_s_gps(rutes[mid], *HUB[hub_id][1])
        return round(s, 1)

    def entri(src_id, hub_id, ke_id, ke_hub_id=None, label_override=None):
        s_src = s_di(src_id, hub_id)
        s_dst = s_di(ke_id, ke_hub_id or hub_id)
        if s_src < 240:
            s_src = 260.0
        return dict(s=round(float(s_src), 1), hub=label_override or HUB[hub_id][0], ke=ke_id, nama=NAMA[ke_id], keS=round(float(s_dst), 1))

    K = {
        'waru_dupak': [
            entri('waru_dupak', 'gunungsari', 'warugunung_krian', 'gunungsari', 'Simpang Gunungsari · Tol Warugunung'),
            entri('waru_dupak', 'satelit', 'surabaya_barat', 'satelit', 'Exit Satelit · Pakuwon Mall'),
            entri('waru_dupak', 'tugu', 'suramadu_kenjeran', 'tugu', 'Tugu Pahlawan · Menuju Suramadu'),
            entri('waru_dupak', 'tp', 'keliling_surabaya', 'tp', 'Tunjungan Plaza (TP) · Keliling SBY'),
            entri('waru_dupak', 'darmo', 'tp_darmo_ayani', 'darmo', 'Simpang Darmo · Flyover Pasar Kembang'),
            entri('waru_dupak', 'ayani', 'waru_juanda', 'ayani', 'Ahmad Yani · Tol Layang Juanda'),
        ],
        'waru_juanda': [
            entri('waru_juanda', 'waru', 'waru_dupak', 'waru', 'Simpang Waru · Tol Waru-Dupak'),
            entri('waru_juanda', 'merr_sel', 'keliling_surabaya', 'merr_sel', 'MERR Selatan · Keliling Surabaya'),
            entri('waru_juanda', 'ayani', 'tp_darmo_ayani', 'ayani', 'Jl. Ahmad Yani · TP & Bambu Runcing'),
        ],
        'warugunung_krian': [
            entri('warugunung_krian', 'pakuwon', 'surabaya_barat', 'pakuwon', 'Pakuwon Mall · Surabaya Barat & TP'),
            entri('warugunung_krian', 'satelit', 'waru_dupak', 'satelit', 'Simpang Satelit · Tol Dupak & Kota'),
            entri('warugunung_krian', 'waru', 'waru_juanda', 'waru', 'Simpang Waru · Tol Layang Juanda'),
        ],
        'keliling_surabaya': [
            entri('keliling_surabaya', 'gunungsari', 'warugunung_krian', 'gunungsari', 'Simpang Gunungsari · Tol Warugunung'),
            entri('keliling_surabaya', 'satelit', 'surabaya_barat', 'satelit', 'Simpang Satelit · Surabaya Barat'),
            entri('keliling_surabaya', 'tugu', 'suramadu_kenjeran', 'tugu', 'Tugu Pahlawan · Suramadu'),
            entri('keliling_surabaya', 'tp', 'tp_darmo_ayani', 'tp', 'Tunjungan Plaza (TP) · Bambu Runcing'),
            entri('keliling_surabaya', 'merr', 'suramadu_kenjeran', 'merr', 'Simpang MERR · Pantai Kenjeran'),
            entri('keliling_surabaya', 'merr_sel', 'waru_juanda', 'merr_sel', 'MERR Selatan · Tol Layang Juanda'),
        ],
        'tp_darmo_ayani': [
            entri('tp_darmo_ayani', 'tp', 'keliling_surabaya', 'tp', 'Tunjungan Plaza (TP) · Keliling SBY'),
            entri('tp_darmo_ayani', 'darmo', 'surabaya_barat', 'darmo', 'Simpang Darmo · Pakuwon Mall'),
            entri('tp_darmo_ayani', 'ayani', 'waru_juanda', 'ayani', 'Jl. Ahmad Yani · Tol Juanda'),
            entri('tp_darmo_ayani', 'satelit', 'waru_dupak', 'satelit', 'Tol Satelit · Tol Waru-Dupak'),
            entri('tp_darmo_ayani', 'banyuurip', 'surabaya_barat', 'banyuurip', 'Flyover Pasar Kembang · SBY Barat'),
        ],
        'surabaya_barat': [
            entri('surabaya_barat', 'tp', 'suramadu_kenjeran', 'tp', 'Tunjungan Plaza (TP) · Suramadu'),
            entri('surabaya_barat', 'darmo', 'tp_darmo_ayani', 'darmo', 'Simpang Darmo · Flyover Wonokromo'),
            entri('surabaya_barat', 'pakuwon', 'warugunung_krian', 'pakuwon', 'Pakuwon Mall · Tol Warugunung'),
            entri('surabaya_barat', 'satelit', 'keliling_surabaya', 'satelit', 'Simpang Satelit · Tol Waru-Dupak'),
        ],
        'suramadu_kenjeran': [
            entri('suramadu_kenjeran', 'tp', 'surabaya_barat', 'tp', 'Tunjungan Plaza (TP) · SBY Barat'),
            entri('suramadu_kenjeran', 'merr', 'keliling_surabaya', 'merr', 'Simpang MERR · MERR Selatan & Tol'),
            entri('suramadu_kenjeran', 'tugu', 'waru_dupak', 'tugu', 'Tugu Pahlawan · Bambu Runcing & Tol'),
        ],
    }
    for mid in K:
        K[mid].sort(key=lambda x: x['s'])
    return K

if __name__ == '__main__':
    rutes = {mid: buat_rute(mid) for mid in SEMUA_MAP}
    for mid, r in rutes.items():
        kota_fo = int((r['is_br'] & r['is_kota']).sum() * 2)
        print(f"{mid:18s} | L={r['L']/1000:5.2f} km | kota={r['is_kota'].mean()*100:5.1f}% | kotaFO={kota_fo:4d}m | minR={r['min_r']:4.1f}m | ov={len(r['overlaps'])}")
    K = hitung_semua_koneksi(rutes)
    print(f"Total koneksi terverifikasi pada {len(K)} sirkuit tertutup:", {k: len(v) for k, v in K.items()})
