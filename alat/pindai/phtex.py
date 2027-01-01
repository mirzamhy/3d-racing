import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor as T
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-browser'}),timeout=90).read()
def satu(a):
    i,res=a.split(':'); d=json.loads(g(f'https://api.polyhaven.com/files/{i}')); o=[]
    for k,n in (('Diffuse','d'),('nor_gl','n'),('arm','a')):
        if k in d and res in d[k]: open(f'pt/{i}_{n}.jpg','wb').write(g(d[k][res]['jpg']['url'])); o.append(n)
    return i,o,d.keys() if len(o)<3 else ''
os.makedirs('pt',exist_ok=True); inf=json.load(open('ph_tex.json',encoding='utf8'))
with T(10) as p:
    for r in p.map(satu,sys.argv[1:]): print(r[0],r[1],inf[r[0]].get('dimensions'),r[2])
