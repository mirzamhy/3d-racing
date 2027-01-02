"""Permukaan halus -> panel bodi: celah, tepi tergulung, lidah ke dalam, dasar celah gelap, lapisan belakang."""
import numpy as np
from collections import defaultdict
from scipy.spatial import cKDTree
from glb import normal_pecah
sat=lambda v: v/np.maximum(1e-12,np.linalg.norm(v,axis=-1,keepdims=True))
CELAH,JARI=.0030,.0030                                                   # setengah lebar celah dan jari-jari tepi (m); dilebihkan sedikit dari aslinya supaya terbaca dari kamera garasi
class Kumpul:
    """Penampung segitiga bernormal per bahan (sumbu sumber, sisi kanan saja)."""
    def __init__(s): s.d=defaultdict(lambda:([],[],[],[0]))
    def quad(s,bahan,X,N,keluar=None):
        """X,N (m,4,3). keluar: arah kira-kira muka (m,3); bila tak ada pakai normalnya."""
        X,N=np.asarray(X,float),np.asarray(N,float); g=np.cross(X[:,2]-X[:,0],X[:,3]-X[:,1]); a=(g*(N.mean(1) if keluar is None else keluar)).sum(1)<0; X=X.copy(); N=N.copy(); X[a]=X[a][:,::-1]; N[a]=N[a][:,::-1]; m=len(X); P,Q,T,n=s.d[bahan]; i=np.arange(m*4).reshape(-1,4)+n[0]; P.append(X.reshape(-1,3)); Q.append(N.reshape(-1,3)); T.append(np.vstack([i[:,[0,1,2]],i[:,[0,2,3]]])); n[0]+=m*4
    def kisi(s,bahan,G,N=None,keluar=None,tutup=False):
        """G (a,b,3) kisi titik; normal dari beda hingga bila tak diberi."""
        G=np.asarray(G,float)
        if N is None:
            u=np.gradient(G,axis=0); v=np.gradient(G,axis=1); N=sat(np.cross(u,v)); 
            if keluar is not None and (N*np.asarray(keluar)).sum(-1).mean()<0: N=-N
        q=lambda A: np.stack([A[:-1,:-1],A[1:,:-1],A[1:,1:],A[:-1,1:]],2).reshape(-1,4,3); s.quad(bahan,q(G),q(np.broadcast_to(N,G.shape)))
    def hasil(s):
        """-> {bahan:(X,N,T)} terlas, segitiga kosong dibuang"""
        o={}
        for b,(P,Q,T,_) in s.d.items():
            P,Q,T=np.vstack(P),np.vstack(Q),np.vstack(T); U,i=np.unique(np.round(np.c_[P,Q],5),axis=0,return_inverse=True); i=i.ravel(); T=i[T]; X=U[:,:3]; a=np.linalg.norm(np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]),axis=1)>1e-9; T=T[a]; u,k=np.unique(T,return_inverse=True); o[b]=(X[u],sat(U[u,3:]),k.reshape(-1,3))
        return o
