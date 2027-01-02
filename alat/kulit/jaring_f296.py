"""Jaringan kurva dan petak bodi Ferrari 296 GTB (x kanan, s belakang dari as depan, z atas)."""
import os, json, numpy as np
from scipy.ndimage import gaussian_filter1d as gf
import jaring as jr; from jaring import P,R,rata,licin,potong,di,tempel,Jaring,seragam
LAMA=dict(ds=1.30,dz=0.,luar=True)
def halus(L,arah,s=7,n=3):
    """Tarik garis dalam ke permukaan lama searah `arah`, lalu licinkan; ujung tetap."""
    a,b=L[0].copy(),L[-1].copy(); L=L.copy(); L[n:-n]=tempel(L[n:-n],arah); G=gf(L,s,axis=0,mode='nearest'); w=np.clip(np.minimum(np.arange(len(L)),np.arange(len(L))[::-1])/(2.*s),0,1)[:,None]; L=L*(1-w)+G*w; L[0],L[-1]=a,b; return L
def di_atas(Q):
    """Isi tinggi titik (x,s) dari permukaan lama yang menghadap atas."""
    from scipy.spatial import cKDTree
    k=jr.LN[:,2]>.25; t=cKDTree(jr.LX[k][:,:2]); Q=np.array(Q,float); d,i=t.query(Q[:,:2],6); w=1/(d+.005)**2; Q[:,2]=(jr.LX[k][:,2][i]*w).sum(1)/w.sum(1); return Q
def isi_awal(J):
    """Titik isi petak mulai dari permukaan lama (kalau dekat)."""
    V=np.array(J.V); k=np.setdiff1d(np.arange(len(V)),np.concatenate([c['ix'] for c in J.K.values()])); d=jr.LT.query(V[k])[0]; k=k[d<.12]; Q=tempel(V[k]); g=np.linalg.norm(Q-V[k],axis=1)<.12
    for i,q in zip(k[g],Q[g]): J.V[i]=q
    return J
