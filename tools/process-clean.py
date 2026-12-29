# -*- coding: utf-8 -*-
"""기존 에셋의 마젠타 잔재 제거: 원본 시트(_work/raw)에서 배경을 다시 빼서 같은 자리·같은 크기로 덮어쓴다.
자르는 위치는 옛 process-assets.py 의 key()/bbox 를 그대로 써서 화면 배치가 바뀌지 않는다.
사용: python tools/process-clean.py [--write]   (없으면 _work/r4/art/clean/ 에만 쓴다. --write 는 원본을 old/ 에 남기고 교체)
"""
import os, sys, shutil, importlib.util
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
def load(n):
    sp = importlib.util.spec_from_file_location(n.replace('-', '_'), os.path.join(HERE, n + '.py')); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
R4 = load('process-r4')
# 옛 스크립트는 불러오면 바로 실행되므로 함수 정의 부분만 떼어 쓴다
src = open(os.path.join(HERE, 'process-assets.py'), encoding='utf-8').read()
OLD = {'np': np, 'Image': Image, 'ImageDraw': ImageDraw, 'os': os}
exec(src[src.index('def key('):src.index('def save(')], OLD)
key, bbox_of = OLD['key'], OLD['bbox_of']
RAW = os.path.join(ROOT, '_work', 'raw'); CLEAN = os.path.join(ROOT, '_work', 'r4', 'art', 'clean'); KEEP = os.path.join(ROOT, '_work', 'r4', 'art', 'old')

def runs_of(k, n):   # split_cols 와 같은 경계
    a = (np.asarray(k)[..., 3] > 40).sum(axis=0); on = a > k.height * 0.04; out = []; st = None
    for x, v in enumerate(list(on) + [False]):
        if v and st is None: st = x
        if not v and st is not None: out.append((st, x)); st = None
    out = [r for r in out if r[1] - r[0] > k.width * 0.04]; assert len(out) == n, (len(out), n)
    b = []
    for x0, x1 in out:
        q = bbox_of(k.crop((x0, 0, x1, k.height))); b.append((x0 + q[0], q[1], x0 + q[2], q[3]))
    return b

def job(j):
    kind, raw = j[0], j[1]; im = Image.open(os.path.join(RAW, raw + '.png')).convert('RGB'); res = []
    def out(rel, img):
        p = os.path.join(CLEAN, rel); os.makedirs(os.path.dirname(p), exist_ok=True); img.save(p, optimize=True); res.append(rel)
    if kind == 'cards':
        k = key(im); s = R4.soft_key(im, depth=4, border_only=True)
        boxes = runs_of(k, len(j[2])) if len(j[2]) > 1 else [bbox_of(k)]
        for (x0, y0, x1, y1), n in zip(boxes, j[2]): out('cards/%s.png' % n, R4.resize_pm(s.crop((x0 + 3, y0 + 3, x1 - 3, y1 - 3)), (240, 360)))
    elif kind == 'boss':
        k = key(im); s = R4.soft_key(im, depth=4, border_only=True)
        for b, n in zip(runs_of(k, 5), j[2]): out('ghosts/boss_%s.png' % n, R4.resize_pm(s.crop(b), (160, 160)))
    elif kind == 'granny':
        k = key(im); s = R4.soft_key(im, depth=6)
        for i, (x0, y0, x1, y1) in enumerate(runs_of(k, 4)):
            w, h = x1 - x0, y1 - y0; q = min(w, h); o = x0 + (w - q) // 2
            out('granny/g%d.png' % (i + 1), R4.resize_pm(s.crop((o, y0, o + q, y0 + q)), (160, 160)))
    elif kind == 'grid':
        k = key(im, purge=True); s = R4.soft_key(im); cw, ch = im.width / 4, im.height / 4; size = j[4]
        for r in range(4):
            for c in range(4):
                box = (int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)); b = bbox_of(k.crop(box), 2)
                out('%s/%s%02d.png' % (j[2][0], j[2][1], j[3] + r * 4 + c), R4.fit(s.crop(box).crop(b), (size, size)))
    elif kind == 'ui':
        k = key(im, purge=True); s = R4.soft_key(im, depth=24); out('ui/' + j[2], s.crop(bbox_of(k)))
    elif kind == 'buttons':
        k = key(im, purge=True); s = R4.soft_key(im, depth=12); on = (np.asarray(k)[..., 3] > 40).sum(axis=1) > k.width * 0.05; rs = []; st = None
        for y, v in enumerate(list(on) + [False]):
            if v and st is None: st = y
            if not v and st is not None: rs.append((st, y)); st = None
        rs = [r for r in rs if r[1] - r[0] > k.height * 0.05]
        for (y0, y1), n in zip(rs, j[2]):
            b = bbox_of(k.crop((0, y0, k.width, y1))); out('ui/%s.png' % n, s.crop((b[0], y0 + b[1], b[2], y0 + b[3])))
    return res

JOBS = [('cards', 'm%02d' % m, ['c%02d_%d' % (m, i) for i in range(1, 5)]) for m in range(1, 13)] + [
    ('cards', 'special', ['sp_magnet', 'sp_dokkaebi', 'sp_bomb', 'sp_goldpi']), ('cards', 'cardback', ['back']),
    ('boss', 'bosses', ['eoduksini', 'dokkaebi', 'gumiho', 'reaper', 'yeomra']), ('granny', 'grandma'),
    ('grid', 'icons', ('icons', 'i'), 1, 96), ('grid', 'relics_a', ('relics', 'r'), 1, 128), ('grid', 'relics_b', ('relics', 'r'), 17, 128),
    ('ui', 'ui_panel', 'panel.png'), ('ui', 'ui_banner_ink', 'banner_ink.png'), ('ui', 'ui_banner_scroll', 'banner_scroll.png'), ('ui', 'ui_itemcard', 'itemcard.png'),
    ('ui', 'ui_scroll', 'scroll.png'), ('ui', 'ui_scoreplate', 'scoreplate.png'), ('ui', 'lotto_frame', 'lotto_frame.png'), ('buttons', 'ui_buttons', ['btn_red', 'btn_gold', 'btn_dark', 'btn_iron'])]
SKIP = {'cards/c08_1.png'}   # 따로 다시 뽑은 그림(원본 c08_1_v2, 배경 없음)

if __name__ == '__main__':
    with ProcessPoolExecutor(6) as ex: made = [r for rs in ex.map(job, JOBS) for r in rs if r not in SKIP]
    if '--write' in sys.argv:
        for rel in made:
            d = os.path.join(ROOT, 'assets', rel); o = os.path.join(KEEP, rel)
            if not os.path.exists(o): os.makedirs(os.path.dirname(o), exist_ok=True); shutil.copy2(d, o)
            assert Image.open(d).size == Image.open(os.path.join(CLEAN, rel)).size, rel
            shutil.copy2(os.path.join(CLEAN, rel), d)
    print('%d장 %s' % (len(made), '교체' if '--write' in sys.argv else '시험'))
