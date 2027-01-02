"""Rincian Huracan EVO di atas kulit baru: spion, tutup bensin, gagang, lubang samping, tempelan."""
import numpy as np
from collections import defaultdict
from scipy.spatial import cKDTree
from kulit import Kumpul,sat
from glb import normal_pecah
from ccsub import bertingkat
class Kulit:
    """Pencari titik terdekat di permukaan (bidang singgung tetangga)."""
    def __init__(s,P,N): s.P,s.N,s.t=P,N,cKDTree(P)
    def dekat(s,Q):
        Q=np.atleast_2d(np.asarray(Q,float)).copy()
        for _ in range(3):
            d,i=s.t.query(Q,8); i[(s.N[i]*s.N[i[:,:1]]).sum(2)<.9]=-1; w=np.where(i<0,0,1/(d+.002)**2); w/=w.sum(1)[:,None]; c=(s.P[i]*w[...,None]).sum(1); n=sat((s.N[i]*w[...,None]).sum(1)); h=((Q-c)*n).sum(1); Q=Q-n*h[:,None]
        return Q,n
def kulit_dari(H,panel=None):
    F=H['F3'][:H['nh']*64]; N=normal_pecah(H['P3'],H['F3'],H['T3'])[:len(F)]
    if panel: k=np.isin(np.repeat(np.array(H['MP']),64),panel); F,N=F[k],N[k]
    P=H['P3'][F].reshape(-1,3); n=N.reshape(-1,3); _,i=np.unique(np.round(np.c_[P,n],5),axis=0,return_index=True); return Kulit(P[i],n[i])
def subdiv(V,F,tajam,n=3,sudut=()):
    O=bertingkat(np.array(F),len(V),tajam,set(sudut),n); A=O[-1]; P=A['A']@np.array(V,float); N=normal_pecah(P,A['F'],{e for e,s in A['T'].items()}); return P,A['F'],N
def cincin(K,U,garis,lebar,naik=.0006,bahan='Gelap'):
    """Garis gelap selebar itu mengikuti poligon tertutup di permukaan U."""
    L=np.vstack([garis,garis[:1]]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; n=max(24,int(s[-1]/.008)); t=np.unique(np.r_[np.linspace(0,s[-1],n),s]); Q=np.c_[[np.interp(t,s,L[:,k]) for k in range(3)]].T; Q,N=U.dekat(Q); T=sat(np.roll(Q,-1,0)-np.roll(Q,1,0)); T[0]=T[-1]=sat(Q[1]-Q[-2]); B=np.cross(N,T); a=U.dekat(Q+B*lebar/2)[0]+N*naik; b=U.dekat(Q-B*lebar/2)[0]+N*naik; K.kisi(bahan,np.stack([a,b],1),np.stack([N,N],1))
def tumpul(P,r,n=4):
    """Tumpulkan sudut poligon."""
    P=np.array(P,float); o=[]
    for i,p in enumerate(P):
        a,b=P[i-1]-p,P[(i+1)%len(P)]-p; q=min(r,.45*np.linalg.norm(a),.45*np.linalg.norm(b)); a,b=p+sat(a)*q,p+sat(b)*q
        for t in np.linspace(0,1,n): o.append((1-t)**2*a+2*t*(1-t)*p+t*t*b)
    return np.array(o)
def batang(K,bahan,S,r=.004,ujung=(False,False)):
    """Batang dari irisan S (m, sudut, 3): sudut membulat dengan normal tepat, sepanjang garis licin."""
    from scipy.interpolate import CubicSpline
    S=np.asarray(S,float); m=len(S); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(S.mean(1),axis=0),axis=1))]; f=CubicSpline(t,S); R=f(np.linspace(0,t[-1],max(8,int(t[-1]/.025)))); G=[];V=[]
    for P in R:
        g=[];v=[]
        for i,p in enumerate(P):
            a,b=P[i-1]-p,P[(i+1)%len(P)]-p; q=min(r,.45*np.linalg.norm(a),.45*np.linalg.norm(b)); a,b=p+sat(a)*q,p+sat(b)*q
            for u in np.linspace(0,1,5): g.append((1-u)**2*a+2*u*(1-u)*p+u*u*b); v.append(2*(1-u)*(p-a)+2*u*(b-p))
        G.append(g);V.append(v)
    G,V=np.array(G),np.array(V); N=sat(np.cross(np.gradient(G,axis=0),V)); c=G.mean(1,keepdims=True)
    if (N*(G-c)).sum()<0: N=-N
    K.kisi(bahan,np.concatenate([G,G[:,:1]],1),np.concatenate([N,N[:,:1]],1))
    for k,i,j in ((0,0,1),(1,-1,-2)):
        if ujung[k]: tutup(K,bahan,G[i],G[i].mean(0),sat(G[i].mean(0)-G[j].mean(0)))
