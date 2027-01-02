/**
 * 아기 용 비행대의 3D 모양. 그림 파일 없이 공, 원뿔 같은 단순한 도형을 합쳐서 만든다.
 * 색은 꼭짓점마다 넣어서, 같은 모양은 몇 마리든 한 번에 그린다(InstancedMesh).
 * 날아가는 쪽이 -z다. 카메라는 뒤(+z)에서 보므로, 용은 등과 꼬리가, 적은 얼굴이 보인다.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kind, Perk } from './data';

export type Vec = readonly [number, number, number];

interface PartOptions {
  at?: Vec;
  turn?: Vec;
  scale?: Vec | number;
  /** 날개면 +1(오른쪽)이나 -1(왼쪽). 셰이더가 이 값으로 펄럭인다. */
  wing?: number;
}

/** 도형 하나를 옮기고 색을 입혀 합칠 수 있는 조각으로 만든다. */
export function part(source: BufferGeometry, color: string, options: PartOptions = {}): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  const scale = options.scale ?? 1;
  const size = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale);
  const turn = new Quaternion().setFromEuler(new Euler(...(options.turn ?? [0, 0, 0])));
  geometry.applyMatrix4(new Matrix4().compose(new Vector3(...(options.at ?? [0, 0, 0])), turn, size));
  geometry.deleteAttribute('uv');
  const count = geometry.getAttribute('position').count;
  const tint = new Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) tint.toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('wing', new BufferAttribute(new Float32Array(count).fill(options.wing ?? 0), 1));
  return geometry;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  for (const piece of parts) piece.dispose();
  return merged;
}

const ball = (detail = 10): SphereGeometry => new SphereGeometry(1, detail, Math.max(6, Math.round(detail * 0.7)));
const cone = (sides = 7): ConeGeometry => new ConeGeometry(1, 1, sides);

