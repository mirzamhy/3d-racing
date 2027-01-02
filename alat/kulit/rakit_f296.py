"""Membangun ulang kulit Ferrari 296 GTB dari jaringan garis bodi.

git show 31d597d:assets/models/ferrari_296.glb > lama.glb
python alat/kulit/rakit_f296.py lama.glb baru.glb

Cara kerjanya sama dengan rakit.py (Huracan): kaca, lampu, kisi, kabin, spion, dan kolong diambil dari lama.glb, semua panel cat dibuat baru.
"""
import sys,numpy as np
import jaring,jaring_f296 as jf,pelat,kulit,pasang,rinci as rc
from kulit import Kumpul,sat
SLOT=dict(Kap='Slot_kap_standar',Bumper_Depan='Slot_bemper_asli',Spatbor_Depan='Slot_spatbor_asli',Pintu_Kulit='Slot_pintu_asli',Bodi_Samping='Slot_samping_asli',Bodi_Atap='Slot_atap_asli',Jembatan='Slot_atap_asli',Bagasi='Slot_bagasi_asli',Bumper_Belakang='Slot_buritan_asli')
BINGKAI='kc bF hA hB hC gA gB tp1 tp2 tp3 tp4 kL sm1 lpB nK nt mA1 mA2 mB bp kB aF aS aR_ kW1 kW2'.split()
def pil(c,a,b,n=40):
    """Kapsul datar di bidang samping: pusat (s,z), setengah panjang a, setengah tinggi b."""
    t=np.linspace(0,2*np.pi,n,endpoint=False); return np.c_[np.full(n,.94),c[0]+np.sign(np.cos(t))*(a-b)+b*np.cos(t),c[1]+b*np.sin(t)]
def gagang(k,U,luar,dalam,naik=.0030):
    """Daun gagang rata dengan pintu: dua garis gelap dan permukaan sedikit cembung."""
    L=U.dekat(luar)[0]; D=U.dekat(dalam)[0]; rc.cincin(k,U,L,.0030); q=D.mean(0); R=[];Q=[]
    for f,h in ((1.,.0004),(.97,naik*.7),(.90,naik*.95),(.55,naik),(.02,naik)): X,N=U.dekat(q+(D-q)*f); R.append(X+N*h); Q.append(N)
    R,Q=np.array(R),np.array(Q); tt=lambda A:np.concatenate([A,A[:,:1]],1); u=np.gradient(R,axis=0); v=np.roll(R,-1,1)-np.roll(R,1,1); N=sat(np.cross(u,v)); N=np.where((N*Q).sum(2,keepdims=True)<0,-N,N); N[2:]=Q[2:]; k.kisi('Cat',tt(R),tt(N))
def rakit(H,masuk,keluar):
    pasang.GESER[:]=[0.,1.30]; M=pasang.Mobil(masuk); a=M.segitiga(); K,tepi=kulit.panel(H,bebas=0.,bingkai=BINGKAI)
    for s in dict.fromkeys(SLOT.values()):
        for b in ('Cat','Kb_Lapis','Kb_Lapis_Dalam'): M.buang(s,b)
    U=rc.kulit_dari(H); print('cincin bensin lama',M.buang('Slot_samping_asli','Gelap',lambda lo,hi,n:lo[1]>.93))
    for b in ('Hitam','Gelap','Sarang'): rc.tenggelamkan(M,U,'Slot_samping_asli',b,dalam=.012,jauh=.05,sisi=.02)
    Us=rc.kulit_dari(H,['Bodi_Samping']); c,n=Us.dekat([.637,2.052,.996]); c,n=c[0],n[0]; p=sat(np.cross(n,[0,0,1.])); q=np.cross(n,p); t=np.linspace(0,2*np.pi,72,endpoint=False)[:,None]; rc.cincin(K['Bodi_Samping'],Us,c+(p*np.cos(t)+q*np.sin(t))*.062,.0036)
    Up=rc.kulit_dari(H,['Pintu_Kulit']); gagang(K['Pintu_Kulit'],Up,pil((1.492,.683),.060,.0155),pil((1.492,.683),.0575,.0130))
    semua=lambda X:np.ones(len(X),bool)
    for s in ('Slot_spatbor_asli','Slot_bemper_asli','Slot_bagasi_asli'): rc.geser_tempelan(M,U,s,'T_emblem',semua,.0015)
    rc.geser_tempelan(M,U,'Slot_bagasi_asli','T_Nama2',semua,.0015)
    for p,k in K.items():
        for b,(X,N,T) in k.hasil().items(): M.tambah(SLOT[p],b,*pasang.cermin(pasang.ke(X),pasang.kn(N),T[:,::-1]))
    rc.balik_gambar(M,'Slot_spatbor_asli','T_emblem')
    M.simpan(keluar); print('segitiga',a,'->',M.segitiga()); return M
if __name__=='__main__': jaring.muat(sys.argv[1],**jf.LAMA); rakit(pelat.hitung(jf.bangun(),jf.PETUNJUK,jf.MATI,jf.CELAH),sys.argv[1],sys.argv[2])
