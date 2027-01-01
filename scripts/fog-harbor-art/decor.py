"""마을에 놓는 꾸밈: 꽃밭, 가로등, 벤치, 분수, 그리고 바다에 놓는 고래 조각상과 등불배."""
import math

from kit import *
from props import *
from town import garland, stage

SIZE = (34, 40, 9)


def bloom(at, color, size=0.13):
    """꽃잎 다섯 장의 꽃"""
    x, y, z = at
    for k in range(5):
        a = k / 5 * math.tau
        ball((x + math.cos(a) * size * 0.8, y + math.sin(a) * size * 0.6, z), (size * 0.6, size * 0.6, size * 0.35), mat('petal' + color, color, 0.6, 'plain'), detail=1)
    ball((x, y - 0.02, z + size * 0.2), size * 0.42, mat('heart', '#f6c945', 0.6, 'plain'), detail=1)


def flower_bed():
    lathe([(1.42, 0), (1.45, 0.28), (1.2, 0.3), (1.15, 0.12), (1.42, 0)], stone('#a59c94', '#655e5c'), sides=14, smooth=False, bevel=0.04)
    ball((0, 0, 0.12), (1.2, 1.2, 0.2), mat('soil', '#5f432f', 0.95, 'noise', '#2f2018', 6, 0.7), detail=3)
    foliage((0, 0.1, 0.3), 0.95, mat('bedleaf', '#6f9a4a', 0.85, 'noise', '#2c4d25', 6, 0.4, vary=0.35), None, 380, 0.5, 0.17)
    colors = ('#f2789f', '#ffd34f', '#ffffff', '#b58af0', '#ff8f5a')
    for k in range(24):
        a, r = k * 2.4, 1.02 * math.sqrt((k + 0.5) / 24)
        bloom((math.cos(a) * r, math.sin(a) * r * 0.95, 0.5 + 0.42 * (1 - r * r) + rng.uniform(0, 0.1)), colors[k % 5], rng.uniform(0.14, 0.19))


def lamps():
    iron = mat('post', '#3f5560', 0.4, 'noise', '#26343d', 4, 0.2, metal=0.6)
    boxes([((0.5, 0.36, 0.1), (math.cos(a) * 0.72, math.sin(a) * 0.6, 0.03), Matrix.Rotation(a + 1.57, 3, 'Z')) for a in [k / 9 * math.tau for k in range(9)]], stone('#c9bfae', '#82786c'), None, 0.04)
    lathe([(0.36, 0), (0.34, 0.16), (0.2, 0.24), (0.15, 0.55), (0.08, 0.7), (0.07, 2.55), (0.13, 2.62), (0.07, 2.7)], iron, sides=20)
    for s in (-1, 1):
        tube([(0, 0, 2.4), (s * 0.35, 0, 2.66), (s * 0.68, 0, 2.55), (s * 0.68, 0, 2.38)], 0.045, iron)
        hang = group((s * 0.68, -0.02, 2.36), 0, None, 1.55)
        lathe([(0.02, 0.12), (0.15, 0.03), (0.15, 0)], iron, parent=hang, sides=8, smooth=False)
        lathe([(0.09, -0.27), (0.13, 0)], mat('flame', '#ffc65e', 0.5, 'plain', glow=9), parent=hang, sides=8, smooth=False)
        lathe([(0.11, -0.31), (0.11, -0.26)], iron, parent=hang, sides=8, smooth=False)
        lamp(s * 0.68, -0.5, 1.9, power=18, size=0.15)
    ball((0, 0, 2.85), 0.13, mat('knob', '#e0b04a', 0.3, 'plain', metal=0.9), detail=2)
    for s in (-1, 1):
        foliage((s * 0.5, 0.3, 0.12), 0.34, mat('bedleaf', '#6f9a4a', 0.85, 'noise', '#2c4d25', 6, 0.4, vary=0.35), None, 90)
        bloom((s * 0.5, 0.02, 0.36), '#f2789f', 0.11)


def seat():
    """나무 그늘의 벤치"""
    tree((0.5, 0.85, 0), 2.9, None, 'round', 1)
    g = group((-0.1, -0.45, 0), 14)
    board, leg = wood('#c98f55', '#7d4f2b'), mat('leg', '#4a5560', 0.45, 'plain', metal=0.7)
    boxes([((2.0, 0.17, 0.08), (0, -0.2 + k * 0.2, 0.52), None) for k in range(3)], board, g, 0.02)
    boxes([((2.0, 0.07, 0.17), (0, 0.34 + k * 0.05, 0.78 + k * 0.23), None) for k in range(2)], board, g, 0.02)
    for s in (-0.8, 0.8):
        rod((s, -0.24, 0), (s, -0.24, 0.5), 0.05, leg, g)
        rod((s, 0.28, 0), (s, 0.4, 1.12), 0.05, leg, g)
        rod((s, -0.24, 0.48), (s, 0.3, 0.48), 0.045, leg, g)
    box((0.42, 0.16, 0.36), (-0.5, 0.2, 0.58), mat('cushion', '#e2637a', 0.9, 'cloth', '#a63a52', 5, 0.3), g, 0.07)
    for x, y in ((-1.2, 0.25), (1.25, -0.3)):
        flowers((x, y, 0), None, '#ffd34f', 4, 0.16)


