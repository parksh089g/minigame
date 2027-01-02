"""밭을 노리는 벌레 열셋과 땅강아지의 흙더미. 아래(-y, 울타리 쪽)를 보고 내려온다.
얼굴이 앞에 있고, 위에서 내려다보므로 등의 무늬가 잘 보인다."""
import math

from base import *

BUGS = ['ant', 'ladybug', 'snail', 'bee', 'hopper', 'beetle', 'mosquito', 'digger', 'aphid', 'nymph', 'mole', 'rhino', 'spider']
# 칸의 크기(논리 픽셀). 지금 게임이 쓰는 벌레 크기 그대로다.
SIZE = {'ant': 22, 'ladybug': 21, 'snail': 28, 'bee': 24, 'hopper': 24, 'beetle': 26, 'mosquito': 18, 'digger': 24,
        'aphid': 24, 'nymph': 16, 'mole': 46, 'rhino': 46, 'spider': 46, 'mound': 26}
FLYING = {'bee', 'mosquito'}


def ant(g):
    body = clay('ant', '#c9957f', '#8a5a4a')
    deep = clay('antd', '#a8735f', '#6a3f33')
    ball((0, 1.15, 0.95), (1.05, 1.2, 0.9), body, g, detail=4)
    ball((0, 0.0, 0.85), (0.55, 0.6, 0.5), deep, g, detail=3)
    ball((0, -1.05, 1.05), (1.05, 0.95, 0.92), body, g, detail=4)
    for s in (-1, 1):
        for k, y in enumerate((-0.25, 0.05, 0.35)):
            leg(g, (s * 0.4, y, 0.8), (s * 1.25, y - 0.2 + k * 0.2, 1.15), (s * 1.75, y - 0.55 + k * 0.5, 0.1), 0.12, deep)
        feeler(g, (s * 0.35, -1.5, 1.7), (s * 1.15, -2.0, 2.35), 0.07, deep, 0.17)
    cute_eyes(g, (0, -1.9, 1.2), 1.0, 0.3)


def ladybug(g):
    red = gloss('lady', '#ff7f86', '#d8505c')
    ink = gloss('ladyk', '#3f2d3b', '#1f141d')
    shell = ball((0, 0.35, 0.9), (1.75, 1.7, 1.05), red, g, detail=4)
    tube([(0, -1.2, 1.5), (0, 0.3, 2.0), (0, 1.9, 1.2)], 0.05, ink, g)
    for x, y in ((-0.85, -0.3), (0.85, -0.3), (-0.9, 0.9), (0.9, 0.9), (-0.35, 1.55), (0.35, 1.55)):
        z = 0.9 + 1.05 * math.sqrt(max(0.0, 1 - (x / 1.75) ** 2 - ((y - 0.35) / 1.7) ** 2))
        ball((x, y, z - 0.08), (0.3, 0.3, 0.14), ink, g, detail=2)
    ball((0, -1.45, 0.85), (0.95, 0.75, 0.7), ink, g, detail=4)
    for s in (-1, 1):
        for y in (-0.6, 0.2, 0.9):
            leg(g, (s * 1.2, y, 0.5), (s * 1.9, y, 0.55), (s * 2.1, y - 0.2, 0.08), 0.1, ink)
        ball((s * 0.55, -1.95, 1.05), (0.26, 0.18, 0.22), plain('ladyw', '#ffffff', 0.4), g, detail=2)
        feeler(g, (s * 0.3, -1.8, 1.35), (s * 0.85, -2.2, 1.9), 0.06, ink, 0.13)
    cute_eyes(g, (0, -2.1, 1.0), 1.0, 0.24, blush=False, mouth=False)


