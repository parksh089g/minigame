"""토끼 마법사와 적 열여섯. 모두 앞(-y)을 본다. 말랑한 장난감처럼 둥글고 반짝인다."""
import math

from ct import *  # noqa: F401,F403
from ct import cheeks, eyes, fur, gloss, heart_mesh, plain, puff, shell, smile, star_mesh, studio
from kit import ball, box, group, lathe, mat, render, rng, rod, seed, tube

SIZE = (48, 48)


def wand(g, at, length=1.5, tilt=18):
    """별 달린 지팡이"""
    a = math.radians(tilt)
    x, y, z = at
    top = (x + math.sin(a) * length, y - 0.1, z + math.cos(a) * length)
    rod((x - math.sin(a) * 0.6, y, z - math.cos(a) * 0.6), top, 0.07, mat('stick', '#9a6a44', 0.5, 'wood', '#5a3a22', 6, 0.2), g)
    star_mesh('wandstar', 0.42, 0.45, 0.16, plain('star', '#ffd257', 0.3, glow=0.6, coat=0.6), g, at=(top[0], top[1] - 0.05, top[2] + 0.28), rot=(90, 0, -tilt))


def bunny(g):
    """토끼 마법사: 하얀 토끼가 파란 망토를 두르고 별 지팡이를 든다."""
    white = fur('bunny', '#fbf7f2', '#d8d0d6', 8, 0.2)
    pink = plain('ear', '#ffb3c4', 0.6, subsurf=0.3)
    robe = mat('robe', '#4f7ee8', 0.8, 'cloth', '#2b48a8', 3, 0.3, sheen=0.5)
    trim = plain('trim', '#ffd257', 0.35, metal=0.6)
    lathe([(0.0, 0.0), (0.95, 0.05), (1.0, 0.2), (0.85, 0.9), (0.62, 1.45), (0.45, 1.65), (0.0, 1.7)], robe, (0, 0, 0), g, 48)
    lathe([(1.0, 0.18), (1.04, 0.28), (0.98, 0.36)], trim, (0, 0, 0), g, 48)
    for k in range(5):
        a = math.radians(-60 + k * 30)
        star_mesh('dot', 0.1, 0.45, 0.04, trim, g, at=(math.sin(a) * 0.86, -math.cos(a) * 0.86, 0.6 + (k % 2) * 0.35), rot=(90, 0, -math.degrees(a)))
    for s in (-1, 1):
        ball((s * 0.42, -0.35, 0.1), (0.3, 0.38, 0.18), white, g, detail=3)
    # 머리
    H = 2.35
    ball((0, 0, H), (0.92, 0.82, 0.8), white, g, detail=4)
    ball((0, -0.2, H - 0.25), (0.72, 0.62, 0.52), white, g, detail=4)
    for s in (-1, 1):
        ear = group((s * 0.36, 0.05, H + 0.55), 0, g)
        ear.rotation_euler = (math.radians(-8), math.radians(s * 14), 0)
        ball((0, 0, 0.75), (0.26, 0.16, 0.8), white, ear, detail=3)
        ball((0, -0.09, 0.75), (0.15, 0.09, 0.62), pink, ear, detail=3)
    eyes(g, 0, -0.78, H - 0.02, 0.15, gap=0.34)
    cheeks(g, 0.56, -0.68, H - 0.28, 0.16)
    ball((0, -0.86, H - 0.22), (0.1, 0.06, 0.07), pink, g, detail=2)
    smile(g, -0.84, H - 0.36, 0.1)
    # 망토 깃과 팔
    lathe([(0.55, 1.5), (0.72, 1.55), (0.6, 1.72), (0.4, 1.74)], trim, (0, 0, 0), g, 40)
    tube([(0.55, -0.1, 1.35), (0.95, -0.35, 1.2), (1.08, -0.55, 1.3)], 0.2, robe, g, [1.1, 1, 0.9])
    ball((1.12, -0.62, 1.34), 0.18, white, g, detail=3)
    wand(g, (1.14, -0.7, 1.35), 1.3, 14)
    tube([(-0.55, -0.1, 1.35), (-0.85, -0.45, 1.0), (-0.6, -0.78, 0.92)], 0.2, robe, g, [1.1, 1, 0.9])
    ball((-0.55, -0.82, 0.92), 0.17, white, g, detail=3)


# ───────── 구름 숲 ─────────


def jelly(g):
    """말랑 젤리: 반투명한 연두 젤리"""
    body = mat('jelly', '#7fe08a', 0.08, 'noise', '#3fae5c', 2, 0.05, coat=1, subsurf=0.5, clear=0.25)
    lathe([(0.0, 0.0), (1.55, 0.04), (1.72, 0.3), (1.62, 0.9), (1.3, 1.6), (0.75, 2.05), (0.0, 2.18)], body, (0, 0, 0), g, 64)
    ball((-0.55, -0.9, 1.75), (0.32, 0.12, 0.22), plain('jshine', '#ffffff', 0.2, glow=1.5), g, detail=2)
    eyes(g, 0, -1.45, 1.0, 0.2, gap=0.55)
    cheeks(g, 0.95, -1.32, 0.75, 0.18)
    smile(g, -1.58, 0.72, 0.16)
    for k in range(4):
        ball((rng.uniform(-0.8, 0.8), rng.uniform(-0.6, 0.4), rng.uniform(0.3, 1.2)), rng.uniform(0.06, 0.12), plain('bubble', '#e6ffd8', 0.1, clear=0.6), g, detail=2)


