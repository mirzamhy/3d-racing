import sys,json,numpy as np
from PIL import Image,ImageFilter
P,O=sys.argv[1:]; R=np.random.default_rng(3); T=512; K,B=4,6; A=np.zeros((B*T,K*T,4),np.float32)
def buka(n): return np.asarray(Image.open(f'{P}/{n}.png').convert('RGBA').resize((T,T),Image.LANCZOS),np.float32)/255
def gigit(a): # tepi potongan bola dibuat tak beraturan
    y,x=np.mgrid[0:T,0:T]; dx,dy=(x-T/2)/T,(y-T/2)/T; r=np.hypot(dx,dy); th=np.arctan2(dy,dx); n=sum(np.sin(th*k+R.uniform(0,6.3))*w for k,w in((3,.4),(5,.3),(9,.3),(17,.22),(31,.15))); lim=.425+.055*n; a=a.copy(); a[...,3]*=(r<np.clip(lim,.3,.497)); return a
def bunga(a): # daun jadi kelopak pucat, warna akhirnya dari instanceColor
    a=a.copy(); c=a[...,:3]; l=c@np.array([.3,.59,.11]); d=c[...,1]>c[...,0]*1.03; l2=np.clip(l/np.percentile(l[(a[...,3]>.5)&d],92),0,1)**.55; c[d]=(np.stack([l2,l2*.97,l2*.95],-1))[d]; c[~d]*=.8; return a
def warna(a,g,s): c=a[...,:3]; l=(c@np.array([.3,.59,.11]))[...,None]; a[...,:3]=np.clip((l+(c-l)*s)*np.array(g),0,1); return a
ub=[]
for i in range(4): ub.append(warna(gigit(buka(f'mahoni_r{i}')),(1.18,1.10,.78),1.05))
for i in range(4): ub.append(warna(gigit(buka(f'angsana_r{i}')),(.90,1.08,.95),.95))
for i in range(4): ub.append(warna(gigit(buka(f'trembesi_r{i}')),(1.0,1.15,.85),1.05))
ub+= [warna(buka(f'mahoni_jauh{i}'),(1.10,1.06,.76),1.05) for i in(0,1)]+[warna(buka(f'angsana_jauh{i}'),(.90,1.05,.95),.95) for i in(0,1)]
ub+= [warna(buka(f'trembesi_jauh{i}'),(1.0,1.12,.85),1.05) for i in(0,1)]+[bunga(buka(f'mahoni_jauh{i}')) for i in(0,1)]
ub+= [bunga(gigit(buka('mahoni_r0'))),bunga(gigit(buka('mahoni_r2'))),buka('semakA_00'),buka('tropis_00')]
for i,a in enumerate(ub): A[(i//K)*T:(i//K+1)*T,(i%K)*T:(i%K+1)*T]=a
al=A[...,3]; c=A[...,:3]*(al[...,None]>.35); w=(al>.35).astype(np.float32); out=c.copy(); pen=w.copy()
for r in (2,4,8,16,32): # lebarkan warna ke bawah alfa supaya mip tidak bertepi hitam
    f=lambda m:np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)),np.float32)/255
    ww=f(w); cc=np.stack([f(c[...,k]) for k in range(3)],-1); z=(pen<.5)&(ww>.02); out[z]=(cc/np.maximum(ww,1e-3)[...,None])[z]; pen[z]=1
out[pen<.5]=(.16,.20,.09)
Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save(f'{O}/atlas.jpg',quality=86,subsampling=1); Image.fromarray((al*255).astype(np.uint8)).resize((K*T,B*T)).save(f'{O}/atlas_a.png',optimize=True)
J={}
for i,n in enumerate(['mahoni','angsana','trembesi']):
    d=json.load(open(f'{P}/{n}.json')); q=lambda v,k:[round(x,k) for p in v for x in p]
    J[n]=dict(C=q(d['C'],2),rad=[round(x,2) for x in d['rad']],isi=d['isi'],L=round(d['L'],2),H=round(d['H'],2),bp=q(d['bp'],2),bn=q(d['bn'],2),bu=q(d['bu'],3)); print(n,d['L'],d['H'],len(d['C']),d['rt'],np.mean(d['rad']))
json.dump(J,open(f'{O}/pohon.json','w'),separators=(',',':'))
L=Image.new('RGB',(K*T//2,B*T//2),(130,150,180)); im=Image.merge('RGBA',[*Image.open(f'{O}/atlas.jpg').split(),Image.open(f'{O}/atlas_a.png')]).resize((K*T//2,B*T//2),Image.LANCZOS); L.paste(im,(0,0),im); L.save(f'{P}/../u/atlas.jpg',quality=85)
