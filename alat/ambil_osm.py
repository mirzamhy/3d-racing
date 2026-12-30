# Mengambil data OpenStreetMap lewat Overpass: python ambil_osm.py <nama keluaran> "<kueri>"
import sys, json, time, urllib.request, urllib.parse
S = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
def ambil(kueri, keluar):
    for k in range(6):
        u = S[k % len(S)]
        try:
            r = urllib.request.Request(u, data=urllib.parse.urlencode({'data': kueri}).encode(), headers={'User-Agent': 'osm-road-fetch/1.0'})
            d = urllib.request.urlopen(r, timeout=100).read(); j = json.loads(d)
            if j.get('remark'): print('catatan', j['remark'][:200])
            open(keluar, 'wb').write(d); print(keluar, len(d) // 1024, 'KB', len(j['elements']), 'unsur'); return j
        except Exception as e: print(u, repr(e)[:120]); time.sleep(4)
    sys.exit('gagal')
if __name__ == '__main__': ambil(sys.argv[2], sys.argv[1])
