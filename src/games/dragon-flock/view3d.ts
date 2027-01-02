/**
 * 아기 용 비행대의 3D 화면. three.js로 화면 밖의 캔버스에 그리고, 씬이 그 캔버스를 Phaser 그림 한 장으로 쓴다.
 * 그래서 글자, 버튼, 일시정지, 결과 화면은 다른 게임과 똑같이 그 위에 놓인다.
 * 이 파일과 three.js는 이 게임을 처음 열 때만 읽는다(DragonFlockScene의 import()).
 *
 * 비행대가 늘 원점에 있고 세계가 카메라 쪽(+z)으로 흘러온다. 판의 z는 three의 -z다.
 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Fog,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { FONT_FAMILY } from '../../config';
import { EDGE, ENDLESS_LEG, ENDLESS_WAVES, endlessRegion, KIND_NAME, KINDS, PERK_NAME, PERKS, REGION_SIZE, REGIONS, regionOf, STRIKE, type FoeKind, type Kind, type Perk } from './data';
import { bakeShade, clay, rim, softShadowTexture } from './look';
import { Isle, ISLE_DISTANCE, type IsleLayout } from './isle3d';
import {
  bossGeometry,
  cloudGeometry,
  dragonGeometry,
  eggGeometry,
  giftGeometry,
  giftTrimGeometry,
  iceGeometry,
  icicleGeometry,
  islandGeometry,
  liteDragonGeometry,
  PERK_COLOR,
  puffGeometry,
  ringGeometry,
  shotGeometry,
  snowBossGeometry,
  sparkGeometry,
  stoneGeometry,
  strikeGeometry,
  twisterFaceGeometry,
  twisterGeometry,
  turtleGeometry,
  whaleGeometry,
  wispGeometry,
  ashBossGeometry,
  lavaGeometry,
} from './models';
import { canGrow, flockSize, type Gate, type GateRow, type RunState, type SimEvent } from './sim';

/** 하늘길의 바닥. 비행대와 적은 0 높이에 떠 있고 그림자는 여기에 진다. */
const FLOOR = -0.95;
/** 갈래마다 화면에 그리는 가장 많은 수. 화질을 내리면 함께 줄인다. 더 많으면 아래 칸의 숫자로 안다. */
export const CROWD = [56, 36, 22] as const;
/** 서리 하늘에 날리는 눈송이의 수 */
const SNOW = 60;
/** 용암 분수가 솟았다가 가라앉는 시간(초) */
const LAVA_LIFE = 0.55;
/** 화질마다 아래에 까는 구름의 수와 크기. 적게 깔 때는 크게 그려서 바다가 비지 않게 한다. */
const PUFFS = [
  { count: 84, size: 1 },
  { count: 56, size: 1.2 },
  { count: 36, size: 1.45 },
] as const;
/** 갈래마다 앞의 몇 마리는 자세한 용으로, 나머지는 가벼운 용으로 그린다. */
const DETAILED = 5;

/** 떼가 서는 모양: 가로 칸 수, 위아래 층 수, 칸 사이, 용의 크기. 많아질수록 촘촘해지고 층이 늘어 하늘을 채운다. */
function formation(total: number): { columns: number; layers: number; gap: number; size: number } {
  if (total <= 12) return { columns: 5, layers: 1, gap: 0.8, size: 0.74 };
  if (total <= 34) return { columns: 6, layers: 1, gap: 0.68, size: 0.64 };
  if (total <= 80) return { columns: 8, layers: 2, gap: 0.62, size: 0.56 };
  return { columns: 10, layers: 2, gap: 0.55, size: 0.5 };
}

/** 단계에 따라 달라지는 하늘빛 */
interface Mood {
  top: string;
  bottom: string;
  puff: string;
  light: number;
}
/** 한 지역의 하늘빛 수 */
const SKIES = 3;
const MOODS: readonly Mood[] = [
  { top: '#6cc3ff', bottom: '#d8f2ff', puff: '#ffffff', light: 1 },
  { top: '#ff9fa8', bottom: '#ffe6c2', puff: '#fff0e0', light: 0.98 },
  { top: '#5c5fae', bottom: '#c9b6ea', puff: '#ddd2f5', light: 0.86 },
  // 서리 하늘: 맑은 겨울 낮, 오로라가 도는 저녁, 푸른 밤
  { top: '#7fb4e6', bottom: '#dcecf7', puff: '#f3f9ff', light: 0.96 },
  { top: '#3f6fae', bottom: '#a9e0d6', puff: '#dff3f2', light: 0.92 },
  { top: '#323f86', bottom: '#a3b5e8', puff: '#cfd9f6', light: 0.86 },
  // 노을 화산: 주황 노을, 붉은 저녁, 불씨가 나는 보랏빛 밤
  { top: '#ff9a6b', bottom: '#ffe1b8', puff: '#ffe9d6', light: 0.98 },
  { top: '#d9607a', bottom: '#ffb88f', puff: '#ffd0bd', light: 0.9 },
  { top: '#4a3470', bottom: '#d98a8f', puff: '#e6b8c0', light: 0.84 },
];
/**
 * 하늘 그림: 위에서 아래로 번지는 빛깔에, 해가 있는 왼쪽 위의 환한 빛무리와 지평선의 옅은 띠를 얹는다.
 * 화면 전체에 늘여 깔리는 배경이라 작게 그려도 된다.
 */
function skyCanvas(mood: Mood): HTMLCanvasElement {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const shade = c.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, mood.top);
  shade.addColorStop(0.46, mood.bottom);
  shade.addColorStop(1, mood.bottom);
  c.fillStyle = shade;
  c.fillRect(0, 0, width, height);
  // 해의 빛무리. 세로로 늘어나 보이므로 가로로 넓혀 그린다.
  c.save();
  c.scale(2, 1);
  const glow = c.createRadialGradient(width * 0.12, height * 0.1, 0, width * 0.12, height * 0.1, height * 0.42);
  glow.addColorStop(0, 'rgba(255, 250, 235, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 244, 220, 0.2)');
  glow.addColorStop(1, 'rgba(255, 244, 220, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, width, height);
  c.restore();
  // 지평선 둘레의 옅은 띠
  const haze = c.createLinearGradient(0, height * 0.3, 0, height * 0.62);
  haze.addColorStop(0, 'rgba(255, 255, 255, 0)');
  haze.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
  haze.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = haze;
  c.fillRect(0, 0, width, height);
  // 네 귀퉁이를 조금 어둡게 해서 가운데로 눈이 가게 한다.
  c.save();
  c.scale(1, height / width);
  const corner = c.createRadialGradient(width / 2, width * 0.9, width * 0.35, width / 2, width * 0.9, width * 1.05);
  corner.addColorStop(0, 'rgba(40, 30, 90, 0)');
  corner.addColorStop(1, 'rgba(40, 30, 90, 0.16)');
  c.fillStyle = corner;
  c.fillRect(0, 0, width, width * 2);
  c.restore();
  return canvas;
}