def snail(g):
    skin = clay('snail', '#ffe6a6', '#e6b96a', subsurf=0.35)
    shell_m = gloss('snailsh', '#c4b4f6', '#8a73d9', 3)
    # 납작한 몸
    ball((0, -0.35, 0.45), (1.1, 2.0, 0.55), skin, g, detail=4)
    ball((0, -1.75, 1.05), (0.9, 0.8, 0.85), skin, g, detail=4)
    # 돌돌 말린 집: 위에서 보면 소용돌이가 보이도록 눕혀 감는다(가운데가 가장 높다).
    points, taper = [], []
    for i in range(70):
        t = i / 69
        a = -t * math.tau * 2.4 + 1.2
        r = 1.2 * (1 - t) ** 0.85 + 0.08
        points.append((math.cos(a) * r, 0.45 + math.sin(a) * r, 1.05 + t * 0.95))
        taper.append(max(0.12, (1 - t) ** 0.7))
    tube(points, 0.6, shell_m, g, taper)
    for s in (-1, 1):
        feeler(g, (s * 0.35, -2.1, 1.55), (s * 0.7, -2.35, 2.55), 0.1, skin, 0.22)
    cute_eyes(g, (0, -2.5, 1.15), 0.9, 0.27)


def wings(g, at, size, tilt, material, spread=35):
    for s in (-1, 1):
        w = ball((at[0] * s, at[1], at[2]), size, material, g, detail=3)
        w.rotation_euler = (math.radians(tilt), math.radians(-s * 10), math.radians(s * spread))


def bee(g):
    fur = mat('beefur', '#ffd45e', 0.8, 'cloth', '#efbe3c', 3, 0.4, sheen=0.6, subsurf=0.2)
    stripe = mat('beek', '#4a3540', 0.8, 'cloth', '#2a1c24', 3, 0.3, sheen=0.5)
    ball((0, 0.2, 1.5), (1.35, 1.55, 1.25), fur, g, detail=4)
    for y in (0.1, 0.75, 1.3):
        # 줄무늬: 몸통의 그 자리 단면보다 조금 큰 얇은 판
        k = math.sqrt(max(0.0, 1 - ((y - 0.2) / 1.55) ** 2)) * 1.035
        ball((0, y, 1.5), (1.35 * k, 0.16, 1.25 * k), stripe, g, detail=4)
    ball((0, 1.85, 1.35), (0.18, 0.35, 0.18), stripe, g, detail=2)
    ball((0, -1.05, 1.55), (0.95, 0.8, 0.9), fur, g, detail=4)
    wings(g, (0.95, 0.5, 2.55), (1.0, 0.55, 0.12), -10, glass())
    for s in (-1, 1):
        feeler(g, (s * 0.3, -1.4, 2.25), (s * 0.85, -1.8, 2.95), 0.06, stripe, 0.14)
    cute_eyes(g, (0, -1.82, 1.6), 0.95, 0.28)


def hopper(g):
    skin = clay('hop', '#a6e59e', '#5fb46c')
    deep = clay('hopd', '#7ccb84', '#3e8a52')
    ball((0, 0.7, 0.95), (0.85, 1.6, 0.8), deep, g, detail=4)
    ball((0, -1.15, 1.2), (1.2, 1.05, 1.1), skin, g, detail=4)
    for s in (-1, 1):
        # 접힌 큰 뒷다리
        tube([(s * 0.7, 0.3, 1.0), (s * 1.45, 1.2, 2.0), (s * 1.6, 1.9, 0.9), (s * 1.5, 1.2, 0.1)], 0.22, deep, g, [1.2, 1, 0.7, 0.5])
        leg(g, (s * 0.6, -0.4, 0.8), (s * 1.3, -0.6, 0.9), (s * 1.5, -0.9, 0.08), 0.1, deep)
        feeler(g, (s * 0.35, -1.7, 2.1), (s * 0.95, -1.9, 3.15), 0.06, deep, 0.11)
    cute_eyes(g, (0, -2.1, 1.3), 1.05, 0.3)


