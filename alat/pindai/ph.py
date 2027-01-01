# unduh model Poly Haven: python ph.py <resolusi> id...
import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor as T
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-browser'}),timeout=90).read()
res=sys.argv[1]; J=[]
for m in sys.argv[2:]:
    d=json.loads(g(f'https://api.polyhaven.com/files/{m}')); r=res if res in d['gltf'] else '1k'; a=d['gltf'][r]['gltf']; J.append((a['url'],f'ph/{m}/{m}.gltf')); J+=[(v['url'],f'ph/{m}/{k}') for k,v in a['include'].items()]
def t(j):
    os.makedirs(os.path.dirname(j[1]),exist_ok=True)
    if not os.path.exists(j[1]): open(j[1],'wb').write(g(j[0]))
    return j[1],os.path.getsize(j[1])
with T(12) as p:
    for a,b in p.map(t,J): print(a,b//1000)
