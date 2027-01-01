import sys,numpy as np
from PIL import Image
P,O=sys.argv[1:]; lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
from PIL import ImageFilter
def rata(n,w,r):  # luminans linear dinormalkan ke .5, gelombang rendah diratakan
    a=Image.open(f'{P}/{n}_d.jpg').convert('RGB'); a=a.resize((w,w),Image.LANCZOS); l=lin(np.asarray(a,np.float32)/255)@np.array([.2126,.7152,.0722],np.float32)
    if r:
        t=np.tile(l,(3,3)); k=np.asarray((lambda q:Image.fromarray((q*65535).astype(np.uint16).astype(np.float32)/257).convert('L').filter(ImageFilter.GaussianBlur(r)))(t))[w:2*w,w:2*w]; k=k.astype(np.float32); l=l/k*k.mean()
    return np.clip(l/l.mean()*.5,0,1)
sm=lambda f,k,u:(Image.fromarray((np.stack(k,-1)*255+.5).astype(np.uint8)).save(f,quality=u,subsampling=0),print(f))
W=1536
g=rata('asphalt_04',W,0); g=.5+(g-.5)*1.35; c=rata('asphalt_02',W,260); pl=rata('asphalt_pit_lane',W,200)
sm(f'{O}/aspal_d.jpg',[np.clip(g,0,1),c,pl],80)
m=rata('aerial_asphalt_01',W,0); ar=np.asarray(Image.open(f'{P}/aerial_asphalt_01_a.jpg').convert('RGB').resize((W,W),Image.LANCZOS),np.float32)/255
r2=np.asarray(Image.open(f'{P}/asphalt_02_a.jpg').convert('RGB').resize((W,W),Image.LANCZOS),np.float32)/255
sm(f'{O}/aspal_m.jpg',[m,ar[...,1],r2[...,1]],78)
def nor(n,w,o,q=86): Image.open(f'{P}/{n}_n.jpg').convert('RGB').resize((w,w),Image.LANCZOS).save(f'{O}/{o}_n.jpg',quality=q,subsampling=0)
nor('asphalt_02',1024,'aspal')
def dif(n,w,o,sat=1,t=(1,1,1),mean=None):
    a=np.asarray(Image.open(f'{P}/{n}_d.jpg').convert('RGB').resize((w,w),Image.LANCZOS),np.float32)/255; l=lin(a); y=(l@np.array([.2126,.7152,.0722]))[...,None]; l=y+(l-y)*sat; l=l*np.array(t); 
    if mean: l=l/(l@np.array([.2126,.7152,.0722])).mean()*mean
    l=np.clip(l,0,1); s=np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055); Image.fromarray((s*255+.5).astype(np.uint8)).save(f'{O}/{o}_d.jpg',quality=86); print(o,l.mean((0,1)).round(3))
dif('concrete_pavement_02',1024,'paving',.55,(1,1,1),.5); nor('concrete_pavement_02',1024,'paving')
