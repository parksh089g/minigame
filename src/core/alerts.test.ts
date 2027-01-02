import { describe, expect, it } from 'vitest';
import { BUILDING, BUILDINGS, NIGHT, RESEARCH, RESOURCES } from '../games/fog-harbor/data';
import { joinFirst } from '../games/fog-harbor/heroes';
import { settleNights } from '../games/fog-harbor/night';
import { createVillage, housing, type Village } from '../games/fog-harbor/rules';
import { rankDayOf, rankDayStart } from '../online/protocol';
import { carryAlerts, dueAlerts, harborAlerts } from './alerts';

const HOUR = 3_600_000;
/** 2027년 1월 4일 월요일 */
const MONDAY = Date.parse('2027-01-04T12:00:00+09:00');
const at = (day: number, hour: number): number => rankDayStart(rankDayOf(MONDAY) + day) + hour * HOUR;

/** 월요일 전에 세운, 모든 건물이 그 레벨이고 짙은 안개 밤을 맞는 마을 */
function grown(level: number, now = MONDAY): Village {
  const village = createVillage(MONDAY - 10 * 24 * HOUR);
  for (const id of BUILDINGS) village.levels[id] = level >= BUILDING[id].unlock ? level : 0;
  for (const resource of RESOURCES) village.stock[resource] = 1e8;
  village.people = housing(level);
  village.savedAt = now;
  joinFirst(village.voyage);
  settleNights(village, MONDAY);
  return village;
}

describe('알림 일정', () => {
  it('마을이 없으면 알릴 것이 없다', () => {
    expect(harborAlerts(null, MONDAY)).toEqual([]);
  });

  it('공사와 연구는 저장한 때에서 남은 시간이 지난 때 끝난다', () => {
    const village = grown(3);
    village.works = [{ id: 'hut', left: 600, total: 900 }];
    village.research.work = { id: 'craft', left: 1200, total: 1200 };
    const alerts = harborAlerts(village, MONDAY);
    expect(alerts.map((alert) => [alert.at - MONDAY, alert.body])).toEqual([
      [600_000, '오두막 공사가 끝났어요'],
      [1_200_000, `${RESEARCH[village.research.work.id].name} 연구를 마쳤어요`],
    ]);
  });

  it('게임이 다시 저장해서 남은 시간이 줄어도 같은 공사는 같은 이름이다', () => {
    const before = grown(3);
    before.works = [{ id: 'hut', left: 600, total: 900 }];
    const after = grown(3, MONDAY + 5_000);
    after.works = [{ id: 'hut', left: 595, total: 900 }];
    expect(harborAlerts(after, MONDAY + 5_000)[0].key).toBe(harborAlerts(before, MONDAY)[0].key);
  });

  it('짙은 안개 밤은 그날 밤 아홉 시에 열리고, 열려 있는 동안 몇 번을 셈해도 같은 일이다', () => {
    const village = grown(NIGHT.from + 1);
    expect(harborAlerts(village, at(0, 22)).some((alert) => alert.key.startsWith('fog-night'))).toBe(false);
    const morning = harborAlerts(village, at(1, 10)).find((alert) => alert.key.startsWith('fog-night'));
    expect(morning?.at).toBe(at(1, NIGHT.hour));
    const night = harborAlerts(village, at(1, 22)).find((alert) => alert.key.startsWith('fog-night'));
    expect(night).toEqual(morning);
  });

  it('밤이 오지 않는 마을에는 알리지 않는다', () => {
    const village = grown(NIGHT.from - 1);
    expect(harborAlerts(village, at(1, 22)).some((alert) => alert.key.startsWith('fog-night'))).toBe(false);
  });

  it('지난번에 본 뒤로 생긴 일 가운데 아직 알리지 않은 것만 띄운다', () => {
    const village = grown(3);
    village.works = [
      { id: 'hut', left: 60, total: 60 },
      { id: 'lumber', left: 600, total: 600 },
    ];
    const alerts = harborAlerts(village, MONDAY);
    expect(dueAlerts(alerts, MONDAY, MONDAY + 30_000, new Set())).toEqual([]);
    const first = dueAlerts(alerts, MONDAY + 30_000, MONDAY + 90_000, new Set());
    expect(first.map((alert) => alert.body)).toEqual(['오두막 공사가 끝났어요']);
    // 이미 띄운 것과, 앱을 열기 전에 이미 끝나 있던 것은 다시 띄우지 않는다.
    expect(dueAlerts(alerts, MONDAY + 30_000, MONDAY + 90_000, new Set([first[0].key]))).toEqual([]);
    expect(dueAlerts(alerts, MONDAY + 700_000, MONDAY + 800_000, new Set())).toEqual([]);
  });
});

describe('지난 일 들고 가기', () => {
  const alert = (key: string, at: number) => ({ key, at, title: '', body: '' });

  it('게임이 끝난 공사를 마을에서 뺐어도 지난번에 셈한 일로 알린다', () => {
    const previous = [alert('fog-work:hut:100', 6_000_000)];
    const carried = carryAlerts(previous, []);
    expect(dueAlerts(carried, 5_990_000, 6_010_000, new Set()).map((item) => item.key)).toEqual(['fog-work:hut:100']);
  });

  it('같은 공사를 다시 셈한 것은 하나로 치고, 다음 레벨 공사는 따로 친다', () => {
    const previous = [alert('fog-work:hut:100', 6_000_000)];
    expect(carryAlerts(previous, [alert('fog-work:hut:101', 6_030_000)])).toHaveLength(1);
    expect(carryAlerts(previous, [alert('fog-work:hut:200', 12_000_000)])).toHaveLength(2);
  });
});
