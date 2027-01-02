/**
 * 하늘섬의 3D 모양과 움직임: 단계마다 섬 한 조각이 떠 있고, 먹구름이 덮인 섬은 잿빛이다.
 * 단계를 깨면 구름이 걷히며 가운데부터 색이 번지고, 집을 고치면 주민이 나와 산다.
 * 자리는 화면의 논리 좌표(px)로 받아서, 위에 얹는 버튼과 늘 맞는다.
 */
import {
  BoxGeometry,
  Color,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  Mesh,
  MeshPhongMaterial,
  Scene,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { REGION_SIZE } from './data';
import { bakeShade, clay } from './look';
import { cloudGeometry, merge, part, type Vec } from './models';

/** 화면에서 섬이 놓일 자리와 크기(px) */
export interface IsleSpot {
  x: number;
  y: number;
}
export interface IsleLayout {
  spots: readonly IsleSpot[];
  /** 섬 하나의 가로 폭(px) */
  size: number;
  width: number;
  height: number;
}

/** 섬 하나의 모습 */
export interface PlotLook {
  revived: boolean;
  home: boolean;
}

/** 카메라에서 섬까지의 거리와, 세로로 보이는 각도의 절반(view3d의 카메라와 같다) */
export const ISLE_DISTANCE = 16;
/** 섬의 폭(세계 단위). 크기를 맞출 때 쓴다. */
const PLOT_WIDTH = 3.9;
/** 색이 다 번지는 데 걸리는 시간과, 집이 솟는 시간(초) */
const REVIVE_TIME = 1.3;
const BUILD_TIME = 0.5;

const ROOFS = ['#ff8f8f', '#6fc3ff', '#ffb35c', '#8a6bd1', '#ff7a5c', '#5fa8e8', '#ff9fc4', '#4fb39a', '#7fb2ff', '#ff8f8f', '#5fc4d6', '#9a86e0', '#ffa65c', '#ff9fc4', '#6fc08a', '#5a8fe0', '#e0705c', '#6fae7a', '#ff8fb0', '#d9a05c', '#c98a52', '#4f8fd6', '#8f97c9', '#ff7a3c'] as const;

const ball = (detail = 12): SphereGeometry => new SphereGeometry(1, detail, Math.max(6, Math.round(detail * 0.7)));

/**
 * 섬 아래의 떠 있는 바위: 둥근 둘레에 층이 진 흙과 바위, 아래로 매달린 돌 몇 개.
 * 여덟 섬이 같은 뼈대를 쓰고 색만 다르다. seed로 돌의 자리를 조금씩 바꾼다.
 */
function rockBase(side: string, under: string, seed: number): BufferGeometry[] {
  const parts = [
    part(new CylinderGeometry(1.8, 1.45, 0.42, 24), side, { at: [0, -0.24, 0] }),
    part(new CylinderGeometry(1.45, 1.05, 0.5, 20), under, { at: [0, -0.68, 0] }),
    part(new ConeGeometry(1.05, 1, 16), under, { at: [0, -1.3, 0], turn: [Math.PI, 0, 0], scale: [1, 0.75, 1] }),
  ];
  // 둘레에 튀어나온 바위와 아래로 매달린 돌
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + seed * 0.7;
    const r = 1.25 - (i % 3) * 0.15;
    parts.push(
      part(new DodecahedronGeometry(1), i % 2 === 0 ? side : under, {
        at: [Math.cos(a) * r, -0.62 - (i % 3) * 0.2, Math.sin(a) * r],
        turn: [a, i, 0],
        scale: [0.26 + (i % 2) * 0.08, 0.2, 0.24],
      }),
    );
  }
  for (const [x, z, s] of [[0.3, 0.2, 0.22], [-0.25, -0.15, 0.18]] as const) {
    parts.push(part(new DodecahedronGeometry(1), under, { at: [x + (seed % 3) * 0.05, -1.5 - s * 0.6, z], turn: [seed, x, z], scale: [s, s * 1.2, s] }));
  }
  return parts;
}

/** 땅 위의 작은 풀포기와 조약돌 */
function tufts(grass: string, pebble: string, seed: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + seed;
    const r = 0.9 + ((i * 7 + seed) % 5) * 0.14;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (i % 2 === 0) {
      for (const d of [-0.06, 0.06, 0]) parts.push(part(new ConeGeometry(0.05, 0.22, 4), grass, { at: [x + d, 0.36, z + d * 0.5], turn: [d * 3, 0, d * 4] }));
    } else parts.push(part(new DodecahedronGeometry(1), pebble, { at: [x, 0.3, z], turn: [i, a, 0], scale: [0.09, 0.06, 0.08] }));
  }
  return parts;
}