/** 세 점을 잇는 삼각형들의 판. 앞뒤가 다 보이게 두 겹으로 만든다. */
function sheet(points: readonly Vec[], faces: ReadonlyArray<readonly [number, number, number]>): BufferGeometry {
  const positions: number[] = [];
  for (const [a, b, c] of faces) {
    positions.push(...points[a], ...points[b], ...points[c], ...points[a], ...points[c], ...points[b]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.computeVertexNormals();
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  return geometry;
}

/** 번개 모양의 납작한 판 */
function zigzag(): BufferGeometry {
  return sheet(
    [
      [0.12, 0.5, 0],
      [-0.22, 0, 0],
      [0.02, 0.02, 0],
      [-0.12, -0.5, 0],
      [0.24, 0.12, 0],
      [0.02, 0.1, 0],
    ],
    [
      [0, 1, 2],
      [0, 2, 5],
      [5, 2, 3],
      [5, 3, 4],
    ],
  );
}

function wings(color: string, bone: string): BufferGeometry[] {
  return [1, -1].flatMap((side) => {
    const skin = sheet(
      [
        [side * 0.18, 0.16, -0.16],
        [side * 0.72, 0.42, -0.34],
        [side * 1.3, 0.3, -0.02],
        [side * 0.98, 0.18, 0.2],
        [side * 0.7, 0.18, 0.12],
        [side * 0.48, 0.1, 0.34],
        [side * 0.16, 0.08, 0.2],
      ],
      [
        [0, 1, 6],
        [1, 5, 6],
        [1, 4, 5],
        [1, 3, 4],
        [1, 2, 3],
      ],
    );
    const length = Math.hypot(0.54, 0.26);
    return [
      part(skin, color, { wing: side }),
      part(new CylinderGeometry(0.035, 0.05, length, 5), bone, {
        at: [side * 0.45, 0.3, -0.25],
        turn: [0.2, 0, side * -1.13],
        wing: side,
      }),
      part(ball(6), bone, { at: [side * 0.72, 0.43, -0.34], scale: 0.07, wing: side }),
    ];
  });
}

interface DragonLook {
  body: string;
  belly: string;
  wing: string;
  bone: string;
  horn: string;
}

const LOOK: Readonly<Record<Kind | 'leader', DragonLook>> = {
  rock: { body: '#a99fc4', belly: '#efe8f7', wing: '#8778ad', bone: '#6f6294', horn: '#f3ead8' },
  fire: { body: '#ff8a5c', belly: '#ffe7c4', wing: '#e8503a', bone: '#c93f2c', horn: '#ffe7a8' },
  bolt: { body: '#ffd24a', belly: '#fff8d6', wing: '#f0a91c', bone: '#cf8a10', horn: '#ffffff' },
  leader: { body: '#5fd0a8', belly: '#f1ffe6', wing: '#2fa583', bone: '#22806a', horn: '#fff3d6' },
};

export function dragonGeometry(kind: Kind | 'leader'): BufferGeometry {
  const look = LOOK[kind];
  const slim = kind === 'bolt';
  const wide = kind === 'rock';
  const parts: BufferGeometry[] = [
    part(ball(18), look.body, { scale: [wide ? 0.4 : slim ? 0.28 : 0.34, 0.32, slim ? 0.5 : 0.44] }),
    part(ball(12), look.belly, { at: [0, -0.1, -0.06], scale: [0.26, 0.25, 0.36] }),
    // 머리는 몸보다 크게 해서 아기처럼 보인다.
    part(ball(18), look.body, { at: [0, 0.28, -0.5], scale: [0.37, 0.34, 0.35] }),
    part(ball(12), look.belly, { at: [0, 0.18, -0.78], scale: [0.21, 0.15, 0.16] }),
    part(ball(9), '#3d2b45', { at: [0.17, 0.34, -0.79], scale: [0.065, 0.085, 0.05] }),
    part(ball(9), '#3d2b45', { at: [-0.17, 0.34, -0.79], scale: [0.065, 0.085, 0.05] }),
    part(ball(5), '#ffffff', { at: [0.185, 0.37, -0.83], scale: 0.025 }),
    part(ball(5), '#ffffff', { at: [-0.155, 0.37, -0.83], scale: 0.025 }),
    part(ball(9), '#ff9fae', { at: [0.27, 0.2, -0.72], scale: [0.06, 0.045, 0.05] }),
    part(ball(9), '#ff9fae', { at: [-0.27, 0.2, -0.72], scale: [0.06, 0.045, 0.05] }),
    part(cone(6), look.horn, { at: [0.2, 0.66, -0.4], turn: [0.5, 0, -0.3], scale: [0.075, slim ? 0.4 : 0.28, 0.075] }),
    part(cone(6), look.horn, { at: [-0.2, 0.66, -0.4], turn: [0.5, 0, 0.3], scale: [0.075, slim ? 0.4 : 0.28, 0.075] }),
    // 꼬리는 뒤로 가늘어지며 살짝 들린다.
    part(ball(12), look.body, { at: [0, 0, 0.48], scale: [0.17, 0.16, 0.24] }),
    part(ball(12), look.body, { at: [0, 0.07, 0.74], scale: [0.115, 0.11, 0.2] }),
    part(ball(9), look.body, { at: [0, 0.17, 0.95], scale: [0.08, 0.08, 0.15] }),
    part(ball(9), look.body, { at: [0.2, -0.3, 0.12], scale: [0.11, 0.1, 0.16] }),
    part(ball(9), look.body, { at: [-0.2, -0.3, 0.12], scale: [0.11, 0.1, 0.16] }),
    ...wings(look.wing, look.bone),
  ];
  if (kind === 'rock') {
    parts.push(
      part(new DodecahedronGeometry(1), '#7c7391', { at: [0, 0.22, 0.05], scale: [0.36, 0.24, 0.38] }),
      part(new DodecahedronGeometry(1), '#948ba8', { at: [0.12, 0.38, 0.0], turn: [0.4, 0.3, 0], scale: [0.17, 0.13, 0.18] }),
      part(new DodecahedronGeometry(1), '#7c7391', { at: [0, 0.26, 1.08], scale: 0.17 }),
    );
  } else {
    for (const [y, z, s] of [
      [0.36, -0.12, 0.13],
      [0.35, 0.12, 0.12],
      [0.2, 0.44, 0.1],
    ] as const) {
      parts.push(part(cone(5), look.wing, { at: [0, y, z], turn: [0.35, 0, 0], scale: [s * 0.6, s * 1.7, s] }));
    }
  }
  if (kind === 'fire') {
    parts.push(
      part(ball(7), '#ff5a2e', { at: [0, 0.32, 1.1], scale: [0.16, 0.2, 0.16] }),
      part(cone(7), '#ff7a2e', { at: [0, 0.56, 1.13], scale: [0.14, 0.34, 0.14] }),
      part(ball(9), '#ffe066', { at: [0, 0.31, 1.19], scale: [0.09, 0.13, 0.1] }),
    );
  }
  if (kind === 'bolt') parts.push(part(zigzag(), '#fff27a', { at: [0, 0.42, 1.08], turn: [0, 0, -0.2], scale: 0.72 }));
  if (kind === 'leader') {
    parts.push(
      part(new CylinderGeometry(0.2, 0.17, 0.12, 8), '#ffc93c', { at: [0, 0.66, -0.52] }),
      ...[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * Math.PI * 2;
        return part(cone(4), '#ffd95e', {
          at: [Math.sin(angle) * 0.17, 0.78, -0.52 + Math.cos(angle) * 0.17],
          scale: [0.06, 0.15, 0.06],
        });
      }),
      part(cone(4), '#ff9fb5', { at: [0, 0.24, 1.1], turn: [Math.PI / 2, Math.PI / 4, 0], scale: [0.17, 0.24, 0.07] }),
    );
  }
  return merge(parts);
}

/**
 * 떼의 뒤쪽을 채우는 가벼운 용. 멀리 여럿이 서면 자세한 용과 거의 같아 보이고, 면은 4분의 1이라 백 마리가 넘어도 그릴 수 있다.
 */
export function liteDragonGeometry(kind: Kind): BufferGeometry {
  const look = LOOK[kind];
  const slim = kind === 'bolt';
  const wide = kind === 'rock';
  const parts: BufferGeometry[] = [
    part(ball(9), look.body, { scale: [wide ? 0.4 : slim ? 0.28 : 0.34, 0.32, slim ? 0.5 : 0.44] }),
    part(ball(9), look.body, { at: [0, 0.28, -0.5], scale: [0.37, 0.34, 0.35] }),
    part(cone(5), look.body, { at: [0, 0.06, 0.72], turn: [Math.PI / 2 - 0.18, 0, 0], scale: [0.17, 0.66, 0.16] }),
    part(cone(4), look.horn, { at: [0.2, 0.66, -0.4], turn: [0.5, 0, -0.3], scale: [0.085, slim ? 0.4 : 0.28, 0.085] }),
    part(cone(4), look.horn, { at: [-0.2, 0.66, -0.4], turn: [0.5, 0, 0.3], scale: [0.085, slim ? 0.4 : 0.28, 0.085] }),
    ...[1, -1].map((side) =>
      part(
        sheet(
          [
            [side * 0.18, 0.16, -0.16],
            [side * 0.72, 0.42, -0.34],
            [side * 1.3, 0.3, -0.02],
            [side * 0.7, 0.16, 0.14],
            [side * 0.16, 0.08, 0.26],
          ],
          [
            [0, 1, 4],
            [1, 3, 4],
            [1, 2, 3],
          ],
        ),
        look.wing,
        { wing: side },
      ),
    ),
  ];
  if (kind === 'rock') parts.push(part(new DodecahedronGeometry(1), '#7c7391', { at: [0, 0.22, 0.05], scale: [0.36, 0.24, 0.38] }));
  else if (kind === 'fire') {
    parts.push(
      part(cone(5), '#ff5a2e', { at: [0, 0.42, 1.08], scale: [0.18, 0.5, 0.18] }),
      part(cone(4), look.wing, { at: [0, 0.36, 0], turn: [0.35, 0, 0], scale: [0.08, 0.24, 0.13] }),
    );
  } else parts.push(part(zigzag(), '#fff27a', { at: [0, 0.42, 1.08], turn: [0, 0, -0.2], scale: 0.72 }));
  return merge(parts);
}

/** 눈썹을 찌푸린 얼굴. 카메라 쪽(+z)을 본다. */
function grumpy(z: number, y: number, size: number, gap: number): BufferGeometry[] {
  return [1, -1].flatMap((side) => [
    part(ball(7), '#ffffff', { at: [side * gap, y, z], scale: [size, size * 1.15, size * 0.5] }),
    part(ball(6), '#33294f', { at: [side * gap * 0.92, y - size * 0.1, z + size * 0.35], scale: [size * 0.5, size * 0.62, size * 0.35] }),
    part(new BoxGeometry(1, 1, 1), '#33294f', {
      at: [side * gap, y + size * 1.15, z + size * 0.3],
      turn: [0, 0, side * 0.42],
      scale: [size * 2.1, size * 0.42, size * 0.4],
    }),
  ]);
}

export function cloudGeometry(): BufferGeometry {
  const parts = ([
    [0, 0, 0, 0.46],
    [0.42, -0.08, 0.02, 0.32],
    [-0.42, -0.06, 0.02, 0.34],
    [0.2, 0.26, -0.06, 0.32],
    [-0.2, 0.22, -0.08, 0.28],
  ] as const).map(([x, y, z, r], i) =>
    part(ball(9), i > 2 ? '#8d95c4' : '#737cb0', { at: [x, y, z], scale: [r, r * 0.9, r] }),
  );
  return merge([...parts, ...grumpy(0.42, 0.06, 0.1, 0.17)]);
}

export function stoneGeometry(): BufferGeometry {
  return merge([
    part(new DodecahedronGeometry(1), '#a58a7d', { at: [0, -0.1, 0], scale: [1.12, 0.92, 0.95], turn: [0.3, 0.4, 0] }),
    part(new DodecahedronGeometry(1), '#8c7369', { at: [0, -0.85, 0], scale: [0.7, 0.62, 0.62], turn: [0, 0.8, 0.3] }),
    part(ball(9), '#86c96b', { at: [0, 0.55, -0.05], scale: [0.98, 0.32, 0.84] }),
    part(ball(6), '#a5dc83', { at: [0.42, 0.76, 0.02], scale: [0.3, 0.2, 0.3] }),
    part(cone(6), '#4f9e63', { at: [-0.36, 1.1, -0.1], scale: [0.28, 0.7, 0.28] }),
    ...grumpy(0.86, 0.02, 0.14, 0.27),
  ]);
}

/** 얼음 덩이: 모난 얼음 기둥 셋이 붙어 있고, 앞면에 찌푸린 얼굴이 있다. 다섯이 나란히 서면 벽이 된다. */
export function iceGeometry(): BufferGeometry {
  return merge([
    part(new BoxGeometry(1.5, 1.35, 0.9), '#a9dcf5', { at: [0, -0.1, 0] }),
    part(new BoxGeometry(1.3, 0.3, 0.76), '#e6f8ff', { at: [0, 0.66, 0] }),
    part(cone(4), '#c9edfc', { at: [-0.42, 1.12, 0], turn: [0, 0.5, 0.1], scale: [0.34, 0.85, 0.34] }),
    part(cone(4), '#dcf4ff', { at: [0.12, 1.3, -0.05], turn: [0, 0.2, 0], scale: [0.38, 1.2, 0.38] }),
    part(cone(4), '#b9e4f9', { at: [0.52, 1.05, 0.02], turn: [0, 0.8, -0.14], scale: [0.28, 0.7, 0.28] }),
    part(new BoxGeometry(0.1, 0.85, 0.05), '#f4fcff', { at: [0.55, 0, 0.45], turn: [0, 0, 0.35] }),
    ...grumpy(0.46, 0.05, 0.13, 0.24),
  ]);
}

/** 서리 회오리의 몸: 위로 갈수록 넓어지는 바람 고리. 통째로 돌아서, 고리마다 한쪽에 눈덩이를 달아 도는 것이 보인다. */
export function twisterGeometry(): BufferGeometry {
  return merge(
    [0, 1, 2, 3, 4].flatMap((i) => {
      const r = 0.2 + i * 0.15;
      const y = -0.72 + i * 0.36;
      const lean = Math.sin(i * 1.3) * 0.06;
      return [
        part(new CylinderGeometry(r + 0.1, r, 0.24, 10), i % 2 === 0 ? '#8fb8e8' : '#cfe6fb', { at: [lean, y, 0], turn: [0.1, i, 0.06] }),
        part(ball(6), '#ffffff', { at: [Math.cos(i * 2.2) * (r + 0.1), y + 0.05, Math.sin(i * 2.2) * (r + 0.1)], scale: [0.16, 0.1, 0.16] }),
      ];
    }),
  );
}

/** 회오리의 얼굴. 몸은 돌아도 얼굴은 앞을 본다. */
export function twisterFaceGeometry(): BufferGeometry {
  return merge(grumpy(0.72, 0.3, 0.13, 0.2));
}

export function eggGeometry(): BufferGeometry {
  return merge([
    part(ball(12), '#fff6df', { scale: [0.56, 0.7, 0.56] }),
    part(ball(7), '#ff9fb5', { at: [0.2, 0.2, 0.44], scale: [0.14, 0.15, 0.07] }),
    part(ball(7), '#8fdcc0', { at: [-0.24, -0.06, 0.45], scale: [0.16, 0.17, 0.07] }),
    part(ball(7), '#c9bcf8', { at: [0.18, -0.32, 0.42], scale: [0.13, 0.12, 0.07] }),
    part(ball(7), '#ffcf5c', { at: [-0.08, 0.5, 0.3], scale: [0.12, 0.1, 0.08] }),
    // 둥지 구름
    part(ball(8), '#ffffff', { at: [0, -0.66, 0], scale: [0.62, 0.24, 0.5] }),
    part(ball(7), '#ffffff', { at: [0.5, -0.62, 0.05], scale: [0.3, 0.2, 0.3] }),
    part(ball(7), '#ffffff', { at: [-0.5, -0.62, 0.05], scale: [0.3, 0.2, 0.3] }),
  ]);
}

/** 선물 구름마다의 색. 상자 위의 표(view3d의 이름표)와 함께 어떤 숨결인지 알려 준다. */
export const PERK_COLOR: Readonly<Record<Perk, string>> = { pierce: '#6fc3ff', spread: '#8fdc8a', quick: '#ffb35c' };

/** 선물 구름: 하얀 구름에 앉은 리본 상자. 상자 색은 하나씩 입힌다(instanceColor). */
export function giftGeometry(): BufferGeometry {
  return merge([
    part(new BoxGeometry(1.05, 0.8, 0.9), '#ffffff', { at: [0, 0.05, 0] }),
    part(new BoxGeometry(1.18, 0.22, 1.02), '#ffffff', { at: [0, 0.5, 0] }),
  ]);
}

/** 선물 구름에서 색이 바뀌지 않는 부분: 아래의 구름과 리본 */
export function giftTrimGeometry(): BufferGeometry {
  return merge([
    part(new BoxGeometry(0.2, 1.06, 1.06), '#fff3c4', { at: [0, 0.1, 0] }),
    part(new TorusGeometry(0.2, 0.07, 5, 10), '#fff3c4', { at: [0.2, 0.78, 0.1], turn: [0, 0, 0.5] }),
    part(new TorusGeometry(0.2, 0.07, 5, 10), '#fff3c4', { at: [-0.2, 0.78, 0.1], turn: [0, 0, -0.5] }),
    part(ball(8), '#ffffff', { at: [0, -0.5, 0], scale: [0.95, 0.32, 0.75] }),
    part(ball(7), '#ffffff', { at: [0.72, -0.44, 0.05], scale: [0.42, 0.28, 0.42] }),
    part(ball(7), '#ffffff', { at: [-0.72, -0.44, 0.05], scale: [0.42, 0.28, 0.42] }),
  ]);
}

export function bossGeometry(king: boolean): BufferGeometry {
  const dark = king ? '#5b4a8f' : '#5f689e';
  const light = king ? '#7c69b8' : '#7f89bf';
  const parts = ([
    [0, 0, 0, 1.45],
    [1.35, -0.25, 0, 1],
    [-1.35, -0.2, 0, 1.05],
    [2.1, -0.55, 0.1, 0.62],
    [-2.1, -0.5, 0.1, 0.66],
    [0.75, 0.85, -0.2, 1],
    [-0.75, 0.8, -0.2, 0.95],
    [0, 1.15, -0.3, 0.85],
  ] as const).map(([x, y, z, r], i) => part(ball(20), i > 4 ? light : dark, { at: [x, y, z], scale: [r, r * 0.88, r * 0.9] }));
  parts.push(
    ...grumpy(1.24, 0.22, 0.32, 0.56),
    part(ball(14), '#33294f', { at: [0, -0.5, 1.22], scale: [0.34, 0.2, 0.12] }),
    part(ball(14), '#ff9fae', { at: [1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(ball(14), '#ff9fae', { at: [-1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(zigzag(), '#ffe14d', { at: [1.5, -1.25, 0.6], scale: 1.1 }),
    part(zigzag(), '#ffe14d', { at: [-1.5, -1.25, 0.6], turn: [0, Math.PI, 0], scale: 1.1 }),
  );
  if (king) {
    parts.push(
      part(new CylinderGeometry(0.72, 0.62, 0.36, 10), '#ffc93c', { at: [0, 2.02, 0] }),
      ...[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = (i / 6) * Math.PI * 2;
        return part(cone(5), '#ffd95e', {
          at: [Math.sin(angle) * 0.62, 2.42, Math.cos(angle) * 0.62],
          scale: [0.17, 0.55, 0.17],
        });
      }),
      part(ball(14), '#ff6f91', { at: [0, 2.02, 0.7], scale: 0.15 }),
    );
  }
  return merge(parts);
}

/** 서리 하늘의 대장: 귀마개를 하고 고드름을 단 하얀 눈구름 */
export function snowBossGeometry(): BufferGeometry {
  const parts = ([
    [0, 0, 0, 1.45],
    [1.35, -0.25, 0, 1],
    [-1.35, -0.2, 0, 1.05],
    [2.1, -0.55, 0.1, 0.62],
    [-2.1, -0.5, 0.1, 0.66],
    [0.75, 0.85, -0.2, 1],
    [-0.75, 0.8, -0.2, 0.95],
    [0, 1.15, -0.3, 0.85],
  ] as const).map(([x, y, z, r], i) =>
    part(ball(20), i > 4 ? '#dcebfb' : '#a3bfe6', { at: [x, y, z], scale: [r, r * 0.88, r * 0.9] }),
  );
  parts.push(
    ...grumpy(1.24, 0.22, 0.32, 0.56),
    part(ball(14), '#33294f', { at: [0, -0.5, 1.22], scale: [0.34, 0.2, 0.12] }),
    part(ball(14), '#ff9fae', { at: [1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(ball(14), '#ff9fae', { at: [-1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(new TorusGeometry(1.62, 0.12, 6, 16, Math.PI), '#ff7f96', { at: [0, 0.72, 0.05], scale: [1, 0.86, 1] }),
    ...[1, -1].map((side) => part(ball(14), '#ff9fb5', { at: [side * 1.66, 0.62, 0.4], scale: [0.42, 0.5, 0.42] })),
    ...[-1.7, -0.95, -0.2, 0.6, 1.35].map((x, i) =>
      part(cone(5), i % 2 === 0 ? '#e9f8ff' : '#bfe6fa', { at: [x, -1.5 - (i % 2) * 0.12, 0.35], turn: [Math.PI, 0, 0], scale: [0.2, 0.85 + (i % 2) * 0.3, 0.2] }),
    ),
  );
  return merge(parts);
}

/** 서리 고래: 얼음 등딱지를 진 큰 하늘 고래. 카메라 쪽(+z)을 본다. */
export function whaleGeometry(): BufferGeometry {
  const body = '#4f7fc4';
  const back = '#3d66a8';
  const belly = '#e8f3ff';
  const parts = [
    part(ball(20), body, { at: [0, 0, 0], scale: [2, 1.5, 1.7] }),
    part(ball(20), belly, { at: [0, -0.5, 0.28], scale: [1.72, 1.08, 1.55] }),
    part(ball(20), body, { at: [0, 0.15, -1.7], scale: [1.15, 0.95, 1.3] }),
    part(ball(20), back, { at: [0, 0.6, -2.9], scale: [0.55, 0.5, 0.8] }),
    // 배의 주름
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => part(ball(14), '#c3d9f2', { at: [x, -0.86, 1.4 - Math.abs(x) * 0.28], scale: [0.05, 0.42, 0.12] })),
    // 웃지 않는 큰 입
    part(new TorusGeometry(0.75, 0.06, 5, 14, Math.PI), '#2d3f6b', { at: [0, -0.66, 1.84], scale: [1, 0.36, 1] }),
    part(ball(14), '#ff9fae', { at: [1.2, -0.12, 1.24], scale: [0.24, 0.15, 0.12] }),
    part(ball(14), '#ff9fae', { at: [-1.2, -0.12, 1.24], scale: [0.24, 0.15, 0.12] }),
    ...grumpy(1.5, 0.28, 0.26, 0.82),
    // 물줄기
    part(new CylinderGeometry(0.09, 0.14, 0.7, 7), '#dff4ff', { at: [0, 2.45, 0.35] }),
    ...[1, -1].map((side) => part(ball(14), '#ffffff', { at: [side * 0.32, 2.85, 0.35], scale: [0.36, 0.2, 0.26] })),
  ];
  for (const side of [1, -1]) {
    parts.push(
      part(ball(14), back, { at: [side * 2.15, -0.45, 0.25], turn: [0.2, 0, side * -0.5], scale: [0.95, 0.18, 0.5] }),
      part(ball(14), back, { at: [side * 0.62, 1.05, -3.5], turn: [0.5, side * 0.5, side * 0.4], scale: [0.8, 0.14, 0.42] }),
    );
  }
  // 등에 돋은 얼음
  for (const [x, z, h, turn] of [
    [0, -0.25, 1.35, 0],
    [0.72, 0, 1, -0.32],
    [-0.72, 0, 1.05, 0.32],
    [0.36, -0.95, 0.95, -0.14],
    [-0.4, -1, 0.85, 0.16],
    [1.25, -0.3, 0.7, -0.6],
    [-1.25, -0.3, 0.7, 0.6],
  ] as const) {
    parts.push(part(cone(5), h > 1 ? '#d9f4ff' : '#a8ddf7', { at: [x, 1.35 + h * 0.3 - Math.abs(x) * 0.3, z], turn: [0, x * 2, turn], scale: [0.34, h, 0.34] }));
  }
  return merge(parts);
}

/** 떨어지는 고드름. 서리 하늘에서는 벼락 대신 이것이 내리꽂힌다. */
export function icicleGeometry(): BufferGeometry {
  return merge([
    part(cone(6), '#c4ecff', { at: [0, 1.8, 0], turn: [Math.PI, 0, 0], scale: [0.75, 3.6, 0.75] }),
    part(cone(5), '#f2fcff', { at: [0.35, 1.3, 0.2], turn: [Math.PI, 0, 0.12], scale: [0.34, 2.2, 0.34] }),
  ]);
}

/**
 * 길 옆을 흘러가는 하늘섬. variant 0은 집이 있는 섬, 1은 나무섬. region은 지역(0부터)이고,
 * 서리 하늘(1)의 섬은 눈에 덮여 있고, 노을 화산(2)의 섬은 작은 화산과 용암 줄기가 흐르는 붉은 바위섬이다.
 */
export function islandGeometry(variant: number, region = 0): BufferGeometry {
  if (region === 2) return emberIslandGeometry(variant);
  const snow = region === 1;
  const parts = [
    part(new CylinderGeometry(1.7, 0.95, 0.9, 9), '#c79a78', { at: [0, -0.5, 0] }),
    part(cone(8), '#a97d61', { at: [0, -1.7, 0], turn: [Math.PI, 0, 0], scale: [0.95, 1.6, 0.95] }),
    part(ball(12), snow ? '#eef7ff' : '#92d67c', { at: [0, 0, 0], scale: [1.85, 0.34, 1.85] }),
    part(ball(8), snow ? '#ffffff' : '#b0e596', { at: [0.7, 0.16, 0.6], scale: [0.6, 0.2, 0.5] }),
  ];
  const tree = (x: number, z: number, s: number, color: string): void => {
    parts.push(
      part(new CylinderGeometry(0.08, 0.1, 0.5, 5), '#9a6b4b', { at: [x, 0.5 * s, z], scale: s }),
      snow
        ? part(cone(7), color, { at: [x, 1.15 * s, z], scale: [0.46 * s, 1.2 * s, 0.46 * s] })
        : part(ball(8), color, { at: [x, 1.05 * s, z], scale: [0.46 * s, 0.52 * s, 0.46 * s] }),
    );
    if (snow) parts.push(part(cone(7), '#ffffff', { at: [x, 1.52 * s, z], scale: [0.27 * s, 0.6 * s, 0.27 * s] }));
  };
  if (variant === 0) {
    parts.push(
      part(new BoxGeometry(1, 0.8, 0.9), '#fff4df', { at: [-0.25, 0.62, 0] }),
      part(cone(4), snow ? '#dcecff' : '#ff8f8f', { at: [-0.25, 1.38, 0], turn: [0, Math.PI / 4, 0], scale: [0.95, 0.75, 0.95] }),
      part(new BoxGeometry(0.24, 0.42, 0.06), '#b57b52', { at: [-0.25, 0.45, 0.46] }),
      part(new BoxGeometry(0.2, 0.2, 0.06), '#8fd0ff', { at: [0.05, 0.7, 0.46] }),
    );
    tree(0.95, -0.3, 0.9, snow ? '#7fb9b4' : '#5fbf86');
  } else {
    tree(-0.6, 0.2, 1.15, snow ? '#7fb9b4' : '#5fbf86');
    tree(0.5, -0.4, 1.4, snow ? '#94c9c6' : '#79cf8e');
    tree(0.75, 0.6, 0.8, snow ? '#a9d6d4' : '#ffb0c4');
  }
  return merge(parts);
}

/** 노을 화산의 섬: 붉은 바위 땅에 김이 나는 작은 화산(0)이나 야자수와 선인장(1) */
function emberIslandGeometry(variant: number): BufferGeometry {
  const parts = [
    part(new CylinderGeometry(1.7, 0.95, 0.9, 9), '#8a5a4f', { at: [0, -0.5, 0] }),
    part(cone(8), '#6e4340', { at: [0, -1.7, 0], turn: [Math.PI, 0, 0], scale: [0.95, 1.6, 0.95] }),
    part(ball(12), '#e0a46f', { at: [0, 0, 0], scale: [1.85, 0.34, 1.85] }),
    part(ball(8), '#f3c48d', { at: [0.7, 0.16, 0.6], scale: [0.6, 0.2, 0.5] }),
    // 섬 옆으로 흘러내리는 용암 줄기
    part(new BoxGeometry(0.16, 0.9, 0.1), '#ff8a3d', { at: [0.9, -0.55, 1.35], turn: [0.35, 0, 0.1] }),
  ];
  if (variant === 0) {
    parts.push(
      part(cone(9), '#9c6656', { at: [-0.25, 0.75, -0.1], scale: [1.05, 1.3, 1.05] }),
      part(new CylinderGeometry(0.34, 0.42, 0.18, 9), '#ff7a2e', { at: [-0.25, 1.38, -0.1] }),
      part(ball(7), '#ffd45c', { at: [-0.25, 1.5, -0.1], scale: [0.26, 0.12, 0.26] }),
      part(new BoxGeometry(0.12, 0.9, 0.08), '#ff9a4a', { at: [0.05, 0.85, 0.45], turn: [0.55, 0, -0.35] }),
    );
  } else {
    const palm = (x: number, z: number, s: number): void => {
      parts.push(part(new CylinderGeometry(0.07, 0.11, 1.3, 5), '#a9774f', { at: [x, 0.65 * s, z], turn: [0, 0, 0.12], scale: s }));
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        parts.push(part(ball(6), '#5fbf86', { at: [x + Math.cos(a) * 0.32 * s + 0.08, 1.32 * s, z + Math.sin(a) * 0.32 * s], turn: [Math.sin(a) * 0.5, a, Math.cos(a) * 0.5], scale: [0.42 * s, 0.07 * s, 0.16 * s] }));
      }
    };
    palm(-0.5, 0.1, 1.1);
    palm(0.55, -0.45, 0.9);
    parts.push(
      part(new CylinderGeometry(0.13, 0.15, 0.6, 7), '#7cc47a', { at: [0.8, 0.45, 0.6] }),
      part(new CylinderGeometry(0.07, 0.08, 0.3, 6), '#7cc47a', { at: [0.98, 0.55, 0.6], turn: [0, 0, -0.9] }),
    );
  }
  return merge(parts);
}

/** 도깨비불: 주황 불꽃 안에 노란 속불, 심술 난 눈. 빛나는 재질로 그려서 노을 하늘에서도 잘 보인다. */
export function wispGeometry(): BufferGeometry {
  return merge([
    part(ball(10), '#ff7a3c', { at: [0, -0.05, 0], scale: [0.5, 0.48, 0.46] }),
    part(cone(8), '#ff7a3c', { at: [0, 0.5, -0.02], scale: [0.36, 0.75, 0.34] }),
    part(cone(6), '#ff9a4a', { at: [0.26, 0.32, -0.05], turn: [0, 0, -0.5], scale: [0.16, 0.42, 0.16] }),
    part(cone(6), '#ff9a4a', { at: [-0.26, 0.3, -0.05], turn: [0, 0, 0.5], scale: [0.16, 0.42, 0.16] }),
    part(ball(8), '#ffd45c', { at: [0, -0.02, 0.12], scale: [0.32, 0.3, 0.32] }),
    ...grumpy(0.42, 0.05, 0.09, 0.15),
  ]);
}

/** 솟는 용암 분수: 바닥에서 위로 가늘어지는 주황 기둥과 노란 속, 꼭대기의 방울 */
export function lavaGeometry(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.35, 0.8, 3.2, 9), '#ff6a2b', { at: [0, 1.6, 0] }),
    part(new CylinderGeometry(0.18, 0.45, 3.4, 8), '#ffd45c', { at: [0, 1.75, 0.15] }),
    part(ball(8), '#ff8a3d', { at: [0.15, 3.5, 0], scale: [0.6, 0.45, 0.6] }),
    part(ball(6), '#ffb35c', { at: [-0.45, 3.1, 0.2], scale: 0.3 }),
    part(ball(6), '#ffb35c', { at: [0.55, 2.7, -0.1], scale: 0.24 }),
  ]);
}

/** 노을 화산의 대장: 속에서 불씨가 비치는 잿빛 구름. 머리에 작은 화산을 이고 있다. */
export function ashBossGeometry(): BufferGeometry {
  const parts = ([
    [0, 0, 0, 1.45],
    [1.35, -0.25, 0, 1],
    [-1.35, -0.2, 0, 1.05],
    [2.1, -0.55, 0.1, 0.62],
    [-2.1, -0.5, 0.1, 0.66],
    [0.75, 0.85, -0.2, 1],
    [-0.75, 0.8, -0.2, 0.95],
    [0, 1.15, -0.3, 0.85],
  ] as const).map(([x, y, z, r], i) => part(ball(20), i > 4 ? '#8d7f8f' : '#6e6274', { at: [x, y, z], scale: [r, r * 0.88, r * 0.9] }));
  parts.push(
    ...grumpy(1.24, 0.22, 0.32, 0.56),
    part(ball(14), '#33294f', { at: [0, -0.5, 1.22], scale: [0.34, 0.2, 0.12] }),
    part(ball(14), '#ff9f7a', { at: [1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(ball(14), '#ff9f7a', { at: [-1.05, -0.2, 0.95], scale: [0.2, 0.13, 0.1] }),
    part(cone(8), '#7d5a50', { at: [0, 2.05, -0.2], scale: [0.7, 0.75, 0.7] }),
    part(new CylinderGeometry(0.28, 0.3, 0.12, 8), '#ff7a2e', { at: [0, 2.42, -0.2] }),
    ...[-1.6, -0.6, 0.5, 1.5].map((x, i) => part(ball(14), i % 2 === 0 ? '#ff8a3d' : '#ffc14d', { at: [x, -1.15 - (i % 2) * 0.2, 0.7], scale: 0.2 })),
  );
  return merge(parts);
}

/** 용암 거북: 등딱지가 화산인 큰 하늘 거북. 카메라 쪽(+z)을 본다. */
export function turtleGeometry(): BufferGeometry {
  const skin = '#7fae7a';
  const shell = '#8a5a4f';
  const parts = [
    // 등딱지와 그 위의 화산
    part(ball(20), shell, { at: [0, 0.3, -0.4], scale: [2.3, 1.3, 2] }),
    part(ball(20), '#c98a5a', { at: [0, -0.35, -0.2], scale: [2.15, 0.55, 1.9] }),
    ...[
      [0, 0.9, 0.9],
      [1.1, 0.5, 0.6],
      [-1.1, 0.5, 0.6],
      [0.6, 1.2, -0.5],
      [-0.6, 1.2, -0.5],
    ].map(([x, y, z]) => part(new CylinderGeometry(0.45, 0.5, 0.12, 6), '#6e4340', { at: [x, y, z], turn: [0.9 - y * 0.3, 0, x * -0.35] })),
    part(cone(10), '#9c6656', { at: [0, 1.95, -0.5], scale: [1, 1.2, 1] }),
    part(new CylinderGeometry(0.45, 0.5, 0.2, 10), '#ff6a2b', { at: [0, 2.5, -0.5] }),
    part(ball(14), '#ffd45c', { at: [0, 2.62, -0.5], scale: [0.4, 0.15, 0.4] }),
    part(new BoxGeometry(0.16, 1.1, 0.1), '#ff8a3d', { at: [0.35, 1.9, 0.02], turn: [0.6, 0, -0.35] }),
    // 머리
    part(ball(20), skin, { at: [0, -0.05, 1.75], scale: [0.95, 0.8, 0.85] }),
    part(ball(14), '#b9d9a8', { at: [0, -0.32, 2.25], scale: [0.55, 0.3, 0.3] }),
    part(new TorusGeometry(0.34, 0.05, 5, 12, Math.PI), '#33294f', { at: [0, -0.42, 2.5], turn: [0, 0, Math.PI], scale: [1, 0.5, 1] }),
    part(ball(14), '#ff9fae', { at: [0.62, -0.18, 2.18], scale: [0.16, 0.1, 0.08] }),
    part(ball(14), '#ff9fae', { at: [-0.62, -0.18, 2.18], scale: [0.16, 0.1, 0.08] }),
    ...grumpy(2.42, 0.2, 0.17, 0.36),
  ];
  for (const side of [1, -1]) {
    parts.push(
      part(ball(14), skin, { at: [side * 2.1, -0.5, 0.9], turn: [0.3, 0, side * -0.5], scale: [0.85, 0.28, 0.5] }),
      part(ball(14), skin, { at: [side * 1.8, -0.6, -1.6], turn: [-0.3, 0, side * -0.4], scale: [0.6, 0.24, 0.42] }),
    );
  }
  return merge(parts);
}

export function puffGeometry(): BufferGeometry {
  return merge([
    part(ball(12), '#ffffff', { scale: [1.5, 0.62, 1] }),
    part(ball(12), '#ffffff', { at: [1.05, -0.08, 0.1], scale: [0.95, 0.48, 0.8] }),
    part(ball(12), '#ffffff', { at: [-1.1, -0.05, 0], scale: [1, 0.5, 0.85] }),
    part(ball(12), '#ffffff', { at: [0.25, 0.4, -0.1], scale: [0.8, 0.5, 0.7] }),
  ]);
}

/** 벼락 한 줄기: 위에서 바닥까지 꺾여 내려온다. */
export function strikeGeometry(): BufferGeometry {
  return merge([
    part(zigzag(), '#fff7b0', { at: [0.05, 5.6, 0], scale: [2.4, 4.4, 1] }),
    part(zigzag(), '#ffe14d', { at: [-0.12, 1.8, 0.02], scale: [2.8, 4.2, 1] }),
  ]);
}

export const shotGeometry: Readonly<Record<Kind, () => BufferGeometry>> = {
  rock: () => merge([part(new DodecahedronGeometry(0.36), '#8f86a6')]),
  fire: () =>
    merge([
      part(ball(7), '#ff6a2b', { scale: [0.2, 0.2, 0.34] }),
      part(ball(6), '#ffe27a', { at: [0, 0.07, -0.08], scale: [0.12, 0.12, 0.2] }),
    ]),
  bolt: () =>
    merge([
      part(new BoxGeometry(0.16, 0.16, 1.5), '#fff27a'),
      part(new BoxGeometry(0.3, 0.08, 1.1), '#ffc21a'),
    ]),
};

export function sparkGeometry(): BufferGeometry {
  return new IcosahedronGeometry(0.2, 0);
}

export function ringGeometry(): BufferGeometry {
  return new TorusGeometry(1, 0.09, 5, 24).rotateX(Math.PI / 2);
}
