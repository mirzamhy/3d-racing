"""Jaringan kurva dan petak bodi Honda Brio RS 2023 (x kanan, s belakang dari as depan, z atas)."""
import os, json, numpy as np
from scipy.spatial import cKDTree
import jaring as jr; from jaring import P,R,rata,licin,potong,di,tempel,Jaring,seragam
from jaring_f296 import halus,di_atas,isi_awal
LAMA=dict(ds=1.2025,dz=0.,luar=True,bahan=('Cat','Cat_Hitam'))
def di_sisi(Q):
    """Isi lebar titik (s,z) dari permukaan lama yang menghadap samping."""
    k=(jr.LN[:,0]>.5)&(jr.LX[:,0]>.55); t=cKDTree(jr.LX[k][:,1:]); Q=np.array(Q,float); d,i=t.query(Q[:,1:],10); w=1/(d+.01)**2; Q[:,0]=(jr.LX[k][:,0][i]*w).sum(1)/w.sum(1); return Q
def lipatan(a,T,b,geser,n=200):
    """Garis lipat samping dari a ke b lewat (s,z) T, digeser keluar/masuk sebesar geser(t)."""
    L=licin(a,*di_sisi([(0,*q) for q in T]),b,n=n); D=di_sisi(L); from scipy.ndimage import gaussian_filter1d as gf; x=gf(D[:,0],12,mode='nearest'); t=np.linspace(0,1,n); w=np.clip(np.minimum(t,1-t)/.12,0,1); x=x+geser(t); L=L.copy(); L[:,0]=L[:,0]*(1-w)+x*w; return L
def kedalaman(h,data,ubah,tetap,pus,tanda,dt,z0,jauh=.10):
    """Ratakan kedalaman garis hasil ukur: jari-jari terhadap sumbu tegak di s=pus dicocokkan ke satu permukaan halus r(sudut,z).
    Posisi sudut dan tinggi tetap. Titik dekat `tetap` tidak bergeser."""
    import itertools
    pol=lambda c: (np.arctan2(c[:,0],tanda*(c[:,1]-pus)),np.hypot(c[:,0],c[:,1]-pus),(c[:,2]-z0)/.3)
    ix=[(i,j) for i,j in itertools.product(range(dt+1),range(4)) if i+j<=dt]; A=lambda t,z: np.c_[[t**(2*i)*z**j for i,j in ix]].T
    t,r,z=pol(np.vstack([rata(h[n],60) for n in data.split()])); M=A(t,z); c=np.linalg.lstsq(np.r_[M,.003*len(t)**.5*np.eye(len(ix))],np.r_[r-r.mean(),np.zeros(len(ix))],rcond=None)[0]; T=np.array([h[n] for n in tetap.split()]); o=dict(h)
    for n in ubah.split():
        L=rata(h[n],200); t,rr,z=pol(L); u=np.clip(np.linalg.norm(L[:,None]-T[None],axis=2).min(1)/jauh,0,1); w=u*u*(3-2*u); b=rr+(A(t,z)@c+r.mean()-rr)*w; L=L.copy(); L[:,0],L[:,1]=b*np.sin(t),pus+tanda*b*np.cos(t); o[n]=L
    return o
def sudut_kaca(h):
    """Pertemuan kap, pilar depan, spatbor, pintu, dan segitiga spion: diukur ulang dari empat foto (dua sisi, selisih sekitar 5 mm)."""
    A,B,C=h['kS'][-1],np.array([.696,.256,.9905]),np.array([.739,.332,.9877]); D0,D,D2,E,G=(np.array(v) for v in ((.753,.254,.9225),(.762,.226,.893),(.767,.227,.874),(.773,.247,.8635),(.781,.418,.882)))
    wA,pF,kB,dF=rata(h['wA'],1200),rata(h['pF'],600),rata(h['kB1'],600),rata(h['dF'],600); FD=np.array([.787,.414,.842]); B2,C2=B+[-.002,.005,.006],C+[-.002,.006,.006]          # B2, C2: sisi pilar dari celah pilar-spatbor
    L=kB.copy(); w=np.clip(1-(kB[:,1]-kB[0,1])/.45,0,1)[:,None]; L+=(G-kB[0])*w*w*(3-2*w); F=dF.copy(); w=np.clip((dF[:,2]-.55)/(dF[0,2]-.55),0,1)[:,None]; F+=(FD-dF[0])*w*w*(3-2*w)
    return dict(kA=licin(A,B,C),pA=licin(B2,C2),s1=licin(C,D0),s2=licin(D0,D,D2,E),s3=licin(E,(.778,.33,.872),G),dFa=licin(FD,G),dF=F,kB1=L,FD=FD,D1=G,wA=np.vstack([licin(C2,(.716,.483,1.108),(.691,.603,1.183),wA[wA[:,1]>.88][0]),wA[wA[:,1]>.881]]),pF=np.vstack([licin(B2,(.672,.385,1.077),pF[pF[:,1]>.55][0]),pF[pF[:,1]>.551]]))