def beetle(g):
    shell_m = gloss('beetle', '#8ea2f0', '#5466c6')
    deep = gloss('beetled', '#5d6fc2', '#343f88')
    for s in (-1, 1):
        half = ball((s * 0.82, 0.45, 0.95), (0.9, 1.75, 1.0), shell_m, g, detail=4)
    ball((0, -1.35, 0.95), (1.05, 0.8, 0.8), deep, g, detail=4)
    rod((0, -1.9, 1.2), (0, -2.55, 2.05), 0.22, deep, g, 0.05)
    for s in (-1, 1):
        for y in (-0.8, 0.1, 0.9):
            leg(g, (s * 1.3, y, 0.5), (s * 2.0, y, 0.6), (s * 2.15, y - 0.25, 0.08), 0.12, deep)
        ball((s * 0.55, 0.0, 1.85), (0.3, 0.45, 0.12), plain('beetlesh', '#ffffff', 0.2, glow=0.6, through=0.5), g, detail=2)
    cute_eyes(g, (0, -2.0, 1.02), 1.0, 0.27, blush=False, mood='none', ink='#ffffff')
    for s in (-1, 1):
        ball((s * 0.5, -2.16, 0.98), (0.15, 0.06, 0.17), plain('eye', INK, 0.05, coat=1), g, detail=2)


def mosquito(g):
    body = clay('mos', '#bdb3dd', '#7e70ad')
    stripe = clay('mosd', '#8a7db8', '#564a86')
    for k in range(4):
        ball((0, 0.5 + k * 0.5, 1.6 - k * 0.08), (0.55 - k * 0.07, 0.32, 0.5 - k * 0.06), stripe if k % 2 else body, g, detail=3)
    ball((0, -0.5, 1.6), (0.7, 0.65, 0.65), body, g, detail=4)
    ball((0, -1.35, 1.75), (0.75, 0.65, 0.7), body, g, detail=4)
    rod((0, -1.9, 1.55), (0, -2.55, 1.05), 0.07, stripe, g, 0.02)
    wings(g, (1.0, 0.1, 2.15), (1.15, 0.5, 0.1), -12, glass('mwing', '#e8e2ff'), 20)
    for s in (-1, 1):
        for k, y in enumerate((-0.7, -0.3, 0.2)):
            tube([(s * 0.4, y, 1.35), (s * (1.7 + k * 0.2), y - 0.6 + k * 0.6, 1.7), (s * (2.15 + k * 0.1), y - 0.9 + k * 0.9, 0.1)], 0.05, stripe, g, [1, 0.8, 0.5])
    cute_eyes(g, (0, -1.92, 1.85), 0.9, 0.27, mood='grumpy')


def digger(g):
    fur = mat('dig', '#d6b088', 0.85, 'cloth', '#b8916a', 2.5, 0.4, sheen=0.5, subsurf=0.15)
    dark = clay('digd', '#a57b58', '#6a4a33')
    ball((0, 0.45, 0.95), (1.1, 1.75, 0.9), fur, g, detail=4)
    ball((0, -1.2, 1.1), (1.05, 0.9, 0.95), fur, g, detail=4)
    for s in (-1, 1):
        # 삽 같은 앞발
        paw = ball((s * 1.2, -1.45, 0.45), (0.55, 0.45, 0.22), dark, g, detail=3)
        paw.rotation_euler = (0, math.radians(s * 20), math.radians(s * -25))
        for k in (-1, 0, 1):
            rod((s * 1.2 + k * 0.22, -1.75, 0.4), (s * 1.25 + k * 0.32, -2.15, 0.2), 0.08, dark, g, 0.02)
        leg(g, (s * 0.6, 0.6, 0.6), (s * 1.35, 0.9, 0.55), (s * 1.6, 1.2, 0.08), 0.13, dark)
        feeler(g, (s * 0.3, -1.8, 1.7), (s * 0.9, -2.2, 2.2), 0.05, dark, 0.1)
    cute_eyes(g, (0, -2.02, 1.25), 1.0, 0.28)


