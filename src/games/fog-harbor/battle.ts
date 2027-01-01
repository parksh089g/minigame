/**
 * 안개 짐승과의 전투. 화면 없이 도는 셈이고, 우연이 없어서 같은 편성에 같은 때 같은 기술을 누르면 늘 같은 결과가 나온다.
 *
 * 가만히 두면 평타도 기술도 저절로 나간다. 기술이 차면 autoWait초 동안 직접 누를 틈이 있고,
 * 직접 누르면 기술이 byHand배로 세진다. 적이 힘을 모으는 동안(wind) 직접 누르면 큰 공격까지 끊는다.
 * 힘을 모으는 동안에는 저절로 쓰는 기술이 기다려서, 차 있는 기술을 누를 틈이 남는다.
 */
import { BEAST, FIGHT, HERO, type BeastId, type BigMove, type HeroId, type SkillEffect } from './hero-data';
import { statsOf, type Strength } from './heroes';

export const TICK = 0.1;

export interface Fighter {
  side: 'ally' | 'foe';
  who: HeroId | BeastId;
  row: 'front' | 'back';
  hp: number;
  most: number;
  attack: number;
  every: number;
  /** 다음 평타까지(초) */
  next: number;
  shield: number;
  sneaky: boolean;
  /** 적의 공격을 끌어오는 남은 시간 */
  taunt: number;
  /** 공격이 세진 남은 시간과 그 배수 */
  cheer: number;
  cheerRate: number;
  stun: number;
  /** 맞은 만큼 되돌려주는 남은 시간과 그 비율 */
  thorn: number;
  thornRate: number;
  /** 묶여서 더 아프게 맞는 남은 시간과 그 배수 */
  snared: number;
  snareRate: number;
  /** 기술의 세기에 곱하는 값(부적) */
  craft: number;
  skill: { cool: number; left: number; waited: number; effect: SkillEffect } | null;
  /** 큰 공격: 다음까지 남은 시간과, 힘을 모으는 중이면 남은 시간 */
  big: { move: BigMove; left: number; wind: number } | null;
}

export type FightEvent =
  | { kind: 'hit'; from: Fighter; to: Fighter; amount: number; heavy: boolean }
  | { kind: 'heal'; to: Fighter; amount: number }
  | { kind: 'shield'; to: Fighter }
  | { kind: 'skill'; from: Fighter; byHand: boolean }
  | { kind: 'wind'; from: Fighter }
  | { kind: 'broken'; from: Fighter }
  | { kind: 'big'; from: Fighter }
  | { kind: 'down'; who: Fighter }
  | { kind: 'rise'; who: Fighter }
  | { kind: 'end'; won: boolean };

export interface Fight {
  allies: Fighter[];
  foes: Fighter[];
  time: number;
  over: 'won' | 'lost' | null;
  /** 직접 눌러 끊은 큰 공격의 수 */
  broken: number;
}

export interface FightSetup {
  party: readonly ({ id: HeroId } & Strength)[];
  /** 영웅의 체력과 공격에 곱하는 값(훈련 연구와 유물) */
  boost?: number;
  beasts: readonly BeastId[];
  /** 자동으로 두었을 때 이 힘이면 이긴다 */
  need: number;
}

const base = { shield: 0, taunt: 0, cheer: 0, cheerRate: 1, stun: 0, thorn: 0, thornRate: 0, snared: 0, snareRate: 1, craft: 1 } as const;

function ally(id: HeroId, state: Strength, index: number, boost: number): Fighter {
  const stats = statsOf(id, state);
  const { every } = stats;
  const hp = stats.hp * boost;
  const attack = stats.attack * boost;
  const { role, skill } = HERO[id];
  return {
    ...base,
    side: 'ally',
    who: id,
    row: role === 'shield' ? 'front' : 'back',
    hp,
    most: hp,
    attack,
    every,
    next: 0.8 + index * 0.17,
    craft: stats.skill,
    sneaky: false,
    skill: { cool: skill.cool, left: skill.first, waited: 0, effect: skill.effect },
    big: null,
  };
}