def squirrel(g):
    """심술 다람쥐: 볼이 빵빵하고 꼬리가 크다."""
    orange = fur('sq', '#ef8b4a', '#a9502a', 7)
    cream = fur('sqc', '#ffe3c2', '#d9b08a', 7)
    # 꼬리
    tube([(0.3, 0.45, 0.35), (1.35, 0.7, 0.9), (1.55, 0.6, 2.3), (1.05, 0.45, 3.2), (0.45, 0.5, 3.15)], 0.55, orange, g, [0.6, 1.0, 1.15, 1.0, 0.55])
    tube([(1.15, 0.28, 1.2), (1.42, 0.3, 2.2), (1.05, 0.2, 2.9)], 0.3, cream, g, [0.6, 1, 0.5])
    ball((0, 0, 0.85), (0.8, 0.7, 0.85), orange, g, detail=4)
    ball((0, -0.42, 0.78), (0.52, 0.35, 0.62), cream, g, detail=3)
    H = 2.05
    ball((0, 0, H), (0.78, 0.7, 0.68), orange, g, detail=4)
    for s in (-1, 1):
        ball((s * 0.48, -0.38, H - 0.22), (0.42, 0.38, 0.36), cream, g, detail=3)
        ear = group((s * 0.45, 0.05, H + 0.5), 0, g)
        ear.rotation_euler = (0, math.radians(s * 18), 0)
        ball((0, 0, 0.18), (0.18, 0.1, 0.3), orange, ear, detail=3)
        ball((0, 0, 0.5), (0.06, 0.06, 0.12), plain('tuft', '#a9502a', 0.7), ear, detail=2)
        ball((s * 0.5, -0.45, 0.15), (0.25, 0.3, 0.14), orange, g, detail=3)
    eyes(g, 0, -0.62, H + 0.1, 0.13, gap=0.28, angry=-22)
    ball((0, -0.74, H - 0.08), (0.09, 0.06, 0.07), plain('nose', '#4a2418', 0.4, coat=0.5), g, detail=2)
    smile(g, -0.72, H - 0.25, 0.1, frown=True)
    # 도토리를 안고 있다
    acorn = group((0, -0.75, 0.95), 0, g, 0.55)
    ball((0, 0, 0), (0.55, 0.5, 0.62), gloss('acorn', '#c27a3c', '#7a4420'), acorn, detail=3)
    shell((0, 0, 0.12), (0.62, 0.58, 0.58), lambda x, y, z: z > 0.25, mat('cap', '#7a5434', 0.9, 'stone', '#4a3020', 14, 0.6), acorn, 0.08)
    for s in (-1, 1):
        ball((s * 0.42, -0.85, 1.1), 0.17, orange, g, detail=3)


def chestnut(g):
    """가시 밤송이: 가시가 빼곡한 밤송이 속에 반짝이는 밤"""
    husk = mat('husk', '#7bbf4e', 0.7, 'noise', '#4a8a2c', 5, 0.4)
    spike = plain('spike', '#a6d86a', 0.6)
    ball((0, 0, 1.55), (1.55, 1.35, 1.45), husk, g, 0.03, 4)
    for k in range(120):
        u, v = rng.uniform(-1, 1), rng.uniform(0, math.tau)
        d = (math.sqrt(1 - u * u) * math.cos(v), math.sqrt(1 - u * u) * math.sin(v), u)
        if d[1] < -0.55 and abs(d[2]) < 0.55 and abs(d[0]) < 0.6:
            continue
        p = (d[0] * 1.45, d[1] * 1.25, 1.55 + d[2] * 1.35)
        q = (d[0] * 2.0, d[1] * 1.7, 1.55 + d[2] * 1.85)
        rod(p, q, 0.07, spike, g, 0.005, sides=6)
    # 벌어진 틈의 밤
    nut = gloss('nut', '#8a4a26', '#4a2210', 0.2, 0.9)
    ball((0, -0.95, 1.5), (0.95, 0.5, 0.82), nut, g, detail=4)
    eyes(g, 0, -1.4, 1.58, 0.16, gap=0.36, color='#fff4e0', angry=-26, lid=plain('lid', '#2a1408'))
    ball((-0.11 - 0.25, -1.47, 1.52), (0.08, 0.04, 0.1), plain('pup', '#1c1010', 0.1), g, detail=2)
    ball((0.11 + 0.25, -1.47, 1.52), (0.08, 0.04, 0.1), plain('pup', '#1c1010', 0.1), g, detail=2)
    smile(g, -1.43, 1.2, 0.18, '#fff4e0', frown=True)


