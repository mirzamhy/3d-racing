import numpy as np, json, struct
from collections import defaultdict
def normal_pecah(X,F,tajam):
    """Normal per sudut muka; muka disatukan di sekitar titik hanya lewat tepi yang tidak tajam. -> N (m,4,3)"""
    fn=np.cross(X[F[:,2]]-X[F[:,0]],X[F[:,3]]-X[F[:,1]]); c=defaultdict(list); e2=defaultdict(list)
    for f,q in enumerate(F):
        for i,v in enumerate(q): c[v].append((f,i)); a,b=q[i],q[(i+1)%4]; e2[(min(a,b),max(a,b))].append(f)
    N=np.zeros((len(F),4,3))
    for v,l in c.items():
        fs=[f for f,_ in l]; par={f:f for f in fs}
        def cari(a):
            while par[a]!=a: a=par[a]
            return a
        for f,i in l:
            for w in (F[f][(i+1)%4],F[f][i-1]):
                e=(min(v,w),max(v,w))
                if e in tajam: continue
                for g in e2[e]:
                    if g in par: par[cari(f)]=cari(g)
        s=defaultdict(lambda:np.zeros(3))
        for f,i in l: s[cari(f)]+=fn[f]
        for f,i in l: N[f,i]=s[cari(f)]
    return N/np.linalg.norm(N,axis=2)[:,:,None]
def ke_game(P): return np.c_[P[:,0],P[:,2]-.003,P[:,1]-1.31]
def tulis(path,bagian):
    """bagian: [(nama, material, X, N, tri)] sumbu game"""
    MAT={'Cat':([.45,.01,.02,1],.24,0),'Gelap':([.01,.01,.01,1],.9,0),'Hitam':([.02,.02,.02,1],.7,0),'Hitam_Kilap':([.01,.01,.01,1],.15,0),'Lensa':([.05,.05,.06,1],.05,0)}
    b=bytearray(); v=[];a=[];me=[];no=[];ma=[]
    def t(arr,ct,ty,mm=False):
        while len(b)%4: b.append(0)
        v.append(dict(buffer=0,byteOffset=len(b),byteLength=arr.nbytes)); b.extend(arr.tobytes()); d=dict(bufferView=len(v)-1,componentType=ct,count=len(arr) if arr.ndim>1 else arr.size,type=ty)
        if mm: d['min']=arr.min(0).tolist(); d['max']=arr.max(0).tolist()
        a.append(d); return len(a)-1
    for n,m,X,N,T in bagian:
        if m not in ma: ma.append(m)
        me.append(dict(primitives=[dict(attributes=dict(POSITION=t(X.astype('<f4'),5126,'VEC3',True),NORMAL=t(N.astype('<f4'),5126,'VEC3')),indices=t(T.astype('<u4').ravel(),5125,'SCALAR'),material=ma.index(m))])); no.append(dict(name=n,mesh=len(me)-1))
    while len(b)%4: b.append(0)
    j=json.dumps(dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(no))))],nodes=no,meshes=me,materials=[dict(name=m,pbrMetallicRoughness=dict(baseColorFactor=MAT.get(m,([.3,.3,.3,1],.5,0))[0],roughnessFactor=MAT.get(m,([.3,.3,.3,1],.5,0))[1],metallicFactor=0)) for m in ma],accessors=a,bufferViews=v,buffers=[dict(byteLength=len(b))])).encode(); j+=b' '*(-len(j)%4)
    open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b))
def segi(X,F,N):
    """quad dengan normal per sudut -> X,N,tri terlas"""
    A=np.c_[X[F].reshape(-1,3),N.reshape(-1,3)]; U,i=np.unique(np.round(A,5),axis=0,return_inverse=True); i=i.reshape(-1,4); return U[:,:3],U[:,3:],np.vstack([i[:,[0,1,2]],i[:,[0,2,3]]])
def cermin(X,N,T): return np.vstack([X,X*[-1,1,1]]),np.vstack([N,N*[-1,1,1]]),np.vstack([T,T[:,::-1]+len(X)])
