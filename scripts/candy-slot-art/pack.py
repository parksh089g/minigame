"""구운 그림을 앱에 실을 모음으로 묶는다: python3 pack.py. OUT(기본 /tmp/candy-slot-art)의 그림을 src/games/candy-slot/art/ 에 담는다.

모음은 sheet-1.webp와 sheet.json, 그리고 따로 쓰는 릴(reel.webp)과 천(felt.webp)이다.
sheet.json의 한 칸은 [x, y, 너비, 높이, 왼쪽 여백, 위 여백, 논리 너비, 논리 높이, 논리 픽셀당 화소].
"""
import json
import os

from PIL import Image

import icons
import symbols

OUT = os.environ.get('OUT', '/tmp/candy-slot-art')
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '../../src/games/candy-slot/art')
LIMIT = 2048

# (이름들, 논리 너비, 논리 높이, 논리 픽셀당 화소)
JOBS = [
    ([f'symbol-{n}' for n in symbols.MODELS], 44, 44, 8),
    (list(symbols.SMALL), 24, 24, 6),
    ([f'icon-{n}' for n in icons.MODELS], 30, 30, 5),
    (['bulb-on', 'bulb-off'], 8, 8, 8),
    (['machine'], 170, 170, 4),
]


def main():
    os.makedirs(DEST, exist_ok=True)
    items = []
    for names, w, h, density in JOBS:
        for name in names:
            image = Image.open(f'{OUT}/{name}.png').convert('RGBA')
            size = (w * density, h * density)
            if image.size != size:
                image = image.resize(size, Image.LANCZOS)
            left, top, right, bottom = image.getbbox()
            items.append((name, image.crop((left, top, right, bottom)), left, top, w, h, density))
    items.sort(key=lambda item: -item[1].height)
    x = y = row = 0
    placed = []
    for item in items:
        image = item[1]
        if x + image.width > LIMIT:
            x, y, row = 0, y + row + 2, 0
        placed.append((item, x, y))
        x += image.width + 2
        row = max(row, image.height)
    width = max(px + it[1].width for it, px, py in placed)
    height = max(py + it[1].height for it, px, py in placed)
    assert height <= LIMIT, height
    sheet = Image.new('RGBA', (width, height))
    index = {}
    for (name, image, left, top, w, h, density), px, py in placed:
        sheet.paste(image, (px, py))
        index[name] = [px, py, image.width, image.height, left, top, w, h, density]
    sheet.save(f'{DEST}/sheet-1.webp', quality=88, alpha_quality=92, method=6)
    Image.open(f'{OUT}/reel.png').convert('RGB').resize((52 * 3, 156 * 3), Image.LANCZOS).save(f'{DEST}/reel.webp', quality=86, method=6)
    Image.open(f'{OUT}/felt.png').convert('RGB').save(f'{DEST}/felt.webp', quality=82, method=6)
    with open(f'{DEST}/sheet.json', 'w') as file:
        json.dump({'frames': index}, file, separators=(',', ':'))
        file.write('\n')
    for name in sorted(os.listdir(DEST)):
        print(name, os.path.getsize(f'{DEST}/{name}') // 1024, 'KB')


main()