export function moodOf(stage: number): number {
  const at = (stage - 1) % REGION_SIZE;
  return regionOf(stage) * SKIES + (at < 3 ? 0 : at < 6 ? 1 : 2);
}

const KIND_PANEL: Readonly<Record<Kind, string>> = { rock: '#c9bcf8', fire: '#ffab91', bolt: '#ffe082' };
/** 데려가는 관문의 빨간 판 */
const RED_PANEL = '#ff6f7d';
const POP_SPARK: Readonly<Record<FoeKind, string>> = {
  cloud: '#aab2e0',
  stone: '#c0a08f',
  egg: '#fff0b8',
  gift: '#ffffff',
  ice: '#c4ecff',
  twister: '#e6f3ff',
  wisp: '#ffb35c',
};
const KIND_SPARK: Readonly<Record<Kind, string>> = { rock: '#b6abd6', fire: '#ff8a4d', bolt: '#ffe14d' };

const clock = { value: 0 };

/** 날개를 펄럭이게 하는 재질. 꼭짓점의 wing 값과 마리마다 다른 beat로 움직인다. */
function flapMaterial(): MeshPhongMaterial {
  return clay((shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float wing;\nattribute float beat;\nuniform float clock;\nvarying float vWing;')
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float a = (sin(clock * 11.0 + beat) * 0.62 + 0.12) * wing;
        if (wing != 0.0) objectNormal.xy = vec2(objectNormal.x * cos(a) - objectNormal.y * sin(a), objectNormal.x * sin(a) + objectNormal.y * cos(a));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWing = wing;
        if (wing != 0.0) {
          vec2 hinge = vec2(wing * 0.16, 0.14);
          vec2 arm = transformed.xy - hinge;
          transformed.xy = hinge + vec2(arm.x * cos(a) - arm.y * sin(a), arm.x * sin(a) + arm.y * cos(a));
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWing;');
  }, 'flap', '1.0 - abs(vWing)');
}

const tempMatrix = new Matrix4();
const tempAt = new Vector3();
const tempScale = new Vector3();
const tempTurn = new Quaternion();
const tempEuler = new Euler();
const tempColor = new Color();
const giftTint = new Color();

/** 같은 모양을 여럿 그리는 묶음. 프레임마다 begin(), add()들, end()를 부른다. */
class Batch {
  readonly mesh: InstancedMesh;
  private count = 0;

  constructor(
    scene: Scene,
    geometry: BufferGeometry,
    material: Material,
    private readonly max: number,
    tinted = false,
  ) {
    this.mesh = new InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    if (tinted) {
      this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
      this.mesh.instanceColor.setUsage(DynamicDrawUsage);
    }
    scene.add(this.mesh);
  }

  begin(): void {
    this.count = 0;
  }

  add(x: number, y: number, z: number, size: number | readonly [number, number, number] = 1, turn?: readonly [number, number, number], color?: Color): void {
    if (this.count >= this.max) return;
    tempAt.set(x, y, z);
    if (typeof size === 'number') tempScale.setScalar(size);
    else tempScale.set(...size);
    if (turn) tempTurn.setFromEuler(tempEuler.set(...turn));
    else tempTurn.identity();
    this.mesh.setMatrixAt(this.count, tempMatrix.compose(tempAt, tempTurn, tempScale));
    if (this.mesh.instanceColor) this.mesh.setColorAt(this.count, color ?? tempColor.setRGB(1, 1, 1));
    this.count += 1;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  full: number;
  size: number;
  color: Color;
}

interface Bird {
  x: number;
  y: number;
  z: number;
  /** 새로 온 용은 작게 나타나 커진다 */
  grown: number;
}

interface GateView {
  row: GateRow;
  meshes: Mesh[];
  panels: Record<'left' | 'right', Mesh>;
  /** 지금 판에 적힌 값. 쏘아서 달라지면 다시 그린다. */
  shown: Record<'left' | 'right', string>;
  /** 방금 맞아서 부푼 정도 */
  pulse: Record<'left' | 'right', number>;
  fade: number;
}

export class View3d {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(46, 0.5, 0.5, 170);
  private readonly dragons: Record<Kind | 'leader', Batch>;
  private readonly lite: Record<Kind, Batch>;
  private readonly giftTrim: Batch;
  private readonly tags: Record<Perk, Mesh[]>;
  private readonly foes: Record<FoeKind, Batch>;
  private readonly shots: Record<Kind, Batch>;
  private readonly shadows: Batch;
  private readonly sparks: Batch;
  private readonly rings: Batch;
  private readonly bolts: Batch;
  private readonly icicles: Batch;
  private readonly twisterFaces: Batch;
  private readonly snow: Batch;
  /** 노을 화산에서 날아오르는 불씨 */
  private readonly embers: Batch;
  /** 노을 화산에서는 벼락 대신 용암 분수가 솟는다. */
  private readonly lavas: Batch;
  private readonly puffs: Batch;
  /** 길 옆의 섬. 지역마다 두 가지다. */
  private readonly islands: readonly Batch[];
  private readonly bosses: readonly Mesh[];
  private readonly shield: Mesh;
  private readonly wave: Mesh;
  private readonly road: Mesh;
  private readonly roadTexture: CanvasTexture;
  private readonly sun: DirectionalLight;
  private readonly sky: HemisphereLight;
  private readonly flat = new PlaneGeometry(1, 1);
  /** 하늘섬 화면의 섬들. 지역마다 처음 열 때 만든다. */
  private readonly islePlots: Array<Isle | undefined> = REGIONS.map(() => undefined);
  private region = 0;
  private gates: GateView[] = [];
  private readonly birds: Record<Kind, Bird[]> = { rock: [], fire: [], bolt: [] };
  private readonly flying: Spark[] = [];
  private readonly flashes: Array<{ x: number; z: number; life: number }> = [];
  private readonly hits = new Map<number, number>();
  private readonly lastHp = new Map<number, number>();
  private bossFlash = 0;
  private bossHp = 0;
  private bossFade = 0;
  private waveLife = 0;
  private shake = 0;
  private lean = 0;
  private crowd: number = CROWD[0];
  private sea: (typeof PUFFS)[number] = PUFFS[0];
  private birdSize = 0.74;
  private lastX = 0;
  private scroll = 0;
  private mood = -1;
  private quietMotion = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    // 3D를 못 쓰는 기기인지 먼저 본다. 씬이 받아서 알림 화면을 띄운다.
    const context = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!context) throw new Error('WebGL2를 쓸 수 없다');
    this.renderer = new WebGLRenderer({ canvas: this.canvas, context, antialias: true, alpha: false });
    this.renderer.setPixelRatio(1);
    const scene = this.scene;
    this.sky = new HemisphereLight('#ffffff', '#c7a9dc', 1.7);
    scene.add(this.sky);
    this.sun = new DirectionalLight('#fff0d4', 3.1);
    this.sun.position.set(-4, 9, 6);
    scene.add(this.sun);

    const solid = clay();
    const glow = new MeshBasicMaterial({ vertexColors: true });
    const dragon = (kind: Kind | 'leader', max: number, lite = false): Batch => {
      const geometry = bakeShade(lite && kind !== 'leader' ? liteDragonGeometry(kind) : dragonGeometry(kind), 0.5);
      const beats = new Float32Array(max);
      for (let i = 0; i < max; i += 1) beats[i] = i * 1.7;
      geometry.setAttribute('beat', new InstancedBufferAttribute(beats, 1));
      return new Batch(scene, geometry, flapMaterial(), max);
    };
    // 관문 위에 뜨는 작은 용과, 준비 화면의 용까지 들어갈 만큼 넉넉히 잡는다.
    this.dragons = { rock: dragon('rock', 16), fire: dragon('fire', 16), bolt: dragon('bolt', 16), leader: dragon('leader', 1) };
    this.lite = { rock: dragon('rock', CROWD[0], true), fire: dragon('fire', CROWD[0], true), bolt: dragon('bolt', CROWD[0], true) };
    this.foes = {
      cloud: new Batch(scene, bakeShade(cloudGeometry()), solid, 220, true),
      stone: new Batch(scene, bakeShade(stoneGeometry()), solid, 24, true),
      egg: new Batch(scene, bakeShade(eggGeometry()), solid, 8, true),
      gift: new Batch(scene, bakeShade(giftGeometry()), solid, 8, true),
      ice: new Batch(scene, bakeShade(iceGeometry()), solid, 40, true),
      twister: new Batch(scene, bakeShade(twisterGeometry()), solid, 80, true),
      wisp: new Batch(scene, wispGeometry(), glow, 80, true),
    };
    this.twisterFaces = new Batch(scene, twisterFaceGeometry(), solid, 80);
    this.giftTrim = new Batch(scene, giftTrimGeometry(), solid, 8);
    // 선물 구름의 이름표. 한 번에 보이는 것은 많아야 두 쌍이라 숨결마다 두 장이면 된다.
    const tag = (perk: Perk): Mesh[] => {
      const material = new MeshBasicMaterial({ map: perkTexture(perk), transparent: true, depthWrite: false, fog: false });
      return [0, 1].map(() => {
        const mesh = new Mesh(this.flat, material);
        mesh.scale.set(2.3, 0.86, 1);
        mesh.renderOrder = 4;
        mesh.visible = false;
        scene.add(mesh);
        return mesh;
      });
    };
    this.tags = { pierce: tag('pierce'), spread: tag('spread'), quick: tag('quick') };
    this.shots = {
      rock: new Batch(scene, shotGeometry.rock(), solid, 24),
      fire: new Batch(scene, shotGeometry.fire(), glow, 120),
      bolt: new Batch(scene, shotGeometry.bolt(), glow, 60),
    };
    const shade = new MeshBasicMaterial({ color: '#3f4a86', map: softShadowTexture(), transparent: true, opacity: 0.34, depthWrite: false });
    this.shadows = new Batch(scene, new PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), shade, 360);
    this.shadows.mesh.renderOrder = 2;
    this.sparks = new Batch(scene, sparkGeometry(), new MeshBasicMaterial(), 160, true);
    this.rings = new Batch(scene, ringGeometry(), new MeshBasicMaterial(), 40, true);
    this.bolts = new Batch(scene, strikeGeometry(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), 10);
    this.icicles = new Batch(scene, icicleGeometry(), solid, 10);
    this.snow = new Batch(scene, sparkGeometry(), new MeshBasicMaterial({ color: '#ffffff', fog: false }), SNOW);
    this.embers = new Batch(scene, sparkGeometry(), new MeshBasicMaterial({ color: '#ffb35c', fog: false }), SNOW);
    this.lavas = new Batch(scene, lavaGeometry(), glow, 10);
    this.puffs = new Batch(scene, bakeShade(puffGeometry()), solid, 90, true);
    this.islands = REGIONS.flatMap((_, region) => [0, 1].map((variant) => new Batch(scene, bakeShade(islandGeometry(variant, region), 0.45), solid, 8)));
    // 지역마다 대장과 큰 대장이 차례로 온다.
    this.bosses = [bossGeometry(false), bossGeometry(true), snowBossGeometry(), whaleGeometry(), ashBossGeometry(), turtleGeometry()].map((geometry) => {
      const mesh = new Mesh(bakeShade(geometry, 0.55), clay());
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });

    this.shield = new Mesh(
      ringGeometry(),
      new MeshBasicMaterial({ color: '#8fe6ff', transparent: true, opacity: 0.8 }),
    );
    scene.add(this.shield);
    this.wave = new Mesh(
      this.flat,
      new MeshBasicMaterial({ map: rainbowTexture(), transparent: true, depthWrite: false, side: DoubleSide }),
    );
    this.wave.visible = false;
    this.wave.renderOrder = 6;
    scene.add(this.wave);

    this.roadTexture = roadTexture();
    this.road = new Mesh(this.flat, new MeshBasicMaterial({ map: this.roadTexture, transparent: true, depthWrite: false }));
    this.road.rotation.x = -Math.PI / 2;
    this.road.scale.set((EDGE + 1.3) * 2, 110, 1);
    this.road.position.set(0, FLOOR - 0.02, -44);
    this.road.renderOrder = 1;
    scene.add(this.road);
  }

  /** 그릴 화소 수를 정한다. 느린 기기에서는 작게 그려서 늘려 보인다. */
  resize(width: number, height: number): void {
    this.renderer.setSize(Math.round(width), Math.round(height), false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setQuietMotion(quiet: boolean): void {
    this.quietMotion = quiet;
  }

  /** 갈래마다 그릴 용의 수를 화질 단계에 맞춘다. */
  setCrowd(quality: number): void {
    this.crowd = CROWD[quality] ?? CROWD[CROWD.length - 1];
    this.sea = PUFFS[quality] ?? PUFFS[PUFFS.length - 1];
  }

  /** 하늘빛을 바꾼다. 지역마다 낮, 노을, 밤이 있고, 옆을 지나는 섬과 날씨도 그 지역의 것이 된다. 끝을 넘으면 처음으로 돌아온다. */
  /** 끝없는 비행의 segment번째 구간의 하늘: 지나는 지역의 하늘이고, 지역을 한 바퀴 돌 때마다 그 지역의 다음 하늘빛이 된다. */
  setEndlessSky(segment: number): void {
    const lap = Math.floor(segment / (ENDLESS_LEG * ENDLESS_WAVES.length));
    this.setSky(endlessRegion(segment) * SKIES + (lap % SKIES));
  }

  setSky(at: number): void {
    const index = at % MOODS.length;
    if (this.mood === index) return;
    this.mood = index;
    this.region = Math.floor(index / SKIES);
    const mood = MOODS[index];
    const canvas = skyCanvas(mood);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const old = this.scene.background;
    this.scene.background = texture;
    if (old instanceof CanvasTexture) old.dispose();
    this.scene.fog = new Fog(mood.bottom, 42, 92);
    this.sun.intensity = 3.1 * mood.light;
    this.sky.groundColor.set(mood.top).lerp(tempColor.set('#c7a9dc'), 0.6);
    rim.value.set(mood.bottom).lerp(tempColor.set('#ffffff'), 0.35);
  }

  /** 새 판을 위해 비운다. */
  reset(stage: number): void {
    this.setSky(moodOf(stage));
    for (const gate of this.gates) this.dropGate(gate);
    this.gates = [];
    for (const kind of KINDS) this.birds[kind] = [];
    this.flying.length = 0;
    this.flashes.length = 0;
    this.hits.clear();
    this.lastHp.clear();
    this.waveLife = 0;
    this.shake = 0;
    this.lean = 0;
    this.lastX = 0;
    this.birdSize = 0.74;
    this.bossFade = 0;
    this.scroll = 0;
  }

  private dropGate(gate: GateView): void {
    for (const mesh of gate.meshes) {
      this.scene.remove(mesh);
      const material = mesh.material as MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    }
  }

  // ───────── 준비 화면 ─────────

  /** 준비 화면: 대장 용과 세 갈래의 아기 용이 하늘섬 사이에 떠 있다. */
  renderLobby(time: number, stage: number): void {
    clock.value = time;
    this.setSky(moodOf(stage));
    this.beginAll();
    this.scroll += 0.03;
    this.scenery();
    const bob = (phase: number): number => Math.sin(time * 1.8 + phase) * 0.12;
    const sway = Math.sin(time * 0.7) * 0.22;
    this.dragons.leader.add(0, 0.75 + bob(0), 0, 1.75, [0.1, Math.PI + sway, 0]);
    this.dragons.rock.add(-1.95, -0.35 + bob(1), 0.6, 1.2, [0.1, Math.PI + 0.35 + sway, 0]);
    this.dragons.fire.add(0, -0.95 + bob(2), 1.5, 1.2, [0.1, Math.PI + sway, 0]);
    this.dragons.bolt.add(1.95, -0.35 + bob(3), 0.6, 1.2, [0.1, Math.PI - 0.35 + sway, 0]);
    this.endAll();
    this.hideRun();
    this.showIsle(-1);
    this.camera.position.set(0, 1.4, 13.5);
    // 짧은 화면에서는 아래의 단계 칸이 용을 가리므로 그만큼 위로 올려 보인다.
    this.camera.lookAt(0, 0.35 - Math.max(0, this.camera.aspect - 0.47) * 13, 0);
    this.renderer.render(this.scene, this.camera);
  }

  // ───────── 하늘섬 ─────────

  /** 그 지역의 섬 여덟 */
  isle(region: number): Isle {
    const made = this.islePlots[region] ?? new Isle(this.scene, region * REGION_SIZE, REGION_SIZE);
    this.islePlots[region] = made;
    return made;
  }

  private showIsle(region: number): void {
    this.islePlots.forEach((isle, i) => {
      if (isle) isle.group.visible = i === region;
    });
  }

  /** 하늘섬 화면. 섬의 자리는 화면의 좌표로 받는다(위에 얹는 버튼과 맞추려고). */
  renderIsle(time: number, dt: number, layout: IsleLayout, region: number): void {
    clock.value = time;
    this.setSky(region * SKIES);
    this.beginAll();
    this.scroll += 0.02;
    this.scenery(false);
    this.endAll();
    this.hideRun();
    const isle = this.isle(region);
    this.showIsle(region);
    isle.update(time, dt, layout, Math.tan(((this.camera.fov / 2) * Math.PI) / 180) * ISLE_DISTANCE);
    this.camera.position.set(0, 0, ISLE_DISTANCE);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private hideRun(): void {
    this.road.visible = false;
    this.shield.visible = false;
    this.wave.visible = false;
    for (const boss of this.bosses) boss.visible = false;
  }

  // ───────── 판 ─────────

  /** 이번 걸음에 일어난 일을 불꽃과 흔들림으로 옮긴다. */
  react(state: RunState, events: readonly SimEvent[]): void {
    for (const event of events) {
      if (event.type === 'hit') this.burst(event.x, 0.1, state.z - event.z, KIND_SPARK[event.kind], 2, 3, 0.55);
      else if (event.type === 'pop') {
        const hard = event.foe === 'stone' || event.foe === 'ice';
        this.burst(event.x, 0, state.z - event.z, POP_SPARK[event.foe], hard ? 14 : 7, 5, 1);
      } else if (event.type === 'hatch') this.burst(event.x, 0.2, state.z - event.z, '#fff0b8', 14, 5, 1);
      else if (event.type === 'perk') this.burst(event.x, 0.4, state.z - event.z, PERK_COLOR[event.perk], 22, 7, 1.2);
      else if (event.type === 'feed') {
        this.burst(event.x, 0.5, state.z - event.z, event.flipped ? '#ffffff' : KIND_SPARK[event.kind], event.flipped ? 16 : 1, event.flipped ? 7 : 3, event.flipped ? 1.1 : 0.5);
        const view = this.gates.find((item) => item.row.z === event.z);
        if (view) view.pulse[event.side] = event.flipped ? 1 : Math.max(view.pulse[event.side], 0.4);
      } else if (event.type === 'gate') {
        const down = event.after < event.before;
        this.burst(state.x, 0.4, -0.5, down ? RED_PANEL : '#ffffff', 12, 6, 0.9);
        if (down) this.shake = Math.max(this.shake, 0.25);
      }
      else if (event.type === 'lose') {
        this.burst(state.x, 0.2, 0, '#ffffff', 6 + event.count * 3, 5, 1);
        this.shake = Math.max(this.shake, 0.32);
      } else if (event.type === 'shield') this.burst(event.x, 0.2, -0.8, '#8fe6ff', 8, 5, 0.8);
      else if (event.type === 'strike') {
        this.flashes.push({ x: event.x, z: event.z, life: this.region === 2 ? LAVA_LIFE : 0.28 });
        this.burst(event.x, FLOOR + 0.2, state.z - event.z, this.region === 1 ? '#dff5ff' : this.region === 2 ? '#ff9a4a' : '#fff27a', 8, 6, 0.8);
        this.shake = Math.max(this.shake, 0.14);
      } else if (event.type === 'wall') this.burst(event.x, 0.6, state.z - event.z + 2, this.region === 2 ? '#ff8a3d' : '#dff5ff', 24, 8, 1.2);
      else if (event.type === 'rainbow') {
        this.waveLife = 1;
        this.shake = Math.max(this.shake, 0.2);
      } else if (event.type === 'win' && state.boss) {
        this.bossFade = 1;
        for (const color of ['#aab2e0', '#ffe14d', '#ffffff', '#ff9fb5']) {
          this.burst(state.boss.x, 0.6, state.z - state.boss.z, color, 16, 9, 1.8);
        }
        this.shake = 0.5;
      }
    }
  }

  render(state: RunState, dt: number): void {
    clock.value += dt;
    this.showIsle(-1);
    this.beginAll();
    this.scroll = state.z;
    this.scenery();
    this.drawGates(state, dt);
    this.drawFlock(state, dt);
    this.drawFoes(state, dt);
    this.drawBoss(state, dt);
    this.drawEffects(state, dt);
    this.endAll();

    this.road.visible = true;
    this.roadTexture.offset.y = (state.z / 11) % 1;

    this.shake = Math.max(0, this.shake - dt * 1.1);
    const jolt = this.quietMotion ? 0 : this.shake;
    const side = state.x * 0.5;
    this.camera.position.set(side + Math.sin(clock.value * 71) * jolt * 0.5, 10.4 + Math.sin(clock.value * 83) * jolt * 0.5, 15);
    this.camera.lookAt(side, 0, -5.2);
    this.renderer.render(this.scene, this.camera);
  }

  private batches(): Batch[] {
    return [
      ...Object.values(this.dragons),
      ...Object.values(this.lite),
      this.giftTrim,
      ...Object.values(this.foes),
      ...Object.values(this.shots),
      this.shadows,
      this.sparks,
      this.rings,
      this.bolts,
      this.icicles,
      this.twisterFaces,
      this.snow,
      this.embers,
      this.lavas,
      this.puffs,
      ...this.islands,
    ];
  }

  private beginAll(): void {
    for (const batch of this.batches()) batch.begin();
    for (const perk of PERKS) for (const mesh of this.tags[perk]) mesh.visible = false;
  }

  private endAll(): void {
    for (const batch of this.batches()) batch.end();
  }

  /** 아래에 깔린 구름바다와 길 옆의 하늘섬. 되풀이되는 자리를 흘려보낸다. */
  private scenery(withIslands = true): void {
    const puff = tempColorOf(MOODS[Math.max(0, this.mood)].puff);
    const span = 104;
    const { count, size } = this.sea;
    for (let i = 0; i < count; i += 1) {
      const lane = ((i * 37) % 21) - 10;
      const z = -84 + ((i * (span / count) * 5.3 + this.scroll * 0.8) % span);
      this.puffs.add(lane * 2.9, -8.4 - ((i * 13) % 5) * 0.5, z, (1.9 + ((i * 7) % 5) * 0.3) * size, [0, i, 0], puff);
    }
    if (this.region === 1) this.snowfall();
    if (this.region === 2) this.emberfall();
    if (!withIslands) return;
    for (let i = 0; i < 10; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -88 + ((i * 11 + this.scroll) % 110);
      const x = side * (8.3 + ((i * 5) % 4) * 1.5);
      this.islands[this.region * 2 + ((i >> 1) % 2)].add(x, -3.4 - ((i * 3) % 4) * 0.7, z, 1.1 + ((i * 7) % 3) * 0.25, [0, i * 1.3, 0]);
    }
  }

  /** 흩날리는 눈. 되풀이되는 자리를 시간과 나아간 거리로 흘려보낸다. */
  private snowfall(): void {
    const time = this.quietMotion ? 0 : clock.value;
    for (let i = 0; i < SNOW; i += 1) {
      const x = -9 + ((i * 7.31 + Math.sin(time * 0.7 + i) * 0.8) % 18);
      const y = 7 - ((i * 3.7 + time * (1.2 + (i % 4) * 0.3)) % 13);
      const z = -40 + ((i * 11.3 + this.scroll * 0.9) % 48);
      this.snow.add(x, y, z, 0.32 + (i % 3) * 0.12);
    }
  }

  /** 아래의 용암에서 날아오르는 불씨. 눈과 거꾸로 천천히 오르며 흔들린다. */
  private emberfall(): void {
    const time = this.quietMotion ? 0 : clock.value;
    for (let i = 0; i < SNOW; i += 2) {
      const x = -9 + ((i * 7.31 + Math.sin(time * 1.3 + i) * 0.6) % 18);
      const y = -6 + ((i * 3.7 + time * (0.9 + (i % 4) * 0.25)) % 13);
      const z = -40 + ((i * 11.3 + this.scroll * 0.9) % 48);
      this.embers.add(x, y, z, 0.26 + (i % 3) * 0.1);
    }
  }

  private drawGates(state: RunState, dt: number): void {
    for (const row of state.gates) {
      const ahead = row.z - state.z;
      if (ahead > 58 || ahead < -8 || this.gates.some((view) => view.row === row)) continue;
      this.gates.push(this.buildGate(row));
    }
    this.gates = this.gates.filter((view) => {
      const ahead = view.row.z - state.z;
      if (view.row.passed) view.fade = Math.max(0, view.fade - dt * 3);
      if (ahead < -8 || view.fade <= 0) {
        this.dropGate(view);
        return false;
      }
      for (const side of ['left', 'right'] as const) {
        const x = side === 'left' ? -GATE.x : GATE.x;
        const picked = view.row.chosen === side;
        this.refreshGate(view, side);
        view.pulse[side] = Math.max(0, view.pulse[side] - dt * 5);
        const grow = picked ? 1 + (1 - view.fade) * 0.25 : 1 + view.pulse[side] * 0.1;
        view.panels[side].scale.set(GATE.width * grow, GATE.height * grow, 1);
        (view.panels[side].material as MeshBasicMaterial).opacity = view.fade;
        if (view.fade < 1) continue;
        const gate = view.row[side];
        const bob = Math.sin(clock.value * 3 + x) * 0.08;
        this.dragons[gate.kind].add(x, GATE.height + 0.55 + bob, -ahead, 0.95, [0.25, Math.PI + Math.sin(clock.value * 1.5) * 0.4, 0]);
      }
      for (const mesh of view.meshes) mesh.position.z = -ahead;
      return true;
    });
  }

  private buildGate(row: GateRow): GateView {
    const make = (gate: Gate, x: number): Mesh => {
      // 쏘아서 자라면 같은 캔버스에 다시 그린다(refreshGate).
      const mesh = new Mesh(this.flat, new MeshBasicMaterial({ map: gateTexture(gate), transparent: true, fog: false }));
      mesh.position.set(x, GATE.height / 2 - 0.55, 0);
      mesh.renderOrder = 3;
      this.scene.add(mesh);
      return mesh;
    };
    const panels = { left: make(row.left, -GATE.x), right: make(row.right, GATE.x) };
    return {
      row,
      panels,
      meshes: [panels.left, panels.right],
      shown: { left: gateKey(row.left), right: gateKey(row.right) },
      pulse: { left: 0, right: 0 },
      fade: 1,
    };
  }

  /** 쏘아서 값이 달라진 관문을 다시 그린다. */
  private refreshGate(view: GateView, side: 'left' | 'right'): void {
    const gate = view.row[side];
    const key = gateKey(gate);
    if (view.shown[side] === key) return;
    view.shown[side] = key;
    const map = (view.panels[side].material as MeshBasicMaterial).map;
    const c = (map?.image as HTMLCanvasElement | undefined)?.getContext('2d');
    if (!map || !c) return;
    drawGate(c, gate);
    map.needsUpdate = true;
  }

  private drawFlock(state: RunState, dt: number): void {
    const speed = dt > 0 ? (state.x - this.lastX) / dt : 0;
    this.lastX = state.x;
    this.lean += (Math.max(-1, Math.min(1, speed * 0.09)) - this.lean) * Math.min(1, dt * 9);
    const down = state.phase === 'lost';
    const lift = state.phase === 'won' ? Math.sin(clock.value * 6) * 0.3 + 0.3 : 0;
    const total = KINDS.reduce((sum, kind) => sum + Math.min(this.crowd, state.flock[kind]), 0);
    const { columns, layers, gap, size } = formation(total);
    this.birdSize += (size - this.birdSize) * Math.min(1, dt * 4);
    // 대장 용이 맨 앞에 서고, 바위, 불꽃, 번개 차례로 뒤를 따른다.
    let z = -1.15;
    if (!down) {
      this.dragons.leader.add(state.x, 0.12 + lift + Math.sin(clock.value * 5) * 0.06, z, 1.12, [0, -this.lean * 0.35, -this.lean * 0.6]);
      this.shadows.add(state.x, FLOOR, z, 1.3);
    }
    z += 0.35;
    for (const kind of KINDS) {
      const count = Math.min(this.crowd, state.flock[kind]);
      const flock = this.birds[kind];
      while (flock.length < count) flock.push({ x: state.x, y: 0, z: z + 1, grown: 0.1 });
      if (flock.length > count) flock.length = count;
      const rows = Math.ceil(count / (columns * layers));
      const slim = gap * 1.05;
      for (let i = 0; i < count; i += 1) {
        const row = Math.floor(i / (columns * layers));
        const inRow = Math.min(columns * layers, count - row * columns * layers);
        const layer = Math.floor((i - row * columns * layers) / columns);
        const inLine = Math.min(columns, inRow - layer * columns);
        // 층마다, 줄마다 반 칸씩 어긋나게 서서 뒤의 용도 틈으로 보인다.
        const stagger = ((row + layer) % 2) * gap * 0.5 - gap * 0.25;
        const wantX = state.x + ((i % columns) - (inLine - 1) / 2) * gap + (inLine > 1 ? stagger : 0);
        const wantZ = z + (row + 0.85) * slim + layer * slim * 0.35;
        const wantY = layer * gap * 0.95;
        const bird = flock[i];
        const follow = Math.min(1, dt * (11 - Math.min(5, row) - (i % 3)));
        bird.x += (wantX - bird.x) * follow;
        bird.y += (wantY - bird.y) * follow;
        bird.z += (wantZ - bird.z) * follow;
        bird.grown = Math.min(1, bird.grown + dt * 3.5);
        const y = bird.y + Math.sin(clock.value * 4 + i * 1.3) * 0.07 + lift;
        const batch = i < DETAILED ? this.dragons[kind] : this.lite[kind];
        batch.add(bird.x, y, bird.z, this.birdSize * bird.grown, [0, -this.lean * 0.4, -this.lean * 0.7]);
        if (layer === 0) this.shadows.add(bird.x, FLOOR, bird.z, this.birdSize * 1.15 * bird.grown);
      }
      z += rows * slim;
    }
    this.shield.visible = state.shield > 0 && !down;
    if (this.shield.visible) {
      const size = 1.5 + Math.min(1.3, flockSize(state.flock) * 0.03);
      this.shield.position.set(state.x, -0.35, (z - 1.15) / 2 + 0.4);
      this.shield.scale.set(size, 1, Math.max(size * 0.8, (z + 1.15) / 2 + 0.9));
      (this.shield.material as MeshBasicMaterial).opacity = 0.35 + Math.min(0.5, state.shield * 0.1);
    }
  }

  private drawFoes(state: RunState, dt: number): void {
    for (const foe of state.foes) {
      const z = state.z - foe.z;
      if (z < -84) continue;
      const before = this.lastHp.get(foe.id) ?? foe.hp;
      if (foe.hp < before) this.hits.set(foe.id, 1);
      this.lastHp.set(foe.id, foe.hp);
      const flash = Math.max(0, (this.hits.get(foe.id) ?? 0) - dt * 8);
      this.hits.set(foe.id, flash);
      const glow = tempColor.setScalar(1 + flash * 1.1);
      const bob = Math.sin(clock.value * 3.2 + foe.id) * 0.1;
      const puffed = 1 + flash * 0.12;
      if (foe.kind === 'cloud') this.foes.cloud.add(foe.x, bob, z, 0.95 * puffed, [-0.35, 0, Math.sin(clock.value * 2 + foe.id) * 0.08], glow);
      else if (foe.kind === 'stone') this.foes.stone.add(foe.x, -0.1 + bob * 0.4, z, puffed, [-0.28, 0, 0], glow);
      else if (foe.kind === 'ice') this.foes.ice.add(foe.x, -0.15, z, puffed, [-0.22, 0, 0], foe.hp < foe.max * 0.5 ? tempColor.setRGB(1.25 + flash, 1.2 + flash, 1.15 + flash) : glow);
      else if (foe.kind === 'twister') {
        this.foes.twister.add(foe.x, bob, z, 1.15 * puffed, [-0.2, clock.value * 7 + foe.id, 0], glow);
        this.twisterFaces.add(foe.x, bob, z, 1.15 * puffed, [-0.2, 0, 0]);
      } else if (foe.kind === 'wisp') {
        const flicker = 1 + Math.sin(clock.value * 13 + foe.id) * 0.07;
        this.foes.wisp.add(foe.x, 0.1 + bob, z, 1.15 * flicker * puffed, [-0.2, 0, Math.sin(clock.value * 6 + foe.id) * 0.14], glow);
      } else if (foe.kind === 'gift' && foe.perk) {
        const tint = giftTint.copy(tempColorOf(PERK_COLOR[foe.perk])).multiplyScalar(1 + flash * 0.7);
        this.foes.gift.add(foe.x, bob, z, puffed, [-0.15, 0, 0], tint);
        this.giftTrim.add(foe.x, bob, z, puffed, [-0.15, 0, 0]);
        const mesh = this.tags[foe.perk].find((item) => !item.visible);
        if (mesh && z > -62) {
          mesh.visible = true;
          mesh.position.set(foe.x, 1.7 + bob, z);
        }
      } else this.foes.egg.add(foe.x, 0.1 + bob, z, 1.12 * puffed, [-0.2, 0, Math.sin(clock.value * 5) * 0.08], glow);
      this.shadows.add(foe.x, FLOOR, z, foe.radius * 2.1);
    }
    if (this.hits.size > 400) {
      this.hits.clear();
      this.lastHp.clear();
    }
    for (const shot of state.shots) {
      const turn = shot.kind === 'rock' ? ([clock.value * 9, shot.id, 0] as const) : ([0, -Math.atan2(shot.vx, shot.vz), 0] as const);
      this.shots[shot.kind].add(shot.x, 0.12, state.z - shot.z, shot.kind === 'rock' ? 1.15 : 1, turn);
    }
    for (const strike of state.strikes) {
      if (strike.wait === Infinity) continue;
      const near = 1 - Math.max(0, strike.wait) / STRIKE.warn;
      const z = state.z - strike.z;
      const blink = Math.sin(clock.value * 26) > 0 ? '#ff5a5a' : '#ffd23f';
      this.rings.add(strike.x, FLOOR + 0.08, z, [STRIKE.radius, 1.4, STRIKE.radius], undefined, tempColorOf(blink));
      const inner = Math.max(0.05, STRIKE.radius * near);
      this.rings.add(strike.x, FLOOR + 0.06, z, [inner, 1, inner], undefined, tempColorOf('#ff8a5c'));
    }
  }

  private drawBoss(state: RunState, dt: number): void {
    const boss = state.boss;
    const which = this.region * 2 + (boss?.king ? 1 : 0);
    this.bosses.forEach((mesh, index) => {
      mesh.visible = boss !== null && which === index && (boss.hp > 0 || this.bossFade > 0);
    });
    if (!boss) return;
    if (boss.hp < this.bossHp) this.bossFlash = 1;
    this.bossHp = boss.hp;
    this.bossFlash = Math.max(0, this.bossFlash - dt * 7);
    if (boss.hp <= 0) this.bossFade = Math.max(0, this.bossFade - dt * 1.6);
    const mesh = this.bosses[which];
    const come = Math.min(1, boss.t * 1.4);
    const drop = (1 - come) * (1 - come) * 9;
    const size = (boss.king ? 1.18 : 1) * (boss.hp > 0 ? 1 + this.bossFlash * 0.03 : this.bossFade);
    mesh.scale.setScalar(Math.max(0.001, size));
    mesh.position.set(boss.x, 0.7 + drop + Math.sin(clock.value * 2) * 0.18, state.z - boss.z);
    mesh.rotation.set(-0.3, 0, Math.sin(clock.value * 1.3) * 0.06 + (boss.hp > 0 ? 0 : (1 - this.bossFade) * 3));
    (mesh.material as MeshPhongMaterial).color.setScalar(1 + this.bossFlash * 0.35);
    if (boss.hp > 0) this.shadows.add(boss.x, FLOOR, state.z - boss.z, 4.6);
  }

  private burst(x: number, y: number, z: number, color: string, count: number, speed: number, size: number): void {
    const tint = new Color(color);
    for (let i = 0; i < count && this.flying.length < 160; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.4 + Math.random() * 0.6);
      const life = 0.3 + Math.random() * 0.3;
      this.flying.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * push,
        vy: push * (0.3 + Math.random() * 0.8),
        vz: Math.sin(angle) * push,
        life,
        full: life,
        size: size * (0.7 + Math.random() * 0.6),
        color: tint,
      });
    }
  }

  private drawEffects(state: RunState, dt: number): void {
    for (let i = this.flying.length - 1; i >= 0; i -= 1) {
      const spark = this.flying[i];
      spark.life -= dt;
      if (spark.life <= 0) {
        this.flying.splice(i, 1);
        continue;
      }
      spark.vy -= 12 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      this.sparks.add(spark.x, spark.y, spark.z, spark.size * (spark.life / spark.full), [spark.life * 9, 0, 0], spark.color);
    }
    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const flash = this.flashes[i];
      flash.life -= dt;
      if (flash.life <= 0) this.flashes.splice(i, 1);
      else if (this.region === 1) {
        // 고드름은 내리꽂힌 뒤 바닥으로 사라진다.
        this.icicles.add(flash.x, FLOOR + (flash.life - 0.28) * 9, state.z - flash.z, 1);
      } else if (this.region === 2) {
        // 용암 분수는 솟았다가 가라앉는다.
        const rise = Math.sin((flash.life / LAVA_LIFE) * Math.PI);
        this.lavas.add(flash.x, FLOOR, state.z - flash.z, [1, Math.max(0.05, rise), 1]);
      } else this.bolts.add(flash.x, FLOOR, state.z - flash.z, [1 + flash.life * 2, 1, 1]);
    }
    this.waveLife = Math.max(0, this.waveLife - dt * 1.5);
    this.wave.visible = this.waveLife > 0;
    if (this.wave.visible) {
      const out = 1 - this.waveLife;
      this.wave.position.set(state.x * (1 - out), 1.2 + out * 1.4, -2 - out * 34);
      this.wave.scale.set(7 + out * 12, 4.5 + out * 4, 1);
      (this.wave.material as MeshBasicMaterial).opacity = Math.min(1, this.waveLife * 2) * 0.85;
    }
  }
}

