"""부적과 해금, 유물의 그림, 그리고 작은 표시(자물쇠, 별, 도는 화살표). 부적의 테두리와 더하기·빼기 같은 표시는 앱이 그린다."""
import math

from shop import ball, box, glossy, gold, lathe, mat, render, rod, rounded_rect, seed, sheet, slab, smooth_loop, star_points, studio, tube

BOX = 30  # 그림 한 장의 논리 크기. 앱은 그림이 든 곳만 잘라 칸에 맞춰 놓는다.


def arrow(color):
    """한 바퀴 도는 화살표"""
    m = glossy('arrow' + color, color, None, 0.3)
    pts = []
    for s in range(40):
        a = math.radians(-60 + 285 * s / 39)
        pts.append((math.cos(a) * 0.62, -0.1, math.sin(a) * 0.62))
    tube(pts[::3] + [pts[-1]], 0.2, m)
    # 화살촉: 끝에서 도는 방향으로
    a = math.radians(-60 + 285)
    tip = (math.cos(a) * 0.62, -0.1, math.sin(a) * 0.62)
    d = (-math.sin(a), math.cos(a))
    n = (math.cos(a), math.sin(a))
    head = [(n[0] * 0.42, n[1] * 0.42), (d[0] * 0.55, d[1] * 0.55), (-n[0] * 0.42, -n[1] * 0.42)]
    slab(head, 0.36, m, at=(tip[0], -0.1, tip[2]), bevel=0.1)


def extra():
    arrow('#8b6fd6')


def reroll():
    arrow('#8b6fd6')


def piggy():
    pink = glossy('pig', '#f59ab4', None, 0.35, subsurf=0.1)
    deep = glossy('pigdeep', '#e0708f', None, 0.35)
    eye = glossy('eye', '#2a2030', None, 0.1)
    ball((0, 0.1, -0.05), (1.05, 0.85, 0.82), pink, detail=4)
    ball((-0.02, -0.78, -0.05), (0.38, 0.2, 0.3), deep, detail=3)
    for x in (-0.13, 0.11):
        ball((x, -0.96, -0.05), (0.06, 0.04, 0.09), glossy('nose', '#b24a68'), detail=2)
    for x in (-0.38, 0.36):
        ball((x, -0.7, 0.32), (0.09, 0.06, 0.1), eye, detail=2)
    for x in (-0.55, 0.55):
        slab([(-0.22, 0), (0.22, 0), (0.02, 0.38)], 0.12, deep, at=(x, -0.2, 0.62), bevel=0.05, tilt=(-10, 0, 0))
    for x in (-0.55, 0.55):
        for y in (-0.25, 0.4):
            rod((x, y, -0.6), (x, y, -0.95), 0.17, pink)
    box((0.5, 0.08, 0.06), (0, 0.1, 0.78), glossy('slot', '#7a3048'), bevel=0.02)
    tube([(1.0, 0.2, 0.1), (1.2, 0.2, 0.25), (1.15, 0.2, 0.42)], 0.05, deep)


def twins():
    red = glossy('twin', '#ff6f61', None, 0.25)
    g = gold('#ffcf45')
    for z in (0.45, -0.45):
        rod((-1.1, 0, z), (1.1, 0, z), 0.13, red)
        for x in (-0.75, 0, 0.75):
            ball((x, -0.05, z), 0.26, g, detail=3)


def crown():
    g = gold('#ffcf45')
    pts = [(-0.95, -0.55), (0.95, -0.55), (1.05, 0.55), (0.5, 0.05), (0, 0.78), (-0.5, 0.05), (-1.05, 0.55)]
    slab(pts, 0.34, g, at=(0, 0, -0.05), bevel=0.1)
    for x, z in ((-1.05, 0.62), (0, 0.86), (1.05, 0.62)):
        ball((x, 0, z), 0.13, g, detail=2)
    box((1.9, 0.38, 0.28), (0, 0, -0.66), g, bevel=0.08)
    ball((0, -0.2, -0.53), (0.18, 0.1, 0.15), glossy('ruby', '#ff5a4f', None, 0.1), detail=3)
    for x in (-0.6, 0.6):
        ball((x, -0.2, -0.53), (0.13, 0.08, 0.11), glossy('sapph', '#4aa8f0', None, 0.1), detail=3)