def fountain():
    marble = stone('#d9d2c6', '#98908a')
    water = mat('pool', '#5cc2d8', 0.08, 'noise', '#2f86ad', 5, 0.25, coat=0.6)
    drop = mat('drop', '#e9fbff', 0.1, 'plain', through=0.35, glow=0.35)
    lathe([(1.5, 0), (1.5, 0.14), (1.36, 0.18), (1.36, 0.46), (1.46, 0.5), (1.46, 0.6), (1.2, 0.6), (1.2, 0.2), (0.01, 0.2)], marble, sides=40)
    lathe([(1.21, 0.49), (0.01, 0.51)], water)
    lathe([(0.34, 0.2), (0.3, 0.6), (0.15, 0.75), (0.13, 1.35), (0.24, 1.45), (0.72, 1.62), (0.76, 1.72), (0.66, 1.72), (0.3, 1.6), (0.01, 1.6)], marble, sides=32)
    lathe([(0.67, 1.67), (0.01, 1.69)], water)
    lathe([(0.12, 1.6), (0.07, 1.95), (0.16, 2.05), (0.05, 2.15)], marble, sides=20)
    for k in range(10):
        a = k / 10 * math.tau + 0.2
        c, s = math.cos(a), math.sin(a)
        tube([(c * 0.74, s * 0.74, 1.7), (c * 0.88, s * 0.88, 1.52), (c * 0.96, s * 0.96, 0.95), (c * 0.98, s * 0.98, 0.5)], 0.035, drop)
        ball((c * 0.99, s * 0.99, 0.52), (0.12, 0.12, 0.05), drop, detail=1)
    for k in range(6):
        a = k / 6 * math.tau
        c, s = math.cos(a), math.sin(a)
        tube([(0, 0, 2.12), (c * 0.14, s * 0.14, 2.5), (c * 0.34, s * 0.34, 2.42), (c * 0.46, s * 0.46, 1.72)], 0.03, drop)


def ripples(reach):
    foam = mat('foam', '#e9f6f6', 0.5, 'plain', through=0.75)
    for r in (reach,):
        lathe([(r - 0.07, 0.0), (r, 0.02), (r + 0.04, 0.0), (r - 0.07, 0.0)], foam)


def whale():
    """바닷가 바위 위의 고래"""
    ripples(1.35)
    for x, y, r in ((0, 0, 1.05), (-0.75, -0.1, 0.6), (0.8, 0.05, 0.62), (0.15, -0.5, 0.6)):
        rock((x, y, -0.25), r, stone('#8a8694', '#4f4b5e'))
    g = group((0, -0.05, 0.95), -28)
    skin = mat('whale', '#5f8fae', 0.45, 'noise', '#35607f', 4, 0.15, coat=0.4)
    belly = mat('belly', '#e4ecec', 0.6, 'noise', '#a9bcc2', 5, 0.1)
    ball((-0.12, 0, 0.22), (0.92, 0.62, 0.6), skin, g)
    ball((-0.2, -0.02, 0.06), (0.84, 0.57, 0.48), belly, g)
    tube([(0.45, 0, 0.3), (0.95, 0, 0.45), (1.15, 0, 0.95), (1.12, 0, 1.25)], 0.3, skin, g, (1, 0.72, 0.45, 0.28))
    for s in (-1, 1):
        ball((1.12, s * 0.27, 1.34), (0.17, 0.36, 0.08), skin, g, rot=(s * 24, 0, s * -18))
        ball((-0.1, s * 0.62, 0.06), (0.3, 0.2, 0.07), skin, g, rot=(s * -28, 0, s * 20))
        ball((-0.72, s * 0.42, 0.24), 0.07, mat('pupil', '#1d2430', 0.15, 'plain', coat=1), g, detail=2)
    drop = mat('drop', '#e9fbff', 0.1, 'plain', through=0.35, glow=0.35)
    for s in (-1, 1):
        tube([(-0.25, 0, 0.8), (-0.25, s * 0.06, 1.15), (-0.25, s * 0.3, 1.38), (-0.25, s * 0.45, 1.15)], 0.05, drop, g)
        ball((-0.25, s * 0.47, 1.08), 0.08, drop, g, detail=2)


def wish_boat():
    """소원 등불을 실은 작은 배"""
    ripples(1.3)
    g = group((0, 0, 0.05), -24)
    hull((0, 0, 0), 2.5, 1.1, 0.55, g, 0, '#b9713f')
    rod((0.1, 0.05, 0.1), (0.1, 0.05, 2.35), 0.05, timber(), g)
    colors = ('#ff8a5c', '#ffd25a', '#ff7fa0')
    for k, (x, z, size) in enumerate(((-0.6, 0.72, 0.36), (0.72, 0.68, 0.32), (0.1, 1.95, 0.44))):
        paper = mat('paper' + colors[k], colors[k], 0.7, 'noise', '#c94f3a', 3, 0.1, glow=0.55)
        lathe([(size * 0.45, -size * 0.75), (size * 0.85, -size * 0.45), (size, 0), (size * 0.85, size * 0.45), (size * 0.45, size * 0.75)], paper, (x, -0.1, z + 0.1), g, 20)
        for end in (-0.78, 0.72):
            lathe([(size * 0.48, size * end), (size * 0.48, size * (end + 0.1))], timber(), (x, -0.1, z + 0.1), g, 20)
        spot = g.matrix_basis @ Vector((x, -0.9, z))
        lamp(spot.x, spot.y, spot.z, power=10, size=0.2)
    garland((-1.2, -0.05, 0.62), (0.1, 0.05, 2.3), 0.25)
    garland((0.1, 0.05, 2.3), (1.2, 0.3, 0.62), 0.25)


DECOR = {'flowers': flower_bed, 'lamps': lamps, 'seat': seat, 'fountain': fountain, 'whale': whale, 'boat': wish_boat}


def bake(name, tier, folder, density=6, samples=96):
    seed(name)
    stage(SIZE, name not in ('whale', 'boat'))
    DECOR[name]()
    render(f'{folder}/decor-{name}.png', SIZE[0], SIZE[1], density, samples)
