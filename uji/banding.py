"""Menjajarkan acuan (kiri) dan game (kanan), lalu mengukur daerah yang sama di keduanya."""
import colorsys, json, os, sys
import numpy as np
from PIL import Image
dasar = sys.argv[1]
akar = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = Image.open(os.path.join(akar, 'acuan', 'target_senja.png')).convert('RGB').resize((720, 1280))
G = Image.open(dasar + '.jpg').convert('RGB').resize((720, 1280))
kanvas = Image.new('RGB', (1440, 1280)); kanvas.paste(T, (0, 0)); kanvas.paste(G, (720, 0)); kanvas.save(dasar + '_banding.png')
DAERAH = {'langit_atas': (0, 20, 720, 200), 'langit_bawah': (0, 300, 720, 440), 'aspal_dekat': (250, 1000, 550, 1250)}
def ukur(im, k):
    a = np.asarray(im.crop(k), float) / 255; m = a.reshape(-1, 3).mean(0); h, s, v = colorsys.rgb_to_hsv(*m)
    y = a @ [.2126, .7152, .0722]
    return {'rgb': [int(round(c * 255)) for c in m], 'hue': round(h * 360), 'sat': round(float(s), 3), 'terang': round(float(v), 3), 'kontras': round(float(np.percentile(y, 95) - np.percentile(y, 5)), 3)}
h = {k: {'acuan': ukur(T, r), 'game': ukur(G, r)} for k, r in DAERAH.items()}
json.dump(h, open(dasar + '.json', 'w'), indent=1)
for k, v in h.items(): print(k, '\n  acuan', v['acuan'], '\n  game ', v['game'])
