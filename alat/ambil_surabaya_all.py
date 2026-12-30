# Mengunduh data OSM (bangunan, jalan melintang, lampu lalu lintas, sungai, lahan) untuk 3 map baru Surabaya:
#   1. tp_darmo_ayani   (segmen baru: Basuki Rahmat -> Raya Darmo -> Ahmad Yani -> Pasar Kembang/Kedungdoro)
#   2. surabaya_barat   (segmen baru: Diponegoro -> Mayjen Sungkono -> HR Muhammad -> Pakuwon -> Lontar -> Manukan -> Tandes -> Banyu Urip)
#   3. suramadu_kenjeran(segmen baru: MERR Utara -> Kenjeran -> Jembatan Suroboyo -> Pantai Kenjeran -> Suramadu -> Tambak Wedi -> Bulak Banteng -> Kapasan)
# Segmen tol Waru-Dupak, Waru-Juanda, dan pusat kota (Tugu Pahlawan -> Tunjungan -> Moestopo -> Kertajaya -> MERR) sudah ada di mentah/.
import os
from concurrent.futures import ThreadPoolExecutor
from peta_rute_surabaya import buat_rute
from ambil_osm import ambil

def kumpul_tugas(tag, rute, s_ranges, n_b=6):
    ll = rute['latlon']; S = rute['S']
    Q = []
    for a, b in s_ranges:
        idx = [i for i in range(len(S)) if a <= S[i] <= b]
        Q.extend([ll[i] for i in idx[::55]])  # ~110 m spacing
    print(f'[{tag}] {len(Q)} titik sampel koridor baru')
    tugas = []
    for k in range(n_b):
        q = Q[len(Q) * k // n_b : len(Q) * (k + 1) // n_b + 1]
        if len(q) < 2: continue
        ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
        rad_b = 140 if tag == 'utara' and k >= 6 else 165
        tugas.append((
            f'[out:json][timeout:90];way["building"](around:{rad_b},{ln});out tags geom;',
            f'mentah/{tag}_b{k}.json'
        ))
    for k in range(2):
        q = Q[len(Q) * k // 2 : len(Q) * (k + 1) // 2 + 1][::2]
        if len(q) < 2: continue
        ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
        tugas.append((
            f'[out:json][timeout:90];('
            f'way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|motorway_link|trunk_link|primary_link|secondary_link)$"](around:190,{ln});'
            f'way["railway"="rail"](around:240,{ln});'
            f'way["waterway"](around:260,{ln});'
            f'way["natural"="water"](around:300,{ln});'
            f'node["highway"="traffic_signals"](around:60,{ln});'
            f');out tags geom;',
            f'mentah/{tag}_jalan{k}.json'
        ))
    ln_all = ','.join(f'{a:.4f},{b:.4f}' for a, b in Q[::3])
    tugas.append((
        f'[out:json][timeout:90];('
        f'way["landuse"](around:240,{ln_all});'
        f'way["leisure"](around:220,{ln_all});'
        f'way["natural"~"wood|scrub|grassland|wetland"](around:240,{ln_all});'
        f'node["amenity"~"fuel|place_of_worship"](around:200,{ln_all});'
        f'way["amenity"~"fuel|place_of_worship"](around:200,{ln_all});'
        f');out tags geom;',
        f'mentah/{tag}_lahan.json'
    ))
    return tugas

if __name__ == '__main__':
    r2 = buat_rute('tp_darmo_ayani')
    r3 = buat_rute('surabaya_barat')
    r4 = buat_rute('suramadu_kenjeran')

    tugas = []
    # Map 2: Darmo - Ahmad Yani (0..11800 m) + Exit Banyu Urip - Kedungdoro - TP (21000..25900 m)
    tugas += kumpul_tugas('darmo', r2, [(0, 11800), (21000, r2['L'])], n_b=6)
    # Map 3: Diponegoro - Mayjen Sungkono - HR Muhammad - Pakuwon - Lontar - Manukan - Tandes - Banyu Urip (3000..24000 m)
    tugas += kumpul_tugas('barat', r3, [(3000, 24000)], n_b=7)
    # Map 4: MERR Utara - Kenjeran - Jembatan Suroboyo - Pantai Kenjeran - Suramadu - Tambak Wedi - Bulak Banteng - Kapasan (6200..26800 m)
    tugas += kumpul_tugas('utara', r4, [(6200, 26800)], n_b=7)

    T = [t for t in tugas if not os.path.exists(t[1])]
    print(f'Total tugas: {len(tugas)}, perlu unduh baru: {len(T)}')
    if T:
        with ThreadPoolExecutor(3) as ex:
            list(ex.map(lambda t: ambil(*t), T))
    print('SELESAI UNDUH DATA OSM SEMUA KORIDOR SURABAYA BARU!')
