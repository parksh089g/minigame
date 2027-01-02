"""구운 그림을 앱에 실을 모음으로 묶는다: python3 pack.py. OUT(기본 /tmp/sprout-art)의 그림을 src/games/sprout-company/art/ 에 담는다.

작은 그림은 webp 모음 몇 장과 sheet.json으로, 방은 단계마다 한 장씩 담는다.
sheet.json의 한 칸은 [모음 번호, x, y, 너비, 높이, 왼쪽 여백, 위 여백, 논리 너비, 논리 높이, 논리 픽셀당 화소].
"""
import json
import os

import numpy as np
from PIL import Image

from sc_names import COMPUTERS, DESK_STYLES, POSES, ROOMS, STAFF
from soften import soften

HERE = os.path.dirname(os.path.abspath(__file__))

OUT = os.environ.get('OUT', '/tmp/sprout-art')
DEST = os.path.join(HERE, '../../src/games/sprout-company/art')
LIMIT = 2048

# (모음, 이름들, 논리 너비, 논리 높이, 논리 픽셀당 화소, 그림자 가장자리를 흐리는 폭)
JOBS = [
    ('figure', [f'staff-{n}-{p}' for n in STAFF for p in POSES], 48, 46, 5, 6),
    ('office', [f'desk-{s}-wide' for s in DESK_STYLES], 68, 24, 5, 0),
    ('office', [f'desk-{s}-narrow' for s in DESK_STYLES], 52, 24, 5, 0),
    ('office', [f'pc-{c}' for c in COMPUTERS], 30, 26, 6, 4),
    ('office', ['prop-plant'], 30, 42, 5, 5),
    ('office', ['prop-coffee'], 28, 40, 5, 5),
    ('office', ['prop-window'], 48, 38, 5, 4),
    ('office', ['prop-window-city'], 58, 40, 5, 4),
    ('office', ['prop-clock'], 20, 20, 5, 2),
    ('office', ['prop-board'], 44, 32, 5, 3),
]
# 방: 논리 224 × 660을 이 배율로 담는다.
ROOM_DENSITY = 3


def lighten_shadow(image, keep):
    """책상 밑의 그림자가 너무 짙으면 칸이 시커멓게 보인다. 그림자(반투명한 곳)만 옅게 한다."""
    a = np.asarray(image).astype(np.float32).copy()
    alpha = a[..., 3] / 255
    shade = alpha < 0.97
    a[..., 3][shade] *= keep
    return Image.fromarray(a.astype(np.uint8))


def main():
    jobs = {}
    for folder, names, w, h, density, feather in JOBS:
        for name in names:
            jobs[name] = (folder, w, h, density, feather)
    os.makedirs(DEST, exist_ok=True)
    groups = {}
    for name, (folder, w, h, density, feather) in jobs.items():
        image = Image.open(f'{OUT}/{name}.png').convert('RGBA')
        size = (w * density, h * density)
        if image.size != size:
            image = image.resize(size, Image.LANCZOS)
        if feather:
            image = soften(image, feather * density)
        if name.startswith('desk-'):
            image = lighten_shadow(image, 0.5)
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
    for name in ROOMS:
        image = Image.open(f'{OUT}/room-{name}.png').convert('RGB')
        image = image.resize((224 * ROOM_DENSITY, 660 * ROOM_DENSITY), Image.LANCZOS)
        image.save(f'{DEST}/room-{name}.webp', quality=82, method=6)
    with open(f'{DEST}/sheet.json', 'w') as file:
        json.dump({'sheets': sheets, 'frames': index}, file, separators=(',', ':'))
        file.write('\n')
    for name in sorted(os.listdir(DEST)):
        print(name, os.path.getsize(f'{DEST}/{name}') // 1024, 'KB')


main()
