import os
from peta_rute_surabaya import buat_rute
from ambil_osm import ambil

r4 = buat_rute('suramadu_kenjeran')
ll, S = r4['latlon'], r4['S']
idx = [i for i in range(len(S)) if 6200 <= S[i] <= 26800]
Q = [ll[i] for i in idx[::55]]
q6 = Q[len(Q) * 6 // 7 :]
mid = len(q6) // 2
for tag, sub in [('utara_b6a', q6[:mid+1]), ('utara_b6b', q6[mid:])]:
    fn = f'mentah/{tag}.json'
    if os.path.exists(fn): continue
    ln = ','.join(f'{a:.5f},{b:.5f}' for a, b in sub)
    ambil(f'[out:json][timeout:90];way["building"](around:105,{ln});out tags geom;', fn)
print('utara_b6a & utara_b6b DONE!')
