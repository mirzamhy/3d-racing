"""Mencari bentuk kerangka dengan energi tekuk terkecil yang melewati garis bodi."""
import time, numpy as np, scipy.sparse as sp
import jaring as jr; from ccsub import bertingkat
def jejak_id(ix,tk):
    """Titik-titik tiap tingkat di sepanjang rantai tepi kerangka."""
    o=list(ix)
    for L in tk:
        D=L['_e'] if '_e' in L else L.setdefault('_e',{(int(a),int(b)):i for i,(a,b) in enumerate(L['I']['U'])}); q=[o[0]]
        for a,b in zip(o,o[1:]): q+=[L['I']['Eo']+D[(min(a,b),max(a,b))],b]
        o=q
    return np.array(o)
class Bodi:
    def __init__(m,J,tingkat=3):
        V=np.array(J.V); n=len(V); t=np.zeros(n,bool)
        for k in J.tengah: t[J.K[k]['ix']]=True
        V[t,0]=0; cer=np.arange(n); q=np.flatnonzero(~t); cer[q]=n+np.arange(len(q)); F=np.array(J.M); F2=cer[F][:,::-1]; m.F=np.vstack([F,F2]); m.nh=len(F); N=n+len(q); m.n,m.N=n,N
        B=sp.csr_matrix((np.ones(N),(np.arange(N),np.r_[np.arange(n),q])),(N,n)); m.By=B; sx=np.r_[np.where(t,0.,1.),-np.ones(len(q))]; m.Bx=sp.diags(sx)@B
        T={}; W={}
        for k,c in J.K.items():
            f=c['lipat']; ix=c['ix']; s=c['t']
            if callable(f) or f>0:
                for a,b,u,v in zip(ix,ix[1:],s,s[1:]):
                    w=float(f((u+v)/2)) if callable(f) else f
                    if w>.02:
                        for p in ((a,b),(cer[a],cer[b])): e=(int(min(p)),int(max(p))); T[e]=99.; W[e]=w
        # sudut: tepi bebas atau lipatan yang membelok tajam
        from collections import defaultdict
        c=defaultdict(int)
        for f in m.F:
            for a,b in zip(f,np.roll(f,-1)): c[(int(min(a,b)),int(max(a,b)))]+=1
        nb=defaultdict(list); VF=np.zeros((N,3)); VF[:n]=V; VF[n:]=V[q]*[-1,1,1]
        for (a,b),z in c.items():
            if z==1: nb[a].append(b); nb[b].append(a)
        su={v for v,l in nb.items() if len(l)==2 and np.dot(*[(VF[i]-VF[v])/np.linalg.norm(VF[i]-VF[v]) for i in l])>-.80}; m.sudut=su
        m.T,m.W=T,W; m.tk=bertingkat(m.F,N,T,su,tingkat); m.J=J; m.V=V; m.t=t; m.cer=cer
    def lanjutan(m,L):
        """Pasangan tepi lurus a-b-c di muka tingkat L (b beraturan)."""
        F=m.tk[L]['F']; nx={}
        for f in F:
            for i in range(4): nx[(f[i],f[(i+1)%4])]=(f[(i+2)%4],f[(i+3)%4])
        # dari a->b dengan muka kiri: tepi berikut b->c melewati muka seberang
        out=[]; val=np.bincount(F.ravel()); 
        for (a,b),(c,d) in nx.items():
            if val[b]!=4: continue
            # muka kiri (a,b,c,d): lanjut lurus = tepi b->e dengan e seberang a: putar dua muka
            r=nx.get((c,b))
            if r is None: continue
            # muka (c,b,e,f): e adalah tetangga b berikut
            out.append((a,b,r[0]))
        return np.array(out)