def bangun():
    h={k:np.array(v) for k,v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'garis_f296.json'))).items()}; J=Jaring(); k=J.kurva; p=J.petak; J.tengah=('cK','cN','cD','cA','cJ','cB','cE','cT','cL','cR')
    # ---- kap dengan satu lipatan lunak
    kF=rata(h['kF'],600); R1=di(kF,0,.335); kW=rata(h['kW'],600); R2=di(kW,0,.60); k('kF1',potong(kF,kF[0],R1),3); k('kF2',potong(kF,R1,kF[-1]),2); k('kL',h['kL'],3); k('kS',h['kS'],8); k('kW1',potong(kW,kW[0],R2),3); k('kW2',potong(kW,R2,kW[-1]),5)
    l=licin(R1,*di_atas([(.372,-.64,0),(.455,-.33,0),(.54,-.10,0)]),R2); l=halus(l,(0,0,1)); u=np.linspace(0,1,len(l)); l[:,2]+=.008*np.clip(u/.25,0,1)*np.clip((1-u)/.2,0,1); k('hd',l,8,lipat=lambda t:.55*np.clip(min((t-.02)/.2,(1-t)/.2),0,1))
    c=halus(licin(kF[0],(0,-.70,.66),(0,-.4,.755),kW[0]),(0,0,1)); k('cK',c,8,bobot=.3); p('kap1','kF1','hd','kW1','cK','Kap'); p('kap2','kF2 kL','kS','kW2','hd','Kap')
    # ---- bumper depan
    mA=rata(h['mA'],800); mp=di(mA,0,.640); k('mA1',potong(mA,mA[0],mp),7); k('mA2',potong(mA,mp,mA[-1]),5); k('mB',h['mB'],9); k('cN',h['cN'],5); k('cD',h['cD'],4); k('ck',h['ck'],12)
    aB=rata(h['arB'],600); Aq=di(aB,2,.385); k('aB1',potong(aB,aB[0],Aq),4); k('aB2',potong(aB,Aq,aB[-1]),4); k('nK',h['nK'],2); k('nt',R(h['nt']),1); k('lpB',h['lpB'],6); k('sm2',h['sm2'],2)
    mn=halus(licin(mp,(mp+h['N3'])/2+[0.01,-.02,0],h['N3']),None,3); k('mn',mn,4); tq=halus(licin(mA[-1],(.868,-.60,.358),(.910,-.47,.372),Aq),(1,0,0)); k('tq',tq,3,lipat=lambda t:.9*np.clip(1-t/.75,0,1))
    p('hidung','mA1','mn nt','kF1 kF2 nK','cN','Bumper_Depan'); p('pipi','mA2 tq','aB2','lpB sm2','mn','Bumper_Depan')
    p('dagu','ck','aB1','mB tq','cD','Bumper_Depan')
    # ---- spatbor
    aD=rata(h['arD'],900); AF=di(aD,2,.45); dF=rata(h['dF'],600); F1,Fm=di(dF,2,.45),di(dF,2,.665); k('aD1',potong(aD,aD[0],AF),4); k('aD2',potong(aD,AF,aD[-1]),9); k('sF',h['sF'],1); Fk=potong(dF,dF[0],Fm); Fk=Fk[len(Fk)//2]; k('dF1a',potong(dF,dF[0],Fk),2); k('dF1b',potong(dF,Fk,Fm),2); k('dF2',potong(dF,Fm,F1),3); k('dF3',potong(dF,F1,dF[-1]),4); k('sb',h['sb'],1); k('fa',np.array([F1,AF]),1); k('sm1',h['sm1'],6)
    p('spatbor','kS sF','dF1a dF1b dF2 fa','-aD2','sm1 sm2','Spatbor_Depan'); p('spatbor_bawah','dF3','sb','-aD1','fa','Spatbor_Depan')
    # ---- pintu: lipatan bahu muncul di belakang, ceruk menuju lubang udara
    Q1,Q2=h['Q1'],h['Q2']; b=licin(Fm,(.94,.72,.668),(.944,1.0,.672),(.942,1.3,.680),(.938,1.55,.685),Q1); b=halus(b,(1,0,0),8); k('bahu',b,10,lipat=lambda t:.55*np.clip((t-.70)/.28,0,1)); k('kB',h['kB'],10); k('pB',h['pB'],10); k('dR1',h['dR1'],7); k('dR2',h['dR2'],2); k('dR3',h['dR3'],2)
    l=licin(Fk,(.925,.72,.735),(.926,1.0,.742),(.90,1.3,.752),(.84,1.55,.765),Q2); l=halus(l,(1,0,0),8); k('lekuk',l,10,lipat=lambda t:.35*np.clip((t-.72)/.25,0,1),bobot=.5)
    p('pintu_lekuk','bahu','dR2','lekuk','-dF1b','Pintu_Kulit'); p('pintu_atas','lekuk','dR3','kB','-dF1a','Pintu_Kulit'); p('pintu_bawah','pB','dR1','bahu','-dF3 -dF2','Pintu_Kulit')
    # ---- samping: lantai ceruk, tiang, pinggul, dek
    H1,H2,H3=h['H1'],h['H2'],h['H3']; k('q1h',np.array([Q1,H1]),2,lipat=.75); k('q2h',np.array([Q2,H3]),2,lipat=.45); k('hC',h['hC'],2); k('hB',h['hB'],2); k('gh',licin(h['G'],(h['G']+H2)/2+[.004,0,.012],H2),2)
    p('lantai','q1h','hC','q2h','dR2','Bodi_Samping'); p('tiang','q2h','hB','gh','dR3','Bodi_Samping')
    bh=licin(H2,*di_atas([(.835,2.1,0),(.868,2.3,0),(.885,2.5,0),(.886,2.7,0),(.876,2.9,0),(.856,3.1,0)]),h['T1']); bh=halus(bh,(.5,0,.87),9); k('bh',bh,10); k('hA',h['hA'],4); aR=rata(h['arR'],900); k('aR',aR,23); k('sl',h['sl'],2); k('sl2',h['sl2'],3); k('ek',R(h['ek']),5); p('pinggul','aR','ek','dR1 q1h hA bh','-sl2 -sl','Bodi_Samping')
    k('bp',h['bp'],2); k('tT',h['tT'],2,lipat=1.); k('lr',h['lr'],3); kc=rata(h['kc'],600); k('kc',kc,5); k('dS',h['dS'],4); p('dek','gh bh','tT','lr kc dS','bp','Bodi_Samping')
    # ---- atap dan jembatan
    k('aF',h['aF'],6); k('aS',h['aS'],6); k('aR_',h['aR'],6); a0,a1=h['aF'][0],h['aR'][0]; am=halus(licin((0,1.822,1.164),(.25,1.812,1.150),(.45,1.782,1.112),h['RA']),(0,0,1),6); k('am',am,6,bobot=.5)
    c=halus(licin(a0,(0,1.2,1.179),(0,1.5,1.189),am[0]),(0,0,1)); k('cA',c,6,bobot=.3); k('cJ',np.array([am[0],(am[0]+a1)/2+[0,0,.001],a1]),3,bobot=.3); p('atap','aF','aS','am','cA','Bodi_Atap'); p('jembatan','am','lr','aR_','cJ','Jembatan')
    # ---- tutup belakang dan bibir ekor
    k('bF',h['bF'],6); k('bR',h['bR'],6,lipat=1.); k('cB',licin(h['bF'][0],(0,3.20,.873),(0,3.31,.880),h['bR'][0]),4,bobot=.5); p('dek_belakang','bF','dS','bR','cB','Bagasi')
    k('eb1',potong(h['eb'],h['eb'][0],di(h['eb'],0,.66)),6); k('eb2',potong(h['eb'],di(h['eb'],0,.66),h['eb'][-1]),2); k('cE',np.array([h['eb'][0],h['bR'][0]]),1); k('et',R(h['et']),1); p('bibir','eb1 eb2','et','bR -tT','cE','Bagasi')
    # ---- buntut
    k('tp1',h['tp1'],4); k('tp2',h['tp2'],1); k('tp3',h['tp3'],3); k('tp4',h['tp4'],1); k('gA',h['gA'],9); k('gB',h['gB'],10); k('tt',h['tt'],2,lipat=.6); k('cT',np.array([h['gA'][0],h['tp1'][0]]),2); p('fasia_atas','gA','tt','tp1 tp2 tp3 tp4','cT','Bumper_Belakang')
    k('rm1',h['rm1'],7,lipat=1.); k('rm2',h['rm2'],3,lipat=1.); k('cR',np.array([h['rm1'][0],h['gB'][0]]),2); p('fasia_bawah','rm1 rm2','-tt','gB','cR','Bumper_Belakang')
    k('lb1',h['lb1'],7); k('lb2',h['lb2'],5); Lq,Rq=h['Lq'],h['Rq']; lq=licin(Lq,(Lq+Rq)/2+[.025,.02,-.01],Rq); k('lq',lq,3,bobot=.1); k('cL',licin(h['lb1'][0],(0,3.412,.45),h['rm1'][0]),3); p('bawah_ekor','lb1','lq','rm1','cL','Bumper_Belakang')
    k('arE',h['arE'],6); pass; p('sisi_ekor','lb2','arE','-ek','lq rm2','Bumper_Belakang')
    for n in 'hA hB hC dR2 dR3 kc bF bp kB gA gB tp1 tp2 tp3 kL sm1 lpB nK nt mA1 mA2 mB'.split(): J.K[n]['bobot']=4.                 # tepi lubang, kaca, dan lampu harus tepat
    return isi_awal(seragam(J))
PETUNJUK={'*':.02,'kap1':.03,'kap2':.02,'pinggul':.02,'pintu_bawah':.015,'dek':.02,'tiang':.04}
MATI=('lantai',)
CELAH=('dF1a dF1b dF2 dF3','pB','dR1')