def tutup(K,bahan,L,c,n):
    """Kipas datar dari gelung L ke pusat c."""
    L=np.asarray(L); R=np.roll(L,-1,0); K.quad(bahan,np.stack([L,R,np.broadcast_to(c,L.shape),np.broadcast_to(c,L.shape)],1),np.broadcast_to(n,(len(L),4,3)))
def loft(K,bahan,G,luar=True):
    """Cincin G (m,k,3) tertutup; normal dari beda hingga, menjauhi sumbu bila luar."""
    G=np.asarray(G,float); u=np.gradient(G,axis=0); v=np.roll(G,-1,1)-np.roll(G,1,1); N=sat(np.cross(u,v)); c=G.mean(1,keepdims=True); 
    if ((N*(G-c)).sum()>0)!=luar: N=-N
    K.kisi(bahan,np.concatenate([G,G[:,:1]],1),np.concatenate([N,N[:,:1]],1))
def spion():
    """Rumah spion: kerangka 5 irisan x 8 titik, subdivisi Catmull-Clark, garis tengah semi-tajam, bibir kaca tajam."""
    K=Kumpul(); V=[]; F=[]; T={}; m=8
    for X,a,b,t,d,c in zip([.884,.922,1.0,1.080,1.132],[.500,.462,.452,.492,.585],[.698,.712,.718,.723,.722],[.846,.866,.871,.865,.842],[.766,.748,.744,.749,.772],[.794,.796,.803,.813,.822]):
        V+=[(X,b,d+.003),(X,b,t-.003),(X,b-.085,t+.003),(X,a+.060,t-.016),(X,a,c),(X,a+.060,d+.014),(X,b-.125,d),(X,b-.060,d-.002)]
    e=lambda a,b,s: T.__setitem__((min(a,b),max(a,b)),s)
    for i in range(4):
        for j in range(m): a=i*m+j; b=i*m+(j+1)%m; F.append((a,b,b+m,a+m))
        e(i*m+4,i*m+m+4,2.6); e(i*m,i*m+m,99.); e(i*m+1,i*m+m+1,99.)
    for i in (0,4):
        q=[i*m+j for j in range(m)]; F+=[(q[0],q[1],q[2],q[7]),(q[7],q[2],q[3],q[6]),(q[6],q[3],q[4],q[5])]
        e(q[0],q[1],99.)
    P,G,N=subdiv(V,F,T,3); g=P[G]; c=P.mean(0)
    if (N.mean(1)*(g.mean(1)-c)).sum()<0: N=-N
    blk=(N.mean(1)[:,1]>.97); K.quad('Cat',g[~blk],N[~blk])
    L=P[np.unique(G[blk])]; u=L[:,[0,2]]; m0=u.mean(0); th=np.arctan2(u[:,1]-m0[1],u[:,0]-m0[0]); import scipy.spatial as ss; R=L[ss.ConvexHull(u).vertices]; sb=R[:,1].max(); q=R.mean(0)
    sk=lambda f,ds: np.c_[q[0]+(R[:,0]-q[0])*(1-f/np.abs(R[:,0]-q[0]).max()),R[:,1]+ds,q[2]+(R[:,2]-q[2])*(1-f/np.abs(R[:,2]-q[2]).max())]
    a,b_,d=sk(0,0),sk(.006,0),sk(.008,-.010); n=np.broadcast_to([0,1.,0],(2,len(R),3)); tt=lambda A:np.concatenate([A,A[:,:1]],1)
    K.kisi('Hitam_Satin',tt(np.stack([a,b_])),tt(np.array(n))); loft(K,'Hitam_Satin',np.stack([b_,d]),luar=False); cc=d.mean(0); tutup(K,'Cermin',d,cc,[0,1.,0])
    # tangkai
    A=np.linspace(0,2*np.pi,24,endpoint=False); pr=lambda c,h,w: np.c_[c[0]+w*np.sign(np.cos(A))*np.abs(np.cos(A))**.6,c[1]+h*np.sign(np.sin(A))*np.abs(np.sin(A))**.75,np.full(24,c[2])]
    C=[((.921,.598,.765),.046,.017),((.915,.604,.748),.046,.016),((.902,.626,.722),.046,.0155),((.885,.652,.695),.049,.017),((.862,.678,.668),.053,.021)]
    from scipy.interpolate import CubicSpline; t=np.linspace(0,1,5); f=CubicSpline(t,[[*c,h,w] for c,h,w in C]); loft(K,'Cat',[pr(r[:3],r[3],r[4]) for r in f(np.linspace(0,1,12))]); return K