/** 서리 하늘의 섬: 눈 덮인 땅에 침엽수, 얼음 연못, 눈사람 같은 것을 하나씩 놓는다. */
function snowLandGeometry(index: number): BufferGeometry {
  const parts = [
    ...rockBase('#a8b3d4', '#7f8bb3', index + 8),
    ...tufts('#ffffff', '#c9d2ea', index),
    part(ball(24), ['#eef6ff', '#f3f0ff', '#e6f6fb', '#e9ecff', '#fff4ea', '#fdf1f7', '#eefaf1', '#e4f1ff'][index], { scale: [1.9, 0.32, 1.9] }),
    part(ball(8), '#ffffff', { at: [0.75, 0.14, 0.85], scale: [0.62, 0.2, 0.5] }),
    ...[-1.1, -0.45, 0.3, 1].map((x, i) =>
      part(new ConeGeometry(0.11, 0.5 + (i % 2) * 0.25, 5), '#d5f1ff', { at: [x, -0.42, Math.sqrt(1.75 * 1.75 - x * x) - 0.05], turn: [Math.PI, 0, 0] }),
    ),
  ];
  const pine = (x: number, z: number, s: number, color: string): void => {
    parts.push(
      part(new CylinderGeometry(0.09, 0.12, 0.5, 5), '#9a6b4b', { at: [x, 0.5 * s, z], scale: s }),
      part(new ConeGeometry(0.5, 0.8, 7), color, { at: [x, 1 * s, z], scale: s }),
      part(new ConeGeometry(0.36, 0.7, 7), color, { at: [x, 1.42 * s, z], scale: s }),
      part(new ConeGeometry(0.22, 0.36, 7), '#ffffff', { at: [x, 1.66 * s, z], scale: s }),
    );
  };
  pine(-1.2, 0.3, 0.9, ['#7fb9b4', '#6fae9f', '#8cc4c4', '#6f8fc0', '#d99a5c', '#8fc4a8', '#5fa87c', '#7aa6d6'][index]);
  if (index === 0 || index === 5) {
    // 눈사람
    parts.push(
      part(ball(8), '#ffffff', { at: [1.15, 0.5, 0.35], scale: 0.3 }),
      part(ball(8), '#ffffff', { at: [1.15, 0.92, 0.35], scale: 0.21 }),
      part(new ConeGeometry(0.05, 0.2, 5), '#ff9a3c', { at: [1.15, 0.92, 0.62], turn: [Math.PI / 2, 0, 0] }),
      part(new TorusGeometry(0.2, 0.05, 5, 10), index === 0 ? '#ff7f96' : '#6fc3ff', { at: [1.15, 0.75, 0.35], turn: [Math.PI / 2, 0, 0] }),
    );
  } else if (index === 2 || index === 7) {
    // 얼음 연못
    parts.push(part(ball(12), '#9fdcf7', { at: [0.9, 0.2, 0.75], scale: [0.75, 0.12, 0.55] }), part(ball(6), '#e9faff', { at: [0.75, 0.29, 0.82], scale: [0.24, 0.05, 0.08] }));
  } else if (index === 4) {
    // 도토리 더미
    for (const [x, z] of [[1.05, 0.5], [1.32, 0.42], [1.18, 0.72]] as const) {
      parts.push(part(ball(6), '#c98a52', { at: [x, 0.4, z], scale: [0.13, 0.16, 0.13] }), part(ball(6), '#8f5f3a', { at: [x, 0.5, z], scale: [0.14, 0.07, 0.14] }));
    }
  } else if (index === 6) {
    // 대나무
    for (const [x, h] of [[1.05, 1.5], [1.28, 1.15], [1.48, 1.35]] as const) {
      parts.push(part(new CylinderGeometry(0.07, 0.07, h, 6), '#7cc47a', { at: [x, 0.25 + h / 2, 0] }), part(ball(5), '#a5dc83', { at: [x + 0.12, 0.3 + h, 0.02], scale: [0.2, 0.06, 0.09] }));
    }
  } else pine(1.3, -0.2, 0.75, index === 3 ? '#8aa6d2' : '#8cc4b8');
  return merge(parts);
}