def garis():
    """-> garis hasil ukur (tempat lampu dan kaca lama duduk) dan garis yang kedalamannya sudah diratakan."""
    h={k:np.array(v) for k,v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'garis_brio.json'))).items()}; lama=dict(h)
    h['a1'],h['d3'],h['Bb']=h['arR'][-1],h['bb2'][0],h['bb2'][-1]; h=kedalaman(h,'gB gB2 lmB sm1 o1 o2 arB','gB gB2 lmB o1 o2','LC FT',.3,-1,4,.45); h=kedalaman(h,'kF lmF','kF lmF','LC KL',.3,-1,3,.8,.05); h=kedalaman(h,'bA bS bB kc2 kc3 lmb lmS lmT ekS bb2 arE','bA bS bB kc2 kc3 lmb lmS lmT ekS bb2','S1 W a1 d3 Bb',2.2,1,4,.8)
    kW=rata(h['kW'],500); kW[:,2]=.985; h['kW']=kW                       # tepi belakang kap datar setinggi 0,985 m (foto depan, dua kamera)
    h.update(sudut_kaca(h))
    for a,n,i in (('GC','gB',-1),('GU','gB2',-1),('Fd','o1',-1),('KL','kF',-1),('S1','kc2',0),('LT','kc3',-1),('LmT','lmT',0),('LmB','lmS',0)): h[a]=h[n][i]
    return lama,h