def finale():
    pole = glossy('pole', '#3d3550', None, 0.35)
    cloth = mat('flag', '#ff6f61', 0.6, 'cloth', '#d94b40', 3, 0.15, sheen=0.5)
    rod((-0.7, 0, -1.2), (-0.7, 0, 1.05), 0.07, pole)
    ball((-0.7, 0, 1.1), 0.12, gold(), detail=2)
    pts = []
    for i in range(7):
        t = i / 6
        pts.append((-0.66 + t * 1.6, -0.08 * math.sin(t * math.pi * 2), 0.95 - 0.52 * t + 0.06 * math.sin(t * 6)))
    for i in range(7):
        t = 1 - i / 6
        pts.append((-0.66 + t * 1.6, -0.08 * math.sin(t * math.pi * 2), 0.05 + 0.4 * t + 0.06 * math.sin(t * 6)))
    sheet(pts, cloth, thick=0.05)


def rebound():
    blue = glossy('tumbler', '#7fc4f4', None, 0.3)
    white = glossy('head', '#fffaf2', None, 0.3, subsurf=0.1)
    ball((0, 0, -0.45), (0.78, 0.7, 0.68), blue, detail=4)
    ball((0, -0.05, 0.55), 0.5, white, detail=4)
    for x in (-0.18, 0.18):
        ball((x, -0.5, 0.6), (0.06, 0.04, 0.08), glossy('eye', '#2a2030', None, 0.1), detail=2)
    ball((0, -0.52, 0.45), (0.06, 0.03, 0.04), glossy('mouth', '#e0708f'), detail=2)
    lathe([(0.66, -0.16), (0.7, -0.1), (0.7, 0.02), (0.64, 0.08)], glossy('band', '#ff6f61', None, 0.3), sides=48)


def lock():
    body = gold('#f5b93a', 0.32)
    shackle = mat('shackle', '#b8c2d6', 0.25, 'plain', metal=0.9)
    pts = []
    for s in range(25):
        a = math.pi - math.pi * s / 24
        pts.append((math.cos(a) * 0.5, -0.02, 0.25 + math.sin(a) * 0.5 + 0.15))
    tube([(-0.5, -0.02, -0.1)] + pts[::3] + [pts[-1], (0.5, -0.02, -0.1)], 0.11, shackle)
    slab(rounded_rect(1.5, 1.1, 0.25), 0.55, body, at=(0, 0, -0.5), bevel=0.12)
    ball((0, -0.3, -0.38), (0.13, 0.05, 0.13), glossy('keyhole', '#6a3a08'), detail=2)
    box((0.1, 0.05, 0.28), (0, -0.28, -0.72), glossy('keyhole', '#6a3a08'), bevel=0.02)


def star():
    g = gold('#ffd24a', 0.25)
    edge = glossy('staredge', '#7a4a08', None, 0.4)
    slab(star_points(0.8, 0.5), 0.35, g, at=(0, -0.05, 0), bevel=0.12)
    slab(star_points(0.8, 0.5), 0.2, edge, at=(0, 0.12, 0), bevel=0.06, offset=0.2)


