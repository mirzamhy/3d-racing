# python -E -P gedung.py <ac/x> <pt> <dalam> <keluar>: lapisan tekstur gedung: 0-7 fasad, 8-15 tembok & atap, 16-23 isi toko (dua per lapisan)
import sys,glob,os,json,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
X,P,D,O=sys.argv[1:]; os.makedirs(O,exist_ok=True)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype(np.float32); sr=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
Y=np.array([.2126,.7152,.0722],np.float32); N=1024
def buka(f,n,mode='RGB'): return np.asarray(Image.open(f).convert(mode).resize((n,n),Image.LANCZOS),np.float32)/255
def simpan(l,i): Image.fromarray((np.clip(sr(l),0,1)*255+.5).astype(np.uint8)).save(f'{O}/w{i:02d}.jpg',quality=84,subsampling=1)
def simpanN(nr,r,i): a=np.stack([nr[...,0],nr[...,1],r],-1); Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(f'{O}/n{i:02d}.jpg',quality=84,subsampling=0)
def periode(s,cal):
    s=s-s.mean(); f=np.abs(np.fft.rfft(s)); return max(cal,key=lambda c:f[c])
F=['006','018A','019A','020A','021A','023A','024A','025A']; J=json.loads(os.environ.get('JML','{}')); info=[]
for i,n in enumerate(F):
    q=lambda k:glob.glob(f'{X}/Facade{n}/*_{k}.*')[0]
    c=lin(buka(q('Color'),N)); mt=buka(q('Metalness'),N,'L'); ro=buka(q('Roughness'),N,'L'); nr=buka(q('NormalGL'),512); ro5=buka(q('Roughness'),512,'L')
    m=(mt>.5)*1. if n not in('021A','023A','024A','025A') else ((ro<.35))*1.
    kol=periode(m.mean(0),range(4,25)); bar=periode(m.mean(1),range(4,20))
    def fase(s,k):
        L=N/k; z=[np.mean([s[int((j*L+o)%N)] for j in range(k)]) for o in range(int(L))]; z=np.array(z); w=max(3,int(L*.08)); z2=np.convolve(np.r_[z[-w:],z,z[:w]],np.ones(2*w+1)/(2*w+1),'valid'); return int(z2.argmin())
    ox,oy=fase(m.mean(0),kol),fase(m.mean(1),bar); rl=lambda a:np.roll(a,(-oy*a.shape[0]//N,-ox*a.shape[1]//N),(0,1)); c,m,nr,ro5=rl(c),rl(m),rl(nr),rl(ro5)
    y=(c@Y)[...,None]; t=m<.5; mu=y[t].mean(); w=(y+(c-y)*.30)/mu*.5; c=np.where(t[...,None],np.clip(w,0,1),c*1.25); simpan(c,i); simpanN(nr,ro5,i)
    Image.fromarray((m*255).astype(np.uint8)).save(f'{O}/m{i:02d}.png',optimize=True); info.append((n,kol,bar,round(float(m.mean()),2),round(float(mu),3))); print(info[-1],ox,oy)
for i,(n,sat) in enumerate([('painted_plaster_wall',.3),('grey_plaster_02',.3),('concrete_wall_008',.4),('red_brick',.45),('rectangular_facade_tiles',.35),('exterior_wall_cladding_03',.3),('clay_roof_tiles',.5),('corrugated_iron_03',.4)]):
    c=lin(buka(f'{P}/{n}_d.jpg',N)); y=(c@Y)[...,None]; simpan(np.clip((y+(c-y)*sat)/y.mean()*.5,0,1),8+i); a=f'{P}/{n}_a.jpg'; simpanN(buka(f'{P}/{n}_n.jpg',512),buka(a,512)[...,1] if os.path.exists(a) else np.full((512,512),.85,np.float32),8+i); print(n,y.mean().round(3),y.std().round(3),os.path.exists(a))
K=[('phone_shop',.78),('gear_store',.64),('witsand_woolshop',.30),('decor_shop',.40),('comfy_cafe',.20),('bush_restaurant',.33),('warm_bar',.66),('warm_restaurant',.45),('phone_shop',.20),('witsand_woolshop',.70),('decor_shop',.86),('comfy_cafe',.62),('cinema_lobby',.20),('newman_cafeteria',.25),('autoshop_01',.58),('reading_room',.60)]
W,H=1024,512; tx=np.tan(np.radians(50)); u,v=np.meshgrid((np.arange(W)+.5)/W*2-1,(np.arange(H)+.5)/H*2-1); dx,dy,dz=u*tx,-v*tx/2-.06,np.ones_like(u); az=np.arctan2(dx,dz); el=np.arctan2(dy,np.hypot(dx,dz)); lap=[]
for n,x in K:
    a=Image.open(f'{D}/{n}.jpg'); a.draft('RGB',(4096,2048)); a=np.asarray(a.convert('RGB').resize((4096,2048),Image.LANCZOS)); px=((x+az/(2*np.pi))%1)*4095; py=np.clip((.5-el/np.pi)*2047,0,2046); x0=px.astype(int); y0=py.astype(int); fx=(px-x0)[...,None]; fy=(py-y0)[...,None]; x1=(x0+1)%4096
    s=(a[y0,x0]*(1-fx)+a[y0,x1]*fx)*(1-fy)+(a[y0+1,x0]*(1-fx)+a[y0+1,x1]*fx)*fy; l=lin(s/255); l=l*(.26/(l@Y).mean())**.7; lap.append(np.clip(l,0,1))
for i in range(8): simpan(np.concatenate([lap[2*i],lap[2*i+1]],0),16+i)