def tepi_lubang(tepi,P):
    """Gelung tepi bebas Ambang yang berdiri sendiri = lubang udara."""
    e=tepi['Ambang']['e']; nx=defaultdict(list)
    for a,b in e: nx[a].append(b); nx[b].append(a)
    L=[]; lihat=set()
    for v in nx:
        if v in lihat: continue
        g=[v]; lihat.add(v)
        while True:
            w=[u for u in nx[g[-1]] if u not in lihat]
            if not w: break
            g.append(w[0]); lihat.add(w[0])
        L.append(g)
    L=[g for g in L if len(g)>6]; L.sort(key=lambda g:np.ptp(P[g],0).sum()); return P[L[0]]
def rinci(M,K,H,tepi):
    P=H['P3']; U=kulit_dari(H); s=M
    # ---- tutup bensin: lingkaran di panel ceruk (hanya kanan)
    Uc=kulit_dari(H,['Bodi_Samping']); c,n=Uc.dekat([.768,2.072,.868]); c,n=c[0],n[0]; a=sat(np.cross(n,[0,0,1.])); b=np.cross(n,a); t=np.linspace(0,2*np.pi,72,endpoint=False)[:,None]; kk=Kumpul(); cincin(kk,Uc,c+(a*np.cos(t)+b*np.sin(t))*.064,.0038); satu={'Slot_samping_asli':[kk]}
    # ---- gagang: dua segi enam, daun gagang naik 1,5 mm
    Up=kulit_dari(H,['Pintu_Kulit']); ps=lambda q:np.array([[.89,1.707-(x-45)/415*.245,.684-(y-1030)*.00059+(x-45)/415*.012] for x,y in q]); luar=tumpul(Up.dekat(ps([(45,1030),(75,990),(425,1035),(460,1085),(440,1115),(85,1075)]))[0],.008); dalam=tumpul(Up.dekat(ps([(60,1032),(82,1004),(365,1043),(385,1070),(370,1091),(84,1060)]))[0],.006)
    k=K['Pintu_Kulit']; cincin(k,Up,luar,.0030); cincin(k,Up,dalam,.0044); q=dalam.mean(0); R=[]; Q=[]
    for f,h in ((.985,.0008),(.96,.0026),(.90,.0034),(.55,.0036),(.02,.0036)): X,N=Up.dekat(q+(dalam-q)*f); R.append(X+N*h); Q.append(N)
    R=np.array(R); tt=lambda A:np.concatenate([A,A[:,:1]],1); u=np.gradient(R,axis=0); v=np.roll(R,-1,1)-np.roll(R,1,1); N=sat(np.cross(u,v)); N=np.where((N*np.array(Q)).sum(2,keepdims=True)<0,-N,N); N[2:]=np.array(Q)[2:]; k.kisi('Cat',tt(R),tt(N))
    # ---- terowongan lubang samping
    L=tepi_lubang(tepi,P); c=L.mean(0); k=K['Ambang']; G=[]
    for f,d in ((1.0,0),(1.01,.012),(.97,.05),(.90,.10),(.82,.15)): G.append(c+(L-c)*f+np.array([-.72,.70,.02])*d+np.array([-.004,0,0]))
    loft(k,'Gelap',np.array(G),luar=False); tutup(k,'Gelap',G[-1],np.mean(G[-1],0),sat(np.array([.72,-.70,0])))
    lo,hi=L.min(0),L.max(0); z=lo[2]+.40*(hi[2]-lo[2]); pl=[(.895,1.69,z+.006),(.905,1.90,z-.002),(.80,2.02,z-.004),(.77,1.80,z+.002)]; pl=np.array(pl)
    for dz,nz in ((.003,1.),(-.003,-1.)): k.quad('Hitam_Satin',[pl+[0,0,dz]],[np.tile([0,0,nz],(4,1))])
    k.quad('Hitam_Satin',[[pl[0]+[0,0,.003],pl[1]+[0,0,.003],pl[1]-[0,0,.003],pl[0]-[0,0,.003]]],[np.tile([1.,0,0],(4,1))])
    # ---- lencana kecil di depan roda belakang
    Ua=kulit_dari(H,['Ambang']); A=np.linspace(0,2*np.pi,28,endpoint=False); bd=np.c_[np.full(28,.945),2.085+np.sign(np.cos(A))*(.046+.0075*np.abs(np.cos(A))),.262+.0085*np.sin(A)-.02*np.cos(A)*.0]; X,N=Ua.dekat(bd); q,nq=Ua.dekat(bd.mean(0)); R=np.array([X+N*.0002,X+N*.0016,q+(X-q)*.93+nq*.0022]); loft(k,'Alumunium',R); tutup(k,'Alumunium',R[-1],R[-1].mean(0),nq[0])
    # ---- tiang dan bilah mulut depan
    B=K['Bumper_Depan']; M.buang('Slot_bemper_asli','Hitam_Satin',lambda lo,hi,n:hi[0]-lo[0]<.06 and lo[1]>.2 and hi[1]>.33 and hi[2]<-1.95)
    T1,T2,S1,S2,K1=(np.array(x) for x in ((.690,-.776,.402),(.714,-.752,.408),(.668,-.868,.215),(.675,-.714,.215),(.739,-.815,.160)))
    irisan=lambda a,b: [a,b,b+[-.020,.004,0],a+[-.022,.016,0]]
    batang(B,'Cat',[irisan(T1+(S1-T1)*t,T2+(S2-T2)*t) for t in (0,.33,.66,.985)],.0045)
    at=[S1,(.585,-.902,.2215),(.480,-.940,.2275),(.415,-.960,.2300),(.386,-.972,.2200)]; bw=[K1+[0,0,.004],(.610,-.890,.1850),(.490,-.938,.1985),(.420,-.963,.2110),(.384,-.974,.2170)]
    batang(B,'Cat',[[a,b,np.array(b)+[0,d*.8,-.001],np.array(a)+[0,d,.010*d/.085]] for a,b,d in zip(map(np.array,at),map(np.array,bw),(.10,.090,.085,.07,.02))],.004,(False,True))
    # ---- spion
    M.prim('Slot_spion_asli').clear(); satu_cermin={'Slot_spion_asli':[spion()]}
    # ---- buang yang lama
    M.buang('Slot_pintu_asli','Cat'); M.buang('Slot_pintu_asli','Gelap'); print('tutup bensin lama',M.buang('Slot_samping_asli','Gelap'),'terowongan lama',M.buang('Slot_samping_asli','Hitam'))
    return satu,satu_cermin,U