def crow(g):
    """꼬마 까마귀"""
    navy = mat('crow', '#344a8a', 0.55, 'wood', '#1a2250', 5, 0.35, sheen=0.4)
    deep = mat('crow2', '#24306a', 0.55, 'wood', '#121838', 5, 0.35)
    beak = gloss('beak', '#ffb347', '#d97a1c')
    ball((0, 0.1, 1.2), (0.95, 0.9, 0.95), navy, g, detail=4)
    H = 2.15
    ball((0, -0.05, H), (0.75, 0.7, 0.68), navy, g, detail=4)
    for s in (-1, 1):
        w = group((s * 0.85, 0.2, 1.4), 0, g)
        w.rotation_euler = (0, math.radians(s * -25), 0)
        ball((0, 0, 0), (0.28, 0.55, 0.75), deep, w, detail=3)
        for k in (-1, 0, 1):
            tube([(s * 0.18, -0.5, 0.18), (s * 0.3, -0.75, 0.05), (s * 0.3 + k * 0.12, -0.9, 0.06)], 0.05, beak, g, [1, 1, 0.4])
    tube([(0, 0.8, 1.0), (0, 1.25, 0.8), (0, 1.45, 0.75)], 0.28, deep, g, [1, 0.8, 0.5]).scale = (1.4, 1, 0.4)
    for k in range(3):
        tube([(0, -0.1, H + 0.55), (rng.uniform(-0.2, 0.2), 0.05, H + 0.9), ((k - 1) * 0.2, 0.15, H + 1.05)], 0.06, deep, g, [1, 0.6, 0.1])
    eyes(g, 0, -0.62, H + 0.08, 0.15, gap=0.3, angry=-18)
    lathe([(0.0, 0.0), (0.22, 0.0), (0.0, 0.5)], beak, (0, -0.65, H - 0.2), g, 16).rotation_euler = (math.radians(90), 0, 0)
    ball((0, -0.42, 1.05), (0.55, 0.45, 0.55), mat('crowb', '#5d75b8', 0.7, 'cloth', '#344a8a', 4, 0.3), g, detail=3)


def mushroom(g):
    """버섯 기사: 빨간 갓을 투구처럼 쓰고 방패와 칼을 든다."""
    cap = gloss('cap', '#e8454f', '#a8222c', 0.35, 0.5)
    spot = plain('spot', '#fff6ea', 0.6)
    stem = mat('stem', '#f6e6cc', 0.8, 'noise', '#d8c0a0', 4, 0.3)
    lathe([(0.0, 0.0), (0.72, 0.02), (0.78, 0.2), (0.7, 1.0), (0.6, 1.6), (0.0, 1.7)], stem, (0, 0, 0), g, 48)
    for s in (-1, 1):
        ball((s * 0.38, -0.2, 0.12), (0.28, 0.38, 0.16), mat('boot', '#7a5a3c', 0.6, 'noise', '#4a3422', 4, 0.2), g, detail=3)
    lathe([(0.0, 1.45), (1.35, 1.5), (1.55, 1.75), (1.45, 2.2), (1.05, 2.75), (0.5, 3.05), (0.0, 3.12)], cap, (0, 0, 0), g, 64)
    lathe([(0.0, 1.48), (1.3, 1.5), (1.25, 1.56), (0.0, 1.62)], plain('gill', '#f0d8c0', 0.8), (0, 0, 0), g, 48)
    for k in range(9):
        a = rng.uniform(0, math.tau)
        h = rng.uniform(0.2, 0.75)
        if math.sin(a) > 0.6:
            continue
        r = 1.5 * math.cos(h * 1.1)
        ball((math.cos(a) * r, math.sin(a) * r, 1.8 + h * 1.35), (0.22, 0.22, 0.14), spot, g, detail=2).rotation_euler = (math.radians(90 * math.sin(a)), math.radians(-90 * math.cos(a) * 0.6), 0)
    eyes(g, 0, -0.72, 1.12, 0.14, gap=0.28, angry=-20)
    smile(g, -0.72, 0.85, 0.12, frown=True)
    # 방패(왼쪽)와 칼(오른쪽)
    sh = group((-0.95, -0.55, 0.85), -20, g)
    ball((0, 0, 0), (0.5, 0.14, 0.58), gloss('shield', '#8a6a44', '#5a4028'), sh, detail=3)
    ball((0, -0.12, 0.05), (0.2, 0.06, 0.2), spot, sh, detail=2)
    rod((0.95, -0.55, 0.7), (1.25, -0.6, 2.0), 0.09, plain('blade', '#e6ecf4', 0.2, metal=0.9), g, 0.02)
    rod((0.78, -0.55, 0.75), (1.12, -0.57, 0.7), 0.07, plain('guard', '#ffd257', 0.35, metal=0.6), g)