def pecah(J,sam=(.05,.10),putaran=5,lam2=1.,lam3=1.,sp_isi=.010,cetak=True,isi_mati=(),jangkar=None):
    t0=time.time(); m=Bodi(J); n,N=m.n,m.N; A2,A3=m.tk[1]['A'],m.tk[2]['A']; X2,Y2=(A2@m.Bx).tocsr(),(A2@m.By).tocsr(); X3,Y3=(A3@m.Bx).tocsr(),(A3@m.By).tocsr(); print('tingkat',round(time.time()-t0,1),len(m.sudut)//2,'sudut')
    F2=m.tk[1]['F']; nh2=m.nh*16; S=m.lanjutan(1); sh=m.tk[1]['T']; A2c=A2.tocsc()
    # bobot tiap lipatan di tingkat 2: dari tepi kerangka asal
    wl={}
    for (a,b),w in m.W.items():
        d=jejak_id([a,b],m.tk[:2])
        for p,q in zip(d,d[1:]): wl[(min(p,q),max(p,q))]=w
    vl={}
    for (p,q),w in wl.items(): vl[p]=max(vl.get(p,0),w); vl[q]=max(vl.get(q,0),w)
    half=np.zeros(A2.shape[0],bool); half[F2[:nh2].ravel()]=True
    k=[]; w=[]
    for a,b,c in S:
        if not half[b] or a>c: continue
        e1,e2=(min(a,b),max(a,b)),(min(b,c),max(b,c)); g=1.
        if b in vl and not (e1 in wl and e2 in wl): g=(1-vl[b])**2
        k.append((a,b,c)); w.append(g)
    k=np.array(k); w=np.array(w)
    nxt={}; 
    for i,(a,b,c) in enumerate(k): nxt.setdefault((a,b),[]).append((c,i)); nxt.setdefault((c,b),[]).append((a,i))
    k3=[]; w3=[]
    for i,(a,b,c) in enumerate(k):
        for (p,q,r) in ((a,b,c),(c,b,a)):
            for (d,jx) in nxt.get((q,r),[]):
                if d!=q and p<d: k3.append((p,q,r,d)); w3.append(min(w[i],w[jx]))
    k3=np.array(k3); w3=np.array(w3)
    # rantai sepanjang garis tepi/lipatan (tak punya muka di kedua sisi)
    ck=[]
    for q,c in J.K.items():
        d=jejak_id(c['ix'],m.tk[:2])
        for i in range(len(d)-3):
            if not any(x in m.sudut for x in d[i+1:i+3]): ck.append(d[i:i+4])
    ck=np.array(ck); reg=1e-4; nA=A2.shape[0]
    Ix,Jx=np.r_[k3,ck],None; wI=np.r_[w3,np.ones(len(ck))*.6]; par=np.r_[np.zeros(len(k3),bool),np.ones(len(ck),bool)]
    def turunan(P2,seragam=None):
        """Baris kelengkungan dan perubahan kelengkungan pada jarak acuan tetap, berbobot akar luas."""
        pj=lambda x,y: np.full(len(x),seragam) if seragam else np.maximum(np.linalg.norm(P2[x]-P2[y],axis=1),.007)
        h1,h2=pj(k[:,0],k[:,1]),pj(k[:,1],k[:,2]); H2=(h1+h2)/2; K2=np.c_[1/h1,-1/h1-1/h2,1/h2]/H2[:,None]; u2=w*H2
        g1,g2,g3=(pj(Ix[:,i],Ix[:,i+1]) for i in range(3)); H3=(g1+g2+g3)/3
        e1=np.c_[1/g1,-1/g1-1/g2,1/g2,0*g1]/((g1+g2)/2)[:,None]; e2=np.c_[0*g1,1/g2,-1/g2-1/g3,1/g3]/((g2+g3)/2)[:,None]
        return K2,u2,(e2-e1)/g2[:,None],wI*H3
    def jar(ix,K,u): r=np.repeat(np.arange(len(ix)),ix.shape[1]); return sp.csr_matrix(((K*u[:,None]).ravel(),(r,ix.ravel())),(len(ix),nA))
    def normal2(P2):
        fn=np.cross(P2[F2[:,2]]-P2[F2[:,0]],P2[F2[:,3]]-P2[F2[:,1]]); N=np.zeros_like(P2); [np.add.at(N,F2[:,i],fn) for i in range(4)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
    p=m.V.T.ravel().copy(); cur=[(q,jejak_id(c['ix'],m.tk),c) for q,c in J.K.items()]; pada=np.concatenate([d for _,d,_ in cur]); isi=np.setdiff1d(np.unique(F2[:nh2]),pada); kel=set()
    F3=m.tk[2]['F']; fp=np.repeat(np.arange(m.nh),16); pv=-np.ones(A2.shape[0],int); pv[F2[:nh2].ravel()]=np.repeat(fp,4); nm=np.array(J.nama); ok=~np.isin(nm[pv[isi]],list(isi_mati)); isi=isi[ok]; spi=np.array([sp_isi.get(nm[a],sp_isi['*']) for a in pv[isi]]) if isinstance(sp_isi,dict) else sp_isi
    from scipy.spatial import cKDTree
    def normal3(P3):
        fn=np.cross(P3[F3[:,2]]-P3[F3[:,0]],P3[F3[:,3]]-P3[F3[:,1]]); N=np.zeros_like(P3); [np.add.at(N,F3[:,i],fn) for i in range(4)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
    def baris(Zx,Zy,ix,d): return sp.hstack([sp.diags(d[:,0])@Zx[ix],sp.diags(d[:,1])@Zy[ix],sp.diags(d[:,2])@Zy[ix]]).tocsr()
    def kali(M):
        """M'M padat lewat BLAS, dipotong agar hemat memori."""
        G=np.zeros((3*n,3*n),np.float32)
        for a in range(0,M.shape[0],8000): B=M[a:a+8000].astype(np.float32).toarray(); G+=B.T@B
        return G.astype(np.float64)
    def penalti(P2,seragam):
        T=turunan(P2,seragam); o=[]
        for ix,Kq,uq,lam,a_,pr in ((k,T[0],T[1],lam2,sam[0],np.zeros(len(k),bool)),(Ix,T[2],T[3],lam3,sam[1],par)):
            D=jar(ix,Kq,uq*lam**.5); f=sp.diags(np.where(pr,1.,1. if seragam else a_)); DX,DY=(f@D@X2).tocsr(),(f@D@Y2).tocsr(); gx,gy=(DX.T@DX).toarray(),(DY.T@DY).toarray(); G=np.zeros((3*n,3*n)); G[:n,:n]=gx; G[n:2*n,n:2*n]=gy; G[2*n:,2*n:]=gy; o.append((ix,D,~pr,G))
        return o
    pen=penalti(None,.03); q=p.reshape(3,-1); PA=np.c_[X2@q[0],Y2@q[1],Y2@q[2]]; jk=np.array([(jangkar or {}).get(nm[a],0) for a in pv[isi]]); ij=isi[jk>0]; jk=jk[jk>0]       # jangkar: petak yang letak titiknya di bidang kulit ditahan ke susunan awal
    for it in range(putaran):
        q=p.reshape(3,-1); P3=np.c_[X3@q[0],Y3@q[1],Y3@q[2]]; P2=np.c_[X2@q[0],Y2@q[1],Y2@q[2]]; r=np.zeros(3*n); G=sp.csr_matrix((3*n,3*n)); Gp=np.zeros((3*n,3*n))
        if it==1: pen=penalti(P2,None)
        N2=normal2(P2)
        for ix,D,g_,G0 in pen:
            Gp+=G0
            if it>0: nn=N2[ix[:,1]]*g_[:,None]; Gp+=kali(sp.hstack([sp.diags(nn[:,0])@D@X2,sp.diags(nn[:,1])@D@Y2,sp.diags(nn[:,2])@D@Y2]).tocsr()[g_])
        for nama,d,c in cur:
            L=c['L']; s=jr.panjang(L); 
            if it==0: t=np.interp(np.linspace(0,1,len(d)),np.linspace(0,1,len(c['t'])),c['t'])*s[-1]; Q=np.c_[[np.interp(t,s,L[:,j]) for j in range(3)]].T
            else: 
                LL=jr.rata(L,2000); dd,i=cKDTree(LL).query(P3[d]); Q=LL[i]; Q[0],Q[-1]=L[0],L[-1]
            nq=normal3(P3)[d]; tg=np.gradient(Q,axis=0); tg/=np.linalg.norm(tg,axis=1)[:,None]+1e-9; sg=c['bobot']/.0015*(1 if it==0 else 1); lg=c.get('longgar',.25)
            for a in range(3):
                e=np.zeros(3); e[a]=1; B=(e-tg*tg[:,a:a+1]*.9-nq*nq[:,a:a+1]*(1-lg))*sg; B[[0,-1]]=(e-nq[[0,-1]]*nq[[0,-1],a:a+1]*(1-max(lg,.5)))*sg*2; M=baris(X3,Y3,d,B); G=G+M.T@M; r+=M.T@(B*Q).sum(1)
        if it>0 or True:
            dd,i=jr.LT.query(P2[isi],8); ww=1/(dd+.004)**2; ww/=ww.sum(1)[:,None]; nr=(jr.LN[i]*ww[...,None]).sum(1); nr/=np.linalg.norm(nr,axis=1)[:,None]; cc=(jr.LX[i]*ww[...,None]).sum(1); rs=((cc-P2[isi])*nr).sum(1)
            sg=(dd[:,0]<.06)/spi/np.sqrt(1+(rs/.012)**2)*.35; B=nr*sg[:,None]; M=baris(X2,Y2,isi,B); G=G+M.T@M; r+=M.T@((cc*nr).sum(1)*sg)
        for a in range(3 if len(ij) else 0): e=np.zeros(3); e[a]=1; B=(e-N2[ij]*N2[ij][:,a:a+1])*(.35/jk)[:,None]; M=baris(X2,Y2,ij,B); G=G+M.T@M; r+=M.T@(B*PA[ij]).sum(1)
        G=G+sp.identity(3*n)*reg; r=r+reg*p; Gd=G.toarray()+Gp; z=np.flatnonzero(m.t); Gd[z,z]+=1e6; pl=p; p=np.linalg.solve(Gd,r); cetak and print('putaran',it,'geser maks mm',round(float(np.abs(p-pl).max()*1000),1),round(time.time()-t0,1),flush=True)
    q=p.reshape(3,-1); m.P=q.T; m.P3=np.c_[X3@q[0],Y3@q[1],Y3@q[2]]
    if cetak:
        o=[]
        for nama,d,c in cur: dd,_=cKDTree(jr.rata(c['L'],2000)).query(m.P3[d]); o.append((dd.max()*1000,nama))
        o.sort(reverse=True); print('garis meleset maks mm:',[(a,round(b,1)) for b,a in o[:16]]); print('isi rata mm',round(float(np.abs(rs).mean()*1000),1),'95%',round(float(np.percentile(np.abs(rs),95)*1000),1),'waktu',round(time.time()-t0,1))
    return m
def luruskan(J,m,rantai,r=.05):
    """Kembalikan garis celah ke garis ukurnya. Titik hanya digeser di bidang singgung, memudar sejauh r, jadi lengkung bodi tetap."""
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter1d
    from scipy.sparse.csgraph import connected_components
    F=m.tk[2]['F']; P=m.P3; a,b=F.ravel(),np.roll(F,-1,1).ravel(); _,lembar=connected_components(sp.csr_matrix((np.ones(len(a)),(a,b)),(len(P),len(P))),False)
    g=np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]]); N=np.zeros_like(P); [np.add.at(N,F[:,i],g) for i in range(4)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-12; geser=np.zeros_like(P)
    for kk in rantai:
        ix=[]; L=[]
        for k in kk.split(): q=jejak_id(J.K[k]['ix'],m.tk); ix+=list(q if not ix else q[1:]); l=J.K[k]['L']; L+=list(l if not L else l[1:])
        L=jr.rata(np.array(L),1500); h=jr.panjang(L)[-1]/1499; G=gaussian_filter1d(L,.015/h,axis=0,mode='nearest'); t=np.linspace(0,1,1500); w=np.clip(np.minimum(t,1-t)*1499*h/.05,0,1)[:,None]; L=L*(1-w)+G*w
        X=P[ix]; d=L[cKDTree(L).query(X)[1]]-X; d-=N[ix]*(d*N[ix]).sum(1)[:,None]; d[[0,-1]]=0; s=jr.panjang(X); u=np.linspace(0,s[-1],1500); D=np.c_[[np.interp(u,s,d[:,i]) for i in range(3)]].T; X=np.c_[[np.interp(u,s,X[:,i]) for i in range(3)]].T
        v=np.flatnonzero(lembar==lembar[ix[0]]); q,i=cKDTree(X).query(P[v]); e=D[i]*np.exp(-(q/r)**2)[:,None]; geser[v]+=e-N[v]*(e*N[v]).sum(1)[:,None]; print('celah',kk,'digeser maks mm',round(float(np.linalg.norm(d,axis=1).max()*1000),1))
    m.P3=P+geser
PETUNJUK={'*':.04,'spatbor':.006,'pipi':.008,'hidung':.03,'pinggul':.009,'pintu_bawah':.012,'pintu_atas':.02,'dek':.02,'atap':.02}   # jarak percaya (m) tiap petak ke permukaan lama
def hitung(J=None,petunjuk=PETUNJUK,isi_mati=('dinding','lantai','sirip','amb1','amb2','bingkai'),celah=('dFa dFb dF2','pB','pB_'),lam2=.07,lam3=.7,**k):
    """Bentuk jadi: kurva, petak, dan permukaan tiga tingkat yang dipakai perakit. Tanpa J: Huracan."""
    J=J or jr.bangun(); m=pecah(J,lam2=lam2,lam3=lam3,sp_isi=petunjuk,isi_mati=isi_mati,**{'sam':(.12,.2),**k}); luruskan(J,m,celah); T=m.tk
    return dict(K={k:dict(ix=c['ix'],L=c['L']) for k,c in J.K.items()},nama=J.nama,MP=J.MP,P3=m.P3,n2=T[1]['A'].shape[0],n1=T[0]['A'].shape[0],F1=T[0]['F'][:m.nh*4],F2=T[1]['F'][:m.nh*16],F3=T[2]['F'],T3=set(T[2]['T']),T2=set(T[1]['T']),T1=set(T[0]['T']),nh=m.nh)