/** 노을 화산의 섬: 붉은 바위 위의 따뜻한 모래땅에 온천, 야자수, 선인장, 작은 화산 같은 것을 하나씩 놓는다. */
function emberLandGeometry(index: number): BufferGeometry {
  const parts = [
    ...rockBase('#9a6656', '#6e4340', index + 16),
    ...tufts('#c9a25f', '#b08a78', index),
    part(ball(24), ['#e8b07a', '#d9b88a', '#f0b89a', '#ecc58f', '#d9a27a', '#e6bc8a', '#dcb98f', '#e8a87a'][index], { scale: [1.9, 0.32, 1.9] }),
    part(ball(8), '#f6d2a2', { at: [0.75, 0.14, 0.85], scale: [0.62, 0.2, 0.5] }),
    part(new BoxGeometry(0.16, 0.7, 0.1), '#ff8a3d', { at: [-0.9, -0.5, 1.45], turn: [0.3, 0, -0.1] }),
  ];
  const palm = (x: number, z: number, s: number): void => {
    parts.push(part(new CylinderGeometry(0.07, 0.11, 1.3, 5), '#a9774f', { at: [x, 0.7 * s, z], turn: [0, 0, 0.12], scale: s }));
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(part(ball(6), '#5fbf86', { at: [x + Math.cos(a) * 0.3 * s + 0.08, 1.38 * s, z + Math.sin(a) * 0.3 * s], turn: [Math.sin(a) * 0.5, a, Math.cos(a) * 0.5], scale: [0.4 * s, 0.07 * s, 0.15 * s] }));
    }
  };
  const cactus = (x: number, z: number, s: number): void => {
    parts.push(
      part(new CylinderGeometry(0.13, 0.15, 0.7, 7), '#7cc47a', { at: [x, 0.5 * s, z], scale: s }),
      part(new CylinderGeometry(0.07, 0.08, 0.3, 6), '#7cc47a', { at: [x + 0.18 * s, 0.6 * s, z], turn: [0, 0, -0.9], scale: s }),
      part(ball(5), '#ff9fc4', { at: [x, 0.88 * s, z], scale: 0.08 * s }),
    );
  };
  const pool = (color: string): void => {
    parts.push(part(ball(12), color, { at: [0.9, 0.2, 0.75], scale: [0.72, 0.12, 0.52] }));
  };
  palm(-1.2, 0.3, index % 2 === 0 ? 0.9 : 0.8);
  if (index === 0) {
    // 따끈한 돌 더미
    for (const [x, z, r] of [[1.05, 0.5, 0.22], [1.35, 0.3, 0.17], [1.2, 0.78, 0.15]] as const) parts.push(part(ball(6), '#b08a78', { at: [x, 0.36, z], scale: [r, r * 0.7, r] }));
  } else if (index === 1) pool('#8fd7e8');
  else if (index === 2) pool('#ffb8d2');
  else if (index === 3 || index === 4) {
    cactus(1.15, 0.2, 1);
    cactus(0.7, 0.9, 0.7);
  } else if (index === 5) {
    for (const [x, z, c] of [[1.0, 0.4, '#4f8fd6'], [1.3, 0.75, '#8fe0c0'], [0.75, 0.95, '#ffd45c']] as const) {
      parts.push(part(ball(6), c, { at: [x, 0.34, z], scale: [0.14, 0.11, 0.14] }), part(ball(5), '#fff3a8', { at: [x, 0.42, z], scale: 0.05 }));
    }
  } else if (index === 6) pool('#7fc6f5');
  else {
    // 아기 용의 작은 화산과 알 둥지
    parts.push(
      part(new ConeGeometry(0.55, 0.8, 9), '#9c6656', { at: [1.1, 0.55, 0.3] }),
      part(new CylinderGeometry(0.16, 0.2, 0.08, 8), '#ff7a2e', { at: [1.1, 0.96, 0.3] }),
      part(ball(7), '#fff0b8', { at: [0.55, 0.38, 0.95], scale: [0.14, 0.18, 0.14] }),
    );
  }
  return merge(parts);
}

