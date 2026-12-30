# -*- coding: utf-8 -*-
"""4라운드 나노바나나 원본 → 게임 에셋 (배경 빼기 · 자르기 · 크기 줄이기만. 그림은 그리지 않는다)

사용: python tools/process-r4.py                 _work/r4/art/jobs-r4.json 을 읽어 _work/raw/r4/ → _work/r4/art/out/
      python tools/process-r4.py --only r4_sheet_a,r4_papers
      python tools/process-r4.py --jobs _work/r4/art/jobs-r4-redo.json      다시 뽑은 것만
      python tools/process-r4.py --publish       out/ 의 결과를 assets/ 로 옮긴다(기존 파일은 old/ 에 보관)
      python tools/process-r4.py --selftest      기존 relics_a.png 로 잘림·잔재 시험

배경 빼기(soft_key): 배경색(자홍 또는 초록)이 섞인 만큼만 알파를 낮추고 섞인 색을 빼낸다.
옛 스크립트처럼 남은 자홍을 검붉게 덧칠하지 않으므로 테두리가 생기지 않는다.
"""
import os, sys, json, shutil
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, '_work', 'r4', 'art')
def opt(k, d): return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OUT = os.path.join(ROOT, opt('--out', '_work/r4/art/out'))

def dilate(m, edge=False):
    p = np.pad(m, 1, constant_values=edge)
    return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | m

def spill_of(rgb, green):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (g - np.maximum(r, b)) if green else (np.minimum(r, b) - g)