/** 짐승 무리의 힘(크기를 곱하기 전). 체력의 합과 1초 공격의 합의 곱의 제곱근이라서, 크기에 곧게 비례한다. */
function packWeight(beasts: readonly BeastId[]): number {
  let hp = 0;
  let attack = 0;
  for (const id of beasts) {
    const { hp: life, attack: hurt, every, big, sneaky } = BEAST[id];
    hp += life;
    attack += (hurt / every) * (sneaky ? SNEAKY_WORTH : 1) + (big ? (hurt * big.amount * (big.kind === 'wave' ? WAVE_WORTH : 1)) / (big.every + big.wind) : 0);
  }
  return Math.sqrt(hp * attack);
}

/** 모두를 치는 큰 공격 하나는 하나를 치는 것의 이만큼으로 친다 */
const WAVE_WORTH = 3;
/** 뒷줄부터 노리는 공격은 앞줄을 치는 것의 이만큼으로 친다 */
const SNEAKY_WORTH = 1.7;
/** 힘 1마다의 짐승 크기. 자동으로 두면 need의 힘에서 이기도록 자동 전투로 맞춘 값이다(battle.test.ts가 지킨다). */
const TOUGH = 0.8;

function foe(id: BeastId, scale: number, index: number): Fighter {
  const def = BEAST[id];
  return {
    ...base,
    side: 'foe',
    who: id,
    row: def.row,
    hp: def.hp * scale,
    most: def.hp * scale,
    attack: def.attack * scale,
    every: def.every,
    next: 1.1 + index * 0.23,
    sneaky: def.sneaky ?? false,
    skill: null,
    big: def.big ? { move: def.big, left: def.big.first + index * 1.5, wind: 0 } : null,
  };
}

export function startFight({ party, beasts, need, boost = 1 }: FightSetup): Fight {
  const scale = (need * TOUGH) / packWeight(beasts);
  return {
    allies: party.map(({ id, ...state }, index) => ally(id, state, index, boost)),
    foes: beasts.map((id, index) => foe(id, scale, index)),
    time: 0,
    over: null,
    broken: 0,
  };
}

const alive = (list: readonly Fighter[]): Fighter[] => list.filter((fighter) => fighter.hp > 0);
const enemiesOf = (fight: Fight, fighter: Fighter): Fighter[] => alive(fighter.side === 'ally' ? fight.foes : fight.allies);

/** 앞줄부터 노린다. 끌어오는 쪽이 있으면 그쪽을, sneaky면 뒷줄부터 친다. */
function pickTarget(fight: Fight, fighter: Fighter): Fighter | undefined {
  const others = enemiesOf(fight, fighter);
  const first = fighter.sneaky ? 'back' : 'front';
  return others.find((other) => other.taunt > 0) ?? others.find((other) => other.row === first) ?? others[0];
}

function hurt(from: Fighter, to: Fighter, raw: number, heavy: boolean, events: FightEvent[]): void {
  if (to.hp <= 0) return;
  const amount = raw * (to.snared > 0 ? to.snareRate : 1);
  const blocked = Math.min(to.shield, amount);
  to.shield -= blocked;
  to.hp = Math.max(0, to.hp - (amount - blocked));
  events.push({ kind: 'hit', from, to, amount, heavy });
  if (to.hp <= 0) {
    to.shield = 0;
    if (to.big) to.big.wind = 0;
    events.push({ kind: 'down', who: to });
  }
  if (to.thorn > 0 && from.side !== to.side && from.thorn <= 0) hurt(to, from, amount * to.thornRate, false, events);
}

function heal(to: Fighter, amount: number, events: FightEvent[]): void {
  const filled = Math.min(amount, to.most - to.hp);
  if (to.hp <= 0 || filled <= 0) return;
  to.hp += filled;
  events.push({ kind: 'heal', to, amount: filled });
}

const strength = (fighter: Fighter): number => fighter.attack * (fighter.cheer > 0 ? fighter.cheerRate : 1);