const GATE = { x: 2.12, width: 3.9, height: 2.1 } as const;

const colors = new Map<string, Color>();
function tempColorOf(value: string): Color {
  let color = colors.get(value);
  if (!color) {
    color = new Color(value);
    colors.set(value, color);
  }
  return color;
}

/** 관문에 적는 두 줄 */
export function gateLines(gate: Gate): readonly [string, string] {
  if (gate.op === 'swap') return [`${KIND_NAME[gate.from]} 모두`, `${KIND_NAME[gate.kind]}로 +${gate.value}`];
  return [`${KIND_NAME[gate.kind]} 용`, gate.op === 'mul' ? `x${gate.value}` : gate.value < 0 ? String(gate.value) : `+${gate.value}`];
}

/** 관문의 그림이 달라지는 값들. 값이 그대로면 다시 그리지 않는다. */
function gateKey(gate: Gate): string {
  return `${gate.value}/${canGrow(gate)}`;
}

function canvasTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (c) draw(c);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function gateTexture(gate: Gate): CanvasTexture {
  return canvasTexture(390, 210, (c) => drawGate(c, gate));
}

/**
 * 관문 판. 데려가는 관문은 빨갛고, 쏘면 자라는 관문에는 위로 향한 화살표와 얼마나 자랐는지의 막대가 있다.
 * 다 자라면 금빛 테두리에 "가득!"이라고 적는다.
 */