def bangun():
    _,h=garis(); J=Jaring(); k=J.kurva; p=J.petak; J.tengah=('cK','cB','cP','cQ','cR','cG','cA','cY','cL','cU')
    # ---- titik lipatan di tepi pintu
    dF,dM,dR=rata(h['dF'],600),rata(h['dM'],700),rata(h['dR'],900); FD,FE,DM0,DMb,Db,W=(h[q] for q in 'FD FE DM0 DMb Db W'.split()); Mc,MF=di(dF,2,.715),di(dF,2,.59); Mu,Ml=di(dM,2,.893),di(dM,2,.418); Ru,Rl=di(dR,2,1.125),di(dR,2,.490)
    # ---- kap: lipatan lunak dari sudut kaca ke lampu
    kF=rata(h['kF'],700); q1=di(kF,0,.43); kW=rata(h['kW'],500); q2=di(kW,0,.44); k('kF1',potong(kF,kF[0],q1),4); k('kF2',potong(kF,q1,kF[-1]),4); k('kS',h['kS'],6,lipat=.85); k('kW1',potong(kW,kW[0],q2),4); k('kW2',potong(kW,q2,kW[-1]),4); baris=[0,.07,.17,.32,.52,.76,1.]
    k('kr',halus(licin(q1,(.468,-.41,.876),(.472,-.277,.920),(.463,-.133,.952),(.449,.0,.974),q2),(0,0,1)),6,baris,lipat=lambda t:.5*np.clip(min((t-.1)/.5,(1-t)/.1),0,1),bobot=.6)
    c=licin(kF[0],(0,-.70,.787),(0,-.60,.848),(0,-.42,.915),(0,-.20,.962),kW[0]); k('cK',c,6,baris,bobot=.5); p('kap1','kF1','kr','kW1','cK','Kap'); p('kap2','kF2','kS','kW2','kr','Kap')
    # ---- spatbor depan: lipatan bahu lewat di atas lengkung roda
    aD=rata(h['arD'],900); AR0=aD[0]; Am=aD[:450][np.abs(aD[:450,2]-.56).argmin()]; k('dFa',h['dFa'],1); k('kA',h['kA'],2); k('s1',h['s1'],1); k('s2',h['s2'],3); k('s3',h['s3'],2); k('lmF',h['lmF'],3); k('sm1',h['sm1'],3); k('dF1',potong(dF,FD,Mc),2); k('dF2',potong(dF,Mc,MF),2); k('dF3',potong(dF,MF,FE),5); k('afb',h['afb'],1); k('arD1',potong(aD,AR0,Am),5); k('arD2',potong(aD,Am,aD[-1]),14); k('fa',np.array([Am,MF]),1)
    k('krF',lipatan(h['LC'],[(-.12,.705),(.05,.698),(.25,.702)],Mc,lambda t:.003*t),14,[(v+.285)/(.685) for v in (-.285,-.22,-.155,-.09,-.025,.04,.10,.135,.165,.19,.215,.237,.26,.32,.40)],lipat=lambda t:.7*np.clip((t-.25)/.6,0,1))
    p('spatbor_atas','krF','-dF1 dFa','kS kA s1 s2 s3','-lmF','Spatbor_Depan'); p('spatbor_roda','-arD2','fa -dF2','krF','-sm1','Spatbor_Depan'); p('spatbor_bawah','dF3','afb','-arD1','-fa','Spatbor_Depan')
    # ---- pintu: lipatan bahu naik ke ujung kaca belakang, lipatan bawah naik dari sudut depan
    k('dFb',h['dFb'],1); k('dM1',potong(dM,DM0,Mu),3); k('dM2',potong(dM,Mu,Ml),7); k('dM3',potong(dM,Ml,dM[-1]),1); k('dR1',potong(dR,dR[0],Ru),3); Rs,Rq=di(dR,2,.950),di(dR,2,.78); k('dR2a',potong(dR,Ru,Rs),2); k('dR2c',potong(dR,Rs,Rq),2); k('dR2b',potong(dR,Rq,Rl),3); k('dR3',potong(dR,Rl,dR[-1]),1)
    k('pB1',h['pB1'],9); k('pB2',h['pB2'],6); k('kB1',h['kB1'],9); k('kB2',h['kB2'],6); at,bw=.005,-.009
    k('kU1',lipatan(Mc,[(.8,.786),(1.2,.853)],Mu,lambda t:at),9,lipat=.8); k('kU2',lipatan(Mu,[(1.7,.945),(2.0,1.018)],Ru,lambda t:at*(1-t**3)),6,lipat=lambda t:.8*np.clip((1-t)/.3,0,1))
    k('kL1',lipatan(FE,[(.65,.349),(1.05,.381)],Ml,lambda t:bw*np.clip(t/.3,0,1)),9,lipat=lambda t:.7*np.clip((t-.05)/.3,0,1)); k('kL2',lipatan(Ml,[(1.65,.442),(1.85,.466)],Rl,lambda t:bw),6,lipat=.7)
    p('depan_bawah','pB1','-dM3','kL1','-dFb','Pintu_Depan'); p('depan_tengah','kL1','-dM2','kU1','-dF3 -dF2','Pintu_Depan'); p('depan_atas','kU1','-dM1','kB1','-dF1 dFa','Pintu_Depan')
    p('belakang_bawah','pB2','-dR3','kL2','-dM3','Pintu_Belakang'); p('belakang_tengah','kL2','-dR2b -dR2c -dR2a','kU2','-dM2','Pintu_Belakang'); p('belakang_atas','kU2','-dR1','kB2','-dM1','Pintu_Belakang')
    # ---- sisi belakang, pilar, rel atap
    S1,LmT=h['S1'],h['LmT']; wA=rata(h['wA'],1200); iW=len(wA)//3; Wt=wA[iW:][np.abs(wA[iW:,1]-2.0).argmin()]; aS=rata(h['aS'],1000); Rp=di(aS,1,2.0); k('wA1',potong(wA,wA[0],Wt),15); k('wA2',potong(wA,Wt,wA[-1]),8); k('pF',h['pF'],7); k('aS1',potong(aS,aS[0],Rp),8); k('aS2',potong(aS,Rp,aS[-1]),3); k('pA',h['pA'],8); k('wr',licin(Wt,(Wt+Rp)/2+[.012,0,.012],Rp),8,bobot=.2)
    k('arR',h['arR'],9); k('ekS',h['ekS'],2); k('db',h['db'],2); k('lmS',h['lmS'],2); k('lmT',h['lmT'],3); k('kc2',h['kc2'],2); k('kc3',h['kc3'],3); k('sS',h['sS'],1); k('sT',h['sT'],3); k('kc1',h['kc1'],1)
    k('bh',lipatan(Rs,[(2.50,.963)],LmT,lambda t:0*t),5,lipat=lambda t:.25+.5*t); LmB=h['LmB']; k('hq',halus(licin(Rq,(Rq+LmB)/2+[.012,0,.02],LmB),(1,0,0)),5,bobot=.1); k('ws',halus(licin(W,(W+S1)/2+[.02,.02,.02],S1),(.7,.3,.6)),8,bobot=.1)
    p('sisi_roda','arR','ekS','-dR3 -dR2b hq','-db','Samping'); p('sisi','hq','lmS','bh','-dR2c','Samping'); p('pilar_bawah','bh lmT','-kc3 -kc2','ws','-dR2a -dR1','Samping'); p('pilar','wA2','ws','aS2 sS sT kc1','wr','Samping'); p('rel','wA1','wr','pF aS1','-pA','Samping')
    # ---- atap hitam dan spoiler
    k('aF',h['aF'],8); k('aR',h['aR'],8); c=halus(licin(h['aF'][0],*di_atas([(0,1.1,0),(0,1.5,0),(0,2.0,0)]),h['aR'][0]),(0,0,1)); k('cA',c,11,bobot=.5); p('atap','aF','aS1 aS2','aR','cA','Atap')
    k('lpA',h['lpA'],8,lipat=1.); k('lpB',h['lpB'],8,lipat=1.); k('lpC',h['lpC'],8); k('cY',licin(h['aR'][0],(0,2.67,1.403),h['lpA'][0]),4); k('cL',np.array([h['lpA'][0],h['lpB'][0]]),1); k('cU',np.array([h['lpB'][0],h['lpC'][0]]),1); k('t1',np.array([h['ST'],h['T2']]),1); k('t2',np.array([h['T2'],h['lpC'][-1]]),1)
    p('spoiler','aR','sS sT','lpA','cY','Spoiler'); p('bibir','lpA','t1','lpB','cL','Spoiler'); p('bawah_spoiler','lpB','t2','lpC','cU','Spoiler')
    # ---- pintu bagasi
    bS=rata(h['bS'],700); bS=potong(bS,bS[np.linalg.norm(bS-h['LT'],axis=1).argmin()],bS[-1]).copy(); bS[0]=h['LT']; bB=rata(h['bB'],500); Tx=di(bB,0,.285); k('bA',h['bA'],6); k('bS2',bS,5); k('bB1',potong(bB,bB[0],Tx),4); k('bB2',potong(bB,Tx,bB[-1]),2); c=licin(h['bB'][0],*[(0,y,z) for y,z in ((2.992,.72),(2.984,.80),(2.976,.866),(2.969,.95),(2.960,.99))],h['bA'][0]); k('cG',c,8,bobot=.5); p('bagasi','bB1 bB2','-bS2 -kc3','bA','cG','Bagasi')
    # ---- bumper belakang dengan ceruk pelat
    p1=h['p1']; k('pl1',h['pl1'],4,lipat=1.); k('pl2',h['pl2'],3,lipat=1.); k('pi1',h['pi1'],4,lipat=.9); k('pi2',h['pi2'],3,lipat=.9); k('bb0',h['bb0'],4); k('bb01',h['bb01'],1); k('bb2',h['bb2'],6); k('arE',h['arE'],4); k('lmb',h['lmb'],4); k('tx',licin(p1,(p1+Tx)/2+[0,.004,0],Tx),3,bobot=.2)
    k('cP',np.array([h['pl1'][0],(h['pl1'][0]+h['bB'][0])/2+[0,.003,0],h['bB'][0]]),3,bobot=.4); k('cR',np.array([h['pi1'][0],h['pl1'][0]]),1); k('cQ',np.array([h['bb0'][0],h['pi1'][0]]),3)
    p('atas_pelat','pl1','tx','bB1','cP','Bumper_Belakang'); p('sudut_belakang','bb2','arE ekS','bB2 lmb','-pl2 tx','Bumper_Belakang'); p('rim_pelat','pi1 pi2','bb01','pl1 pl2','cR','Bumper_Belakang'); p('lantai_pelat','bb0','-pi2','pi1','cQ','Bumper_Belakang')
    # ---- bumper depan
    aB=rata(h['arB'],700); Aq=di(aB,2,.45); k('arB1',potong(aB,aB[0],Aq),3); k('arB2',potong(aB,Aq,aB[-1]),4); k('gB',h['gB'],3); k('gB2',h['gB2'],2); k('lmB',h['lmB'],7,[0,.17,.34,.50,.65,.79,.91,1]); k('o1',h['o1'],5); k('o2',h['o2'],7); k('o3',h['o3'],3); k('o4',h['o4'],4); k('o5',h['o5'],2); k('o6',h['o6'],7); k('ab',h['ab'],2)
    Fd,GU,FT,FO,Aa=(h[q] for q in 'Fd GU FT FO Aa'.split()); k('fg',halus(licin(Fd,(Fd+GU)/2+[.01,-.02,0],GU),(0,1,0),4),4,bobot=.2); k('ft',halus(licin(FT,(FT+Aq)/2+[.02,-.03,0],Aq),(.7,-.7,0),4),3,bobot=.3); k('fo',halus(licin(FO,(FO+Aa)/2+[.02,-.02,0],Aa),(.7,-.7,0),4),3,lipat=lambda t:.5*(1-t),bobot=.3); k('cB',h['cB'] if 'cB' in h else licin(h['o1'][0],(0,-.753,.42),(0,-.751,.447),(0,-.735,.470),h['gB'][0]),4)
    p('palang','o1','fg','gB gB2','cB','Bumper_Depan'); p('pipi','o2 ft','arB2','lmB sm1','fg','Bumper_Depan'); p('sudut','fo','arB1','ft','-o3','Bumper_Depan'); p('bilah','o6','ab','-o4 fo','-o5','Bumper_Depan')
    for n in 'kF1 kF2 lmF lmB gB gB2 o1 o2 o3 o4 kB1 kB2 wA1 wA2 pF aF kc1 kc2 lmT lmS lmb bA lpC'.split(): J.K[n]['bobot']=3.                                  # tepi kaca, lampu, dan kisi harus tepat
    for n in 'bS2 kc3 bB1 bB2 dR1 dR2a dR2b dR2c dR3 dF1 dF2 dF3 dFa dFb db ekS kS kA s1 s2 s3 sS sT aS2'.split(): J.K[n]['bobot']=3.                         # celah panel
    for n in 'kA s1 s2 s3'.split(): J.K[n]['longgar']=.03
    for n in 'fg hq ws wr fa'.split(): J.K[n].update(bobot=.5,longgar=.03)                         # garis bantu: bentuknya ikut energi tekuk
    for n in 'kF1 kF2 lmF lmB gB gB2 cB o1 o2 o3 o4 o5 o6 bA bS2 kc2 kc3 bB1 bB2 cG pl1 pl2 bb2 lmb lmS lmT ekS kc1 sS sT'.split(): J.K[n]['longgar']=LONGGAR    # kedalaman garis hasil ukur foto kurang pasti: biar energi tekuk yang meratakan
    return isi_awal(jr.urai(seragam(J),' '.join(JANGKAR)))
LONGGAR=.10
PETUNJUK={'*':.05,'atap':.02,'rel':.02,'spatbor_atas':.4,'spatbor_roda':.15,'pilar':.10,'pilar_bawah':.15,'sisi':.08,'kap1':.5,'kap2':.5,'depan_tengah':.03,'belakang_tengah':.03}
JANGKAR=dict(pipi=.005,pilar=.03,pilar_bawah=.03,spatbor_atas=.01)          # petak bertepi cekung: susunan titiknya ditahan agar tidak terlipat
ATUR=dict(jangkar=JANGKAR)
MATI=('bawah_spoiler','bibir','rim_pelat')
CELAH=('dF1 dF2 dF3','dM1 dM2 dM3','dR1 dR2a dR2c dR2b dR3','pB1 pB2','lmF','lmB')