def panel(H,lidah=.013,lapis=.010,tanpa_lidah=(),bebas=CELAH,bingkai=()):
    """bebas: jarak mundur tepi yang tidak bersebelahan panel (kaca, lampu, lubang); 0 = tepat di garis. bingkai: nama kurva yang berbatasan dengan kaca, lampu, atau kisi; dinding dalamnya gelap seperti karet. H keluaran selesai.hitung -> {panel: Kumpul}, garis tepi per panel"""
    P=H['P3']; N3=normal_pecah(P,H['F3'],H['T3']); nh=H['nh']; N3=N3[:nh*64]; F3=H['F3'][:nh*64]
    nm=np.array(H['nama']); F2=H['F2']; X=P
    # normal di sudut muka tingkat 2 dari muka tingkat 3: anak ke-i muka f memegang titik sudut i
    N2=np.stack([N3[i::4][:,0] for i in range(4)],1); assert (F3[0::4][:,0]==F2[:,0]).all() and (F3[1::4][:,0]==F2[:,1]).all()
    N1=np.stack([N2[i::4][:,0] for i in range(4)],1); F1=H['F1']
    M2=np.repeat(np.array(H['MP']),16); M1=np.repeat(np.array(H['MP']),4); hasil={}; tepi={}
    B={}                                                                      # tepi tiap panel
    for p in dict.fromkeys(H['MP']):
        f=F2[M2==p]; e=np.stack([f,np.roll(f,-1,1)],2).reshape(-1,2); s=np.sort(e,1); _,i,c=np.unique(s,axis=0,return_index=True,return_counts=True); i=i[c==1]; i=i[~(np.abs(X[e[i]][:,:,0]).max(1)<1e-5)]; B[p]=(f,i//4,i%4,e[i])
    semua={p:cKDTree((X[b[3][:,0]]+X[b[3][:,1]])/2) for p,b in B.items()}
    bk=cKDTree(np.vstack([H['K'][q]['L'] for q in bingkai])) if len(bingkai) else None
    for p,(f,bf,bi,be) in B.items():
        K=hasil[p]=Kumpul(); n=N2[M2==p]; V=X.copy(); ng=defaultdict(lambda:np.zeros(3)); ar=defaultdict(list)
        mid=(X[be[:,0]]+X[be[:,1]])/2; nb=np.zeros(len(be),bool)
        for q,t in semua.items():
            if q!=p: nb|=t.query(mid)[0]<.0045
        for k,(a,b) in enumerate(be):
            nn=sat(n[bf[k],bi[k]]+n[bf[k],(bi[k]+1)%4]); o=np.cross(sat(X[b]-X[a]),nn); c=X[f[bf[k]]].mean(0); o=o if (o*(mid[k]-c)).sum()>0 else -o
            for v in (a,b): ar[v].append(sat(o))
        O={}
        for v,l in ar.items():
            if len(l)==1:
                O[v]=l[0]
                if abs(X[v,0])<1e-5: O[v]=sat(O[v]*[0,1,1])
            else: s=l[0]+l[1]; q=max(.45,np.linalg.norm(s)/2); O[v]=sat(s)/q
        mun=p not in tanpa_lidah; dk=set(be[nb].ravel().tolist())
        for v,o in O.items(): V[v]=X[v]-o*((CELAH if v in dk else bebas)+JARI if mun else 0)
        K.quad('Cat',V[f],n)
        if mun:
            th=np.radians([0,35,65,90]); oo=np.array([[O[a],O[b]] for a,b in be]); ne=np.stack([n[bf,bi],n[bf,(bi+1)%4]],1); so=sat(oo-(oo*ne).sum(2)[:,:,None]*ne); P0=V[be]; R=[];Q=[]
            for t in th: R.append(P0+oo*JARI*np.sin(t)-ne*JARI*(1-np.cos(t))); Q.append(sat(ne*np.cos(t)+so*np.sin(t)))
            for i in range(3): K.quad('Cat',np.stack([R[i][:,0],R[i][:,1],R[i+1][:,1],R[i+1][:,0]],1),np.stack([Q[i][:,0],Q[i][:,1],Q[i+1][:,1],Q[i+1][:,0]],1))
            D=R[3]-ne*(lidah-JARI); LQ,LN=np.stack([R[3][:,0],R[3][:,1],D[:,1],D[:,0]],1),np.stack([so[:,0],so[:,1],so[:,1],so[:,0]],1)
            kr=nb if bk is None else nb|(bk.query(mid)[0]<.012)
            for b,k in (('Gelap',kr),('Cat',~kr)):                            # dinding celah antarpanel gelap, bibir roda dan tepi bebas tetap cat
                if k.any(): K.quad(b,LQ[k],LN[k])
            if nb.any():                                                     # dasar celah
                a=X[be]-ne*(lidah*.72); b=a-oo*(CELAH+JARI)*1.3; a=a+oo*.0004; K.quad('Gelap',np.stack([a[:,0],a[:,1],b[:,1],b[:,0]],1)[nb],np.stack([ne[:,0],ne[:,1],ne[:,1],ne[:,0]],1)[nb])
        f1=F1[M1==p]; n1=N1[M1==p]; Y=X[f1]-n1*lapis
        for v_,o in O.items(): pass
        y=f1.ravel(); geser=np.array([O[v]*(CELAH+JARI*2) if v in O else np.zeros(3) for v in y]).reshape(-1,4,3); K.quad('Kb_Lapis',Y-geser,-n1)
        tepi[p]=dict(e=be,n=ne if mun else None,bersama=nb)
    return hasil,tepi
