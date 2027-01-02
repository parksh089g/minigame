"""새싹 컴퍼니 그림 공방의 공통 도구. 재질과 모양은 안개섬 등대마을의 kit.py를 함께 쓴다.

모두 같은 각도(PITCH)에서 내려다보고 찍어서, 방과 책상과 친구가 한 장면처럼 맞물린다.
단위: 1 = 화면의 논리 픽셀 10. x는 오른쪽, y는 안쪽(벽 쪽), z는 높이.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../fog-harbor-art'))

from kit import *  # noqa: E402,F401,F403
import kit  # noqa: E402

PITCH = 22  # 사무실을 조금 내려다보는 각도(도)


def studio(size, pitch=PITCH, power=1.0, shadow=True):
    """size = (논리 너비, 논리 높이, 바닥이 그림 아래에서 떨어진 높이)"""
    kit.reset()
    kit.sky((0.86, 0.88, 1.0), 0.55)
    kit.sun(-118, 52, (1, 0.93, 0.82), 3.0 * power, 10)  # 왼쪽 앞 창에서 드는 볕
    kit.sun(60, 28, (0.75, 0.82, 1), 1.1 * power, 20)  # 뒤에서 드는 푸른 빛이 가장자리를 띄운다.
    kit.camera(*size, pitch=pitch)
    if shadow:
        kit.ground_shadow()


def plastic(color, rough=0.42, **more):
    return kit.mat('plastic', color, rough, 'plain', coat=0.2, **more)


def clay(color, dark=None, rough=0.55, subsurf=0.25):
    """친구들의 몸: 말랑한 점토 느낌"""
    base = kit.hexc(color)
    return kit.mat('clay', color, rough, 'noise', tuple(c * 0.86 for c in base), 6, 0.03, subsurf=subsurf, sheen=0.2)


def glossy(color, rough=0.08):
    return kit.mat('gloss', color, rough, 'plain', coat=1)


def glow(color, power=2.5):
    return kit.mat('glow', color, 0.4, 'plain', glow=power)


def metal(color='#b8bcc6', dark='#6c707c', rough=0.3):
    return kit.mat('metal', color, rough, 'noise', dark, 6, 0.08, metal=0.9)


def fabric(color, dark=None):
    return kit.mat('fabric', color, 0.9, 'cloth', dark, 2.0, 0.3, sheen=0.4)


def oak(color='#d9b07c', dark='#a87849', **more):
    return kit.mat('oak', color, 0.55, 'wood', dark, scale=3, bump=0.25, vary=0.1, coat=0.15, **more)