/** 섬의 땅. 여덟 섬이 조금씩 다르게 나무, 꽃, 연못, 눈을 놓는다. */
function landGeometry(index: number): BufferGeometry {
  if (index >= REGION_SIZE * 2) return emberLandGeometry(index - REGION_SIZE * 2);
  if (index >= REGION_SIZE) return snowLandGeometry(index - REGION_SIZE);
  const snow = index === 5;
  const grass = snow ? '#eef6ff' : ['#92d67c', '#8ed6a0', '#b6dc7a', '#86cf86', '#d9b45f', '#eef6ff', '#a4dd8c', '#7fc8a4'][index];
  const light = snow ? '#ffffff' : ['#b0e596', '#b2ebc0', '#d2ee9c', '#a8e2a2', '#efcf84', '#ffffff', '#c6efac', '#a2dfc0'][index];
  const parts = [
    ...rockBase('#c99a76', '#9c735a', index),
    ...tufts(snow ? '#ffffff' : grass, '#d8c7b4', index),
    part(ball(24), grass, { scale: [1.9, 0.32, 1.9] }),
    part(ball(8), light, { at: [0.75, 0.14, 0.85], scale: [0.62, 0.2, 0.5] }),
  ];
  const tree = (x: number, z: number, s: number, color: string, pine = false): void => {
    parts.push(
      part(new CylinderGeometry(0.09, 0.12, 0.5, 5), '#9a6b4b', { at: [x, 0.5 * s, z], scale: s }),
      pine
        ? part(new ConeGeometry(0.46, 1.2, 7), color, { at: [x, 1.2 * s, z], scale: s })
        : part(ball(8), color, { at: [x, 1.08 * s, z], scale: [0.5 * s, 0.56 * s, 0.5 * s] }),
    );
  };
  const flower = (x: number, z: number, color: string): void => {
    parts.push(part(ball(6), color, { at: [x, 0.34, z], scale: [0.13, 0.1, 0.13] }), part(ball(5), '#fff3a8', { at: [x, 0.42, z], scale: 0.055 }));
  };
  if (index === 1) {
    // 오리의 연못
    parts.push(part(ball(12), '#7fd0f5', { at: [0.85, 0.2, 0.75], scale: [0.72, 0.12, 0.52] }));
    tree(-1.25, 0.45, 0.8, '#5fbf86');
  } else if (index === 3) {
    // 곰의 벌통
    parts.push(
      part(ball(8), '#ffcf5c', { at: [1.15, 0.5, 0.45], scale: [0.3, 0.32, 0.3] }),
      part(new TorusGeometry(0.29, 0.04, 5, 12), '#e0a02e', { at: [1.15, 0.5, 0.45], turn: [Math.PI / 2, 0, 0] }),
    );
    tree(-1.2, 0.3, 1, '#4fae72');
  } else if (snow) {
    tree(-1.2, 0.3, 0.9, '#8fc4c0', true);
    tree(1.3, -0.2, 0.75, '#a4d4d0', true);
  } else if (index === 4) {
    tree(-1.2, 0.3, 0.95, '#ff9a4a');
    tree(1.3, -0.2, 0.8, '#ff7a5c');
  } else if (index === 7) {
    tree(-1.2, 0.2, 0.95, '#3f9a78', true);
    tree(1.3, -0.1, 0.8, '#57b08a', true);
  } else tree(-1.2, 0.35, 0.95, index === 2 ? '#ffb0c4' : '#5fbf86');
  if (!snow && index !== 1) {
    flower(0.35, 1.35, index % 2 === 0 ? '#ff9fb5' : '#ffffff');
    flower(-0.55, 1.4, index % 2 === 0 ? '#ffffff' : '#c9a6ff');
  }
  return merge(parts);
}

const HOUSE: Vec = [0.1, 0, -0.45];

