"""그림 끝에서 잘린 그림자를 흐려 없앤다. 안개섬 등대마을의 pack.py와 같다."""
import numpy as np
from PIL import Image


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