def soft_key(im, depth=48, border_only=False, floor=14, hard=0):
    """depth: 배경에서 몇 픽셀 안쪽까지 섞인 색을 풀지. border_only: 그림 안쪽에 갇힌 배경색은 건드리지 않는다(화투패)."""
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    rim = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(rim, axis=0)
    green = bg[1] > max(bg[0], bg[2]) + 60
    full = float(spill_of(bg, green))
    weak = border_only and 40 <= full < 120      # m01 처럼 배경이 장밋빛인 화투 시트
    if full < 120 and not weak: raise ValueError('배경이 자홍도 초록도 아니다: %s' % bg)
    sp = spill_of(rgb, green)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # 배경색과 "같은 결"인지: 자홍이면 R≈B, 초록이면 G만 높다
    kin = np.ones(sp.shape, bool) if green or weak else (np.abs(r - b) < 40 + 0.35 * np.maximum(sp, 0))
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    pure = dist < (36 if weak else 62)
    if border_only:
        seed = np.zeros_like(pure); seed[0] = pure[0]; seed[-1] = pure[-1]; seed[:, 0] = pure[:, 0]; seed[:, -1] = pure[:, -1]
        while True:
            n = dilate(seed) & pure
            if (n == seed).all(): break
            seed = n
        pure = seed
    else:
        trapped = kin & (sp > full * 0.30)      # 엽전 구멍처럼 갇혀 어두워지거나 옅어진 배경
        if not green: trapped |= kin & (sp > 38) & (sp > 0.45 * np.maximum(r, b))
        else: trapped |= (sp > 45) & (sp > 0.6 * g)
        pure |= trapped
    zone = pure.copy()
    grow = kin & (sp > floor)
    for _ in range(depth):
        n = zone | (dilate(zone) & grow)
        if (n == zone).all(): break
        zone = n
    t = np.where(zone, np.clip(sp / full, 0, 1), 0)
    t[dist < 40] = 1 if not border_only else t[dist < 40]
    if border_only: t[pure] = 1
    a = 1 - t
    a = np.where(a < 0.16, 0, a)              # 거의 배경인 픽셀은 버린다
    if hard:                                  # 배경으로 번진 빛(후광)은 배경색을 머금어 분홍 테가 된다 → 잘라 낸다
        solid = a >= hard
        a = np.where(solid, a, np.where(dilate(solid) & (a > 0.45), a, 0))
    safe = np.maximum(a, 0.16)[..., None]
    col = np.where((t > 0)[..., None], (rgb - t[..., None] * bg) / safe, rgb)
    col = np.clip(col, 0, 255)
    # 풀고도 남은 기운은 투명 영역 옆에서만 눌러 준다
    near = a < 0.98
    for _ in range(3): near = dilate(near)
    if not green:
        ex = np.maximum(np.minimum(col[..., 0], col[..., 2]) - col[..., 1] - 10, 0)
        fix = near & (np.abs(col[..., 0] - col[..., 2]) < 80)
        for k in (0, 2): col[..., k] = np.where(fix, col[..., k] - ex, col[..., k])
        red = near & (col[..., 0] - col[..., 2] > 40)     # 붉은 그림 가장자리의 분홍기
        col[..., 2] = np.where(red, np.minimum(col[..., 2], col[..., 1] + 14), col[..., 2])
        if not border_only:                               # 배경이 비쳐 진분홍이 된 불씨·불꽃
            wide = near
            for _ in range(14): wide = dilate(wide)
            ember = wide & (col[..., 0] > 190) & (col[..., 0] - col[..., 2] > 25) & (col[..., 2] - col[..., 1] > 18)
            col[..., 2] = np.where(ember, col[..., 1] * 0.8, col[..., 2])
            glow = wide & (t > 0.04) & (col[..., 0] > 190) & (col[..., 1] > 115) & (col[..., 0] - col[..., 2] > 20) & (col[..., 2] > col[..., 1] * 0.92)   # 금빛 후광이 분홍이 된 곳 → 금빛으로 되돌린다
            col[..., 1] = np.where(glow, np.maximum(col[..., 1], col[..., 0] * 0.78), col[..., 1]); col[..., 2] = np.where(glow, col[..., 0] * 0.45, col[..., 2])
            rosy = (t > 0.04) & (col[..., 0] > 150) & (col[..., 0] - col[..., 2] > 6) & (col[..., 2] > col[..., 1])   # 밝은 그림 둘레의 옅은 분홍 줄
            col[..., 2] = np.where(rosy & wide, col[..., 1] * 0.82, col[..., 2])
    else:
        col[..., 1] = np.where(near, np.minimum(col[..., 1], np.maximum(col[..., 0], col[..., 2]) + 10), col[..., 1])
        mixed = t > 0.05                                  # 배경이 섞인 테두리 픽셀의 풀색 기운
        col[..., 1] = np.where(mixed, np.minimum(col[..., 1], (col[..., 0] + col[..., 2]) * 0.5 + 6), col[..., 1])
    a8 = np.round(a * 255).astype(np.uint8)
    col[a8 == 0] = 0
    return Image.fromarray(np.dstack([col.round().astype(np.uint8), a8]), 'RGBA')

def drop_dust(im, min_px=12):
    """떨어져 나온 먼지 점(아주 작은 조각)을 지운다"""
    a = np.asarray(im).copy(); on = a[..., 3] > 20
    lab = np.zeros(on.shape, np.int32); n = 0
    for y, x in zip(*np.where(on)):
        if lab[y, x]: continue
        n += 1; st = [(y, x)]; lab[y, x] = n; px = []
        while st:
            cy, cx = st.pop(); px.append((cy, cx))
            for ny in range(max(0, cy - 1), min(on.shape[0], cy + 2)):
                for nx in range(max(0, cx - 1), min(on.shape[1], cx + 2)):
                    if on[ny, nx] and not lab[ny, nx]: lab[ny, nx] = n; st.append((ny, nx))
        if len(px) < min_px:
            for p in px: a[p] = 0
    return Image.fromarray(a, 'RGBA')

def bbox(im, thr=40, pad=0):
    a = np.asarray(im)[..., 3] > thr
    ys, xs = np.where(a)
    if not len(xs): return None
    return (max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad), min(im.width, int(xs.max()) + 1 + pad), min(im.height, int(ys.max()) + 1 + pad))

