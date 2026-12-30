# Garis tengah tertutup Keliling Surabaya (39,8 km): Tol Waru-Dupak -> Turun Tol Dupak ->
# Jl. Pahlawan -> Jl. Tunjungan -> Jl. Gubernur Suryo -> Jl. Moestopo -> Jl. Kertajaya ->
# MERR (Jl. Dr. Ir. H. Soekarno) -> Naik Tol Tambak Sumur -> Tol Waru-Juanda -> Simpang Susun Waru
import json, math, heapq, collections
import numpy as np
from scipy.ndimage import gaussian_filter1d

KM = 111194.9

def D(a, b):
    return math.hypot((a[0] - b[0]) * KM, (a[1] - b[1]) * KM * math.cos(math.radians(7.3)))

def pendek_nama(nama, hw):
    if not nama:
        return 'TOL SURABAYA' if hw in ('motorway', 'motorway_link') else 'JALAN KOTA'
    n = nama.replace('Jalan Doktor Insinyur Haji Soekarno', 'MERR · Jl. Ir. Soekarno')
    n = n.replace('Jalan Profesor Doktor Moestopo', 'Jl. Prof. Dr. Moestopo')
    n = n.replace('Jalan Jenderal Basuki Rachmat', 'Jl. Basuki Rahmat')
    n = n.replace('Jalan Tol Surabaya–Gempol', 'Tol Surabaya – Gempol')
    n = n.replace('Jalan Tol Waru–Juanda', 'Tol Waru – Juanda')
    n = n.replace('Jalan ', 'Jl. ')
    return n

def buat_jalur_lingkar():
    d = json.load(open('mentah/surabaya_arteri.json', encoding='utf-8'))
    PENALTY = {'motorway': 1.0, 'motorway_link': 1.02, 'trunk': 1.05, 'trunk_link': 1.1, 'primary': 1.12, 'primary_link': 1.18, 'secondary': 1.45}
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

    all_nodes = list(coords.keys())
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
                    if (dx * dir_vec[0] + dy * dir_vec[1]) / l < 0.35: continue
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

    segments = [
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
        ('Tugu Pahlawan -> Tunjungan',
         (-7.2490, 112.7378, {'primary', 'trunk'}, (0, -1), 'Pahlawan'),
         (-7.2595, 112.7392, {'primary', 'secondary'}, (0, -1), 'Tunjungan'),
         'osm', None, {'motorway', 'motorway_link'}),
        ('Tunjungan -> Gubernur Suryo',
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
    ]

    def snap(sp): return nearest(*sp) or nearest(sp[0], sp[1], sp[2], sp[3], None)

    pts, meta = [], []
    for lbl, a_sp, b_sp, mode, alw, frb in segments:
        na, nb = snap(a_sp), snap(b_sp)
        if mode == 'osm':
            path = shortest(na, nb, alw, frb)
            assert path, f'NO PATH: {lbl}'
            for u, v, (raw_d, hw, nm, br) in path:
                if not pts:
                    pts.append(u); meta.append((hw, pendek_nama(nm, hw), br))
                pts.append(v); meta.append((hw, pendek_nama(nm, hw), br))
        else:
            p0 = np.array(na); p1 = np.array(nb)
            prev_p = np.array(pts[-2]) if len(pts) >= 2 else p0
            t0 = p0 - prev_p; t0 /= (np.hypot(*t0) + 1e-12)
            t1 = np.array([b_sp[3][1], b_sp[3][0]], float); t1 /= np.hypot(*t1)
            chord = np.hypot(*(p1 - p0))
            for k in range(1, 25):
                u = k / 24.0
                h00 = 2*u**3 - 3*u**2 + 1; h10 = u**3 - 2*u**2 + u
                h01 = -2*u**3 + 3*u**2;     h11 = u**3 - u**2
                p = h00*p0 + h10*(chord*0.95)*t0 + h01*p1 + h11*(chord*0.95)*t1
                pts.append((float(p[0]), float(p[1])))
                # Ramp keluar Dupak bagian awal adalah tol turun, 25% akhir transisi kota
                hw = 'motorway_link' if (mode == 'ramp_tol' or u < 0.78) else 'primary'
                meta.append((hw, lbl, 1 if (mode == 'ramp_tol' or u < 0.45) else 0))

    # Drop duplicate last point equal to first for clean periodic resampling
    pts = pts[:-1]; meta = meta[:-1]
    la0 = sum(p[0] for p in pts) / len(pts); lo0 = sum(p[1] for p in pts) / len(pts)
    kx = KM * math.cos(math.radians(la0))
    Q = np.array([((lo - lo0) * kx, -(la - la0) * KM) for la, lo in pts])
    d_raw = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([Q, Q[0]]), axis=0).T))]
    L_raw = d_raw[-1]
    S_raw = np.arange(0, L_raw, 2.0)
    # Periodic interpolation
    Q_ext = np.vstack([Q, Q[0]])
    q = np.stack([np.interp(S_raw, d_raw, Q_ext[:, 0]), np.interp(S_raw, d_raw, Q_ext[:, 1])], 1)
    q = gaussian_filter1d(q, 8, axis=0, mode='wrap')
    for _ in range(90):
        v = np.gradient(q, axis=0); v[0] = (q[1] - q[-1]) * 0.5; v[-1] = (q[0] - q[-2]) * 0.5
        h = np.unwrap(np.arctan2(v[:, 0], -v[:, 1]))
        dh = (np.diff(np.r_[h[-1], h]) + np.pi) % (2 * np.pi) - np.pi
        c = np.abs(gaussian_filter1d(dh / 2.0, 3, mode='wrap'))
        if not (c > 1 / 46.0).any(): break
        w = np.clip(gaussian_filter1d((c > 1 / 46.0).astype(float), 14, mode='wrap') * 2.5, 0, 1)[:, None]
        q = q * (1 - w) + gaussian_filter1d(q, 7, axis=0, mode='wrap') * w

    # Uniform 2.0m arc-length resampling on smoothed closed loop
    dd = np.r_[0, np.cumsum(np.hypot(*np.diff(np.vstack([q, q[0]]), axis=0).T))]
    L = dd[-1]
    # Make N divisible by 3 so jalur[::3] closes seamlessly at exact 6m spacing!
    N6 = max(100, round(L / 6.0))
    N = N6 * 3
    S = np.linspace(0, L, N, endpoint=False)
    q_ext = np.vstack([q, q[0]])
    q_uni = np.stack([np.interp(S, dd, q_ext[:, 0]), np.interp(S, dd, q_ext[:, 1])], 1)

    # Map each 2m sample back to nearest raw segment metadata (hw, name, br)
    frac_idx = np.clip(np.searchsorted(d_raw, S * (L_raw / L), side='right') - 1, 0, len(meta) - 1)
    is_kota = np.array([meta[i][0] not in ('motorway', 'motorway_link') for i in frac_idx], bool)
    is_br = np.array([meta[i][2] > 0 for i in frac_idx], bool)
    names = [meta[i][1] for i in frac_idx]
    latlon = [(la0 - q_uni[i, 1] / KM, lo0 + q_uni[i, 0] / kx) for i in range(N)]
    return dict(la0=la0, lo0=lo0, kx=kx, q=q_uni, S=S, L=L, N=N, N6=N6, is_kota=is_kota, is_br=is_br, names=names, latlon=latlon)

if __name__ == '__main__':
    r = buat_jalur_lingkar()
    print(f"Lingkar Surabaya: L={r['L']/1000:.2f} km, N={r['N']}, kota={r['is_kota'].mean()*100:.1f}%")
