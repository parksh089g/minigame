"""구운 그림을 앱에 실을 모음으로 묶는다: python3 pack.py. OUT(기본 /tmp/fog-art)의 그림을 src/games/fog-harbor/art/ 에 담는다.

모음은 webp 몇 장과 sheet.json이다. sheet.json의 한 칸은 [모음 번호, x, y, 너비, 높이, 왼쪽 여백, 위 여백, 논리 너비, 논리 높이, 논리 픽셀당 화소].
"""
import json
import os

import numpy as np
from PIL import Image

from names import BEASTS, BOSSES, DECOR, HEROES, ICONS, TOWN

OUT = os.environ.get('OUT', '/tmp/fog-art')
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '../../src/games/fog-harbor/art')
LIMIT = 2048

# (묶음, 이름들, 논리 너비, 논리 높이, 논리 픽셀당 화소, 그림자 가장자리를 흐리는 폭)
JOBS = [
    ('town', [f'{b}-{t}' for b in TOWN for t in range(1, 7)], 84, 84, 4, 7),
    ('town', [f'{b}-{t}' for b in ('light', 'lightoff') for t in range(1, 7)], 84, 138, 4, 7),
    ('figure', [f'hero-{h}' for h in HEROES], 48, 54, 6, 7),
    ('figure', [f'beast-{b}' for b in BEASTS], 54, 50, 6, 7),
    ('figure', [f'beast-{b}' for b in BOSSES], 108, 84, 4, 9),
    ('figure', [f'{k}-{i}' for k in ('folk', 'sick') for i in range(6)], 20, 26, 6, 4),
    ('figure', ['plot'], 64, 44, 4, 5),
    ('figure', ['scaffold'], 84, 64, 4, 0),
    ('figure', [f'decor-{d}' for d in DECOR], 34, 40, 6, 5),
    ('figure', ['drift'], 34, 32, 5, 0),
    ('figure', [f'hex-{h}' for h in ('home', 'cleared', 'open', 'dim', 'far')], 44, 44, 4, 0),
    ('figure', [f'icon-{i}' for i in ICONS], 16, 16, 8, 0),
]
SCENES = [('island-152', 84), ('island-123', 84), ('ocean-1', 78), ('ocean-2', 78), ('ocean-3', 78), ('ocean-4', 78), ('field-1', 78), ('field-2', 78), ('field-3', 78), ('field-4', 78), ('field-night', 78)]


def soften(image, reach):
    """그림 끝에서 잘린 그림자를 흐려 없앤다. 물건 자체(불투명한 곳)는 그대로 둔다."""
    a = np.asarray(image).astype(np.float32).copy()
    h, w = a.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(xs, w - 1 - xs), np.minimum(ys, h - 1 - ys)) / reach
    fade = np.clip(edge, 0, 1)
    fade = fade * fade * (3 - 2 * fade)
    solid = np.clip((a[..., 3] / 255 - 0.8) / 0.18, 0, 1)
    a[..., 3] *= fade + (1 - fade) * solid
    a[..., 3][a[..., 3] < 5] = 0
    return Image.fromarray(a.astype(np.uint8))


def main():
    os.makedirs(DEST, exist_ok=True)
    groups = {}
    for folder, names, w, h, density, feather in JOBS:
        for name in names:
            image = Image.open(f'{OUT}/{name}.png').convert('RGBA')
            size = (w * density, h * density)
            if image.size != size:
                image = image.resize(size, Image.LANCZOS)
            if feather:
                image = soften(image, feather * density)
            left, top, right, bottom = image.getbbox()
            groups.setdefault(folder, []).append((name, image.crop((left, top, right, bottom)), left, top, w, h, density))
    sheets, index = [], {}
    for folder, items in groups.items():
        items.sort(key=lambda item: -item[1].height)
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
            name = f'{folder}-{number}'
            sheet = Image.new('RGBA', (max(x + i[1].width for i, x, y in page), max(y + i[1].height for i, x, y in page)))
            for (key, image, left, top, w, h, density), x, y in page:
                sheet.paste(image, (x, y))
                index[key] = [len(sheets), x, y, image.width, image.height, left, top, w, h, density]
            sheet.save(f'{DEST}/{name}.webp', quality=88, alpha_quality=92, method=6)
            sheets.append(name)
    for name, quality in SCENES:
        Image.open(f'{OUT}/{name}.png').convert('RGB').save(f'{DEST}/{name}.webp', quality=quality, method=6)
    with open(f'{DEST}/sheet.json', 'w') as file:
        json.dump({'sheets': sheets, 'frames': index}, file, separators=(',', ':'))
        file.write('\n')
    for name in sorted(os.listdir(DEST)):
        print(name, os.path.getsize(f'{DEST}/{name}') // 1024, 'KB')


main()