def aphid(g, scale=1.0, color='#bfe57d', dark='#7fb446'):
    skin = clay('aph' + color, color, dark, subsurf=0.35)
    ball((0, 0.3, 1.1 * scale), (1.35 * scale, 1.6 * scale, 1.15 * scale), skin, g, detail=4)
    ball((0, -1.2 * scale, 1.15 * scale), (0.85 * scale, 0.7 * scale, 0.8 * scale), skin, g, detail=4)
    for s in (-1, 1):
        rod((s * 0.6 * scale, 1.5 * scale, 1.4 * scale), (s * 0.85 * scale, 2.05 * scale, 1.75 * scale), 0.12 * scale, skin, g, 0.08 * scale)
        for y in (-0.6, 0.1, 0.8):
            leg(g, (s * scale, y * scale, 0.6 * scale), (s * 1.75 * scale, y * scale, 0.75 * scale), (s * 1.95 * scale, (y - 0.2) * scale, 0.06), 0.09 * scale, skin)
        feeler(g, (s * 0.3 * scale, -1.6 * scale, 1.6 * scale), (s * 1.05 * scale, -1.9 * scale, 2.6 * scale), 0.05 * scale, skin, 0.1 * scale)
    cute_eyes(g, (0, -1.85 * scale, 1.25 * scale), 0.95 * scale, 0.28 * scale)


def nymph(g):
    aphid(g, 1.0, '#d9f2a8', '#9cc866')


def mole(g):
    fur = mat('mole', '#b99f93', 0.9, 'cloth', '#9a8074', 2.2, 0.45, sheen=0.7, subsurf=0.15)
    pink = clay('molep', '#ffb3b8', '#e0808c', subsurf=0.4)
    ball((0, 0.35, 1.35), (1.75, 1.75, 1.35), fur, g, detail=4)
    ball((0, -1.15, 1.35), (1.2, 0.9, 1.05), fur, g, detail=4)
    ball((0, -2.0, 1.15), (0.36, 0.3, 0.3), pink, g, detail=3)
    for s in (-1, 1):
        paw = ball((s * 1.55, -1.3, 0.5), (0.7, 0.55, 0.22), pink, g, detail=3)
        paw.rotation_euler = (0, math.radians(s * 15), math.radians(s * -20))
        for k in (-1.5, -0.5, 0.5, 1.5):
            rod((s * 1.55 + k * 0.22, -1.7, 0.45), (s * 1.6 + k * 0.3, -2.1, 0.25), 0.08, plain('claw', '#f6ecd9', 0.4), g, 0.03)
    # 작은 왕관: 대장이다.
    gold = mat('gold', '#ffd15c', 0.25, 'plain', metal=0.8, coat=0.5)
    crown = lathe([(0.45, 0), (0.5, 0.35), (0.45, 0.36), (0.4, 0.05)], gold, (0, -0.55, 2.45), g, 40)
    for k in range(5):
        a = k / 5 * math.tau + 0.3
        ball((math.cos(a) * 0.48, -0.55 + math.sin(a) * 0.48, 2.9), 0.1, gold, g, detail=2)
    cute_eyes(g, (0, -1.95, 1.7), 1.1, 0.26, mood='grumpy')


def rhino(g):
    shell_m = gloss('rhino', '#a493e0', '#6250b0')
    deep = gloss('rhinod', '#6e5cc0', '#3b2d7a')
    for s in (-1, 1):
        ball((s * 0.95, 0.55, 1.25), (1.05, 1.95, 1.2), shell_m, g, detail=4)
    ball((0, -1.4, 1.25), (1.35, 1.0, 1.05), deep, g, detail=4)
    # 큰 뿔
    tube([(0, -2.1, 1.35), (0, -2.75, 2.2), (0, -2.55, 3.1)], 0.32, deep, g, [1.2, 0.8, 0.1])
    tube([(0, -1.2, 2.2), (0, -1.5, 2.8)], 0.2, deep, g, [1, 0.2])
    for s in (-1, 1):
        for y in (-0.9, 0.2, 1.2):
            leg(g, (s * 1.5, y, 0.6), (s * 2.25, y, 0.75), (s * 2.35, y - 0.25, 0.1), 0.15, deep)
        ball((s * 0.6, -0.2, 2.25), (0.4, 0.6, 0.15), plain('rhinosh', '#ffffff', 0.2, glow=0.6, through=0.5), g, detail=2)
    gold = mat('gold', '#ffd15c', 0.25, 'plain', metal=0.8, coat=0.5)
    cute_eyes(g, (0, -2.25, 1.35), 1.25, 0.3, mood='grumpy', ink='#ffffff', blush=False, mouth=False)
    for s in (-1, 1):
        ball((s * 0.625, -2.42, 1.32), (0.16, 0.06, 0.19), plain('eye', INK, 0.05, coat=1), g, detail=2)
    ball((0, 0.2, 2.5), (0.3, 0.3, 0.12), gold, g, detail=2)


