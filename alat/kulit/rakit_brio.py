"""Membangun ulang kulit Honda Brio RS dari jaringan garis bodi.

git show 31d597d:assets/models/honda_brio_rs.glb > lama.glb
python alat/kulit/rakit_brio.py lama.glb baru.glb

Kaca, lampu, kisi, kabin, spion, dan kolong diambil dari lama.glb, semua panel cat dibuat baru.
"""
import sys,numpy as np; from scipy.spatial import cKDTree
import jaring,jaring_brio as jb,pelat,kulit,pasang,rinci as rc
from kulit import Kumpul,sat
SLOT=dict(Kap='Slot_kap_standar',Bumper_Depan='Slot_bemper_asli',Spatbor_Depan='Slot_spatbor_asli',Pintu_Depan='Slot_pintu_asli',Pintu_Belakang='Slot_pintu_asli',Samping='Slot_samping_asli',Atap='Slot_atap_asli',Spoiler='Slot_sayap_asli',Bagasi='Slot_bagasi_asli',Bumper_Belakang='Slot_buritan_asli')
BINGKAI='kF1 kF2 kW1 kW2 lmF lmB gB gB2 o1 o2 o3 o4 s1 s2 s3 kB1 kB2 wA1 wA2 pF aF kc1 kc2 lmT lmS lmb bA lpC'.split()
CEKUNG=(((1.280,.794),'Pintu_Depan'),((2.198,.889),'Pintu_Belakang'))    # pusat cekungan gagang (s,z), dari foto kiri dan kanan
def cekung(H,a=.084,b=.058,dalam=.020):
    """Cekungan lonjong di balik gagang pintu: titik kulit didorong ke dalam sepanjang normal."""
    from glb import normal_pecah
    P=H['P3'].copy(); F=H['F3'][:H['nh']*64]; mp=np.repeat(np.array(H['MP']),64); N=normal_pecah(P,H['F3'],H['T3'])[:len(F)]
    for (s,z),p in CEKUNG:
        f=F[mp==p].ravel(); n=N[mp==p].reshape(-1,3); v,i=np.unique(f,return_index=True); r=np.hypot((H['P3'][v,1]-s)/a,(H['P3'][v,2]-z)/b); g=r<1; t=np.clip((1-r[g])/.55,0,1); P[v[g]]-=n[i][g]*(dalam*t*t*(3-2*t))[:,None]
    return dict(H,P3=P)
def segitiga_spion(M,U,h,dalam=.004):
    """Pelat hitam segitiga di kaki spion: mengisi celah antara pilar depan, spatbor, dan garis kaca pintu."""
    rata=jaring.rata; wA,kB=h['wA'],h['kB1']; a=np.vstack([h['s2'][::-1],h['s1'][::-1][1:],wA[wA[:,1]<.64][1:]]); b=np.vstack([h['s3'],kB[kB[:,1]<.56][1:]]); n=40; A=rata(a,n); m=int(n*.72); B=np.vstack([rata(b,m),rata(np.array([b[-1],a[-1]]),n-m+1)[1:]])
    def tenggelam(P): Q,N=U.dekat(P); d=Q-P; d=np.where(np.linalg.norm(d,axis=1)[:,None]<.02,d,0); return P+d-np.c_[np.ones(len(P)),np.zeros(len(P)),np.full(len(P),.35)]*dalam
    A,B=tenggelam(A),tenggelam(B); t=np.linspace(0,1,9)[:,None,None]; G=A*(1-t)+B*t; X=G.reshape(-1,3); i=np.arange(8*n).reshape(8,n)[:,:-1].ravel(); T=np.vstack([np.c_[i,i+1,i+n+1],np.c_[i,i+n+1,i+n]]); f=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    if f[:,0].sum()<0: T=T[:,::-1]; f=-f
    N=np.zeros_like(X); [np.add.at(N,T[:,k],f) for k in range(3)]; N=sat(N+[1e-9,0,0]); M.tambah('Bodi','Plastik_Halus',*pasang.cermin(pasang.ke(X),pasang.kn(N),T[:,::-1]))
