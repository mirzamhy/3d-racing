"""Subdivisi Catmull-Clark dengan lipatan semi-tajam (DeRose dkk.) sebagai matriks jarang: titik baru = S @ titik kerangka."""
import numpy as np, scipy.sparse as sp
def tepi(F):
    E=np.sort(np.stack([F,np.roll(F,-1,1)],2).reshape(-1,2),1); U,i=np.unique(E,axis=0,return_inverse=True); return U,i.reshape(-1,4)
def sekali(F,nv,tajam,sudut):
    """F (m,4); tajam {(a,b):s}; sudut set titik tetap -> S, F baru, tajam baru, sudut baru"""
    U,fe=tepi(F); m,ne=len(F),len(U); ef=[[] for _ in range(ne)]
    for f in range(m):
        for e in fe[f]: ef[e].append(f)
    s=np.zeros(ne)
    for e,(a,b) in enumerate(U): s[e]=99. if len(ef[e])<2 else tajam.get((int(a),int(b)),0.)
    R,C,V=[],[],[]
    def isi(r,ix,w): R.extend([r]*len(ix)); C.extend(ix); V.extend(w)
    Fo,Eo=nv,nv+m; nb=nv+m+ne
    for f in range(m): isi(Fo+f,F[f],[.25]*4)
    for e,(a,b) in enumerate(U):
        t=min(1.,s[e]); 
        if t<1:
            g=(1-t); isi(Eo+e,[a,b],[g*.25+t*.5]*2)
            for f in ef[e]: isi(Eo+e,F[f],[g*.0625]*4)
        else: isi(Eo+e,[a,b],[.5,.5])
    ve=[[] for _ in range(nv)]; vf=[[] for _ in range(nv)]
    for e,(a,b) in enumerate(U): ve[a].append(e); ve[b].append(e)
    for f in range(m):
        for v in F[f]: vf[v].append(f)
    for v in range(nv):
        E=ve[v]; n=len(E)
        if n==0: isi(v,[v],[1.]); continue
        k=[e for e in E if s[e]>0]; 
        if v in sudut or len(k)>2: 
            w=1. if v in sudut else min(1.,np.mean([s[e] for e in k])); aturan=[(w,'c')]+([(1-w,'s')] if w<1 else [])
        elif len(k)==2: w=min(1.,np.mean([s[e] for e in k])); aturan=[(w,'l')]+([(1-w,'s')] if w<1 else [])
        else: aturan=[(1.,'s')]
        for w,j in aturan:
            if j=='c': isi(v,[v],[w])
            elif j=='l':
                isi(v,[v],[.75*w])
                for e in k: a,b=U[e]; isi(v,[b if a==v else a],[.125*w])
            else:
                if len(vf[v])!=n: isi(v,[v],[w]); continue
                isi(v,[v],[w*(n-3)/n])
                for e in E: isi(v,U[e],[w*2/n/n*.5]*2)
                for f in vf[v]: isi(v,F[f],[w/n/n*.25]*4)
    M=sp.csr_matrix((V,(R,C)),(nb,nv)); G=np.empty((m*4,4),int)
    for i in range(4): G[i::4]=np.c_[F[:,i],Eo+fe[:,i],Fo+np.arange(m),Eo+fe[:,i-1]]
    T={}
    for e,(a,b) in enumerate(U):
        if 0<s[e]<90 and s[e]>1:
            for v in (a,b): T[(int(min(v,Eo+e)),int(max(v,Eo+e)))]=s[e]-1
        elif s[e]>=90 and len(ef[e])==2:
            for v in (a,b): T[(int(min(v,Eo+e)),int(max(v,Eo+e)))]=s[e]
    return M,G,T,set(sudut),dict(U=U,Eo=Eo,Fo=Fo)
def bertingkat(F,nv,tajam,sudut,n):
    """n kali: kembalikan matriks total tiap tingkat dan muka tiap tingkat, plus peta tepi asal."""
    O=[]; A=sp.identity(nv,format='csr'); T={tuple(sorted(k)):v for k,v in tajam.items()}
    for i in range(n):
        M,F,T,sudut,I=sekali(F,nv,T,sudut); A=M@A; nv=M.shape[0]; O.append(dict(A=A.tocsr(),F=F,T=dict(T),I=I))
    return O
