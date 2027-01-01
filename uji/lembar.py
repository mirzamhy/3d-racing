# Menyusun foto menjadi satu lembar: python uji/lembar.py <keluaran> <kolom> <foto...>
import sys
from PIL import Image
o,k,*F=sys.argv[1:]; k=int(k); G=[Image.open(f).convert('RGB') for f in F]; w=1920//k; h=round(w*G[0].height/G[0].width)
s=Image.new('RGB',(w*k,h*-(-len(G)//k)))
for i,g in enumerate(G): s.paste(g.resize((w,h),Image.LANCZOS),((i%k)*w,(i//k)*h))
s.save(o,quality=90)