/** 고친 집: 돌 주춧돌 위의 흰 벽, 기와가 층진 박공지붕, 창틀과 화분, 문 앞 디딤돌까지 놓는다. */
function houseGeometry(index: number): BufferGeometry {
  const [x, , z] = HOUSE;
  const roof = ROOFS[index];
  const dark = `#${new Color(roof).multiplyScalar(0.78).getHexString()}`;
  const parts = [
    // 주춧돌과 벽
    part(new BoxGeometry(1.36, 0.16, 1.1), '#c9bfb3', { at: [x, 0.28, z] }),
    part(new BoxGeometry(1.25, 0.9, 1), '#fff4df', { at: [x, 0.8, z] }),
    // 모서리 기둥
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => part(new BoxGeometry(0.09, 0.9, 0.09), '#c79468', { at: [x + sx * 0.6, 0.8, z + sz * 0.48] }))),
    part(new BoxGeometry(1.3, 0.07, 1.04), '#c79468', { at: [x, 1.24, z] }),
    // 박공벽: 세모 기둥을 눕혀 지붕 밑을 채운다.
    part(new CylinderGeometry(0.716, 0.716, 1.0, 3), '#fff4df', { at: [x, 1.39, z], turn: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.42] }),
    // 문과 손잡이, 디딤돌
    part(new BoxGeometry(0.32, 0.54, 0.06), '#b57b52', { at: [x - 0.25, 0.62, z + 0.51] }),
    part(new BoxGeometry(0.38, 0.06, 0.08), '#8f5f3a', { at: [x - 0.25, 0.9, z + 0.52] }),
    part(ball(6), '#ffd95e', { at: [x - 0.15, 0.62, z + 0.56], scale: 0.035 }),
    part(new CylinderGeometry(0.2, 0.22, 0.06, 10), '#d8cfc4', { at: [x - 0.25, 0.22, z + 0.72] }),
    // 창: 틀, 유리, 십자살, 꽃상자
    part(new BoxGeometry(0.4, 0.36, 0.05), '#ffffff', { at: [x + 0.28, 0.86, z + 0.51] }),
    part(new BoxGeometry(0.32, 0.28, 0.06), '#8fd0ff', { at: [x + 0.28, 0.86, z + 0.515] }),
    part(new BoxGeometry(0.32, 0.03, 0.07), '#ffffff', { at: [x + 0.28, 0.86, z + 0.52] }),
    part(new BoxGeometry(0.03, 0.28, 0.07), '#ffffff', { at: [x + 0.28, 0.86, z + 0.52] }),
    part(new BoxGeometry(0.44, 0.1, 0.14), dark, { at: [x + 0.28, 0.64, z + 0.56] }),
    part(ball(6), '#ff8fb0', { at: [x + 0.18, 0.72, z + 0.58], scale: 0.055 }),
    part(ball(6), '#fff07a', { at: [x + 0.3, 0.73, z + 0.58], scale: 0.055 }),
    part(ball(6), '#ff8fb0', { at: [x + 0.41, 0.72, z + 0.58], scale: 0.055 }),
    // 굴뚝
    part(new BoxGeometry(0.2, 0.5, 0.2), '#d9a184', { at: [x + 0.4, 1.78, z - 0.15] }),
    part(new BoxGeometry(0.26, 0.07, 0.26), '#b8826a', { at: [x + 0.4, 2.04, z - 0.15] }),
  ];
  // 박공지붕: 양쪽 비탈에 판을 얹고, 판마다 진한 기와 줄을 두 줄 긋는다.
  const slope = Math.atan2(0.5, 0.7);
  for (const side of [-1, 1]) {
    const turn: Vec = [0, 0, -side * slope];
    parts.push(part(new BoxGeometry(1.0, 0.09, 1.3), roof, { at: [x + side * 0.36, 1.53, z], turn }));
    for (const along of [0.15, 0.55]) {
      const d = 0.86 * along;
      parts.push(
        part(new BoxGeometry(0.08, 0.05, 1.32), dark, {
          at: [x + side * (0.7 - d * Math.cos(slope) + 0.02), 1.29 + d * Math.sin(slope) + 0.06, z],
          turn,
        }),
      );
    }
  }
  parts.push(part(new CylinderGeometry(0.07, 0.07, 1.36, 8), dark, { at: [x, 1.79, z], turn: [Math.PI / 2, 0, 0] }));
  return merge(parts);
}

/** 부서진 집: 벽은 낮고 지붕은 반쯤 내려앉았으며 판자가 흩어져 있다. */
function ruinGeometry(index: number): BufferGeometry {
  const [x, , z] = HOUSE;
  return merge([
    part(new BoxGeometry(0.5, 0.75, 1), '#e8dcc6', { at: [x - 0.38, 0.55, z] }),
    part(new BoxGeometry(0.75, 0.32, 0.9), '#dccfb8', { at: [x + 0.25, 0.36, z] }),
    part(new ConeGeometry(1, 1, 4), ROOFS[index], { at: [x + 0.18, 0.86, z + 0.05], turn: [0.1, Math.PI / 4, -0.5], scale: [0.9, 0.5, 0.85] }),
    part(new BoxGeometry(0.75, 0.08, 0.16), '#b57b52', { at: [x + 0.55, 0.36, z + 0.85], turn: [0, 0.5, 0.12] }),
    part(new BoxGeometry(0.6, 0.08, 0.14), '#a06b45', { at: [x - 0.35, 0.36, z + 0.9], turn: [0, -0.7, 0] }),
    part(new BoxGeometry(0.14, 0.6, 0.08), '#a06b45', { at: [x - 0.32, 0.6, z + 0.54], turn: [0, 0, 0.8] }),
    part(new BoxGeometry(0.14, 0.6, 0.08), '#a06b45', { at: [x - 0.32, 0.6, z + 0.55], turn: [0, 0, -0.8] }),
  ]);
}