def sheep(g):
    """천둥 양(첫 대장): 먹구름 같은 털, 노란 번개 뿔"""
    wool = mat('wool', '#f2f0f6', 0.95, 'cloth', '#b8b4cc', 3, 0.6, sheen=0.5)
    storm = mat('storm', '#8a88a8', 0.95, 'cloth', '#5a5878', 3, 0.5, sheen=0.4)
    face = gloss('sface', '#3a3450', '#1e1a2c', 0.5, 0.2)
    bolt = plain('bolt', '#ffd84a', 0.3, glow=1.2)
    for s in (-1, 1):
        for t in (-1, 1):
            rod((s * 0.7, t * 0.5, 0.15), (s * 0.7, t * 0.5, 0.7), 0.2, face, g)
            ball((s * 0.7, t * 0.5 - 0.05, 0.14), (0.24, 0.28, 0.16), face, g, detail=3)
    puff(g, (0, 0.2, 1.7), 1.45, wool, 11, 1.1)
    for k in range(5):
        a = k / 5 * math.tau
        ball((math.cos(a) * 1.1, 0.5 + math.sin(a) * 0.3, 2.9 + rng.uniform(-0.1, 0.2)), rng.uniform(0.45, 0.6), storm, g, 0.05, 3)
    H = 1.75
    ball((0, -1.3, H), (0.78, 0.6, 0.82), face, g, detail=4)
    puff(g, (0, -1.2, H + 0.8), 0.48, wool, 5, 0.9)
    for s in (-1, 1):
        ear = group((s * 0.72, -1.05, H + 0.2), 0, g)
        ear.rotation_euler = (0, math.radians(s * 70), 0)
        ball((0, 0, 0), (0.18, 0.1, 0.4), face, ear, detail=3)
    star = [(0, 0, 0), (0.18, 0, 0.32), (0.02, 0, 0.36), (0.22, 0, 0.75)]
    for s in (-1, 1):
        tube([(s * (0.62 + x * 1.4), -1.45 + y, H + 0.55 + z * 1.4) for x, y, z in star], 0.11, bolt, g, [1.2, 1, 1, 0.2])
    eyes(g, 0, -1.84, H + 0.08, 0.15, gap=0.32, color='#ffe14a', angry=-24, lid=face)
    smile(g, -1.88, H - 0.4, 0.15, '#ffe14a', frown=True)
    tube([(1.3, -0.5, 3.6), (1.55, -0.55, 3.2), (1.4, -0.55, 3.15), (1.7, -0.6, 2.7)], 0.07, bolt, g, [1, 1, 1, 0.1])


# ───────── 바람 골짜기 ─────────


def fox(g):
    """바람 여우: 꼬리 끝에 바람 소용돌이"""
    orange = fur('fox', '#f49a4c', '#b85a24', 7)
    white = fur('foxw', '#fff6ec', '#e0d0c0', 7)
    tube([(0.4, 0.5, 0.4), (1.5, 0.7, 0.7), (1.8, 0.5, 1.8), (1.35, 0.3, 2.7)], 0.5, orange, g, [0.5, 1, 1.05, 0.7])
    ball((1.35, 0.28, 2.75), (0.38, 0.36, 0.42), white, g, detail=3)
    ball((0, 0.1, 0.85), (0.75, 0.7, 0.85), orange, g, detail=4)
    ball((0, -0.35, 0.8), (0.48, 0.35, 0.6), white, g, detail=3)
    for s in (-1, 1):
        ball((s * 0.42, -0.35, 0.15), (0.22, 0.32, 0.15), plain('paw', '#5a3424', 0.6), g, detail=3)
    H = 2.0
    ball((0, -0.05, H), (0.82, 0.68, 0.66), orange, g, detail=4)
    ball((0, -0.55, H - 0.22), (0.42, 0.42, 0.3), white, g, detail=3)
    ball((0, -0.95, H - 0.18), (0.11, 0.07, 0.08), plain('fnose', '#2a1a18', 0.3, coat=0.6), g, detail=2)
    for s in (-1, 1):
        ear = group((s * 0.45, 0.0, H + 0.45), 0, g)
        ear.rotation_euler = (0, math.radians(s * 20), 0)
        lathe([(0.0, 0.0), (0.3, 0.0), (0.0, 0.75)], orange, (0, 0, 0), ear, 24)
        lathe([(0.0, 0.05), (0.18, 0.05), (0.0, 0.55)], plain('fear', '#3a2420', 0.6), (0, -0.14, 0), ear, 16)
    eyes(g, 0, -0.6, H + 0.1, 0.12, gap=0.32, angry=-20, tall=0.9)
    smile(g, -0.88, H - 0.35, 0.1)
    swirl = plain('wind', '#cdeef8', 0.3, glow=0.4, clear=0.2)
    pts = []
    for i in range(14):
        t = i / 13
        a = t * math.tau * 1.4
        r = 0.55 * (1 - t * 0.7)
        pts.append((-1.2 + math.cos(a) * r, -0.6, 2.6 + math.sin(a) * r))
    tube(pts, 0.07, swirl, g, [0.3 + 0.7 * (1 - i / 13) for i in range(14)])


