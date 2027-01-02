"""Jaringan kurva dan petak bodi Huracan EVO (x kanan, s belakang dari as depan, z atas)."""
import os, json, struct, numpy as np
from scipy.spatial import cKDTree
H={k:np.array(v) for k,v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'garis_huracan.json'))).items()}; P=lambda *a: np.array(a,float); R=lambda L:np.asarray(L)[::-1]
def lama(f,ds=1.31,dz=.003,bahan=('Cat',),luar=False):
    """Permukaan cat versi lama (sumbu sumber) sebagai petunjuk isi bidang: titik dan normal."""
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); d=b[28+n:]; X,N,F=[],[],[]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5126:'<f4',5123:'<u2',5125:'<u4',5122:'<i2',5120:'i1'}[a['componentType']]; k={'VEC3':3,'SCALAR':1,'VEC4':4,'VEC2':2}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or np.dtype(t).itemsize*k
        r=np.frombuffer(d,np.uint8)[o:]; q=np.lib.stride_tricks.as_strided(r,(a['count'],st),(1*st,1)) ; return np.frombuffer(q[:,:np.dtype(t).itemsize*k].tobytes(),t).reshape(a['count'],k).astype(float)
    for o in j['nodes']:
        if 'mesh' in o and (o['name'].startswith('Slot_') and not 'spion' in o['name'] or o['name']=='Bodi'):
            for q in j['meshes'][o['mesh']]['primitives']:
                if j['materials'][q['material']]['name'] in bahan: X.append(acc(q['attributes']['POSITION'])); N.append(acc(q['attributes']['NORMAL'])); F.append(acc(q['indices']).astype(int).reshape(-1,3)+sum(map(len,X[:-1])))
    X,N=np.vstack(X),np.vstack(N)
    if luar: i=muka_luar(X,np.vstack(F)); X,N=X[i],N[i]
    k=X[:,0]>-1e-4; X,N=X[k],N[k]; return np.c_[X[:,0],X[:,2]+ds,X[:,1]+dz],np.c_[N[:,0],N[:,2],N[:,1]]
def muka_luar(X,T,r=.035):
    """Titik milik muka luar saja: bibir lipatan dan lapisan dalam membelakangi arah rata-rata sekitarnya."""
    g=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); a=np.linalg.norm(g,axis=1); n=g/(a[:,None]+1e-12); c=X[T].mean(1); Q=cKDTree(c).query_ball_point(c,r); ok=np.ones(len(c),bool)
    for _ in range(3):
        M=np.zeros_like(n)
        for i,q in enumerate(Q): q=np.array(q); q=q[ok[q]]; M[i]=(n[q]*(a[q]*np.exp(-((c[q]-c[i])**2).sum(1)*4/r**2))[:,None]).sum(0) if len(q) else n[i]
        ok=(n*M).sum(1)>.5*np.linalg.norm(M,axis=1)
    return np.unique(T[ok])
LX=LN=LT=None
def muat(f,**k):
    """Baca GLB lama; wajib dipanggil sebelum bangun(). ds,dz: letak as depan di sumbu gim."""
    global LX,LN,LT; LX,LN=lama(f,**k); LN=LN/np.linalg.norm(LN,axis=1)[:,None]; LT=cKDTree(LX)
def tempel(Q,arah=None):
    """Tarik titik ke permukaan lama (bidang singgung rata-rata tetangga)."""
    Q=np.atleast_2d(Q).copy()
    for _ in range(4):
        d,i=LT.query(Q,12); w=1/(d+.004)**2; w/=w.sum(1)[:,None]; c=(LX[i]*w[...,None]).sum(1); n=(LN[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]
        if arah is None: Q+=n*((c-Q)*n).sum(1)[:,None]
        else: a=np.array(arah,float); Q+=a*(((c-Q)*n).sum(1)/np.where(np.abs(n@a)<.2,.2,n@a))[:,None]
    return Q
def panjang(L): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]
def rata(L,n): L=np.asarray(L,float); s=panjang(L); t=np.linspace(0,s[-1],n); return np.c_[[np.interp(t,s,L[:,k]) for k in range(3)]].T
def licin(*p,n=80):
    """Kurva spline kubik alami lewat titik-titik."""
    from scipy.interpolate import CubicSpline
    p=np.array(p,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1)**.5)]; return CubicSpline(s,p,bc_type='natural')(np.linspace(0,s[-1],n))
