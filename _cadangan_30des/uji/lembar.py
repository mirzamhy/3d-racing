# Menyusun beberapa foto uji jadi satu lembar: python lembar.py keluaran.jpg a.jpg b.jpg ...
import sys
from PIL import Image
a=[Image.open(f) for f in sys.argv[2:]]; w,h=1100,int(1100*a[0].height/a[0].width); k=2
s=Image.new('RGB',(w*k,h*((len(a)+1)//k)))
for i,x in enumerate(a): s.paste(x.resize((w,h),Image.LANCZOS),((i%k)*w,(i//k)*h))
s.save(sys.argv[1],quality=88)
