/**
 * 아기 용 비행대의 빛과 재질. 말랑한 장난감 모형을 작은 방 조명 아래에 둔 것처럼 보이게 한다.
 * - 재질은 반들반들한 점토(MeshPhongMaterial)라서 둥근 면에 해의 윤이 작게 맺힌다.
 * - 가장자리에 하늘빛이 살짝 번져(림 라이트) 모양이 배경에서 떠 보인다.
 * - 모양마다 아래쪽과 안쪽을 미리 어둡게 칠해 두어(구운 그늘) 그림자를 따로 계산하지 않아도 입체감이 난다.
 * 그림자 지도 없이 꼭짓점 색과 셰이더 몇 줄로만 하므로, 실시간 그림자보다 훨씬 가볍다.
 */
import {
  BufferAttribute,
  CanvasTexture,
  Color,
  MeshPhongMaterial,
  SRGBColorSpace,
  type BufferGeometry,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/** 가장자리에 번지는 빛의 색. 하늘빛이 바뀌면 함께 바꾼다. */
export const rim = { value: new Color('#ffffff') };
/** 구운 그늘의 빛깔. 어두운 곳에서 빨강과 초록이 파랑보다 더 빠진다. */
const SHADE_TINT = { r: 0.55, g: 0.5, b: 0.78 };
/** 가장자리 빛의 세기 */
const RIM = 0.45;

/** 재질의 셰이더에 가장자리 빛을 넣는다. 다른 손질과 함께 쓸 수 있게 셰이더만 받는다. */
export function addRim(shader: WebGLProgramParametersWithUniforms, scale = '1.0'): void {
  shader.uniforms.rimColor = rim;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
    .replace(
      '#include <opaque_fragment>',
      `float rimEdge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      outgoingLight += rimColor * mix(diffuseColor.rgb, vec3(1.0), 0.45) * (pow(rimEdge, 2.4) * ${RIM.toFixed(2)} * (${scale}));
      #include <opaque_fragment>`,
    );
}

/** 점토 재질. extra로 꼭짓점이나 색을 더 손질할 수 있다. rimScale은 가장자리 빛의 세기를 정하는 셰이더 식이다. */
export function clay(extra?: (shader: WebGLProgramParametersWithUniforms) => void, key = 'clay', rimScale = '1.0'): MeshPhongMaterial {
  const material = new MeshPhongMaterial({ vertexColors: true, shininess: 36, specular: new Color('#404040') });
  material.onBeforeCompile = (shader) => {
    addRim(shader, rimScale);
    extra?.(shader);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/**
 * 모양의 꼭짓점 색에 그늘을 굽는다. 아래로 갈수록, 그리고 가운데에서 안쪽으로 파인 곳일수록 어둡다.
 * low는 맨 아래의 밝기(1이면 그늘이 없다).
 */
export function bakeShade(geometry: BufferGeometry, low = 0.55): BufferGeometry {
  const position = geometry.getAttribute('position');
  const color = geometry.getAttribute('color') as BufferAttribute | undefined;
  const normal = geometry.getAttribute('normal');
  if (!color) return geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return geometry;
  const bottom = box.min.y;
  const height = Math.max(0.001, box.max.y - bottom);
  for (let i = 0; i < position.count; i += 1) {
    const up = (position.getY(i) - bottom) / height;
    // 아래는 어둡게, 위는 그대로. 부드럽게 잇는다.
    const t = Math.min(1, Math.max(0, up * 1.35));
    let light = low + (1 - low) * t * t * (3 - 2 * t);
    // 아래를 보는 면은 반사광을 덜 받는다.
    if (normal) light *= 0.9 + 0.1 * Math.max(-1, Math.min(1, normal.getY(i) + 0.4));
    // 그늘은 잿빛이 아니라 보랏빛으로 진다. 파스텔 색이 탁해지지 않는다.
    const dark = 1 - light;
    color.setXYZ(
      i,
      color.getX(i) * (1 - dark * (1 - SHADE_TINT.r)),
      color.getY(i) * (1 - dark * (1 - SHADE_TINT.g)),
      color.getZ(i) * (1 - dark * (1 - SHADE_TINT.b)),
    );
  }
  color.needsUpdate = true;
  return geometry;
}

/** 가운데가 진하고 가장자리로 사라지는 둥근 그림자 */
export function softShadowTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  if (c) {
    const fade = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.45, 'rgba(255,255,255,0.75)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