def penguin(g):
    """얼음 펭귄: 얼음 창을 든다."""
    navy = gloss('peng', '#2e3e6a', '#182040', 0.4, 0.4)
    white = gloss('pengw', '#f8fbff', '#d8e0f0', 0.4, 0.3)
    orange = gloss('pengo', '#ffa94a', '#d87a1c')
    ball((0, 0, 1.35), (1.0, 0.9, 1.35), navy, g, detail=4)
    ball((0, -0.35, 1.15), (0.78, 0.6, 1.05), white, g, detail=4)
    ball((0, -0.5, 2.15), (0.55, 0.35, 0.38), white, g, detail=3)
    for s in (-1, 1):
        ball((s * 0.4, -0.35, 0.08), (0.3, 0.42, 0.12), orange, g, detail=3)
        w = group((s * 0.95, 0, 1.55), 0, g)
        w.rotation_euler = (0, math.radians(s * 20), 0)
        ball((0, 0, -0.3), (0.2, 0.42, 0.75), navy, w, detail=3)
    eyes(g, 0, -0.85, 2.25, 0.13, gap=0.3, angry=-15)
    lathe([(0.0, 0.0), (0.2, 0.0), (0.0, 0.42)], orange, (0, -0.85, 1.98), g, 16).rotation_euler = (math.radians(90), 0, 0)
    cheeks(g, 0.52, -0.78, 1.95, 0.13)
    # 목도리
    lathe([(0.82, 1.62), (0.9, 1.7), (0.85, 1.85), (0.75, 1.88)], mat('scarf', '#6fd0e8', 0.8, 'cloth', '#3a9ab8', 4, 0.3), (0, 0, 0), g, 40)
    ice = plain('ice', '#bdf0ff', 0.05, clear=0.55, coat=1)
    rod((1.15, -0.5, 0.2), (1.25, -0.55, 2.9), 0.07, plain('pole', '#8ab0d0', 0.3), g)
    lathe([(0.0, 0.0), (0.2, 0.15), (0.0, 0.7)], ice, (1.25, -0.55, 2.85), g, 6)


def turtle(g):
    """돌 거북: 등딱지가 바위다."""
    skin = gloss('tsk', '#8ac07a', '#4a7a44', 0.5, 0.3)
    rock = mat('trock', '#9a9aa8', 0.85, 'stone', '#5a5a6e', 5, 0.7)
    moss = mat('moss', '#6a9a48', 0.9, 'cloth', '#3a6a2a', 6, 0.5)
    for s in (-1, 1):
        for t in (-1, 1):
            ball((s * 1.05, t * 0.55, 0.3), (0.35, 0.35, 0.35), skin, g, detail=3)
    shell((0, 0.2, 0.55), (1.6, 1.25, 1.35), lambda x, y, z: z > 0.0, rock, g, 0.2, lumpy=0.12)
    lathe([(1.55, 0.5), (1.68, 0.56), (1.6, 0.68)], plain('rim', '#6e6e80', 0.8), (0, 0.2, 0), g, 48).scale = (1, 0.8, 1)
    for k in range(6):
        a = rng.uniform(0, math.tau)
        ball((math.cos(a) * 0.9, 0.2 + math.sin(a) * 0.7, 1.5 + rng.uniform(0, 0.3)), rng.uniform(0.2, 0.32), moss, g, 0.1, 2)
    H = 1.2
    ball((0, -1.3, H), (0.62, 0.58, 0.55), skin, g, detail=4)
    eyes(g, 0, -1.78, H + 0.1, 0.12, gap=0.26, angry=-10)
    smile(g, -1.82, H - 0.22, 0.13)
    cheeks(g, 0.42, -1.72, H - 0.12, 0.11)


def bee(g):
    """꿀벌 떼: 꿀벌 셋"""
    def one(at, size, turn):
        b = group(at, turn, g, size)
        yellow = gloss('bee', '#ffd23f', '#d8a020', 0.45, 0.4)
        stripe = gloss('beeb', '#3a2a28', '#1a1010', 0.5, 0.2)
        ball((0, 0, 0), (0.78, 0.7, 0.7), yellow, b, detail=4)
        for x, r in ((0.15, 0.73), (0.5, 0.58)):
            ring = lathe([(r * 0.98, -0.1), (r * 1.02, 0.0), (r * 0.98, 0.1)], stripe, (x, 0, 0), b, 40)
            ring.rotation_euler = (0, math.radians(90), 0)
        lathe([(0.0, 0.0), (0.15, 0.0), (0.0, 0.3)], stripe, (0.78, 0, 0), b, 12).rotation_euler = (0, math.radians(90), 0)
        wing = plain('wing', '#eefaff', 0.15, clear=0.25, coat=1, glow=0.3)
        for s in (-1, 1):
            w = group((0.05, s * 0.2, 0.55), 0, b)
            w.rotation_euler = (math.radians(s * -25), 0, 0)
            ball((0, 0, 0.35), (0.35, 0.05, 0.45), wing, w, detail=3)
            tube([(-0.35, -0.1, 0.5), (-0.45, -0.15, 0.85), (-0.5 + s * 0.1, -0.1, 1.0)], 0.03, stripe, b)
        eyes(b, 0, -0.62, 0.12, 0.13, gap=0.25)
        cheeks(b, 0.45, -0.55, -0.1, 0.1)
        b.rotation_euler = (0, 0, math.radians(turn))
    one((0, 0, 2.4), 0.95, -70)
    one((-1.35, -0.3, 1.05), 0.75, -110)
    one((1.3, 0.2, 1.2), 0.7, -60)