type Ears = 'long' | 'none' | 'point' | 'round' | 'curl' | 'antler';
const FOLK: ReadonlyArray<{ body: string; belly: string; ears: Ears; nose: string; beak?: boolean; mask?: string; ear?: string; spout?: boolean; trunk?: boolean }> = [
  { body: '#fff1e6', belly: '#ffffff', ears: 'long', nose: '#ff8fa3' },
  { body: '#ffe27a', belly: '#fff6c9', ears: 'none', nose: '#ff9a3c', beak: true },
  { body: '#f3c79a', belly: '#fff3e2', ears: 'point', nose: '#ff8fa3' },
  { body: '#b07d5a', belly: '#ecd2b4', ears: 'round', nose: '#4a3545' },
  { body: '#ff9a5c', belly: '#fff3e2', ears: 'point', nose: '#4a3545' },
  { body: '#5a6fa8', belly: '#ffffff', ears: 'none', nose: '#ffb03c', beak: true },
  { body: '#ffffff', belly: '#ffe6d6', ears: 'curl', nose: '#ff8fa3' },
  { body: '#a3978f', belly: '#e9dfd4', ears: 'round', nose: '#4a3545', mask: '#6a5d5a' },
  { body: '#f7fbff', belly: '#dbe9f7', ears: 'round', nose: '#4a3545' },
  { body: '#c9986b', belly: '#fff0dc', ears: 'antler', nose: '#e8606a' },
  { body: '#8fa3bd', belly: '#e6edf5', ears: 'none', nose: '#4a3545' },
  { body: '#a58bc9', belly: '#f1e8fb', ears: 'point', nose: '#ffb03c', beak: true },
  { body: '#d9823f', belly: '#ffe9cc', ears: 'point', nose: '#4a3545' },
  { body: '#ffe0b0', belly: '#ffffff', ears: 'curl', nose: '#4a3545' },
  { body: '#ffffff', belly: '#f4f0ea', ears: 'round', nose: '#4a3545', mask: '#4a4458', ear: '#4a4458' },
  { body: '#5f8fd6', belly: '#eaf4ff', ears: 'none', nose: '#3d5f9c', spout: true },
  // 노을 화산
  { body: '#8fd07a', belly: '#e9f5c9', ears: 'none', nose: '#4a3545' },
  { body: '#9ccf8a', belly: '#f3e3b5', ears: 'none', nose: '#4a3545', mask: '#8a5a4f' },
  { body: '#ff9fc4', belly: '#ffe0ec', ears: 'none', nose: '#4a3545', beak: true },
  { body: '#e0b27a', belly: '#fff0d6', ears: 'round', nose: '#4a3545' },
  { body: '#d9b07a', belly: '#fff0dc', ears: 'round', nose: '#4a3545', mask: '#8a6242', ear: '#8a6242' },
  { body: '#4f8fd6', belly: '#8fe0c0', ears: 'point', nose: '#ffb03c', beak: true },
  { body: '#a9b1c9', belly: '#e6e9f2', ears: 'round', nose: '#8f97b0', ear: '#c3c9dc', trunk: true },
  { body: '#ff9a6b', belly: '#ffe3c2', ears: 'point', nose: '#4a3545', ear: '#ffd45c' },
];

