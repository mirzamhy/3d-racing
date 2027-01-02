"""Ganti cat lama di GLB gim dengan panel baru."""
import os,sys,numpy as np; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from haluskan_normal import baca,tulis,pandang as _p
pandang=lambda j,B,a:_p(j,B,a).copy()
from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import connected_components
GESER=[.003,1.31]                                                            # (dz, ds) sumbu sumber ke sumbu gim; diganti per mobil
ke=lambda P: np.c_[P[:,0],P[:,2]-GESER[0],P[:,1]-GESER[1]]; kn=lambda N: N[:,[0,2,1]]
def cermin(X,N,T): return np.vstack([X,X*[-1,1,1]]),np.vstack([N,N*[-1,1,1]]),np.vstack([T,T[:,::-1]+len(X)])
class Mobil:
    def __init__(s,f): s.j,s.B=baca(f); s.no={o['name']:o for o in s.j['nodes']}; s.mt={m['name']:i for i,m in enumerate(s.j['materials'])}; s.nm=[m['name'] for m in s.j['materials']]
    def prim(s,simpul): return s.j['meshes'][s.no[simpul]['mesh']]['primitives']
    def ambil(s,q): return pandang(s.j,s.B,q['attributes']['POSITION']),pandang(s.j,s.B,q['attributes']['NORMAL']),pandang(s.j,s.B,q['indices']).reshape(-1,3)
    def _tulis(s,a,ct,ty,mm=False,sasaran=34962):
        while len(s.B)%4: s.B.append(0)
        s.j['bufferViews'].append(dict(buffer=0,byteOffset=len(s.B),byteLength=a.nbytes,target=sasaran)); s.B.extend(a.tobytes()); d=dict(bufferView=len(s.j['bufferViews'])-1,componentType=ct,count=len(a),type=ty)
        if mm: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors'])-1
    def tambah(s,simpul,bahan,X,N,T):
        if bahan not in s.mt: raise KeyError(bahan)
        s.prim(simpul).append(dict(attributes=dict(POSITION=s._tulis(X.astype('<f4'),5126,'VEC3',True),NORMAL=s._tulis(N.astype('<f4'),5126,'VEC3'),TEXCOORD_0=s._tulis(np.zeros((len(X),2),'<f4'),5126,'VEC2')),indices=s._tulis(T.astype('<u4').ravel(),5125,'SCALAR',sasaran=34963),material=s.mt[bahan]))
    def buang(s,simpul,bahan,syarat=None):
        """Buang bagian tersambung berbahan itu; syarat(min,max,jumlah)->bool, kosong = semua."""
        sisa=[]; n=0
        for q in s.prim(simpul):
            if s.nm[q['material']]!=bahan: sisa.append(q); continue
            if syarat is None: n+=s.j['accessors'][q['indices']]['count']//3; continue
            X,N,T=s.ambil(q); U,i=np.unique(np.round(X,4),axis=0,return_inverse=True); F=i.ravel()[T]; g=csr_matrix((np.ones(3*len(F)),(F.ravel(),np.roll(F,1,1).ravel())),(len(U),)*2); c,l=connected_components(g,False); lf=l[F[:,0]]; b=np.zeros(c,bool)
            for k in range(c): P=U[l==k]; b[k]=syarat(P.min(0),P.max(0),int((lf==k).sum()))
            m=~b[lf]; n+=int((~m).sum())
            if m.all(): sisa.append(q); continue
            if m.any(): u,k=np.unique(T[m],return_inverse=True); q=dict(q,indices=s._tulis(k.astype('<u4').ravel(),5125,'SCALAR',sasaran=34963),attributes={a:s._tulis(pandang(s.j,s.B,v)[u].copy(),5126,dict(POSITION='VEC3',NORMAL='VEC3',TEXCOORD_0='VEC2')[a],a=='POSITION') for a,v in q['attributes'].items()}); sisa.append(q)
        s.j['meshes'][s.no[simpul]['mesh']]['primitives'][:]=sisa; return n
    def ganti(s,simpul,bahan,baru,syarat):
        """Ubah bahan bagian tersambung yang memenuhi syarat."""
        for q in list(s.prim(simpul)):
            if s.nm[q['material']]!=bahan: continue
            X,N,T=s.ambil(q); k=syarat(X); t=k[T].all(1)
            if t.any():
                for m,b in ((t,baru),(~t,bahan)):
                    if m.any(): u,i=np.unique(T[m],return_inverse=True); s.tambah(simpul,b,X[u],N[u],i.reshape(-1,3))
                s.prim(simpul).remove(q)
    def simpan(s,f):
        """Gabung primitif sebahan, buang data yatim."""
        j=s.j; V=[]; A=[]; B=bytearray(); peta={}
        def pindah(i):
            if i in peta: return peta[i]
            a=dict(j['accessors'][i]); v=dict(j['bufferViews'][a['bufferView']]); d=bytes(s.B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
            while len(B)%4: B.append(0)
            v['byteOffset']=len(B); B.extend(d); V.append(v); a['bufferView']=len(V)-1; A.append(a); peta[i]=len(A)-1; return peta[i]
        for m in j['meshes']:
            for q in m['primitives']: q['attributes']={k:pindah(v) for k,v in q['attributes'].items()}; q['indices']=pindah(q['indices'])
        for im in j.get('images',[]):
            if 'bufferView' in im:
                v=dict(j['bufferViews'][im['bufferView']]); d=bytes(s.B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
                while len(B)%4: B.append(0)
                v['byteOffset']=len(B); B.extend(d); V.append(v); im['bufferView']=len(V)-1
        j['accessors'],j['bufferViews']=A,V; j['buffers']=[dict(byteLength=len(B))]; tulis(f,j,B)
    def segitiga(s): return sum(s.j['accessors'][q['indices']]['count']//3 for m in s.j['meshes'] for q in m['primitives'])