def potong(L,a,b): i,j=(int(np.linalg.norm(L-np.asarray(q),axis=1).argmin()) for q in (a,b)); return L[i:j+1] if i<=j else L[j:i+1][::-1]
def di(L,k,v): L=np.asarray(L); i=int(np.abs(L[:,k]-v).argmin()); return L[i]
def urai(J,nama,putaran=400):
    """Susun ulang titik isi petak yang tepinya menjorok ke dalam dengan persamaan Winslow, supaya garis petak tidak saling menyilang."""
    V=np.array(J.V)
    for n in nama.split():
        G=J.kisi[n]; X=V[G]; c=X[:-1,:-1],X[:-1,1:],X[1:,1:],X[1:,:-1]; f=np.cross(c[2]-c[0],c[3]-c[1]).sum((0,1)); f/=np.linalg.norm(f); a=np.cross(f,[0,0,1.] if abs(f[2])<.9 else [0,1.,0]); a/=np.linalg.norm(a); b=np.cross(f,a); Q=np.stack([X@a,X@b,X@f],2)
        for _ in range(putaran):
            u=(Q[1:-1,2:]-Q[1:-1,:-2])/2; v=(Q[2:,1:-1]-Q[:-2,1:-1])/2; A=(v[...,:2]**2).sum(2)[...,None]; B=(u[...,:2]*v[...,:2]).sum(2)[...,None]; C=(u[...,:2]**2).sum(2)[...,None]; uv=(Q[2:,2:]-Q[2:,:-2]-Q[:-2,2:]+Q[:-2,:-2])/4
            Y=(A*(Q[1:-1,2:]+Q[1:-1,:-2])+C*(Q[2:,1:-1]+Q[:-2,1:-1])-2*B*uv)/(2*(A+C)+1e-12); Q[1:-1,1:-1]+=.7*(Y-Q[1:-1,1:-1])
        X=Q[...,:1]*a+Q[...,1:2]*b+Q[...,2:]*f
        for i,x in zip(G[1:-1,1:-1].ravel(),X[1:-1,1:-1].reshape(-1,3)): J.V[i]=x
    return J
def seragam(J):
    """Samakan arah putar semua petak (tepi bersama harus dilalui berlawanan arah), muka menghadap keluar."""
    from collections import defaultdict
    nm=list(dict.fromkeys(J.nama)); E=defaultdict(list)
    for f,(q,p) in enumerate(zip(J.M,J.nama)):
        for a,b in zip(q,q[1:]+q[:1]): E[(min(a,b),max(a,b))].append((p,a<b))
    T=defaultdict(dict)
    for l in E.values():
        if len(l)==2 and l[0][0]!=l[1][0]: (p,a),(q,b)=l; T[p][q]=T[q][p]=(a==b); assert T[p].get(q)==(a==b)
    V=np.array(J.V); M=np.array(J.M); N=np.array(J.nama); balik={}
    for p0 in nm:
        if p0 in balik: continue
        balik[p0]=False; L=[p0]
        for p in L:
            for q,s in T[p].items():
                if q not in balik: balik[q]=balik[p]^s; L.append(q)
                else: assert balik[q]==balik[p]^s,(p,q)
        k=np.isin(N,L); f=M[k]; g=np.cross(V[f[:,2]]-V[f[:,0]],V[f[:,3]]-V[f[:,1]])*np.array([-1. if balik[p] else 1. for p in N[k]])[:,None]; c=V[f].mean(1); pus=np.c_[c[:,0]*0,np.clip(c[:,1],-.55,2.1),np.full(len(c),.42)]
        if (g*(c-pus)).sum()<0:
            for p in L: balik[p]=not balik[p]
    J.M=[q[::-1] if balik[p] else q for q,p in zip(J.M,J.nama)]; print('petak dibalik:',[p for p in nm if balik[p]]); return J