/** 주민. 카메라 쪽(+z)을 본다. 발이 0 높이에 있다. */
function folkGeometry(index: number): BufferGeometry {
  const { body, belly, ears, nose, beak, mask, ear = body, spout, trunk } = FOLK[index];
  const parts = [
    part(ball(10), body, { at: [0, 0.32, 0], scale: [0.3, 0.34, 0.27] }),
    part(ball(8), belly, { at: [0, 0.28, 0.1], scale: [0.21, 0.25, 0.2] }),
    part(ball(11), body, { at: [0, 0.82, 0.02], scale: [0.38, 0.34, 0.33] }),
    part(ball(7), belly, { at: [0, 0.73, 0.24], scale: [0.2, 0.14, 0.14] }),
    beak
      ? part(new ConeGeometry(0.1, 0.2, 6), nose, { at: [0, 0.76, 0.42], turn: [Math.PI / 2, 0, 0] })
      : trunk
        ? part(new CylinderGeometry(0.06, 0.09, 0.42, 7), nose, { at: [0, 0.62, 0.42], turn: [0.5, 0, 0] })
        : part(ball(6), nose, { at: [0, 0.79, 0.37], scale: [0.055, 0.04, 0.04] }),
  ];
  for (const side of [1, -1]) {
    if (mask) parts.push(part(ball(7), mask, { at: [side * 0.15, 0.87, 0.25], scale: [0.13, 0.1, 0.1] }));
    parts.push(
      part(ball(6), '#3d2b45', { at: [side * 0.15, 0.88, 0.32], scale: [0.05, 0.065, 0.035] }),
      part(ball(5), '#ff9fae', { at: [side * 0.25, 0.76, 0.24], scale: [0.06, 0.04, 0.04] }),
      part(ball(6), body, { at: [side * 0.13, 0.05, 0.08], scale: [0.1, 0.07, 0.14] }),
      part(ball(6), body, { at: [side * 0.3, 0.36, 0.06], scale: [0.08, 0.15, 0.08] }),
    );
    if (ears === 'long') parts.push(part(ball(7), body, { at: [side * 0.15, 1.28, 0], turn: [0, 0, side * -0.16], scale: [0.09, 0.3, 0.07] }));
    else if (ears === 'point') parts.push(part(new ConeGeometry(0.13, 0.28, 4), ear, { at: [side * 0.22, 1.17, 0], turn: [0, 0, side * -0.25] }));
    else if (ears === 'round') parts.push(part(ball(7), ear, { at: [side * (trunk ? 0.4 : 0.27), trunk ? 0.9 : 1.1, 0], scale: trunk ? [0.22, 0.26, 0.06] : [0.12, 0.12, 0.08] }));
    else if (ears === 'antler') {
      parts.push(
        part(ball(6), body, { at: [side * 0.36, 1.02, 0], turn: [0, 0, side * -0.5], scale: [0.14, 0.07, 0.05] }),
        part(new CylinderGeometry(0.03, 0.04, 0.4, 5), '#8a6242', { at: [side * 0.2, 1.28, 0], turn: [0, 0, side * -0.35] }),
        part(new CylinderGeometry(0.025, 0.03, 0.22, 5), '#8a6242', { at: [side * 0.32, 1.36, 0], turn: [0, 0, side * -1.1] }),
      );
    } else if (ears === 'curl') {
      parts.push(
        part(ball(7), index < REGION_SIZE ? '#ffffff' : body, { at: [side * 0.17, 1.1, 0.02], scale: 0.17 }),
        part(ball(6), belly, { at: [side * 0.4, 0.88, 0], scale: [0.13, 0.07, 0.08] }),
      );
    }
  }
  if (spout) parts.push(part(new CylinderGeometry(0.03, 0.04, 0.2, 5), '#dff4ff', { at: [0, 1.22, 0] }), part(ball(6), '#ffffff', { at: [0, 1.36, 0], scale: [0.16, 0.08, 0.1] }));
  if (ears === 'curl') parts.push(part(ball(7), index < REGION_SIZE ? '#ffffff' : body, { at: [0, 1.16, 0.06], scale: 0.18 }));
  return merge(parts);
}