function cast(fight: Fight, from: Fighter, byHand: boolean, events: FightEvent[]): void {
  const { skill } = from;
  if (!skill) return;
  const power = strength(from) * from.craft * (byHand ? FIGHT.byHand : 1);
  const { effect } = skill;
  events.push({ kind: 'skill', from, byHand });
  skill.left = skill.cool;
  skill.waited = 0;
  const friends = alive(fight.allies);
  const others = enemiesOf(fight, from);
  if (effect.kind === 'heal') {
    for (const friend of friends) heal(friend, power * effect.amount, events);
  } else if (effect.kind === 'guard') {
    from.shield = Math.max(from.shield, power * effect.amount);
    from.taunt = effect.seconds;
    events.push({ kind: 'shield', to: from });
  } else if (effect.kind === 'fence') {
    for (const friend of friends) {
      friend.shield = Math.max(friend.shield, power * effect.amount);
      events.push({ kind: 'shield', to: friend });
    }
  } else if (effect.kind === 'swirl') {
    for (const other of others) hurt(from, other, power * effect.amount, true, events);
  } else if (effect.kind === 'pierce') {
    const target = pickTarget(fight, from);
    const behind = others.find((other) => other !== target && other.row === 'back') ?? others.find((other) => other !== target);
    if (target) hurt(from, target, power * effect.amount, true, events);
    if (behind) hurt(from, behind, power * effect.behind, true, events);
  } else if (effect.kind === 'daze') {
    for (const other of others) {
      hurt(from, other, power * effect.amount, true, events);
      other.stun = Math.max(other.stun, effect.seconds);
    }
  } else if (effect.kind === 'forge') {
    from.shield = Math.max(from.shield, power * effect.shield);
    events.push({ kind: 'shield', to: from });
    const target = pickTarget(fight, from);
    if (target) hurt(from, target, power * effect.amount, true, events);
  } else if (effect.kind === 'volley') {
    for (let shot = 0; shot < effect.shots; shot += 1) {
      const target = [...enemiesOf(fight, from)].sort((a, b) => a.hp - b.hp)[0];
      if (target) hurt(from, target, power * effect.amount, true, events);
    }
  } else if (effect.kind === 'wake') {
    const fallen = fight.allies.find((friend) => friend.hp <= 0);
    if (fallen) {
      fallen.hp = Math.min(fallen.most, fallen.most * effect.share * (byHand ? FIGHT.byHand : 1));
      fallen.next = 0.6;
      events.push({ kind: 'rise', who: fallen });
    } else {
      for (const friend of friends) heal(friend, power * effect.amount, events);
    }
  } else if (effect.kind === 'mirror') {
    from.shield = Math.max(from.shield, power * effect.amount);
    from.taunt = effect.seconds;
    from.thorn = effect.seconds;
    from.thornRate = effect.back * from.craft * (byHand ? FIGHT.byHand : 1);
    events.push({ kind: 'shield', to: from });
  } else if (effect.kind === 'snare') {
    const target = pickTarget(fight, from);
    if (target) {
      hurt(from, target, power * effect.amount, true, events);
      target.snared = effect.seconds;
      target.snareRate = effect.rate;
    }
  } else if (effect.kind === 'rewind') {
    for (const friend of friends) {
      if (friend !== from && friend.skill) friend.skill.left = Math.max(0, friend.skill.left - effect.seconds);
      heal(friend, power * effect.amount, events);
    }
  } else {
    for (const friend of friends) {
      friend.cheer = effect.seconds;
      friend.cheerRate = 1 + (effect.rate - 1) * (byHand ? FIGHT.byHand : 1);
    }
    const weakest = [...friends].sort((a, b) => a.hp / a.most - b.hp / b.most)[0];
    if (weakest) heal(weakest, power * effect.amount, events);
  }
}

/** 힘을 모으는 적 */
export const windingFoe = (fight: Fight): Fighter | undefined => fight.foes.find((foe) => foe.hp > 0 && (foe.big?.wind ?? 0) > 0);

export const canCast = (fight: Fight, index: number): boolean => {
  const from = fight.allies[index];
  return !fight.over && from !== undefined && from.hp > 0 && from.skill !== null && from.skill.left <= 0;
};

