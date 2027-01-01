import json,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor as T
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-browser'}),timeout=90).read()
def satu(i):
    d=json.loads(g(f'https://api.polyhaven.com/files/{i}'))['tonemapped']; b=g(d['url']); open(f'dalam/{i}.jpg','wb').write(b); return i,len(b)
with T(12) as p:
    for r in p.map(satu,sys.argv[1:]): print(*r)