class Jaring:
    def __init__(m): m.V=[]; m.K={}; m.kisi={}; m.M=[]; m.MP=[]; m.simpul={}; m.nama=[]; m.tengah=('cKap','cHid','atp')
    def titik(m,p,grup):
        for i,(q,g) in m.simpul.items():
            if g==grup and np.linalg.norm(q-p)<.006: return i
        m.V.append(np.array(p,float)); i=len(m.V)-1; m.simpul[i]=(np.array(p,float),grup); return i
    def kurva(m,nama,L,n,t=None,grup='a',lipat=0.,bobot=1.):
        """L garis rapat; n ruas; t pecahan panjang tiap titik; lipat 0..1 atau fungsi(t)."""
        L=np.asarray(L,float); s=panjang(L); t=np.linspace(0,1,n+1) if t is None else np.asarray(t,float); n=len(t)-1; X=np.c_[[np.interp(t*s[-1],s,L[:,k]) for k in range(3)]].T
        ix=[m.titik(X[0],grup)]
        for x in X[1:-1]: m.V.append(x); ix.append(len(m.V)-1)
        ix.append(m.titik(X[-1],grup)); m.K[nama]=dict(ix=ix,L=rata(L,max(200,len(L))),lipat=lipat,bobot=bobot,t=t); return m
    def rantai(m,s):
        o=[]
        for k in s.split(): ix=m.K[k.lstrip('-')]['ix']; ix=ix[::-1] if k[0]=='-' else ix; assert not o or o[-1]==ix[0],(s,k,m.V[o[-1]],m.V[ix[0]]); o+=ix[1:] if o else ix
        return o
    def petak(m,nama,bawah,kanan,atas,kiri,panel=None):
        """bawah A-B, kanan B-C, atas D-C, kiri A-D"""
        a,b,c,d=(m.rantai(s) for s in (bawah,kanan,atas,kiri)); assert len(a)==len(c) and len(b)==len(d) and a[-1]==b[0] and b[-1]==c[-1] and a[0]==d[0] and d[-1]==c[0],(nama,len(a)-1,len(b)-1,len(c)-1,len(d)-1,a[-1]==b[0],b[-1]==c[-1],a[0]==d[0],d[-1]==c[0])
        nu,nv=len(a),len(b); G=-np.ones((nv,nu),int); G[0]=a; G[-1]=c; G[:,0]=d; G[:,-1]=b; X=np.array(m.V); A,B,C,D=(X[q] for q in (a,b,c,d))
        for j in range(1,nv-1):
            for i in range(1,nu-1):
                u=(panjang(A)[i]/panjang(A)[-1]+panjang(C)[i]/panjang(C)[-1])/2; v=(panjang(D)[j]/panjang(D)[-1]+panjang(B)[j]/panjang(B)[-1])/2
                p=(1-v)*A[i]+v*C[i]+(1-u)*D[j]+u*B[j]-((1-u)*(1-v)*A[0]+u*(1-v)*A[-1]+(1-u)*v*C[0]+u*v*C[-1]); m.V.append(p); G[j,i]=len(m.V)-1
        for j in range(nv-1):
            for i in range(nu-1): m.M.append([G[j,i],G[j,i+1],G[j+1,i+1],G[j+1,i]]); m.MP.append(panel or nama); m.nama.append(nama)
        m.kisi[nama]=G; return G
