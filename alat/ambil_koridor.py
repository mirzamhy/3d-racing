# Isi koridor tiap rute: python ambil_koridor.py ; hasil di mentah/<rute>_<bagian>.json (yang sudah ada dilewati)
import os, sys
from concurrent.futures import ThreadPoolExecutor
from rute import *; from ambil_osm import ambil
def potong(id):
    P, F, ia, ib, n = jalur(id); Q = [P[ia]]; l = 0
    a = ia
    while a > 0 and l < 250: l += D(P[a], P[a - 1]); a -= 1
    b = ib; l = 0
    while b < len(P) - 1 and l < 900: l += D(P[b], P[b + 1]); b += 1
    Q = []; 
    for p, q in zip(P[a:b], P[a + 1:b + 1]):
        n = max(1, round(D(p, q) / 60)); Q += [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n)]
    Q.append(P[b]); return Q[::2]
tugas = []
for id in RUTE:
    Q = potong(id); print(id, len(Q)); n = 4
    for k in range(n):
        q = Q[len(Q) * k // n: len(Q) * (k + 1) // n + 1]; ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in q)
        tugas.append((f'[out:json][timeout:90];way["building"](around:210,{ln});out tags geom;', f'mentah/{id}_b{k}.json'))
    for k in range(6): # cincin luar sampai 450 m, bangunan kecil disaring saat disusun
        q = Q[len(Q) * k // 6: len(Q) * (k + 1) // 6 + 1][::3]; l2 = ','.join(f'{a:.4f},{b:.4f}' for a, b in q)
        tugas.append((f'[out:json][timeout:90];way["building"](around:450,{l2});out tags geom;', f'mentah/{id}_c{k}.json'))
    ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in Q[::2])
    tugas.append((f'[out:json][timeout:90];(way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|residential|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|living_street|motorway)$"](around:330,{ln});way["railway"="rail"](around:330,{ln});way["waterway"](around:330,{ln});way["natural"="water"](around:500,{ln});relation["natural"="water"](around:500,{ln}););out tags geom;', f'mentah/{id}_jalan.json'))
    tugas.append((f'[out:json][timeout:90];(way["landuse"](around:500,{ln});way["leisure"](around:400,{ln});way["natural"~"wood|scrub|grassland|wetland"](around:400,{ln});node["amenity"~"fuel|place_of_worship"](around:300,{ln});way["amenity"~"fuel|place_of_worship"](around:300,{ln}););out tags geom;', f'mentah/{id}_lahan.json'))
tugas.append(('[out:json][timeout:90];way["building"]["building:levels"~"^([89]|[1-9][0-9])$"](-7.40,112.55,-7.21,112.83);out tags geom;', 'mentah/tinggi.json'))
tugas.append(('[out:json][timeout:90];way["building"]["height"](-7.40,112.55,-7.21,112.83);out tags geom;', 'mentah/tinggi2.json'))
T = [t for t in tugas if not os.path.exists(t[1])]
with ThreadPoolExecutor(2) as e: list(e.map(lambda t: ambil(*t), T))