def resize_pm(im, size):
    """알파를 미리 곱해 줄인다(투명 픽셀 색이 가장자리로 번지지 않게)"""
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')

def fit(im, size, margin=0):
    W, H = size; k = min((W - 2 * margin) / im.width, (H - 2 * margin) / im.height)
    s = resize_pm(im, (max(1, round(im.width * k)), max(1, round(im.height * k))))
    c = Image.new('RGBA', size, (0, 0, 0, 0)); c.paste(s, ((W - s.width) // 2, (H - s.height) // 2)); return c

def save_small(im, path, limit):
    """한도(바이트)를 넘으면 색 수만 줄인 PNG로 저장한다"""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)
    for n in (256, 192, 128):
        if os.path.getsize(path) <= limit: break
        im.quantize(n, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)
    return os.path.getsize(path)

def lines(im, axis, n, minfrac=0.03):
    """알파 투영으로 줄지은 조각 n개의 경계. 개수가 안 맞으면 실패로 알린다"""
    on = (np.asarray(im)[..., 3] > 40).sum(axis=axis) > 2
    runs = []; st = None
    for i, v in enumerate(list(on) + [False]):
        if v and st is None: st = i
        if not v and st is not None: runs.append([st, i]); st = None
    runs = [r for r in runs if r[1] - r[0] > len(on) * minfrac]
    if len(runs) != n: raise ValueError('조각 %d개를 기대했는데 %d개가 보인다' % (n, len(runs)))
    return runs

def cut_grid(k, cols, rows):
    """칸마다 자르되, 칸 경계선 위에 그림이 걸쳐 있으면 경고한다. 경계는 기준선 ±7% 안에서 가장 빈 줄로 옮긴다."""
    a = np.asarray(k)[..., 3] > 40; h, w = a.shape; warn = []
    def cuts(sum_, n, size):
        out = [0]
        for i in range(1, n):
            c = size * i / n; r = int(size / n * 0.07 * 2)
            lo = int(c - r); seg = sum_[lo:int(c + r) + 1]; best = np.where(seg == seg.min())[0]
            p = lo + int(best[np.argmin(np.abs(best + lo - c))]); out.append(p)
            if seg.min() > 0: warn.append('경계 %d/%d 에 그림 %dpx' % (i, n, int(seg.min())))
        return out + [size]
    ys = cuts(a.sum(axis=1), rows, h); cells = []
    for r in range(rows):
        xs = cuts(a[ys[r]:ys[r + 1]].sum(axis=0), cols, w)
        for c in range(cols): cells.append(k.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])))
    return cells, warn

def black_key(im):
    """검은 배경 이펙트: 밝기를 알파로 바꾼다(기존 fx 와 같은 방식)"""
    arr = np.asarray(im.convert('RGB')).astype(np.int32); arr[arr.sum(axis=2) < 40] = 0
    al = np.clip(arr.max(axis=2) * 2.2 - 30, 0, 255)
    arr[al == 0] = 0
    return Image.fromarray(np.dstack([arr, al]).astype(np.uint8), 'RGBA')

