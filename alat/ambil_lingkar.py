# Mengunduh data OSM (bangunan, jalan melintang, lampu lalu lintas, sungai, lahan) khusus segmen kota Keliling Surabaya
# Segmen tol Waru-Dupak & Waru-Juanda memanfaatkan berkas mentah yang sudah ada.
import os
from concurrent.futures import ThreadPoolExecutor
from lingkar_rute import buat_jalur_lingkar
from ambil_osm import ambil

r = buat_jalur_lingkar()
ll = r['latlon']
kota_idx = [i for i, k in enumerate(r['is_kota']) if k]
# Ambil setiap ~100m di segmen jalan kota (plus sedikit margin 300m sebelum & sesudah ramp)
lo = max(0, kota_idx[0] - 150)
hi = min(len(ll) - 1, kota_idx[-1] + 150)
Q = [ll[i] for i in range(lo, hi, 50)]
print(f'Segmen kota: {len(Q)} titik sampel ({(hi-lo)*2/1000:.1f} km)')

tugas = []
n_b = 8
for k in range(n_b):
    q = Q[len(Q) * k // n_b : len(Q) * (k + 1) // n_b + 1]
    ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
    tugas.append((f'[out:json][timeout:90];way["building"](around:170,{ln});out tags geom;', f'mentah/keliling_b{k}.json'))

# Jalan melintang, rel, sungai, danau di sekitar segmen kota
for k in range(2):
    q = Q[len(Q) * k // 2 : len(Q) * (k + 1) // 2 + 1][::2]
    ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
    tugas.append((
        f'[out:json][timeout:90];('
        f'way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|residential|motorway_link|trunk_link|primary_link|secondary_link)$"](around:240,{ln});'
        f'way["railway"="rail"](around:260,{ln});'
        f'way["waterway"](around:280,{ln});'
        f'way["natural"="water"](around:340,{ln});'
        f'node["highway"="traffic_signals"](around:60,{ln});'
        f');out tags geom;',
        f'mentah/keliling_jalan{k}.json'
    ))

ln_all = ','.join(f'{a:.4f},{b:.4f}' for a, b in Q[::2])
tugas.append((
    f'[out:json][timeout:90];('
    f'way["landuse"](around:320,{ln_all});'
    f'way["leisure"](around:280,{ln_all});'
    f'way["natural"~"wood|scrub|grassland|wetland"](around:300,{ln_all});'
    f'node["amenity"~"fuel|place_of_worship"](around:240,{ln_all});'
    f'way["amenity"~"fuel|place_of_worship"](around:240,{ln_all});'
    f');out tags geom;',
    'mentah/keliling_lahan.json'
))

T = [t for t in tugas if not os.path.exists(t[1])]
print(f'Perlu unduh {len(T)} berkas baru dari {len(tugas)} total')
with ThreadPoolExecutor(2) as ex:
    list(ex.map(lambda t: ambil(*t), T))
print('SELESAI UNDUH KORIDOR KELILING SURABAYA!')
