"""카지노 테이블의 초록 천 한 장. 가로세로로 이어 붙여도 이음매가 보이지 않게 주기적인 잡음으로 만든다.
보풀 결 위에 작은 마름모 무늬를 눌러 찍고, 왼쪽 위에서 오는 빛으로 음영을 입힌다. Blender 없이 numpy로 굽는다."""
import numpy as np
from PIL import Image

TILE = 80  # 논리 크기
DENSITY = 4


def periodic_noise(size, scale, rng):
    """주파수 공간에서 거른 잡음은 가장자리가 저절로 이어진다."""
    white = rng.standard_normal((size, size))
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    keep = np.exp(-(fx ** 2 + fy ** 2) * (scale ** 2))
    out = np.real(np.fft.ifft2(np.fft.fft2(white) * keep))
    return (out - out.mean()) / (out.std() + 1e-9)


def bake(path):
    size = TILE * DENSITY
    rng = np.random.default_rng(11)
    fuzz = periodic_noise(size, 1.2, rng) * 0.5 + periodic_noise(size, 6, rng) * 0.35 + periodic_noise(size, 40, rng) * 0.6
    # 엇갈려 놓인 마름모 무늬(간격 20, 반 칸씩 어긋남)를 눌러 찍는다.
    ys, xs = np.mgrid[0:size, 0:size] / DENSITY
    step = 20
    mark = np.zeros((size, size))
    for row_shift in (0, 1):
        gx = (xs - row_shift * step / 2) % step - step / 2
        gy = (ys - 4 - row_shift * step / 2) % step - step / 2
        d = np.abs(gx) / 2.4 + np.abs(gy) / 3.2
        mark = np.maximum(mark, np.clip(1.0 - d, 0, 1))
    mark = np.clip(mark * 1.6, 0, 1)
    height = fuzz * 0.03 - mark * 0.1
    gy, gx = np.gradient(height)
    light = np.array([-0.55, -0.6, 0.6])
    light /= np.linalg.norm(light)
    normal = np.dstack([-gx * 6, -gy * 6, np.ones_like(gx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    shade = np.clip(normal @ light, 0, 1) / light[2]
    base = np.array([0x1b, 0x73, 0x50], dtype=np.float64)
    deep = np.array([0x13, 0x5c, 0x3f], dtype=np.float64)
    tone = 0.5 + fuzz * 0.12
    color = base[None, None, :] * (1 - mark[..., None] * 0.12) + (deep - base)[None, None, :] * (mark[..., None] * 0.2)
    color = color * (tone[..., None] * 0.2 + 0.9) * (shade[..., None] * 0.9 + 0.1)
    Image.fromarray(np.clip(color, 0, 255).astype(np.uint8)).save(path)


if __name__ == '__main__':
    bake('/tmp/cs-art/felt.png')
