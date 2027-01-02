"""구운 그림을 앱에 실을 모음으로 묶는다: python3 pack.py. OUT(기본 /tmp/garden-art)의 그림을 src/games/garden-guard/art/ 에 담는다.

작은 그림(벌레, 동료, 물건, 아이콘)은 sprites-N.webp 몇 장에 모으고, 바탕(풀밭, 텃밭, 울타리)은 따로 둔다.
sheet.json의 한 칸은 [모음 번호, x, y, 너비, 높이, 왼쪽 여백, 위 여백, 논리 너비, 논리 높이, 논리 픽셀당 화소].
"""
import json
import os

import numpy as np
from PIL import Image, ImageEnhance

from bugs import BUGS, SIZE as BUG_SIZE
from friends import ALLIES, H as ALLY_H, W as ALLY_W
from things import SIZE as THING_SIZE

OUT = os.environ.get('OUT', '/tmp/garden-art')
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '../../src/games/garden-guard/art')
LIMIT = 2048

# (파일 이름, 모음의 이름, 논리 너비, 논리 높이, 논리 픽셀당 화소, 그림자 가장자리를 흐리는 폭)
JOBS = [
    *((f'bug-{b}', b, BUG_SIZE[b], BUG_SIZE[b], 5, 4) for b in BUGS),
    ('mound', 'mound', BUG_SIZE['mound'], BUG_SIZE['mound'], 5, 4),
    *((f'ally-{a}', f'ally-{a}', ALLY_W, ALLY_H, 5, 4) for a in ALLIES),
    *((name, name, w, h, min(d, 6), 0) for name, (w, h, _, d) in THING_SIZE.items()),
]
# 바탕: (파일 이름, 논리 너비, 논리 높이, 화소, webp 품질, 투명)
# 마지막 값은 빛깔을 얼마나 짙게 할지다(구운 빛이 바랜 풀빛을 봄빛으로 살린다).
BACKDROPS = [('field', 240, 480, 3, 80, False, 1.45), ('garden', 240, 112, 3, 84, False, 1.1), ('fence', 248, 26, 4, 88, True, 1.0)]


def soften(image, reach, haze=26, shade=1.0):
    """그림 끝에서 잘린 그림자를 흐려 없앤다. 물건 자체(불투명한 곳)는 그대로 둔다.
    그림자 받이가 칸 전체에 남기는 옅은 어스름(haze 아래)은 지우고, 그림자는 shade만큼 옅게 한다."""
    a = np.asarray(image).astype(np.float32).copy()
    solid = np.clip((a[..., 3] / 255 - 0.8) / 0.18, 0, 1)
    shadow = np.clip((a[..., 3] - haze) / (255 - haze), 0, 1) * 255 * shade
    a[..., 3] = solid * a[..., 3] + (1 - solid) * np.minimum(a[..., 3], shadow)
    h, w = a.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(xs, w - 1 - xs), np.minimum(ys, h - 1 - ys)) / reach
    fade = np.clip(edge, 0, 1)
    fade = fade * fade * (3 - 2 * fade)
    a[..., 3] *= fade + (1 - fade) * solid
    a[..., 3][a[..., 3] < 12] = 0
    return Image.fromarray(a.astype(np.uint8))


def main():
    os.makedirs(DEST, exist_ok=True)
    for name in os.listdir(DEST):
        os.remove(os.path.join(DEST, name))
    items = []
    for file, key, w, h, density, feather in JOBS:
        image = Image.open(f'{OUT}/{file}.png').convert('RGBA')
        size = (w * density, h * density)
        if image.size != size:
            image = image.resize(size, Image.LANCZOS)
        if feather:
            image = soften(image, feather * density)
        left, top, right, bottom = image.getbbox()
        items.append((key, image.crop((left, top, right, bottom)), left, top, w, h, density))
    items.sort(key=lambda item: -item[1].height)
    sheets, index = [], {}
    x = y = row = 0
    page = []
    pages = [page]
    for item in items:
        image = item[1]
        if x + image.width > LIMIT:
            x, y, row = 0, y + row + 2, 0
        if y + image.height > LIMIT:
            page, x, y, row = [], 0, 0, 0
            pages.append(page)
        page.append((item, x, y))
        x += image.width + 2
        row = max(row, image.height)
    for number, page in enumerate(pages, 1):
        name = f'sprites-{number}'
        sheet = Image.new('RGBA', (max(x + i[1].width for i, x, y in page), max(y + i[1].height for i, x, y in page)))
        for (key, image, left, top, w, h, density), x, y in page:
            sheet.paste(image, (x, y))
            index[key] = [len(sheets), x, y, image.width, image.height, left, top, w, h, density]
        sheet.save(f'{DEST}/{name}.webp', quality=88, alpha_quality=92, method=6)
        sheets.append(name)
    for name, w, h, density, quality, alpha, vivid in BACKDROPS:
        image = Image.open(f'{OUT}/{name}.png').convert('RGBA' if alpha else 'RGB')
        if vivid != 1:
            image = ImageEnhance.Brightness(ImageEnhance.Color(image).enhance(vivid)).enhance(1.03)
        image = image.resize((w * density, h * density), Image.LANCZOS)
        if alpha:
            image = soften(image, density, 20, 0.55)
            image.save(f'{DEST}/{name}.webp', quality=quality, alpha_quality=90, method=6)
        else:
            image.save(f'{DEST}/{name}.webp', quality=quality, method=6)
    with open(f'{DEST}/sheet.json', 'w') as file:
        json.dump({'sheets': sheets, 'frames': index}, file, separators=(',', ':'))
        file.write('\n')
    for name in sorted(os.listdir(DEST)):
        print(name, os.path.getsize(f'{DEST}/{name}') // 1024, 'KB')


main()
