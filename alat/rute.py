# Tiga ruas tol Surabaya dari OpenStreetMap: rangkaian way searah, dipotong di titik awal dan akhir
import json, math, collections
KM = 111194.9
RUTE = {
  'waru_dupak': dict(kunci=['Gempol'], awal=(-7.3405, 112.7131), akhir=(-7.2445, 112.7098), arah='utara'),
  'waru_juanda': dict(kunci=['Juanda'], awal=(-7.3447, 112.7335), akhir=(-7.3690, 112.8012), arah='timur', batas=10640),
  'warugunung_krian': dict(kunci=['Mojokerto'], awal=(-7.3398, 112.6805), akhir=(-7.3640, 112.5700), arah='barat'),
}
def data(): return [e for e in json.load(open('mentah/tol.json', encoding='utf-8'))['elements']]
def K(p): return (p['lat'], p['lon'])
def D(a, b): return math.hypot((a[0] - b[0]) * KM, (a[1] - b[1]) * KM * math.cos(math.radians(7.3)))
def jalur(id):
    r = RUTE[id]; W = [e for e in data() if e['tags']['highway'] == 'motorway' and e['tags'].get('oneway') == 'yes' and any(k in e['tags'].get('name', '') for k in r['kunci'])]
    aw = collections.defaultdict(list)
    for e in W: aw[K(e['geometry'][0])].append(e)
    akhir = {K(e['geometry'][-1]) for e in W}; terbaik = None
    for e in W:
        if K(e['geometry'][0]) in akhir: continue
        P, F, q, s = [], [], e, set()
        while q and q['id'] not in s:
            s.add(q['id']); g = [K(p) for p in q['geometry']]; t = q['tags']; f = (int(t.get('layer', 1 if 'bridge' in t else 0)) if 'bridge' in t else 0)
            P += g if not P else g[1:]; F += [f] * (len(g) if not F else len(g) - 1); n = [x for x in aw.get(g[-1], []) if x['id'] not in s]; q = n[0] if n else None
        ia = min(range(len(P)), key=lambda i: D(P[i], r['awal'])); ib = min(range(len(P)), key=lambda i: D(P[i], r['akhir']))
        if ia < ib:
            n = D(P[ia], r['awal']) + D(P[ib], r['akhir'])
            if terbaik is None or n < terbaik[0]: terbaik = (n, P, F, ia, ib)
    n, P, F, ia, ib = terbaik; return P, F, ia, ib, n
if __name__ == '__main__':
    for id in RUTE:
        P, F, ia, ib, n = jalur(id); l = sum(D(a, b) for a, b in zip(P[ia:ib], P[ia + 1:ib + 1])); lj = sum(D(a, b) for a, b, f in zip(P[ia:ib], P[ia + 1:ib + 1], F[ia + 1:]) if f)
        print(id, 'galat', round(n), 'm  panjang', round(l), 'jembatan', round(lj), 'sisa sebelum', round(sum(D(a, b) for a, b in zip(P[:ia], P[1:ia + 1]))), 'sesudah', round(sum(D(a, b) for a, b in zip(P[ib:], P[ib + 1:]))))
