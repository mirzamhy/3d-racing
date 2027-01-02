"""Membangun ulang kulit Huracan EVO dari jaringan garis bodi, lalu memasangnya ke GLB gim.

git show 1d9aa37:assets/models/lamborghini_huracan.glb > lama.glb
python alat/kulit/rakit.py lama.glb baru.glb

lama.glb harus versi sebelum kulit baru: kaca, lampu, kabin, dan kolong diambil dari sana, dan catnya jadi petunjuk lemah isi bidang.
Urutan: jaring (garis dan petak), ccsub (subdivisi dengan lipatan), pelat (energi tekuk terkecil), kulit (celah panel), rinci (gagang, lubang samping, tutup bensin), pasang (tulis GLB).
"""
import sys,numpy as np
import jaring,pelat,kulit,pasang,rinci as rc
SLOT=dict(Kap='Slot_kap_standar',Bumper_Depan='Slot_bemper_asli',Spatbor_Depan='Slot_spatbor_asli',Pintu_Kulit='Slot_pintu_asli',Bodi_Samping='Slot_samping_asli',Ambang='Slot_samping_asli',Bodi_Atap='Slot_atap_asli',Bumper_Belakang='Slot_buritan_asli')
def rakit(H,masuk,keluar):
    M=pasang.Mobil(masuk); a=M.segitiga(); K,tepi=kulit.panel(H)
    for s in dict.fromkeys(SLOT.values()):
        M.buang(s,'Cat',lambda lo,hi,n:n>600); M.buang(s,'Kb_Lapis'); M.buang(s,'Kb_Lapis_Dalam')
        q=M.prim(s); g=[x for x in q if M.nm[x['material']]=='Gelap']
        if g: q.remove(g[-1])                                                 # dasar celah lama
    # tiang dan bilah mulut lama (Tiang_Mulut ikut simpul Bodi)
    print('tiang',M.buang('Bodi','Cat',lambda lo,hi,n:hi[1]<.45 and hi[2]<-1.9),'bilah',M.buang('Slot_bemper_asli','Cat'))
    satu,dua,U=rc.rinci(M,K,H,tepi)
    kecil=lambda x0,x1,y0,y1,z0,z1: lambda X:(np.abs(X[:,0])>=x0)&(np.abs(X[:,0])<=x1)&(X[:,1]>=y0)&(X[:,1]<=y1)&(X[:,2]>=z0)&(X[:,2]<=z1)
    rc.geser_tempelan(M,U,'Slot_bemper_asli','T_emblem',kecil(0,.05,.4,.5,-2.3,-2.1),.0015)
    rc.geser_tempelan(M,U,'Slot_bemper_asli','Gelap',kecil(.74,.80,.39,.43,-2.05,-1.99),.0006)
    rc.geser_tempelan(M,U,'Slot_buritan_asli','Merah',kecil(.85,1.,.45,.6,1.6,1.85),.0012)
    rc.geser_tempelan(M,U,'Bodi','LED_Amber',kecil(.8,1.,.4,.55,-1.85,-1.6),.0012)
    M.ganti('Slot_buritan_asli','Hitam','Gelap',lambda X:X[:,2]<-1.6)
    for p,k in K.items():
        for b,(X,N,T) in k.hasil().items(): M.tambah(SLOT[p],b,*pasang.cermin(pasang.ke(X),pasang.kn(N),T[:,::-1]))
    for D,cm in ((satu,False),(dua,True)):
        for s,l in D.items():
            for k in l:
                for b,(X,N,T) in k.hasil().items(): X,N,T=pasang.ke(X),pasang.kn(N),T[:,::-1]; M.tambah(s,b,*(pasang.cermin(X,N,T) if cm else (X,N,T)))
    M.simpan(keluar); print('segitiga',a,'->',M.segitiga()); return M
if __name__=='__main__': jaring.muat(sys.argv[1]); rakit(pelat.hitung(),sys.argv[1],sys.argv[2])