/** 가운데에서 바깥으로 색이 번지는 재질. life가 0이면 잿빛, 1이면 제 색이다. */
function landMaterial(life: { value: number }): MeshPhongMaterial {
  return clay((shader) => {
    shader.uniforms.life = life;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float spread;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nspread = length(position) / 2.6;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float spread;\nuniform float life;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        float bloom = smoothstep(spread - 0.12, spread + 0.12, life * 1.3 - 0.12);
        diffuseColor.rgb = mix(vec3(0.30, 0.29, 0.40) + grey * 0.30, diffuseColor.rgb, bloom);`,
      );
  }, 'land');
}

interface Plot {
  group: Group;
  house: Mesh;
  ruin: Mesh;
  folk: Mesh;
  cloud: Mesh;
  life: { value: number };
  look: PlotLook;
  /** 되살아나기까지 남은 시간(기다리는 동안은 REVIVE_TIME보다 크다) */
  reviving: number;
  /** 집이 솟는 동안 남은 시간 */
  building: number;
  /** 눌러서 뛰는 동안 남은 시간 */
  hop: number;
}

export class Isle {
  readonly group = new Group();
  private readonly plots: Plot[];

  /** first번째(0부터) 섬부터 count개 */
  constructor(scene: Scene, first: number, count: number) {
    const cloudShape = bakeShade(cloudGeometry());
    const solid = clay();
    this.plots = Array.from({ length: count }, (_, i) => {
      const index = first + i;
      const life = { value: 0 };
      const material = landMaterial(life);
      const group = new Group();
      const house = new Mesh(bakeShade(houseGeometry(index)), material);
      const ruin = new Mesh(bakeShade(ruinGeometry(index)), material);
      const folk = new Mesh(bakeShade(folkGeometry(index)), solid);
      const cloud = new Mesh(cloudShape, solid);
      group.add(new Mesh(bakeShade(landGeometry(index)), material), house, ruin, folk, cloud);
      this.group.add(group);
      return { group, house, ruin, folk, cloud, life, look: { revived: false, home: false }, reviving: 0, building: 0, hop: 0 };
    });
    this.group.visible = false;
    scene.add(this.group);
  }

  /** 모습을 바로 바꾼다. 움직임 없이 지금 상태로 놓는다. */
  set(looks: readonly PlotLook[]): void {
    this.plots.forEach((plot, i) => {
      plot.look = { ...looks[i] };
      plot.reviving = 0;
      plot.building = 0;
      plot.hop = 0;
    });
  }

  /** delay초 뒤에 구름이 걷히고 색이 번진다. */
  revive(index: number, delay: number): void {
    const plot = this.plots[index];
    plot.look.revived = true;
    plot.reviving = REVIVE_TIME + delay;
  }

  build(index: number): void {
    const plot = this.plots[index];
    plot.look.home = true;
    plot.building = BUILD_TIME;
    plot.hop = 1.2;
  }

  hop(index: number): void {
    this.plots[index].hop = 0.8;
  }

  update(time: number, dt: number, layout: IsleLayout, halfHeight: number): void {
    const unit = (halfHeight * 2) / layout.height;
    const scale = (layout.size * unit) / PLOT_WIDTH;
    this.plots.forEach((plot, i) => {
      const spot = layout.spots[i];
      const { group, look } = plot;
      plot.reviving = Math.max(0, plot.reviving - dt);
      plot.building = Math.max(0, plot.building - dt);
      plot.hop = Math.max(0, plot.hop - dt);
      const bob = Math.sin(time * 1.1 + i * 1.9) * 0.05;
      group.position.set((spot.x - layout.width / 2) * unit, (layout.height / 2 - spot.y) * unit + bob, 0);
      group.scale.setScalar(scale);
      // 윗면이 보이게 앞으로 기울이고, 조금씩 흔들린다.
      group.rotation.set(0.42, Math.sin(time * 0.5 + i) * 0.1, 0);

      const done = look.revived ? 1 - Math.min(1, plot.reviving / REVIVE_TIME) : 0;
      plot.life.value = done;
      plot.cloud.visible = done < 0.5;
      if (plot.cloud.visible) {
        // 걷히는 구름은 작아지며 위로 달아난다.
        const away = done * 2;
        plot.cloud.scale.setScalar(1.75 * (1 - away));
        plot.cloud.position.set(Math.sin(time * 0.9 + i * 2) * 0.12 + away * 1.4, 1.25 + bob * 2 + away * 2.4, 0.6);
      }
      const built = 1 - plot.building / BUILD_TIME;
      plot.house.visible = look.home;
      plot.ruin.visible = !look.home;
      // 살짝 넘쳤다가 제 크기로 돌아온다.
      const pop = look.home ? Math.max(0.01, built + Math.sin(built * Math.PI) * 0.25) : 1;
      plot.house.scale.set(1 + (1 - built) * 0.2, pop * 0.84, 1 + (1 - built) * 0.2);
      plot.folk.visible = look.home && plot.building === 0;
      if (plot.folk.visible) {
        const jump = plot.hop > 0 ? Math.abs(Math.sin(plot.hop * 9)) * 0.4 : Math.max(0, Math.sin(time * 2.2 + i * 1.4)) * 0.05;
        plot.folk.position.set(-0.35 + Math.sin(time * 0.6 + i) * 0.35, 0.28 + jump, 1.0);
        plot.folk.rotation.y = Math.cos(time * 0.6 + i) * 0.5;
        plot.folk.scale.setScalar(1.05);
      }
    });
  }
}