def bear(g):
    """화난 곰 인형: 꿰맨 자국이 있는 곰 인형"""
    brown = fur('bear', '#b07a52', '#6a4228', 5, 0.5)
    tan = fur('beart', '#e6c49a', '#b89068', 5, 0.4)
    stitch = plain('stitch', '#3a2418', 0.7)
    ball((0, 0.05, 1.0), (1.0, 0.85, 1.0), brown, g, detail=4)
    ball((0, -0.5, 0.95), (0.62, 0.42, 0.62), tan, g, detail=3)
    for s in (-1, 1):
        ball((s * 0.6, -0.3, 0.25), (0.38, 0.45, 0.3), brown, g, detail=3)
        ball((s * 0.6, -0.72, 0.25), (0.22, 0.08, 0.2), tan, g, detail=2)
        arm = group((s * 0.85, -0.2, 1.45), 0, g)
        arm.rotation_euler = (math.radians(-20), math.radians(s * 35), 0)
        ball((0, 0, -0.3), (0.3, 0.3, 0.55), brown, arm, detail=3)
    H = 2.35
    ball((0, 0, H), (0.95, 0.82, 0.82), brown, g, detail=4)
    ball((0, -0.7, H - 0.2), (0.42, 0.3, 0.3), tan, g, detail=3)
    ball((0, -0.98, H - 0.1), (0.14, 0.08, 0.1), plain('bnose', '#2a1a14', 0.3, coat=0.6), g, detail=2)
    for s in (-1, 1):
        ball((s * 0.72, 0.05, H + 0.62), (0.32, 0.18, 0.32), brown, g, detail=3)
        ball((s * 0.72, -0.08, H + 0.62), (0.18, 0.08, 0.18), tan, g, detail=2)
    # 한쪽은 단추 눈
    eyes(g, 0, -0.7, H + 0.18, 0.13, gap=0.34, angry=-24, lid=stitch)
    tube([(-0.3, -0.5, 1.5), (-0.15, -0.58, 1.3), (0.0, -0.6, 1.1)], 0.03, stitch, g)
    for k in range(3):
        z = 1.45 - k * 0.18
        rod((-0.3 + k * 0.15 - 0.08, -0.6, z), (-0.3 + k * 0.15 + 0.08, -0.6, z - 0.02), 0.02, stitch, g)
    smile(g, -0.99, H - 0.3, 0.13, frown=True)


def owl(g):
    """밤 부엉이(둘째 대장): 보랏빛 큰 부엉이"""
    plum = mat('owl', '#7a4a9a', 0.7, 'wood', '#432660', 5, 0.4, sheen=0.4)
    pale = mat('owlb', '#c8a8e0', 0.75, 'cloth', '#9070b0', 5, 0.3)
    disc = fur('owld', '#e8d8f4', '#b8a0d0', 6)
    beak = gloss('obeak', '#ffb347', '#c87a1c')
    ball((0, 0.1, 1.55), (1.45, 1.2, 1.6), plum, g, detail=4)
    ball((0, -0.5, 1.2), (1.0, 0.75, 1.1), pale, g, detail=4)
    for k in range(12):
        x, z = rng.uniform(-0.6, 0.6), rng.uniform(0.6, 1.8)
        lathe([(0.0, 0.0), (0.1, 0.0), (0.0, 0.14)], plum, (x, -1.2 + abs(x) * 0.3, z), g, 8).rotation_euler = (math.radians(180), 0, 0)
    for s in (-1, 1):
        w = group((s * 1.35, 0.15, 1.6), 0, g)
        w.rotation_euler = (0, math.radians(s * -12), 0)
        ball((0, 0, 0), (0.35, 0.8, 1.1), plum, w, detail=3)
        lathe([(0.0, 0.0), (0.3, 0.0), (0.0, 0.8)], plum, (s * 0.85, 0.0, 3.2), g, 16).rotation_euler = (0, math.radians(s * 20), 0)
        for k in (-1, 0, 1):
            tube([(s * 0.5 + k * 0.12, -0.6, 0.15), (s * 0.5 + k * 0.16, -0.9, 0.05)], 0.07, beak, g, [1, 0.4])
    for s in (-1, 1):
        ball((s * 0.55, -1.0, 2.5), (0.6, 0.25, 0.6), disc, g, detail=3)
    eyes(g, 0, -1.2, 2.5, 0.3, gap=0.55, color='#ffcf3a', angry=-18, lid=plum, tall=1.0)
    for s in (-1, 1):
        ball((s * 0.55, -1.33, 2.5), (0.15, 0.06, 0.17), plain('opup', '#1a1020', 0.1, coat=1), g, detail=2)
    lathe([(0.0, 0.0), (0.18, 0.0), (0.0, 0.42)], beak, (0, -1.15, 2.15), g, 16).rotation_euler = (math.radians(160), 0, 0)
    star_mesh('moon', 0.3, 0.45, 0.1, plain('ostar', '#ffe58a', 0.3, glow=1), g, at=(1.3, -0.4, 3.6), rot=(90, 0, 10))


