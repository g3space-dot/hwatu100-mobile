# -*- coding: utf-8 -*-
"""나노바나나 원본 시트 → 게임 에셋 후처리 (배경 키잉 · 시트 분할 · 크기 정리만 수행, 그림 생성 없음)
사용: python tools/process-assets.py [RAW_DIR]
"""
import os, sys
if '--force' not in sys.argv:
    sys.exit('4라운드부터 쓰지 않는다: 다시 돌리면 자홍 잔재가 있는 옛 그림으로 덮인다. 배경 빼기는 process-clean.py, 새 그림은 process-r4.py')
sys.argv.remove('--force')
import numpy as np
from PIL import Image, ImageDraw

RAW = sys.argv[1] if len(sys.argv) > 1 else r'Z:/_DEV/_GAMES/200_PROD_01B_ShamanHwatuDarkRitual2D/_work/raw'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'assets')
for d in ['cards', 'ghosts', 'bg', 'ui', 'icons', 'relics', 'fx', 'granny', 'fonts', 'audio']:
    os.makedirs(os.path.join(A, d), exist_ok=True)

def raw(name):
    p = os.path.join(RAW, name + '.png')
    return Image.open(p).convert('RGB') if os.path.exists(p) else None

def key(im, thr=60, tight=34, purge=False):
    """가장자리에서 이어진 배경색(마젠타)을 투명 처리 + 갇힌 배경색 제거"""
    w, h = im.size
    arr = np.asarray(im).astype(np.int32)
    border = np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]])
    bg = np.median(border, axis=0)
    work = im.copy()
    marker = (1, 254, 3)
    for x in range(0, w, 8):
        for y in (0, h - 1):
            if np.abs(arr[y, x] - bg).sum() < thr * 1.5: ImageDraw.floodfill(work, (x, y), marker, thresh=thr)
    for y in range(0, h, 8):
        for x in (0, w - 1):
            if np.abs(arr[y, x] - bg).sum() < thr * 1.5: ImageDraw.floodfill(work, (x, y), marker, thresh=thr)
    wa = np.asarray(work)
    mask = (wa[..., 0] == 1) & (wa[..., 1] == 254) & (wa[..., 2] == 3)
    dist = np.sqrt(((arr - bg) ** 2).sum(axis=2))
    mask |= dist < tight
    rgb = np.asarray(im).astype(np.int32).copy()
    # 가장자리 마젠타 번짐 제거: 투명 영역에 닿은 띠에서 배경색 기운이 남은 픽셀을 깎고, 남은 기운은 색만 눌러준다
    def near(m, n):
        o = m.copy()
        for _ in range(n):
            p = np.pad(o, 1, constant_values=True)
            o = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[1:-1, 1:-1]
        return o
    for _ in range(3):
        band = near(mask, 1) & ~mask
        mag = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
        mask |= band & (mag > 45)
    band = near(mask, 3) & ~mask
    mag = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    fix = band & (mag > 18)
    rgb[..., 2] = np.where(fix, np.minimum(rgb[..., 2], rgb[..., 1] + 12), rgb[..., 2])
    if purge:  # 화면 틀·아이콘: 그림 안쪽에 섞여 남은 배경색 기운까지 붉은 먹빛으로 눌러준다
        mag = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
        hot = (mag > 55) & (rgb[..., 0] > 120)
        rgb[..., 2] = np.where(hot, rgb[..., 1] + 10, rgb[..., 2])
        rgb[..., 0] = np.where(hot, (rgb[..., 0] * 0.7).astype(np.int32), rgb[..., 0])
    alpha = np.where(mask, 0, 255).astype(np.uint8)
    out = np.dstack([rgb.astype(np.uint8), alpha])
    return Image.fromarray(out, 'RGBA')

def bbox_of(im, pad=0):
    a = np.asarray(im)[..., 3] > 40
    ys, xs = np.where(a)
    if len(xs) == 0: return (0, 0, im.width, im.height)
    return (max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + 1 + pad), min(im.height, ys.max() + 1 + pad))