function drawGate(c: CanvasRenderingContext2D, gate: Gate): void {
  const [top, bottom] = gateLines(gate);
  const red = gate.value < 0;
  const growth = gate.op === 'add' ? gate.grow : undefined;
  const full = growth !== undefined && gate.value >= growth.cap;
  c.clearRect(0, 0, 390, 210);
  c.beginPath();
  c.roundRect(8, 8, 374, 194, 44);
  c.globalAlpha = 0.9;
  c.fillStyle = red ? RED_PANEL : KIND_PANEL[gate.kind];
  c.fill();
  c.globalAlpha = 1;
  c.lineWidth = 14;
  c.strokeStyle = full ? '#ffc93c' : '#ffffff';
  c.stroke();
  const ink = red ? '#ffffff' : '#4a3545';
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${growth ? 42 : 50}px ${FONT_FAMILY}`;
  c.fillText(full ? `${top} 가득!` : top, 195, growth ? 48 : 62);
  c.font = `${gate.op === 'swap' ? 70 : 96}px ${FONT_FAMILY}`;
  c.fillText(bottom, growth && !full ? 178 : 195, growth ? 114 : 136);
  if (!growth) return;
  if (!full) {
    const x = 200 + c.measureText(bottom).width / 2 + 26;
    c.beginPath();
    c.moveTo(x, 84);
    c.lineTo(x + 24, 114);
    c.lineTo(x + 10, 114);
    c.lineTo(x + 10, 142);
    c.lineTo(x - 10, 142);
    c.lineTo(x - 10, 114);
    c.lineTo(x - 24, 114);
    c.closePath();
    c.fill();
  }
  c.beginPath();
  c.roundRect(60, 166, 270, 16, 8);
  c.fillStyle = 'rgba(74, 53, 69, 0.28)';
  c.fill();
  // 빨간 관문도 처음 값에서 끝까지를 한 막대로 보여 준다.
  const from = Math.min(0, -Math.round(growth.cap * 0.4));
  const ratio = Math.max(0, Math.min(1, (gate.value - from) / (growth.cap - from)));
  c.beginPath();
  c.roundRect(60, 166, Math.max(16, 270 * ratio), 16, 8);
  c.fillStyle = full ? '#ffc93c' : '#ffffff';
  c.fill();
}

/** 선물 구름 위의 이름표. 숨결의 모양과 이름을 함께 적는다. */
function perkTexture(perk: Perk): CanvasTexture {
  return canvasTexture(300, 112, (c) => {
    c.beginPath();
    c.roundRect(6, 6, 288, 100, 40);
    c.fillStyle = '#fffdf6';
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = PERK_COLOR[perk];
    c.stroke();
    c.fillStyle = '#4a3545';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `58px ${FONT_FAMILY}`;
    c.fillText(PERK_NAME[perk], 150, 58);
  });
}

function roadTexture(): CanvasTexture {
  const texture = canvasTexture(128, 256, (c) => {
    const glow = c.createLinearGradient(0, 0, 128, 0);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(0.07, 'rgba(255,255,255,0.75)');
    glow.addColorStop(0.13, 'rgba(255,255,255,0.3)');
    glow.addColorStop(0.87, 'rgba(255,255,255,0.3)');
    glow.addColorStop(0.93, 'rgba(255,255,255,0.75)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 128, 256);
    // 흘러가는 바람 무늬
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(48, 140);
    c.lineTo(64, 116);
    c.lineTo(80, 140);
    c.stroke();
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, 10);
  return texture;
}

function rainbowTexture(): CanvasTexture {
  return canvasTexture(256, 128, (c) => {
    ['#ff8f8f', '#ffb86b', '#ffe27a', '#9be3a8', '#8fd0ff', '#b9a6ff'].forEach((color, i) => {
      c.strokeStyle = color;
      c.lineWidth = 11;
      c.beginPath();
      c.arc(128, 132, 118 - i * 10.5, Math.PI, Math.PI * 2);
      c.stroke();
    });
  });
}
