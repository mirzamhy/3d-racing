# Mengunduh data OSM tambahan hanya untuk 2 koridor baru hasil penyambungan loop:
#   1. selatan (Kalirungkut -> Jl. Jemursari untuk loop waru_juanda, ~6 km)
#   2. wiyung  (Exit Karangpilang -> Jl. Raya Wiyung -> Pakuwon untuk loop warugunung_krian, ~5.5 km)
import os
from concurrent.futures import ThreadPoolExecutor
from peta_rute_surabaya import buat_rute
from ambil_osm import ambil

def buat_tugas(tag, rute, s0, s1, n_b=2):
    ll, S = rute['latlon'], rute['S']
    idx = [i for i in range(len(S)) if s0 <= S[i] <= s1]
    Q = [ll[i] for i in idx[::55]]
    print(f'[{tag}] {len(Q)} titik koridor baru ({(s1-s0)/1000:.1f} km)')
    tugas = []
    for k in range(n_b):
        q = Q[len(Q) * k // n_b : len(Q) * (k + 1) // n_b + 1]
        if len(q) < 2: continue
        ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
        tugas.append((f'[out:json][timeout:90];way["building"](around:150,{ln});out tags geom;', f'mentah/{tag}_b{k}.json'))
    ln_j = ','.join(f'{a:.5f},{b:.5f}' for a, b in Q[::2])
    tugas.append((
        f'[out:json][timeout:90];('
        f'way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|motorway_link|trunk_link|primary_link|secondary_link)$"](around:190,{ln_j});'
        f'way["railway"="rail"](around:230,{ln_j});'
        f'way["waterway"](around:250,{ln_j});'
        f'way["natural"="water"](around:300,{ln_j});'
        f'node["highway"="traffic_signals"](around:60,{ln_j});'
        f');out tags geom;',
        f'mentah/{tag}_jalan0.json'
    ))
    tugas.append((
        f'[out:json][timeout:90];('
        f'way["landuse"](around:240,{ln_j});'
        f'way["leisure"](around:220,{ln_j});'
        f'way["natural"~"wood|scrub|grassland|wetland"](around:240,{ln_j});'
        f'node["amenity"~"fuel|place_of_worship"](around:200,{ln_j});'
        f'way["amenity"~"fuel|place_of_worship"](around:200,{ln_j});'
        f');out tags geom;',
        f'mentah/{tag}_lahan.json'
    ))
    return tugas

if __name__ == '__main__':
    r_j = buat_rute('waru_juanda')
    r_w = buat_rute('warugunung_krian')
    tugas = buat_tugas('selatan', r_j, 7000, 15200, n_b=2) + buat_tugas('wiyung', r_w, 4500, 11200, n_b=2)
    T = [t for t in tugas if not os.path.exists(t[1])]
    print(f'Total tugas baru: {len(T)} / {len(tugas)}')
    if T:
        with ThreadPoolExecutor(3) as ex:
            list(ex.map(lambda t: ambil(*t), T))
    print('SELESAI UNDUH KORIDOR SELATAN & WIYUNG!')