def run_job(job):
    name = os.path.splitext(os.path.basename(job['out']))[0]; p = job['process']; log = []
    src = os.path.join(ROOT, job['out'])
    if not os.path.exists(src): return name, ['원본 없음'], []
    im = Image.open(src).convert('RGB'); made = []
    def put(rel, img, limit):
        a = np.asarray(img).astype(np.int32); clear = a[..., 3] < 8; near = clear
        if job.get('bg') in ('magenta', 'green') and clear.any():
            for _ in range(3): near = dilate(near)
            left = int((near & ~clear & (a[..., 3] > 60) & (spill_of(a, job['bg'] == 'green') > 40) & ((job['bg'] == 'green') | (np.abs(a[..., 0] - a[..., 2]) < 80))).sum())
            if left: log.append('%s 배경색 잔재 %dpx' % (rel, left))
        if a[..., 3].max() < 40: log.append(rel + ' 비어 있음')
        n = save_small(img, os.path.join(OUT, rel), limit); made.append(rel)
        if n > limit: log.append('%s %dKB 한도 초과' % (rel, n // 1024))
    try:
        if p['kind'] == 'grid':
            cells, warn = cut_grid(soft_key(im, hard=p.get('hard', 0.74)), p.get('cols', 4), p.get('rows', 4)); log += warn
            for i, rel in enumerate(p['files']):
                if not rel: continue
                c = drop_dust(cells[i]); b = bbox(c, pad=2)
                if not b: log.append(rel + ' 빈 칸'); continue
                put(rel, fit(c.crop(b), tuple(p['size']), p.get('margin', 0)), p['limit'])
        elif p['kind'] == 'row':
            k = soft_key(im, depth=6, border_only=True) if p.get('border_only') else soft_key(im); xs = lines(k, 0, len(p['files']))
            for (x0, x1), rel in zip(xs, p['files']):
                c = k.crop((x0, 0, x1, k.height)); c = c.crop(bbox(c, thr=p.get('thr', 128)))
                W, H = p['size']
                img = resize_pm(c, (W, H)) if p.get('stretch', True) else fit(c, (W, H))
                if p.get('tone'):                 # 종이 밝기만 낮춘다. 금빛·먹선은 두고 바탕색만
                    z = np.asarray(img).astype(np.float32).copy(); lo, k0 = p['tone']
                    base = (z[..., 0] > 90) & (z[..., 1] >= lo[0]) & (z[..., 1] <= lo[1])
                    z[..., :3] = np.where(base[..., None], z[..., :3] * np.array(k0), z[..., :3]); img = Image.fromarray(z.round().clip(0, 255).astype(np.uint8), 'RGBA')
                put(rel, img, p['limit'])
        elif p['kind'] == 'one':
            k = soft_key(im, hard=p.get('hard', 0.6)); k = k.crop(bbox(k))
            if p.get('flame'):                    # 불꽃 둘레에 남은 풀색 테 → 짙은 붉은색
                z = np.asarray(k).astype(np.float32).copy(); nr = z[..., 3] < 200
                for _ in range(4): nr = dilate(nr, True)
                g = nr & (z[..., 2] < 70) & (z[..., 1] > z[..., 0] * 0.62) & (z[..., 0] < 215)
                rows = np.arange(z.shape[0])[:, None] < z.shape[0] * p['flame']; g &= rows
                z[..., 0] = np.where(g, np.maximum(z[..., 0], z[..., 1] * 0.95), z[..., 0]); z[..., 1] = np.where(g, z[..., 0] * 0.28, z[..., 1])
                k = Image.fromarray(z.round().clip(0, 255).astype(np.uint8), 'RGBA')
            if p.get('width'): k = resize_pm(k, (p['width'], round(k.height * p['width'] / k.width)))
            elif p.get('stretch'): k = resize_pm(k, tuple(p['size']))
            elif p.get('size'): k = fit(k, tuple(p['size']))
            put(p['files'][0], k, p['limit'])
        elif p['kind'] == 'full':             # 화면을 꽉 채운 그림(배경 빼기 없음). seam: 두 문짝이 만나는 원본 x → 결과의 정가운데로
            w, h = im.size; W, H = p['size']; mid = p.get('seam', w / 2); half = min(mid, w - mid)
            cw = min(2 * half, h * W / H); ch = cw * H / W; top = (h - ch) * p.get('vpos', 0.5)
            c = im.resize((W, H), Image.LANCZOS, box=(mid - cw / 2, top, mid + cw / 2, top + ch))
            if p.get('pixel'):                # 매끈하게 나온 그림을 도트로: 1/pixel 로 줄여 색 수를 줄이고 최근접으로 되키운다
                n = p['pixel']; c = im.resize((W // n, H // n), Image.BOX, box=(mid - cw / 2, top, mid + cw / 2, top + ch))
                c = c.quantize(p.get('colors', 128), Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE).convert('RGB').resize((W, H), Image.NEAREST)
            for rel in p['files']:
                if not rel: continue
                if rel.endswith('.jpg'):
                    f = os.path.join(OUT, rel); os.makedirs(os.path.dirname(f), exist_ok=True); c.save(f, quality=p.get('quality', 90), optimize=True, subsampling=0); made.append(rel)
                    if os.path.getsize(f) > p['limit']: log.append('%s %dKB' % (rel, os.path.getsize(f) // 1024))
                else: put(rel, c.convert('RGBA'), p['limit'])
        elif p['kind'] == 'cells':            # 배경까지 그대로 쓰는 초상화 시트: 칸을 같은 크기로 자르고 구분선만큼 안으로 들인다
            w, h = im.size; cw, ch = w / p['cols'], h / p['rows']; ins = cw * p.get('inset', 0.03)
            for i, rel in enumerate(p['files']):
                if not rel: continue
                x, y = i % p['cols'] * cw, i // p['cols'] * ch
                put(rel, im.resize(tuple(p['size']), Image.LANCZOS, box=(x + ins, y + ins, x + cw - ins, y + ch - ins)).convert('RGBA'), p['limit'])
        elif p['kind'] == 'texture':          # 겹침 질감: 화면을 꽉 채운 검은 바탕 그림
            w, h = im.size; W, H = p['size']; cw = min(w, int(h * W / H)); ch = min(h, int(w * H / W))
            c = im.crop(((w - cw) // 2, (h - ch) // 2, (w - cw) // 2 + cw, (h - ch) // 2 + ch)).resize((W, H), Image.LANCZOS)
            if p.get('inset'):                # 도장처럼 가장자리에서 잘리면 안 되는 것은 안쪽으로 줄여 놓는다
                q = Image.new('RGB', (W, H)); m = c.resize((round(W * p['inset']), round(H * p['inset'])), Image.LANCZOS); q.paste(m, ((W - m.width) // 2, (H - m.height) // 2)); c = q
            c = black_key(c); a = np.asarray(c).copy(); a[..., 3] = (a[..., 3] * p.get('alpha', 1)).astype(np.uint8)
            put(p['files'][0], Image.fromarray(a, 'RGBA'), p['limit'])
        elif p['kind'] == 'fxrow':            # 검은 바탕 세로로 쌓인 이펙트
            k = black_key(im); ys = lines(k, 1, len(p['files']))
            for (y0, y1), rel in zip(ys, p['files']):
                c = k.crop((0, y0, k.width, y1)); c = c.crop(bbox(c, thr=24))
                put(rel, fit(c, tuple(p['size'])), p['limit'])
        elif p['kind'] == 'fx':
            k = black_key(im); k = k.crop(bbox(k, thr=24)); put(p['files'][0], fit(k, tuple(p['size'])), p['limit'])
        elif p['kind'] == 'fxcells':          # 가로 n칸 한 장 유지
            k = black_key(im); xs = lines(k, 0, p['cells'], 0.02); W, H = p['size']; cw = W // p['cells']
            s = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            for i, (x0, x1) in enumerate(xs):
                c = k.crop((x0, 0, x1, k.height)); s.paste(fit(c.crop(bbox(c, thr=24)), (cw, H), 6), (i * cw, 0))
            put(p['files'][0], s, p['limit'])
        else: log.append('모르는 kind ' + p['kind'])
    except Exception as e: log.append('실패: %s' % e)
    return name, log, made

def selftest():
    im = Image.open(os.path.join(ROOT, '_work', 'raw', 'relics_a.png'))
    cells, warn = cut_grid(soft_key(im), 4, 4); d = os.path.join(ART, 'selftest'); os.makedirs(d, exist_ok=True)
    bad = 0
    for i, c in enumerate(cells):
        c = drop_dust(c); a = np.asarray(c)[..., 3] > 40
        touch = int(a[0].sum() + a[-1].sum() + a[:, 0].sum() + a[:, -1].sum()); bad += touch > 0
        save_small(fit(c.crop(bbox(c, pad=2)), (128, 128)), os.path.join(d, 'r%02d.png' % (i + 1)), 40 * 1024)
        if touch: print('r%02d 칸 테두리에 닿음 %dpx' % (i + 1, touch))
    print('시험: 16칸 · 잘린 칸 %d · 경계 경고 %d %s' % (bad, len(warn), warn))

if __name__ == '__main__':
    if '--selftest' in sys.argv: selftest(); sys.exit()
    jobs = json.load(open(os.path.join(ROOT, opt('--jobs', '_work/r4/art/jobs-r4.json')), encoding='utf-8'))
    if '--jobs' not in sys.argv:              # 다시 뽑은 것(jobs-redo*.json)이 원본이 있으면 항상 이긴다
        import glob
        for f in sorted(glob.glob(os.path.join(ART, 'jobs-redo*.json'))):
            for r in json.load(open(f, encoding='utf-8')):
                if not os.path.exists(os.path.join(ROOT, r['out'])): continue
                win = {x for x in r['process']['files'] if x}
                for j in jobs: j['process']['files'] = [None if x in win else x for x in j['process']['files']]
                jobs.append(r)
    if '--only' in sys.argv:
        w = sys.argv[sys.argv.index('--only') + 1].split(','); jobs = [j for j in jobs if os.path.splitext(os.path.basename(j['out']))[0] in w]
    if '--publish' in sys.argv:
        n = 0
        for j in jobs:
            for rel in j['process']['files']:
                if not rel or not os.path.exists(os.path.join(OUT, rel)): continue
                dst = os.path.join(ROOT, 'assets', rel); keep = os.path.join(ART, 'old', rel)
                if os.path.exists(dst) and not os.path.exists(keep): os.makedirs(os.path.dirname(keep), exist_ok=True); shutil.copy2(dst, keep)
                os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copy2(os.path.join(OUT, rel), dst); n += 1
        # src/vfx.js 가 읽는 목록: 실제로 놓인 새 이펙트 그림만 적는다(없는 그림을 불러 404 가 나지 않게)
        fx = os.path.join(ROOT, 'assets', 'fx')
        have = [f for f in ('comet_red.png', 'comet_gold.png', 'ring.png', 'glyph.png') if os.path.exists(os.path.join(fx, f))]
        with open(os.path.join(fx, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as fh: json.dump({'files': have}, fh)
        print('assets/ 로 %d장' % n); sys.exit()
    with ProcessPoolExecutor(6) as ex:
        for name, log, made in ex.map(run_job, jobs): print('%-16s %3d장 %s' % (name, len(made), ' / '.join(log)))
    # 변형 겹침은 종이 넉 장이 모두 덮는 자리에만 남긴다(종이 밖으로 삐져나오지 않게)
    papers = [os.path.join(OUT, 'talismans', 'paper_%d.png' % n) for n in (1, 2, 3, 4)]
    for j in jobs:
        if not j['process'].get('mask'): continue
        f = os.path.join(OUT, j['process']['files'][0])
        if not os.path.exists(f): continue
        if not all(map(os.path.exists, papers)): print('종이가 아직 없어 겹침을 못 오렸다:', j['process']['files'][0]); continue
        m = np.min([np.asarray(Image.open(p).convert('RGBA'))[..., 3] for p in papers], axis=0)
        a = np.asarray(Image.open(f).convert('RGBA')).copy(); a[..., 3] = np.minimum(a[..., 3], m); a[a[..., 3] == 0] = 0
        save_small(Image.fromarray(a, 'RGBA'), f, j['process']['limit'])
