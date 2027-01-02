"""구운 그림을 앱에 실을 모음으로 묶는다: python3 pack.py. OUT(기본 /tmp/cloud-art)의 그림을 src/games/cloud-tower/art/ 에 담는다.

모음은 webp 몇 장과 sheet.json이다. sheet.json의 한 칸은 [모음 번호, x, y, 너비, 높이, 왼쪽 여백, 위 여백, 논리 너비, 논리 높이, 논리 픽셀당 화소].
하늘(sky-0~2)은 빛깔과 별을 여기서 그리고 구운 구름을 얹어 통째로 한 장씩 담는다.
"""
import json
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from names import FOES, ICONS

OUT = os.environ.get('OUT', '/tmp/cloud-art')
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(HERE, '../../src/games/cloud-tower/art')
LIMIT = 2048

# (모음, 이름들, 논리 너비, 논리 높이, 논리 픽셀당 화소)
FINE = {'node-rest', 'node-chest', 'node-event'}
JOBS = [
    ('foes', [f'foe-{n}' for n in FOES], 48, 48, 8),
    ('icons', [n for n in ICONS if n not in FINE], 24, 24, 8),
    ('icons', sorted(FINE), 24, 24, 12),
    ('parts', ['ground-0', 'ground-1', 'ground-2'], 240, 70, 4),
    ('parts', ['roof'], 200, 70, 4),
    ('parts', ['door'], 64, 66, 4),
    ('parts', ['pad'], 60, 24, 4),
    ('parts', ['puff'], 36, 18, 4),
    ('parts', ['window'], 14, 16, 6),
]
# 이어 붙이는 그림: 잘라 내지 않고 그대로 담는다(여백이 없어야 이음매가 맞는다).
TILES = [('wall', 48, 24, 4), ('ledge', 48, 10, 4)]

# 구역마다의 하늘: 위, 가운데, 지평선
SKIES = [('#151a44', '#2c3880', '#7684d0'), ('#221236', '#5a2e70', '#c478a8'), ('#0c2230', '#1c5868', '#62b8bc')]
SKY = (240, 540, 3)


def hex_rgb(value):
    return tuple(int(value[i:i + 2], 16) for i in (1, 3, 5))


def sky(act):
    w, h, d = SKY
    W, H = w * d, h * d
    top, mid, low = (np.array(hex_rgb(c), np.float32) for c in SKIES[act])
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    upper = top + (mid - top) * np.clip(t / 0.55, 0, 1)
    color = np.where(t < 0.55, upper, mid + (low - mid) * np.clip((t - 0.55) / 0.45, 0, 1) ** 1.3)
    base = Image.fromarray(np.repeat(color[:, None, :], W, axis=1).reshape(H, W, 3).astype(np.uint8)).convert('RGBA')
    # 별: 작은 점과 가끔 반짝이는 큰 별. 자리는 늘 같다.
    rnd = random.Random(40 + act)
    stars = Image.new('RGBA', (W, H))
    draw = ImageDraw.Draw(stars)
    for _ in range(90):
        x, y = rnd.uniform(0, W), rnd.uniform(H * 0.06, H * 0.7)
        r = rnd.choice([1.0, 1.2, 1.5, 2.0]) * d / 3 * 2
        a = int(rnd.uniform(70, 190))
        tint = rnd.choice([(255, 255, 255), (255, 236, 190), (200, 230, 255)])
        draw.ellipse((x - r, y - r, x + r, y + r), fill=(*tint, a))
    glow = stars.filter(ImageFilter.GaussianBlur(3 * d / 3))
    base = Image.alpha_composite(base, glow)
    base = Image.alpha_composite(base, stars)
    for _ in range(4):
        x, y = rnd.choice([rnd.uniform(0.05, 0.25), rnd.uniform(0.75, 0.95)]) * W, rnd.uniform(0.12, 0.5) * H
        r = rnd.uniform(4, 6) * d / 3 * 2
        twinkle = Image.new('RGBA', (W, H))
        td = ImageDraw.Draw(twinkle)
        td.polygon([(x, y - r * 2), (x + r * 0.25, y - r * 0.25), (x + r * 2, y), (x + r * 0.25, y + r * 0.25), (x, y + r * 2), (x - r * 0.25, y + r * 0.25), (x - r * 2, y), (x - r * 0.25, y - r * 0.25)], fill=(255, 250, 225, 235))
        base = Image.alpha_composite(base, twinkle.filter(ImageFilter.GaussianBlur(1.2)))
    clouds = Image.open(f'{OUT}/sky-{act}.png').convert('RGBA').resize((W, H), Image.LANCZOS)
    return Image.alpha_composite(base, clouds).convert('RGB')


def main():
    os.makedirs(DEST, exist_ok=True)
    for name in os.listdir(DEST):
        if name.endswith('.webp'):
            os.remove(os.path.join(DEST, name))
    groups = {}
    for folder, names, w, h, density in JOBS:
        for name in names:
            image = Image.open(f'{OUT}/{name}.png').convert('RGBA')
            size = (w * density, h * density)
            if image.size != size:
                image = image.resize(size, Image.LANCZOS)
            a = np.asarray(image).copy()
            a[..., 3][a[..., 3] < 4] = 0
            image = Image.fromarray(a)
            left, top, right, bottom = image.getbbox()
            groups.setdefault(folder, []).append((name, image.crop((left, top, right, bottom)), left, top, w, h, density))
    for name, w, h, density in TILES:
        image = Image.open(f'{OUT}/{name}.png').convert('RGBA').resize((w * density, h * density), Image.LANCZOS)
        groups.setdefault('parts', []).append((name, image, 0, 0, w, h, density))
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
            sheet.save(f'{DEST}/{name}.webp', quality=88, alpha_quality=90, method=6)
            sheets.append(name)
    for act in range(3):
        sky(act).save(f'{DEST}/sky-{act}.webp', quality=80, method=6)
    with open(f'{DEST}/sheet.json', 'w') as file:
        json.dump({'sheets': sheets, 'skies': [f'sky-{act}' for act in range(3)], 'sky': list(SKY), 'frames': index}, file, separators=(',', ':'))
        file.write('\n')
    for name in sorted(os.listdir(DEST)):
        print(name, os.path.getsize(f'{DEST}/{name}') // 1024, 'KB')


main()
