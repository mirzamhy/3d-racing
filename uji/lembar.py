# Menyusun foto kokpit menjadi satu lembar: python uji/lembar.py <folder> <akhiran> <keluaran> [potong]
import sys
from PIL import Image
d,a,o=sys.argv[1:4]; c=len(sys.argv)>4; N=['bmw_m4_gt3','ferrari_296_gt3','lamborghini_huracan_gt3','mercedes_amg_gt3']
s=Image.new('RGB',(1920,1110))
for i,n in enumerate(N):
    m=Image.open(f'{d}/{n}_{a}.jpg')
    if c: w,h=m.size; m=m.crop((int(w*.32),int(h*.5),int(w*.32)+int(w*.36),int(h*.5)+int(w*.36*555/960)))
    s.paste(m.resize((960,555),Image.LANCZOS),((i%2)*960,(i//2)*555))
s.save(o,quality=91)