# ───────── 별빛 꼭대기 ─────────


def jellyfish(g):
    """별 해파리: 별이 박힌 반투명한 해파리"""
    bell = mat('jfish', '#8fc8ff', 0.08, 'noise', '#4a7ad8', 2, 0.05, coat=1, subsurf=0.4, clear=0.3, glow=0.25)
    lathe([(0.0, 1.5), (1.4, 1.45), (1.5, 1.65), (1.35, 2.3), (0.9, 2.9), (0.0, 3.1)], bell, (0, 0, 0), g, 64)
    arm = plain('jarm', '#b8e0ff', 0.2, clear=0.3, glow=0.3, subsurf=0.3)
    for k in range(7):
        a = k / 7 * math.tau
        x, y = math.cos(a) * 0.9, math.sin(a) * 0.6
        ph = rng.uniform(0, 6)
        pts = [(x + math.sin(t * 5 + ph) * 0.15 * t, y, 1.5 - t * 1.3) for t in (0, 0.25, 0.5, 0.75, 1.0)]
        tube(pts, 0.09, arm, g, [1, 0.9, 0.7, 0.5, 0.15])
    for k in range(6):
        a = rng.uniform(math.pi * 1.1, math.pi * 1.9)
        h = rng.uniform(0.2, 0.9)
        star_mesh('js', 0.12, 0.45, 0.04, plain('jstar', '#fff2a0', 0.3, glow=3), g, at=(math.cos(a) * 1.2 * math.cos(h), math.sin(a) * 1.1 * math.cos(h) - 0.05, 1.7 + h * 1.2), rot=(90, 0, rng.uniform(0, 70)))
    eyes(g, 0, -1.35, 2.0, 0.15, gap=0.4)
    cheeks(g, 0.72, -1.25, 1.82, 0.13)
    smile(g, -1.42, 1.78, 0.12)


def cat(g):
    """그림자 고양이: 짙은 회보라 고양이, 초록 눈이 빛난다."""
    dark = fur('cat', '#4a4660', '#24222e', 7)
    belly = fur('catb', '#8a86a8', '#5a5678', 7)
    tube([(0.6, 0.4, 0.3), (1.4, 0.5, 0.8), (1.5, 0.4, 1.8), (1.2, 0.3, 2.3)], 0.2, dark, g, [1, 1, 1, 0.7])
    ball((0, 0.1, 0.85), (0.85, 0.75, 0.85), dark, g, detail=4)
    ball((0, -0.4, 0.8), (0.5, 0.35, 0.6), belly, g, detail=3)
    for s in (-1, 1):
        ball((s * 0.42, -0.4, 0.15), (0.22, 0.32, 0.15), belly, g, detail=3)
    H = 2.0
    ball((0, 0, H), (0.9, 0.75, 0.7), dark, g, detail=4)
    for s in (-1, 1):
        ear = group((s * 0.5, 0.0, H + 0.42), 0, g)
        ear.rotation_euler = (0, math.radians(s * 22), 0)
        lathe([(0.0, 0.0), (0.3, 0.0), (0.0, 0.6)], dark, (0, 0, 0), ear, 24)
        lathe([(0.0, 0.05), (0.16, 0.05), (0.0, 0.42)], plain('cear', '#c88ab0', 0.6), (0, -0.14, 0), ear, 16)
        for k in (-1, 1):
            rod((s * 0.55, -0.7, H - 0.15), (s * 1.05, -0.75, H - 0.15 + k * 0.12), 0.012, plain('whisk', '#d8d4e8', 0.5), g)
    glow = plain('ceye', '#8aff9a', 0.1, glow=2.5, coat=1)
    for s in (-1, 1):
        ball((s * 0.35, -0.68, H + 0.08), (0.18, 0.08, 0.2), glow, g, detail=3)
        ball((s * 0.35, -0.75, H + 0.08), (0.05, 0.03, 0.15), plain('cpup', '#101018', 0.1), g, detail=2)
    ball((0, -0.75, H - 0.12), (0.08, 0.05, 0.06), plain('cnose', '#e890b0', 0.4), g, detail=2)
    smile(g, -0.74, H - 0.25, 0.1, '#d8d4e8')


