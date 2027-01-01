# HDRI Poly Haven (CC0) -> separuh bola atas, u = azimut relatif matahari, v = sqrt(sin tinggi); sandi e = sqrt(x/(1+x))
import sys,numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
def baca(f):
    b=open(f,'rb').read(); i=b.index(b'\n\n')+2; j=b.index(b'\n',i); d=b[i:j].split(); H,W=int(d[1]),int(d[3]); p=j+1
    o=np.zeros((H,W,4),np.uint8); a=np.frombuffer(b,np.uint8)
    for y in range(H):
        p+=4
        for c in range(4):
            x=0
            while x<W:
                n=int(a[p]); p+=1
                if n>128: o[y,x:x+n-128,c]=a[p]; p+=1; x+=n-128
                else: o[y,x:x+n,c]=a[p:p+n]; p+=n; x+=n
    return o[...,:3].astype(np.float32)*np.exp2(o[...,3:].astype(np.float32)-136)
def olah(nama,src,W=4096,H=1024,kecer=1.0):
    im=baca(src); h,w,_=im.shape; L=im@[.2126,.7152,.0722]; k=gaussian_filter(L[:h//2],3); sy,sx=np.unravel_index(k.argmax(),k.shape); el=90-(sy+.5)/h*180; az=(sx+.5)/w*360
    u=(np.arange(W)+.5)/W; v=(np.arange(H)+.5)/H; s=v*v; th=np.arcsin(np.clip(s,0,1)); yy=(0.5-th/np.pi)*h-.5; 
    # u=0.5 -> matahari
    xx=((u-.5)*w+sx)%w; Y,X=np.meshgrid(yy,xx,indexing='ij'); pad=np.concatenate([im,im[:,:4]],1)
    o=np.stack([map_coordinates(pad[...,c],[np.clip(Y,0,h//2-1),X],order=1) for c in range(3)],-1)
    # cakram matahari dibuang: cahaya arah + cakram digambar terpisah
    lum=o@np.array([.2126,.7152,.0722]); acuan=np.median(lum); o*=0.42*kecer/acuan; lum=o@np.array([.2126,.7152,.0722]); mx=6.0; f=np.where(lum>mx,mx/np.maximum(lum,1e-6),1); o*=f[...,None]
    e=np.sqrt(o/(1+o)); Image.fromarray((np.clip(e[::-1],0,1)*255+np.random.rand(*e.shape)-.0).clip(0,255).astype(np.uint8)).save(f'../langit_{nama}.webp',quality=97,method=6)
    def rata(h0,h1,a0,a1): 
        vi=(np.sqrt(h0)*H).astype(int),max(int(np.sqrt(h1)*H),int(np.sqrt(h0)*H)+1); r=np.abs(((u-.5)*360)); m=(r>=a0)&(r<=a1); return np.median(o[vi[0]:vi[1]][:,m].reshape(-1,3),0).round(3)
    print(nama,'matahari tinggi %.1f'%el,'kaki',rata(.01,.05,50,180),'kakiSurya',rata(.01,.06,0,20),'tengah',rata(.2,.35,50,180),'zenit',rata(.85,1,0,180),'rerata',o.reshape(-1,3).mean(0).round(3))
    prev=(np.clip(o[::-1][::2,::2]*.9,0,1)**(1/2.2)*255).astype(np.uint8); Image.fromarray(prev).resize((1400,350)).save(f'../langit_{nama}_p.jpg')
olah(sys.argv[1],sys.argv[2])