def scale():
    wood = mat('wood', '#b07a42', 0.55, 'wood', '#74481f', 3, 0.2)
    metal = mat('brass', '#c9d2e0', 0.3, 'plain', metal=0.85)
    box((1.1, 0.6, 0.22), (0, 0, -1.05), wood, bevel=0.07)
    rod((0, 0, -0.85), (0, 0, 0.7), 0.1, wood)
    tilt = math.radians(8)
    l = (-0.95, 0, 0.55 + 0.95 * math.sin(-tilt) * -1)
    r = (0.95, 0, 0.55 - 0.95 * math.sin(tilt) * -1 - 0.26)
    l = (-0.95, 0, 0.66)
    r = (0.95, 0, 0.44)
    rod(l, r, 0.06, metal)
    ball((0, 0, 0.78), 0.14, metal, detail=2)
    for (x, _, z), drop in ((l, 0.78), (r, 0.58)):
        for dx in (-0.22, 0.22):
            rod((x, 0, z), (x + dx, 0, z - drop), 0.02, metal)
        lathe([(0, 0), (0.36, 0.0), (0.4, 0.12), (0.0, 0.08)], metal, at=(x, 0, z - drop - 0.05), sides=32)


def seal():
    wood = mat('sealwood', '#b07a42', 0.5, 'wood', '#74481f', 3, 0.2, coat=0.3)
    red = glossy('ink', '#d22a3c', None, 0.4)
    lathe([(0.0, 0.9), (0.32, 0.86), (0.42, 0.68), (0.34, 0.45), (0.2, 0.35), (0.2, -0.1), (0.42, -0.2), (0.46, -0.5), (0.0, -0.5)], wood, at=(0, 0, 0.1), sides=40)
    box((1.8, 1.0, 0.3), (0, 0.1, -1.05), mat('pad', '#74481f', 0.5, 'wood', '#4a2f14', 3, 0.2), bevel=0.08)
    box((1.5, 0.8, 0.06), (0, 0.05, -0.76), red, bevel=0.03)


def hammer():
    wood = mat('handle', '#b07a42', 0.5, 'wood', '#74481f', 3, 0.2, coat=0.3)
    iron = mat('iron', '#8e9bb4', 0.3, 'plain', metal=0.85)
    a = math.radians(-40)
    rod((-0.75, 0, -0.95), (0.35, 0, 0.45), 0.13, wood)
    head = box((1.4, 0.5, 0.5), (0, 0, -0.25), iron, bevel=0.08)
    head.location = (0.45, 0, 0.35)
    head.rotation_euler = (0, a * -1 - math.radians(90) + math.radians(90), 0)
    head.rotation_euler = (0, math.radians(38), 0)


def jar():
    clay = mat('clay', '#cf8448', 0.55, 'noise', '#a8612f', 3, 0.15, coat=0.2)
    rim = mat('clayrim', '#a8612f', 0.55, 'plain', coat=0.2)
    lathe([(0.0, -1.05), (0.55, -1.05), (0.85, -0.75), (0.98, -0.25), (0.88, 0.2), (0.55, 0.45), (0.5, 0.55), (0.0, 0.55)], clay, sides=48)
    lathe([(0.5, 0.5), (0.66, 0.52), (0.68, 0.66), (0.5, 0.68)], rim, sides=48)
    g = gold('#ffd24a')
    for x, z, t in ((-0.25, 0.75, 10), (0.2, 0.82, -20), (0.0, 0.98, 60)):
        c = lathe([(0, 0.05), (0.3, 0.05), (0.32, 0.0), (0.3, -0.05), (0, -0.05)], g, sides=32)
        c.location = (x, -0.05, z)
        c.rotation_euler = (math.radians(70), math.radians(t), 0)


MODELS = {
    'extra': extra, 'piggy': piggy, 'twins': twins, 'crown': crown, 'finale': finale, 'rebound': rebound,
    'reroll': reroll, 'lock': lock, 'star': star, 'scale': scale, 'seal': seal, 'hammer': hammer, 'jar': jar,
}


def bake(name, folder, samples=96, density=8):
    seed(name)
    studio(BOX, BOX)
    MODELS[name]()
    render(f'{folder}/icon-{name}.png', BOX, BOX, density, samples)