def clock(g):
    """시계 토끼: 토끼 귀가 달린 금빛 회중시계"""
    gold = plain('gold', '#f2c050', 0.28, metal=0.9)
    face = gloss('cface', '#fff8ea', '#e8d8c0', 0.4, 0.5)
    hand = plain('chand', '#3a2a40', 0.4)
    white = fur('cbun', '#fbf7f2', '#d8d0d6', 8, 0.2)
    C = 1.75
    body = group((0, 0, C), 0, g)
    body.rotation_euler = (math.radians(90), 0, 0)
    lathe([(0.0, -0.45), (1.2, -0.42), (1.38, -0.3), (1.42, 0.0), (1.38, 0.3), (1.2, 0.42), (0.0, 0.45)], gold, (0, 0, 0), body, 64)
    lathe([(0.0, 0.0), (1.12, 0.0), (1.12, 0.01)], face, (0, 0, -0.44), body, 64)
    for k in range(12):
        a = k / 12 * math.tau
        ball((math.cos(a) * 0.92, -0.47 - 0.02, C + math.sin(a) * 0.92), 0.06 if k % 3 else 0.1, hand, g, detail=1)
    rod((0, -0.5, C), (0.0, -0.52, C + 0.62), 0.045, hand, g)
    rod((0, -0.5, C), (0.45, -0.52, C + 0.15), 0.045, hand, g)
    rod((0, -0.47, C + 1.42), (0, -0.47, C + 1.62), 0.15, gold, g)
    lathe([(0.2, 0.0), (0.24, 0.04), (0.2, 0.08), (0.16, 0.04), (0.2, 0.0)], gold, (0, -0.05, C + 1.72), g, 24).rotation_euler = (math.radians(90), 0, 0)
    for s in (-1, 1):
        ear = group((s * 0.55, 0.0, C + 1.15), 0, g)
        ear.rotation_euler = (0, math.radians(s * 22), 0)
        ball((0, 0, 0.7), (0.25, 0.16, 0.75), white, ear, detail=3)
        ball((0, -0.09, 0.7), (0.14, 0.09, 0.58), plain('ear', '#ffb3c4', 0.6, subsurf=0.3), ear, detail=3)
        ball((s * 0.55, -0.15, 0.12), (0.25, 0.35, 0.14), white, g, detail=3)
    eyes(g, 0, -0.52, C - 0.35, 0.11, gap=0.38, angry=-10)
    cheeks(g, 0.62, -0.5, C - 0.55, 0.11)


def whale(g):
    """꿈 고래(마지막 대장): 밤하늘빛 고래, 등에 별 물줄기"""
    blue = gloss('whale', '#4a6ee0', '#24389a', 0.35, 0.6)
    belly = gloss('whaleb', '#bcd4ff', '#8aa8e8', 0.4, 0.4)
    body = group((0, 0, 1.6), 0, g)
    ball((0, 0, 0), (2.0, 1.3, 1.35), blue, body, detail=4)
    ball((0.1, -0.55, -0.45), (1.6, 0.8, 0.82), belly, body, detail=4)
    tube([(-1.7, 0.2, 0.0), (-2.3, 0.3, 0.5), (-2.5, 0.35, 1.0)], 0.35, blue, body, [1, 0.6, 0.3])
    for s in (-1, 1):
        ball((-2.5 + s * 0.25, 0.35, 1.05), (0.45, 0.15, 0.2), blue, body, detail=3).rotation_euler = (0, math.radians(s * 35), 0)
        ball((s * 0.9, -0.6, -0.8), (0.5, 0.15, 0.22), blue, body, detail=3).rotation_euler = (0, math.radians(s * -30), math.radians(s * 20))
    for k in range(8):
        a = rng.uniform(0, math.tau)
        ball((rng.uniform(-1.3, 1.0), -0.3 + rng.uniform(-0.6, 0.6), 0.9 + rng.uniform(0, 0.3)), 0.05, plain('wdot', '#fff2a0', 0.3, glow=3), body, detail=1)
    eyes(g, 0, -1.12, 1.75, 0.17, gap=0.85)
    cheeks(g, 1.15, -0.95, 1.45, 0.16)
    smile(g, -1.2, 1.35, 0.25)
    spout = plain('spout', '#bdf0ff', 0.1, clear=0.4, glow=0.5)
    for k in range(5):
        a = math.radians(-60 + k * 30)
        tube([(0.2, 0.0, 2.9), (0.2 + math.sin(a) * 0.4, -0.2, 3.5), (0.2 + math.sin(a) * 0.9, -0.2, 3.7)], 0.07, spout, g, [1, 0.8, 0.3])
    star_mesh('ws', 0.2, 0.45, 0.07, plain('wstar', '#fff2a0', 0.3, glow=2.5), g, at=(0.2, -0.2, 3.95), rot=(90, 0, 0))


FOES = {
    'bunny': bunny,
    'jelly': jelly, 'squirrel': squirrel, 'chestnut': chestnut, 'crow': crow, 'mushroom': mushroom, 'sheep': sheep,
    'fox': fox, 'penguin': penguin, 'turtle': turtle, 'bee': bee, 'bear': bear, 'owl': owl,
    'jellyfish': jellyfish, 'cat': cat, 'clock': clock, 'whale': whale,
}
# 모형의 크기를 그림 칸에 맞춘다(1이 48 논리 픽셀 칸에 키 4쯤).
FIT = {'sheep': 0.92, 'owl': 0.92, 'whale': 0.86, 'bee': 0.9, 'turtle': 1.0, 'chestnut': 0.95, 'clock': 0.95, 'jellyfish': 1.0}


def bake(name, tier, folder, density=8, samples=96):
    seed(name)
    studio(SIZE, 14, 3)
    g = group((0, 0, 0), -10 if name != 'bunny' else 14, scale=FIT.get(name, 1.0))
    FOES[name](g)
    render(f'{folder}/foe-{name}.png', SIZE[0], SIZE[1], density, samples)