def split_cols(im, n):
    """알파 열 투영으로 가로로 늘어선 n개 조각의 경계 찾기"""
    a = (np.asarray(im)[..., 3] > 40).sum(axis=0)
    on = a > im.height * 0.04
    runs = []; start = None
    for x, v in enumerate(on):
        if v and start is None: start = x
        if not v and start is not None: runs.append((start, x)); start = None
    if start is not None: runs.append((start, len(on)))
    runs = [r for r in runs if r[1] - r[0] > im.width * 0.04]
    if len(runs) != n:
        # 균등 분할 폴백
        x0, _, x1, _ = bbox_of(im); w = (x1 - x0) / n
        runs = [(int(x0 + i * w), int(x0 + (i + 1) * w)) for i in range(n)]
        print('   (균등 분할 폴백)', n)
    out = []
    for (x0, x1) in runs:
        piece = im.crop((x0, 0, x1, im.height)); out.append(piece.crop(bbox_of(piece)))
    return out

def save(im, rel, size=None, fit=False):
    if size:
        if fit:
            im2 = im.copy(); im2.thumbnail(size, Image.LANCZOS)
            canvas = Image.new('RGBA', size, (0, 0, 0, 0)); canvas.paste(im2, ((size[0] - im2.width) // 2, (size[1] - im2.height) // 2)); im = canvas
        else: im = im.resize(size, Image.LANCZOS)
    p = os.path.join(A, rel); im.save(p, optimize=True); return p

done = []
# ── 화투 48장 ──
for m in range(1, 13):
    im = raw('m%02d' % m)
    if im is None: continue
    cards = split_cols(key(im), 4)
    for i, c in enumerate(cards): save(c.crop((3, 3, c.width - 3, c.height - 3)).convert('RGB').convert('RGBA'), 'cards/c%02d_%d.png' % (m, i + 1), (240, 360))
    done.append('m%02d' % m)
im = raw('special')
if im is not None:
    for c, n in zip(split_cols(key(im), 4), ['sp_magnet', 'sp_dokkaebi', 'sp_bomb', 'sp_goldpi']): save(c.crop((3, 3, c.width - 3, c.height - 3)).convert('RGB').convert('RGBA'), 'cards/%s.png' % n, (240, 360))
    done.append('special')
im = raw('cardback')
if im is not None:
    k = key(im); k = k.crop(bbox_of(k)); save(k.crop((3, 3, k.width - 3, k.height - 3)).convert('RGB').convert('RGBA'), 'cards/back.png', (240, 360)); done.append('cardback')

# ── 백귀 초상화 48종 (4×4 시트 3장) + 보스 5 ──
for si, s in enumerate('abc'):
    im = raw('ghosts_' + s)
    if im is None: continue
    w, h = im.size; cw, ch = w / 4, h / 4
    for r in range(4):
        for c in range(4):
            inset = cw * 0.045
            cell = im.crop((int(c * cw + inset), int(r * ch + inset), int((c + 1) * cw - inset), int((r + 1) * ch - inset)))
            save(cell.convert('RGBA'), 'ghosts/g%02d.png' % (si * 16 + r * 4 + c + 1), (128, 128))
    done.append('ghosts_' + s)
im = raw('bosses')
if im is not None:
    for c, n in zip(split_cols(key(im), 5), ['eoduksini', 'dokkaebi', 'gumiho', 'reaper', 'yeomra']): save(c, 'ghosts/boss_%s.png' % n, (160, 160))
    done.append('bosses')

# ── 배경 ──
for n in ['battle', 'title', 'shop', 'victory']:
    im = raw('bg_' + n)
    if im is None: continue
    im.resize((1920, 1080), Image.LANCZOS).save(os.path.join(A, 'bg', n + '.jpg'), quality=90); done.append('bg_' + n)

# ── UI ──
def ui_one(name, out, size=None):
    im = raw(name)
    if im is None: return
    k = key(im, purge=True); k = k.crop(bbox_of(k))
    if size: k = k.resize(size, Image.LANCZOS)
    k.save(os.path.join(A, 'ui', out), optimize=True); done.append(name); print('  ', out, k.size)
ui_one('ui_panel', 'panel.png')
ui_one('ui_banner_ink', 'banner_ink.png')
ui_one('ui_banner_scroll', 'banner_scroll.png')
ui_one('ui_itemcard', 'itemcard.png')
ui_one('ui_scroll', 'scroll.png')
ui_one('ui_scoreplate', 'scoreplate.png')
ui_one('lotto_frame', 'lotto_frame.png')
im = raw('ui_buttons')
if im is not None:
    k = key(im, purge=True); a = (np.asarray(k)[..., 3] > 40).sum(axis=1); on = a > k.width * 0.05
    runs = []; st = None
    for y, v in enumerate(on):
        if v and st is None: st = y
        if not v and st is not None: runs.append((st, y)); st = None
    if st is not None: runs.append((st, len(on)))
    runs = [r for r in runs if r[1] - r[0] > k.height * 0.05]
    for (y0, y1), n in zip(runs, ['btn_red', 'btn_gold', 'btn_dark', 'btn_iron']):
        p = k.crop((0, y0, k.width, y1)); p = p.crop(bbox_of(p)); p.save(os.path.join(A, 'ui', n + '.png'), optimize=True); print('  ', n, p.size)
    done.append('ui_buttons(%d)' % len(runs))

# ── 아이콘/유물 4×4 격자 ──
def grid_icons(name, prefix, folder, start=1, size=96):
    im = raw(name)
    if im is None: return
    k = key(im, purge=True); w, h = k.size; cw, ch = w / 4, h / 4
    for r in range(4):
        for c in range(4):
            cell = k.crop((int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)))
            cell = cell.crop(bbox_of(cell, 2))
            save(cell, '%s/%s%02d.png' % (folder, prefix, start + r * 4 + c), (size, size), fit=True)
    done.append(name)
grid_icons('icons', 'i', 'icons')
grid_icons('relics_a', 'r', 'relics', 1, 128)
grid_icons('relics_b', 'r', 'relics', 17, 128)

# ── VFX 시트 (검은 배경 = additive 합성) ──
for n, size in [('fx_explosion', (1024, 576)), ('fx_flame', (1152, 648)), ('fx_soul', (768, 432))]:
    im = raw(n)
    if im is None: continue
    arr = np.asarray(im).astype(np.int32); arr[arr.sum(axis=2) < 40] = 0
    # 검은 배경을 밝기 기반 알파로 바꾼다 (투명 캔버스 위 additive 합성에서 검은 사각형이 남지 않게)
    lum = arr.max(axis=2)
    alpha = np.clip(lum * 2.2 - 30, 0, 255)
    im = Image.fromarray(np.dstack([arr, alpha]).astype(np.uint8), 'RGBA')
    if n != 'fx_explosion':
        # 한 줄 시트: 내용이 있는 세로 띠만 잘라 낸다
        rows = np.where(arr.sum(axis=(1, 2)) > arr.shape[1] * 30)[0]
        if len(rows): im = im.crop((0, max(0, rows.min() - 4), im.width, min(im.height, rows.max() + 5)))
        im.save(os.path.join(A, 'fx', n[3:] + '.png'), optimize=True)
    else: im.resize(size, Image.LANCZOS).save(os.path.join(A, 'fx', 'explosion.png'), optimize=True)
    done.append(n)

# ── 할머니 표정 4종 ──
im = raw('grandma')
if im is not None:
    for i, c in enumerate(split_cols(key(im), 4)):
        s = min(c.width, c.height); c = c.crop(((c.width - s) // 2, 0, (c.width - s) // 2 + s, s)); save(c, 'granny/g%d.png' % (i + 1), (160, 160))
    done.append('grandma')
print('처리 완료:', ', '.join(done))
