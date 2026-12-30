# -*- coding: utf-8 -*-
"""assets/ 의 모든 PNG에서 마젠타 배경 잔재를 픽셀로 잰다. (그림은 고치지 않는다)
사용: python tools/process-magenta-audit.py [대상폴더=assets] [--json out.json]
  hot  = 배경색 그대로에 가까운 픽셀 (R,B가 높고 G가 낮으며 R≈B)  → 무조건 잔재
  edge = 투명 영역/그림 테두리 3px 안쪽에 남은 자홍 기운 픽셀      → 잔선
  pink = 투명 영역 14px 안쪽의 진분홍 픽셀(배경이 비친 불씨). 분홍 꽃이 있는 화투패, 틀이 있는 초상화, 검은 바탕에서 딴 fx 는 뺀다
비율 분모는 불투명 픽셀 수.
"""
import os, sys, json
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

def near(m, n):
    for _ in range(n):
        p = np.pad(m, 1, constant_values=True)
        m = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[1:-1, 1:-1]
    return m

def measure(path):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.int32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    vis = al > 8
    mag = np.minimum(r, b) - g
    hot = vis & (mag > 110) & (np.abs(r - b) < 90) & (np.maximum(r, b) > 150)
    edge = vis & near(~vis, 3) & (mag > 40) & (np.abs(r - b) < 80)
    skip = '/fx/' in path or '/cards/' in path or '/ghosts/' in path
    pink = np.zeros_like(vis) if skip else vis & near(~vis, 14) & (r > 190) & (r - b > 25) & (b - g > 30)
    return int(vis.sum()), int(hot.sum()), int(edge.sum()), int(pink.sum()), hot | edge | pink

def row(p):
    v, h, e, k, m = measure(p)
    return dict(file=p, vis=v, hot=h, edge=e, pink=k, pct=round(100 * int(m.sum()) / max(v, 1), 3))

if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    root = args[0] if args else 'assets'
    files = sorted(os.path.join(d, f).replace('\\', '/') for d, _, fs in os.walk(root) for f in fs if f.lower().endswith('.png'))
    with ProcessPoolExecutor(6) as ex: rows = list(ex.map(row, files, chunksize=8))
    rows.sort(key=lambda x: -x['pct'])
    bad = [r for r in rows if r['hot'] or r['edge'] or r['pink']]
    for r in bad: print('%-36s hot=%6d edge=%6d pink=%6d %7.3f%%' % (r['file'], r['hot'], r['edge'], r['pink'], r['pct']))
    print('검사 %d장 · 잔재 있음 %d장' % (len(rows), len(bad)))
    if '--json' in sys.argv: json.dump(rows, open(sys.argv[sys.argv.index('--json') + 1], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
