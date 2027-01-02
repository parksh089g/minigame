/**
 * 알림에 쓸 일정: 앱을 뒤로 보내 둔 동안 알려 줄 만한 일이 언제 생기는지 셈한다.
 * 지금은 안개섬 등대마을의 공사 끝, 연구 끝, 짙은 안개 밤이 열리는 때를 본다.
 * 저장소와 화면 어느 쪽에도 의존하지 않는 순수 함수들이다. 알림을 실제로 띄우는 일은 core/notify.ts가 한다.
 */
import { BUILDING, NIGHT, RESEARCH } from '../games/fog-harbor/data';
import { nightPhase, untilNight } from '../games/fog-harbor/night';
import type { Village } from '../games/fog-harbor/rules';
import { rankDayOf, rankDayStart } from '../online/protocol';

export interface Alert {
  /** 같은 일을 두 번 알리지 않으려고 쓰는 이름. 같은 일이면 언제 셈해도 같다. */
  key: string;
  /** 일이 생기는 때(ms) */
  at: number;
  title: string;
  body: string;
}

/** 분 단위로 맞춘다. 저장할 때마다 남은 초가 조금씩 흔들려도 같은 일은 같은 이름이 되게 한다. */
const minuteOf = (ms: number): number => Math.round(ms / 60000);

/** 등대마을에서 앞으로(또는 막) 생길 일들. 마을이 없으면 빈 목록이다. */
export function harborAlerts(village: Village | null, now: number): Alert[] {
  if (!village) return [];
  const alerts: Alert[] = [];
  for (const work of village.works) {
    const at = village.savedAt + work.left * 1000;
    alerts.push({
      key: `fog-work:${work.id}:${minuteOf(at)}`,
      at,
      title: '안개섬 등대마을',
      body: `${BUILDING[work.id].name} 공사가 끝났어요`,
    });
  }
  const study = village.research.work;
  if (study) {
    const at = village.savedAt + study.left * 1000;
    alerts.push({
      key: `fog-study:${study.id}:${minuteOf(at)}`,
      at,
      title: '안개섬 등대마을',
      body: `${RESEARCH[study.id].name} 연구를 마쳤어요`,
    });
  }
  // 짙은 안개 밤은 그 밤을 맞을 수 있는 마을에만 알린다(nightPhase가 'none'이면 아직 밤이 오지 않는 마을이다).
  const phase = nightPhase(village, now);
  if (phase === 'later' || phase === 'open') {
    // 열려 있는 밤은 그날 밤이 열린 때로 적어서, 몇 번을 셈해도 같은 이름이 되게 한다.
    const at =
      phase === 'open' ? rankDayStart(rankDayOf(now)) + NIGHT.hour * 3_600_000 : now + untilNight(village, now) * 1000;
    alerts.push({
      key: `fog-night:${minuteOf(at)}`,
      at,
      title: '안개섬 등대마을',
      body: '짙은 안개 밤이 시작됐어요. 마을을 지켜 주세요',
    });
  }
  return alerts;
}

/**
 * 이번에 띄울 알림. 지난번에 본 때(since) 뒤로 지금(now)까지 생긴 일 가운데 아직 알리지 않은 것만 고른다.
 * since보다 먼저 생긴 일은 앱을 열어 둔 동안 이미 보였을 것이라 알리지 않는다.
 */
export function dueAlerts(alerts: readonly Alert[], since: number, now: number, sent: ReadonlySet<string>): Alert[] {
  return alerts.filter((alert) => alert.at > since && alert.at <= now && !sent.has(alert.key));
}

/** 이름에서 때를 뺀 부분(무엇에 대한 일인지) */
const subjectOf = (key: string): string => key.slice(0, key.lastIndexOf(':'));

/**
 * 지난번에 셈해 둔 일(previous)을 이번에 셈한 일(current)에 더한다. 게임이 켜져 있으면 끝난 공사는 마을에서 바로 빠져서,
 * 다음에 셈할 때는 보이지 않는다. 그래서 지난번에 있던 일 가운데 이번에 같은 것이 없는 것은 그대로 들고 간다.
 * 같은 것인지는 무엇에 대한 일인지와 때가 2분 안으로 가까운지로 본다(저장할 때마다 남은 초가 조금씩 흔들린다).
 */
export function carryAlerts(previous: readonly Alert[], current: readonly Alert[]): Alert[] {
  const kept = previous.filter(
    (old) =>
      !current.some((alert) => subjectOf(alert.key) === subjectOf(old.key) && Math.abs(alert.at - old.at) < 120_000),
  );
  return [...current, ...kept];
}