def spider(g):
    fur = mat('spi', '#f2a6c4', 0.85, 'cloth', '#d988aa', 2.5, 0.4, sheen=0.7, subsurf=0.2)
    deep = clay('spid', '#c97ba0', '#8a4468')
    ball((0, 0.8, 1.5), (1.6, 1.7, 1.4), fur, g, detail=4)
    # 등의 하트 무늬
    heart = plain('spih', '#fff0f5', 0.5, subsurf=0.2)
    for s in (-1, 1):
        ball((s * 0.32, 0.6, 2.85), (0.42, 0.42, 0.12), heart, g, detail=3)
    ball((0, 0.25, 2.8), (0.38, 0.5, 0.11), heart, g, detail=3)
    ball((0, -1.05, 1.35), (1.2, 1.0, 1.05), fur, g, detail=4)
    for s in (-1, 1):
        for k in range(4):
            y = -1.4 + k * 0.6
            tube([(s * 0.9, y + 0.3, 1.2), (s * (2.0 + 0.1 * k), y - 0.1 + k * 0.1, 2.0), (s * (2.6 - 0.05 * k), y - 0.5 + k * 0.3, 0.1)], 0.13, deep, g, [1, 0.9, 0.5])
    gold = mat('gold', '#ffd15c', 0.25, 'plain', metal=0.8, coat=0.5)
    crown = lathe([(0.4, 0), (0.45, 0.32), (0.4, 0.33), (0.35, 0.05)], gold, (0, -0.8, 2.3), g, 40)
    for k in range(5):
        a = k / 5 * math.tau + 0.3
        ball((math.cos(a) * 0.43, -0.8 + math.sin(a) * 0.43, 2.72), 0.09, gold, g, detail=2)
    cute_eyes(g, (0, -1.98, 1.6), 1.05, 0.28, mood='grumpy')
    for s in (-1, 1):
        ball((s * 0.25, -1.98, 2.05), 0.08, plain('eye', INK, 0.05, coat=1), g, detail=2)


def mound(g):
    dirt = mat('dirt', '#c9a27c', 0.95, 'stone', '#8a6545', 5, 0.6)
    ball((0, 0.1, 0.0), (1.9, 1.4, 0.95), dirt, g, 0.18, 4, freq=1.6)
    for k in range(9):
        a = rng.uniform(0, math.tau)
        d = rng.uniform(1.6, 2.2)
        ball((math.cos(a) * d, math.sin(a) * d * 0.8, 0.05), rng.uniform(0.15, 0.3), dirt, g, 0.2, 2)


ART = {name: globals()[name] for name in [*BUGS, 'mound']}


def bake(name, tier, folder, density=5, samples=96):
    seed(name)
    size = SIZE[name]
    # 나는 벌레는 그림자가 몸에서 떨어져 있다.
    studio(size, size, size * 0.4)
    g = holder(size * (0.62 if name == 'bee' else 0.78), -14)
    ART[name](g)
    if name in FLYING:
        g.location = (0, 0, 0.9 * size / MODEL)
    for ob in g.children_recursive:
        pass
    render(f'{folder}/{"bug-" if name != "mound" else ""}{name}.png', size, size, density, samples)
