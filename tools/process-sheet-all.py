# -*- coding: utf-8 -*-
"""확인용: 부적 100종을 등급 종이에 얹어 한 장에 모은다 → _work/r4/art/sheet_all.png  (게임에는 쓰지 않는다)
사용: python tools/process-sheet-all.py [출력] [--only r33,r34] [--cols 20]"""
import os, sys, json, math
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = os.path.join(R, 'assets')
def opt(k, d): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
T = json.load(open(os.path.join(R, '_work/r4/talismans.json'), encoding='utf-8')); only = [x for x in opt('--only', '').split(',') if x]
T = [t for t in T if not only or os.path.basename(t['img'])[:-4] in only]
cols = int(opt('--cols', 20)); W, H = 126, 186
S = Image.new('RGBA', (W * cols, H * math.ceil(len(T) / cols)), '#1c1214'); miss = []
P = {n: Image.open(p).convert('RGBA').resize((120, 180), Image.LANCZOS) if os.path.exists(p := os.path.join(A, 'talismans/paper_%d.png' % n)) else Image.new('RGBA', (120, 180), '#444') for n in (1, 2, 3, 4)}
for k, t in enumerate(T):
    x, y = (k % cols) * W + 3, (k // cols) * H + 3; S.alpha_composite(P[t['rarity']], (x, y)); f = os.path.join(R, t['img'])
    if not os.path.exists(f): miss.append(t['img']); continue
    S.alpha_composite(Image.open(f).convert('RGBA').resize((90, 90), Image.LANCZOS), (x + 15, y + 45))
out = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(R, '_work/r4/art/sheet_all.png')
S.convert('RGB').save(out); print('%d종 · 그림 없음 %s' % (len(T), miss))