def bangun():
    J=Jaring(); k=J.kurva; h=H
    E0,KS,N0,NB,N3,KK,NC,WC,wB,qF,Dt,D2,Db,Pb,D0,Pu,A0,A1,F1,Mk,Sp,TL,Bk,B3,S1,S2,K1,T,BB,RA,RB,SA,SB,LU,BL,AE,AR0,AR1,AZ,BU,BT,BK_,BD,WT,WTC,RC,kk=(h[q] for q in 'E0 KS N0 NB N3 KK NC WC wB qF Dt D2 Db Pb D0 Pu A0 A1 F1 Mk Sp TL Bk B3 S1 S2 K1 T BB RA RB SA SB LU BL AE AR0 AR1 AZ BU BT BK_ BD WT WTC RC kk'.split())
    tx=lambda L,xs:[float(np.interp(x,L[:,0],panjang(L)/panjang(L)[-1])) for x in xs]
    # ---- kap: lipatan K1/K2 dari dua garis tegas di kap
    hd,wb=rata(h['hdF'],400),rata(h['wsb'],400); R1,R2=di(hd,0,.405),di(wb,0,.330); hd1,hd2=potong(hd,E0,R1),potong(hd,R1,KS); wb1,wb2=potong(wb,WC,R2),potong(wb,R2,wB)
    kr=licin(R1,(.397,-.718,.547),(.381,-.56,.615),(.362,-.40,.68),(.337,-.235,.743),R2); kr[6:-3]=tempel(kr[6:-3],(0,0,1)); from scipy.ndimage import gaussian_filter1d as gf; kr[:,2]=gf(kr[:,2],6,mode='nearest'); kr[0],kr[-1]=R1,R2; u=np.linspace(0,1,len(kr)); naik=.020*np.clip(u/.18,0,1)*np.clip((1-u)/.10,0,1); kr[:,2]+=naik
    k('hdF1',hd1,5,tx(hd1,[0,.062,.124,.21,.31,R1[0]])); k('hdF2',hd2,3); k('wsb1',wb1,5,tx(wb1,[0,.055,.11,.18,.25,R2[0]])); k('wsb2',wb2,3); k('krs',kr,8,lipat=lambda t:np.clip(min((t-.02)/.16,(1-t)/.08),0,1))
    cK=licin(E0,(0,-.64,.592),(0,-.42,.682),WC); cK[4:-4]=tempel(cK[4:-4],(0,0,1)); cK[:,2]=gf(cK[:,2],8,mode='nearest'); cK[0],cK[-1]=E0,WC; k('cKap',cK,8,bobot=.3); k('hdS',h['hdS'],8); k('nk',h['nk'],1)
    J.petak('kap1','hdF1','krs','wsb1','cKap','Kap'); J.petak('kap2','hdF2','hdS','wsb2','krs','Kap')
    # ---- hidung dan pipi
    cN=licin(NC,(0,-.985,.395),(0,-.935,.438),(0,-.897,.462),E0); k('cHid',cN,3); k('lpC',h['lpC'],5); k('lkB',R(h['lkB']),4,lipat=1.); k('hlJ',R(h['hlJ']),3); lip=rata(h['lip'],500); l1,l2=potong(lip,KK,Sp),potong(lip,Sp,Mk); k('lip1',l1,4); k('lip2',l2,4,lipat=1.)
    J.petak('hidung','lpC lkB','hlJ','hdF1 hdF2 nk','cHid','Bumper_Depan')
    k('hlL',h['hlL'],5); k('fT',h['fT'],3); k('arM',h['arM'],4); J.petak('pipi','lip1 lip2','arM','hlL fT','lkB','Bumper_Depan')
    k('oT',R(h['oT']),3); k('tb',np.array([TL,Bk]),2); k('arB',R(h['arB']),5); k('bB',h['bB'],4); J.petak('pipi_bawah','lip2','arB','bB','oT tb','Bumper_Depan')
    k('kk1',h['kk1'],4); k('s21',np.array([S2,S1]),2); k('s1k',np.array([S1,K1]),2); kbk=licin(K1,(.785,-.745,.1585),Bk); k('kbk',kbk,2); J.petak('bingkai','s1k kbk','-tb','-kk1','-s21','Bumper_Depan')
    # ---- spatbor, pintu
    dF=rata(h['dF1'],300); Fc=di(dF,2,.668); k('hlU',h['hlU'],8); k('ar1',h['ar1'],6); k('wq',np.array([wB,qF]),2); k('kA',h['kA'],2); k('dFa',potong(dF,Dt,Fc),2); k('dFb',potong(dF,Fc,F1),1); k('fa',np.array([F1,A1]),1)
    J.petak('spatbor','-nk hdS','wq kA dFa dFb fa','fT ar1','hlU','Spatbor_Depan'); k('dF2',h['dF2'],4); k('dp',np.array([D0,Pu]),1); k('ar2',h['ar2'],4); J.petak('spatbor_bawah','dF2','dp','ar2','fa','Spatbor_Depan')
    G=lambda *p:np.array(p)-[0,0,0]; bh=licin(Fc,(.895,.60,.652),(.893,.85,.664),(.889,1.18,.692),(.881,1.48,.725),Db); bh[3:-3]=tempel(bh[3:-3],(1,0,0)); bh[:,0]=gf(bh[:,0],8,mode='nearest'); bh[0],bh[-1]=Fc,Db
    k('bahu',bh,9,lipat=lambda t:np.clip((t-.06)/.22,0,1)); k('kB',h['kB'],9); k('dR1',h['dR1'],2); J.petak('pintu_atas','bahu','-dR1','kB','-dFa','Pintu_Kulit')
    P2=h['dRa'][-1]; k('dRa',h['dRa'],3); k('dRb',h['dRb'],2); k('pB',h['pB'],9); J.petak('pintu_bawah','pB','-dRb -dRa','bahu','-dF2 -dFb','Pintu_Kulit')
    # ---- ceruk bahu, samping belakang, atap
    k('k2',h['k2'],5); k('kb',np.array([kk,BB]),2); k('bE2',R(h['bE2']),5,lipat=1.); J.petak('ceruk','k2','kb','bE2','dR1','Bodi_Samping')
    hc=licin(BB,(.838,2.46,.872),(.850,2.62,.866),(.835,2.80,.862),(.745,3.02,.862),(.60,3.18,.852),SB); hc[3:-8]=tempel(hc[3:-8],(.5,0,.87)); hc=gf(hc,7,axis=0,mode='nearest'); hc[0],hc[-1]=BB,SB
    k('hc',hc,7,lipat=lambda t:.75*np.clip((1-t)/.5,0,1),bobot=.15); k('bE1',h['bE1'],4); k('K3',h['K3'],11); k('rTs',h['rTs'],2); k('se1',h['se1'],1); k('se2',h['se2'],1); J.petak('dek','bE1 hc','-se2 -se1','K3','rTs','Bodi_Samping')
    k('lmE',h['lmE'],5); k('lub',np.array([LU,BL]),1); k('sm',h['sm'],4); ar=rata(h['arR'],900); k('arA',potong(ar,AR1,AE),20); k('sr',h['sr'],5)
    J.petak('pinggul','arA','-sm -lub','-dRa bE2 hc lmE','-sr','Bodi_Samping')
    k('wst',h['wst'],6); k('wsS',h['wsS'],7); lm=licin(WT,(.585,1.05,1.095),(.570,1.35,1.108),(.545,1.65,1.092),RA); lm[3:-3]=tempel(lm[3:-3],(0,0,1)); lm=gf(lm,7,axis=0,mode='nearest'); lm[0],lm[-1]=WT,RA; kTo=rata(h['kTo'],900); k('lam',lm,9,bobot=.05); k('rE',h['rE'],6); k('atp',h['atp'],9); k('kTo',potong(kTo,qF,T),16)
    J.petak('atap','wst','lam','rE','atp','Bodi_Atap'); J.petak('pilar','kTo','rTs','wsS lam','-wq','Bodi_Atap')
    # ---- bumper belakang
    BU2=BU+(BK_-BT)*.25; bD=rata(h['bD'],300).copy(); w=np.linspace(0,1,300)[:,None]**6; bD=bD*(1-w)+(BU2)*w; k('bT',h['bT'],5); k('bL',h['bL'],3); k('bD',R(bD),5); k('bu',np.array([BU,BU2]),2); k('tk',np.array([BT,BK_]),2,lipat=.9); k('kd',np.array([BK_,BD]),5); k('az',np.array([BD,AZ]),3); k('arZ',potong(ar,AE,AZ),3)
    J.petak('sirip_ekor','bD','-tk','bT','-bu','Bumper_Belakang'); J.petak('sudut_ekor','az','-arZ -sm','bL','-kd -tk','Bumper_Belakang')
    # ---- ambang samping dengan saluran ke lubang udara (terpisah: tepinya memang celah panel)
    g=dict(grup='b'); O1,O2,O3,O4=P(.884,1.752,.378),P(.925,1.985,.246),P(.934,1.935,.213),P(.884,1.514,.239); D0_=D0*.68+Pu*.32+[.004,0,0]; am=rata(h['amB'],600); am1,am2=di(am,1,1.50),di(am,1,1.90)
    k('pB_',h['pB'],9,**g); k('r1',licin(D0_,(.921,.80,.212),(.904,1.15,.228),O4),9,lipat=1.,**g); k('amA',potong(am,Pu,am1),9,**g); k('amM',potong(am,am1,am2),3,**g); k('amC',potong(am,am2,AR0),5,**g); k('d1',np.array([D0,D0_]),1,**g); k('d2',np.array([D0_,Pu]),2,**g); k('p4',np.array([Pb,O4]),1,**g); k('o4a',licin(O4,(O4+am1)/2+[.016,0,.002],am1),2,**g)
    J.petak('amb1','r1','-p4','pB_','-d1','Ambang'); J.petak('amb2','amA','-o4a','r1','-d2','Ambang')
    k('dRb_',R(h['dRb']),3,**g); k('o41',licin(O4,(.882,1.63,.305),O1),3,**g); k('p1',np.array([P2,O1]),1,**g); J.petak('dinding','o41','-p1','dRb_','-p4','Ambang')
    k('o43',licin(O4,(.915,1.72,.222),O3),3,**g); k('o3a',licin(O3,(O3+am2)/2+[.010,0,.0],am2),2,**g); J.petak('lantai','amM','-o3a','o43','-o4a','Ambang')
    k('o12',licin(O1,(.908,1.870,.332),O2),3,**g); k('o23',np.array([O2,O3]),1,**g); k('sr_',h['sr'],5,**g); k('arC',R(potong(ar,AR0,AR1)),7,**g); J.petak('sirip','amC','-arC','sr_','-o3a -o23 -o12 -p1','Ambang')
    J.K['krs']['longgar']=.9; return seragam(J)