def tenggelamkan(M,U,simpul,bahan,syarat=None,dalam=.004,jauh=.03,sisi=.007):
    """Dorong titik rumah lubang yang menembus keluar kulit baru ke balik kulit."""
    from pasang import ke,GESER; n=0
    for q in list(M.prim(simpul)):
        if M.nm[q['material']]!=bahan: continue
        X,N,T=M.ambil(q); X=X.astype(float); S=np.c_[np.abs(X[:,0]),X[:,2]+GESER[1],X[:,1]+GESER[0]]; d,i=U.t.query(S); c,m=U.P[i],U.N[i]; h=((S-c)*m).sum(1); samping=np.linalg.norm(S-c-m*h[:,None],axis=1); g=(h>-dalam)&(h<jauh)&(samping<sisi)
        if syarat is not None: g&=syarat(X)
        if not g.any(): continue
        R=S[g]-m[g]*(h[g]+dalam)[:,None]; Y=ke(R); Y[:,0]*=np.where(X[g,0]<0,-1,1); X[g]=Y; q['attributes']=dict(q['attributes'],POSITION=M._tulis(X.astype('<f4'),5126,'VEC3',True)); n+=int(g.sum())
    print('ditenggelamkan',simpul,bahan,n); return n
def buang_tembus(M,U,simpul,bahan,syarat=None,batas=.004,jauh=.05,sisi=.03):
    """Buang segitiga lapisan dalam yang menembus atau terlalu dekat ke kulit baru; letaknya memang tertutup kulit."""
    from pasang import GESER; n=0
    for q in list(M.prim(simpul)):
        if M.nm[q['material']]!=bahan: continue
        X,N,T=M.ambil(q); S=np.c_[np.abs(X[:,0]),X[:,2]+GESER[1],X[:,1]+GESER[0]].astype(float); P=np.vstack([S,S[T].mean(1)]); d,i=U.t.query(P); c,m=U.P[i],U.N[i]; h=((P-c)*m).sum(1); g=(h>-batas)&(h<jauh)&(np.linalg.norm(P-c-m*h[:,None],axis=1)<sisi)
        if syarat is not None: g&=syarat(np.vstack([X,X[T].mean(1)]))
        b=g[T].any(1)|g[len(X):]
        if not b.any(): continue
        n+=int(b.sum()); T=T[~b]
        if len(T): q['indices']=M._tulis(T.astype('<u4').ravel(),5125,'SCALAR',sasaran=34963)
        else: M.prim(simpul).remove(q)
    print('tembus dibuang',simpul,bahan,n); return n