def rakit(H,masuk,keluar):
    pasang.GESER[:]=[0.,1.2025]; U=rc.kulit_dari(H); H=cekung(H); M=pasang.Mobil(masuk); a=M.segitiga(); K,tepi=kulit.panel(H,bebas=0.,bingkai=BINGKAI)
    besar=dict(Slot_pintu_asli=5000,Slot_bagasi_asli=1000,Slot_buritan_asli=1000)
    for s in dict.fromkeys(SLOT.values()):
        M.buang(s,'Cat_Hitam' if s=='Slot_atap_asli' else 'Cat',(lambda lo,hi,n,b=besar[s]:n>b) if s in besar else None)
        for b in ('Kb_Lapis','Kb_Lapis_Dalam'): M.buang(s,b)
    print('tutup bensin lama',M.buang('Bodi','Gelap',lambda lo,hi,n:hi[0]<-.76 and lo[2]>1.2 and hi[2]<1.4 and lo[1]>.78)); M.buang('Bodi','Kb_Lapis',lambda lo,hi,n:lo[2]>1.5 and hi[1]>1.05)
    print('segitiga spion lama',M.buang('Bodi','Hitam_Kilap',lambda lo,hi,n:lo[2]+1.2025>.30 and hi[2]+1.2025<.50 and lo[1]>.88 and hi[1]<1.08))
    la,ba=jb.garis(); ps=[(jaring.rata(la[n],60),jaring.rata(ba[n],60)) for n in 'kF lmF lmB gB gB2 o1 o2 o3 o4 kW bA kc1 kc2 kc3 bS lmb lmS lmT lpC aF wA kB1 kB2 s1 s2 s3'.split()]
    for s in ('Slot_lampu_asli','Slot_lampublk_asli'): rc.ikut_tepi(M,s,ps,U)
    rc.ikut_tepi(M,'Slot_bemper_asli',ps,U,luruh=.12); rc.ikut_tepi(M,'Bodi',ps,U,luruh=.05)
    for b in ('Gelap','Karpet_Roda'): rc.tenggelamkan(M,U,'Bodi',b,dalam=.022,jauh=.05,sisi=.03)
    for b in ('Kb_Pilar_Dalam','Kb_Lapis','Kb_Plafon'): rc.buang_tembus(M,U,'Bodi',b)
    rc.buang_tembus(M,U,'Bodi','Frit',batas=-.001,sisi=.004)
    rc.tenggelamkan(M,U,'Slot_lampu_asli','Hitam_Kilap',dalam=.008,jauh=.03,sisi=.012)
    for s,bb in (('Slot_lampu_asli','Gelap Hitam_Kilap Plastik_Halus Sein_Oranye Reflektor Krom Krom_Gelap LED Lensa'),('Slot_lampublk_asli','Gelap Hitam_Kilap Merah_Gelap Asap_Merah LED_Merah Lensa Lensa_Merah'),('Slot_bemper_asli','Gelap Hitam_Kilap')):
        for b in bb.split(): rc.tenggelamkan(M,U,s,b,syarat=lambda X:X[:,1]<1.1,dalam=.006,jauh=.05,sisi=.004)
    segitiga_spion(M,U,ba)
    tp=cKDTree(jaring.rata(ba['pF'],300)); rc.ganti_bahan(M,'Bodi','Kb_Pilar_Dalam','Trim_Gelap',lambda X,f:(tp.query(np.c_[np.abs(X[:,0]),X[:,2]+1.2025,X[:,1]])[0]<.11)&(np.sign(X[:,0])*f[:,0]+.5*f[:,1]-.5*f[:,2]>.1))      # bingkai kaca depan hitam dari luar, sisi kabin tetap abu-abu
    semua=lambda X:np.ones(len(X),bool)
    for b,nk in (('Krom',.0018),('Merah_Emblem',.0036)): rc.geser_tempelan(M,U,'Bodi',b,lambda X:(X[:,2]>1.55)&(X[:,1]>.7)&(X[:,1]<.95),nk)
    rc.geser_tempelan(M,U,'Slot_bagasi_asli','Krom',semua,.003); rc.geser_tempelan(M,U,'Slot_buritan_asli','Cat',semua,.0015)
    for p,k in K.items():
        for b,(X,N,T) in k.hasil().items():
            if b=='Kb_Lapis' and p in ('Bumper_Depan','Spatbor_Depan'): T=T[np.linalg.norm(X[T].mean(1)-ba['lmB'][-1],axis=1)>.17]      # lapisan dalam di ujung sempit lampu menutupi lampu
            M.tambah(SLOT[p],'Cat_Hitam' if p=='Atap' and b=='Cat' else b,*pasang.cermin(pasang.ke(X),pasang.kn(N),T[:,::-1]))
    c,n=U.dekat([.807,2.510,.860]); c,n=c[0],n[0]; p=sat(np.cross(n,[0,0,1.])); q=np.cross(n,p); t=np.linspace(0,2*np.pi,72,endpoint=False)[:,None]; k=Kumpul(); rc.cincin(k,U,c+(p*np.cos(t)+q*np.sin(t))*.057,.0036)
    for b,(X,N,T) in k.hasil().items(): M.tambah('Slot_samping_asli',b,pasang.ke(X)*[-1,1,1],pasang.kn(N)*[-1,1,1],T)          # tutup bensin hanya di kiri
    M.simpan(keluar); print('segitiga',a,'->',M.segitiga()); return M
if __name__=='__main__': jaring.muat(sys.argv[1],**jb.LAMA); rakit(pelat.hitung(jb.bangun(),jb.PETUNJUK,jb.MATI,jb.CELAH,**jb.ATUR),sys.argv[1],sys.argv[2])