/** 기술을 직접 누른다. 힘을 모으는 적이 있으면 그 공격을 끊는다. */
export function pressSkill(fight: Fight, index: number): FightEvent[] {
  const events: FightEvent[] = [];
  if (!canCast(fight, index)) return events;
  const winding = windingFoe(fight);
  if (winding?.big) {
    winding.big.wind = 0;
    winding.big.left = winding.big.move.every;
    winding.stun = FIGHT.stun;
    fight.broken += 1;
    events.push({ kind: 'broken', from: winding });
  }
  cast(fight, fight.allies[index], true, events);
  settle(fight, events);
  return events;
}

function settle(fight: Fight, events: FightEvent[]): void {
  if (fight.over) return;
  const lost = alive(fight.allies).length === 0 || fight.time >= FIGHT.limit;
  const won = alive(fight.foes).length === 0;
  if (!won && !lost) return;
  fight.over = won ? 'won' : 'lost';
  events.push({ kind: 'end', won });
}

function act(fight: Fight, fighter: Fighter, events: FightEvent[]): void {
  if (fighter.hp <= 0) return;
  fighter.taunt = Math.max(0, fighter.taunt - TICK);
  fighter.cheer = Math.max(0, fighter.cheer - TICK);
  fighter.thorn = Math.max(0, fighter.thorn - TICK);
  fighter.snared = Math.max(0, fighter.snared - TICK);
  if (fighter.stun > 0) {
    fighter.stun -= TICK;
    return;
  }
  const { big, skill } = fighter;
  if (big) {
    if (big.wind > 0) {
      big.wind -= TICK;
      if (big.wind > 1e-6) return;
      big.wind = 0;
      big.left = big.move.every;
      events.push({ kind: 'big', from: fighter });
      const target = pickTarget(fight, fighter);
      const targets = big.move.kind === 'wave' ? enemiesOf(fight, fighter) : target ? [target] : [];
      for (const other of targets) hurt(fighter, other, strength(fighter) * big.move.amount, true, events);
      return;
    }
    big.left -= TICK;
    // 한꺼번에 하나만 힘을 모은다. 무엇을 끊어야 하는지 헷갈리지 않게 한다.
    if (big.left <= 0 && !windingFoe(fight)) {
      big.wind = big.move.wind;
      events.push({ kind: 'wind', from: fighter });
      return;
    }
  }
  if (skill) {
    if (skill.left > 0) skill.left = Math.max(0, skill.left - TICK);
    else if (!windingFoe(fight)) {
      skill.waited += TICK;
      if (skill.waited >= FIGHT.autoWait) cast(fight, fighter, false, events);
    }
  }
  fighter.next -= TICK;
  if (fighter.next > 0) return;
  fighter.next += fighter.every;
  const target = pickTarget(fight, fighter);
  if (target) hurt(fighter, target, strength(fighter), false, events);
}

/** 한 걸음(TICK초)을 흘린다. */
export function stepFight(fight: Fight): FightEvent[] {
  const events: FightEvent[] = [];
  if (fight.over) return events;
  fight.time += TICK;
  for (const fighter of [...fight.allies, ...fight.foes]) act(fight, fighter, events);
  settle(fight, events);
  return events;
}

/** 끝까지 저절로 치른다(건너뛰기). */
export function finishFight(fight: Fight): boolean {
  while (!fight.over) stepFight(fight);
  return fight.over === 'won';
}

/** 잘 누르는 사람을 흉내 낸다: 차면 0.4초 뒤에 누르되, 큰 공격이 곧 오면 하나를 아껴 두었다가 힘을 모을 때 누른다. */
export function finishByHand(fight: Fight): boolean {
  let react = 0;
  while (!fight.over) {
    const ready = fight.allies.map((_, index) => index).filter((index) => canCast(fight, index));
    if (windingFoe(fight)) {
      react += TICK;
      if (react >= 0.5 && ready.length > 0) pressSkill(fight, ready[0]);
    } else {
      react = 0;
      const soon = fight.foes.some((foe) => foe.hp > 0 && foe.big !== null && foe.big.left < 1.5);
      for (const index of ready.slice(soon ? 1 : 0)) {
        if ((fight.allies[index].skill?.waited ?? 0) >= 0.4) pressSkill(fight, index);
      }
    }
    stepFight(fight);
  }
  return fight.over === 'won';
}