def balik_gambar(M,simpul,bahan):
    """Gambar bertulisan di sisi kiri hasil cermin terbaca terbalik: balik arah mendatarnya."""
    from pasang import pandang; n=0
    for q in M.prim(simpul):
        if M.nm[q['material']]!=bahan: continue
        X=M.ambil(q)[0]; uv=pandang(M.j,M.B,q['attributes']['TEXCOORD_0']).astype('<f4').copy(); k=X[:,0]<0; uv[k,0]=1-uv[k,0]; q['attributes']=dict(q['attributes'],TEXCOORD_0=M._tulis(uv,5126,'VEC2')); n+=int(k.sum())
    print('gambar dibalik',simpul,bahan,n)
def ganti_bahan(M,simpul,dari,ke_,syarat):
    """Segitiga berbahan `dari` yang titik tengah dan arah hadapnya memenuhi syarat(X,f) pindah ke bahan `ke_`."""
    n=0
    for q in list(M.prim(simpul)):
        if M.nm[q['material']]!=dari: continue
        X,N,T=M.ambil(q); f=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); f=f/(np.linalg.norm(f,axis=1)[:,None]+1e-12); b=syarat(X[T].mean(1),f)
        if not b.any(): continue
        n+=int(b.sum()); M.prim(simpul).append(dict(q,material=M.mt[ke_],indices=M._tulis(T[b].astype('<u4').ravel(),5125,'SCALAR',sasaran=34963)))
        if b.all(): M.prim(simpul).remove(q)
        else: q['indices']=M._tulis(T[~b].astype('<u4').ravel(),5125,'SCALAR',sasaran=34963)
    print('ganti bahan',simpul,dari,ke_,n)
def geser_tempelan(M,U,simpul,bahan,syarat,naik):
    """Tempelkan lagi benda kecil (lencana, reflektor, sensor) ke kulit baru: tinggi relatifnya dijaga, paling tinggi `naik`."""
    from pasang import ke,kn,GESER; n=0
    for q in list(M.prim(simpul)):
        if M.nm[q['material']]!=bahan: continue
        X,N,T=M.ambil(q); g=syarat(X)
        if not g.any(): continue
        S=np.c_[np.abs(X[g,0]),X[g,2]+GESER[1],X[g,1]+GESER[0]]; Q,m=U.dekat(S); h=((S-Q)*m).sum(1); h=h-np.median(h); h=np.clip(h,-naik*.5,naik)+naik; R=Q+m*h[:,None]; Y=ke(R); Y[:,0]*=np.where(X[g,0]<0,-1,1); X[g]=Y; q['attributes']=dict(q['attributes'],POSITION=M._tulis(X.astype('<f4'),5126,'VEC3',True)); n+=int(g.sum())
    print('tempelan',simpul,bahan,n); return n
def ikut_tepi(M,simpul,pasangan,U,bahan=None,luruh=None):
    """Geser lampu, kaca, dan kisi lama supaya menempel ke tepi kulit baru.
    pasangan: [(garis lama, garis baru)] berparameter sama; pergeseran tiap titik = rata-rata berbobot jarak dari pergeseran tepi. luruh: jarak pudar (m), kosong = seluruh benda ikut."""
    from pasang import ke,GESER; A=np.vstack([a for a,_ in pasangan]); D=U.dekat(np.vstack([b for _,b in pasangan]))[0]-A; t=cKDTree(A); n=0; mak=0
    for q in list(M.prim(simpul)):
        if bahan is not None and M.nm[q['material']] not in bahan: continue
        X,N,T=M.ambil(q); X=X.astype(float); S=np.c_[np.abs(X[:,0]),X[:,2]+GESER[1],X[:,1]+GESER[0]]; d,i=t.query(S,24); w=1/(d**2+.012**2)**1.5; e=(D[i]*(w/w.sum(1)[:,None])[...,None]).sum(1)
        if luruh: e=e*np.exp(-(d[:,0]/luruh)**2)[:,None]
        e[:,0]*=np.clip(S[:,0]/.02,0,1); Y=ke(S+e); Y[:,0]*=np.where(X[:,0]<0,-1,1); q['attributes']=dict(q['attributes'],POSITION=M._tulis(Y.astype('<f4'),5126,'VEC3',True)); n+=len(X); mak=max(mak,np.linalg.norm(e,axis=1).max())
    print('ikut tepi',simpul,n,'titik, maks mm',round(mak*1000,1))
