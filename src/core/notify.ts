/**
 * 원하는 사람만 켜는 알림. 설정에서 켜면, 앱이 열린 채 뒤로 가 있는 동안 등대마을의 공사 끝, 연구 끝,
 * 짙은 안개 밤을 기기의 알림으로 알려 준다. 서버를 쓰지 않으므로 앱을 완전히 닫거나 기기가 앱을 재우면 오지 않는다.
 * 켜고 끈 것은 이 기기에만 남는다(알림 허락도 기기마다 따로라서 기기 옮기기에 실어 보내지 않는다).
 */
import { villageStore } from '../games/fog-harbor/store';
import { carryAlerts, dueAlerts, harborAlerts, type Alert } from './alerts';

const PREF_KEY = 'pocket-arcade:notify';
/** 얼마마다 볼지(ms). 뒤로 간 탭의 타이머는 브라우저가 1분에 한 번쯤으로 늦추므로 그보다 자주 볼 까닭은 없다. */
const TICK_MS = 30_000;

export type NotifyState = 'on' | 'off' | 'denied' | 'unsupported';

/** 이 기기와 브라우저가 알림을 띄울 수 있는지. 아이폰은 홈 화면에 설치한 앱에서만 된다. */
export function notifySupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
}

function prefOn(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === '1';
  } catch {
    return false;
  }
}

function setPref(on: boolean): void {
  try {
    if (on) localStorage.setItem(PREF_KEY, '1');
    else localStorage.removeItem(PREF_KEY);
  } catch {
    // 저장소를 못 쓰는 곳이면 이번에 켠 동안만 켜져 있다.
  }
}

/** 지금 알림이 어떤 상태인지. 켜 두었어도 브라우저 설정에서 허락을 거두면 'denied'다. */
export function notifyState(): NotifyState {
  if (!notifySupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return prefOn() && Notification.permission === 'granted' ? 'on' : 'off';
}

/** 켜거나 끈다. 켤 때 아직 허락을 묻지 않았으면 브라우저가 묻는다. 바뀐 뒤의 상태를 돌려준다. */
export async function setNotify(on: boolean): Promise<NotifyState> {
  if (!notifySupported()) return 'unsupported';
  if (!on) {
    setPref(false);
    return notifyState();
  }
  let permission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }
  setPref(permission === 'granted');
  return notifyState();
}

let started = false;

/** 앱이 뜰 때 한 번 부른다. 켜 두지 않았으면 볼 때마다 아무것도 하지 않는다. */
export function initNotifier(): void {
  if (started || !notifySupported()) return;
  started = true;
  const sent = new Set<string>();
  let since = Date.now();
  /** 지난번에 셈한 일 가운데 아직 오지 않은 것. 게임이 켜져 있어 끝난 공사가 마을에서 빠져도 알릴 수 있게 들고 있는다. */
  let upcoming: Alert[] = [];
  let busy = false;
  const tick = async (): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const now = Date.now();
      if (notifyState() !== 'on') {
        since = now;
        upcoming = [];
        return;
      }
      // 같은 기기의 다른 곳(게임 화면)에서 더 늦게 저장한 마을을 읽어 온다.
      await villageStore.refresh();
      const alerts = carryAlerts(upcoming, harborAlerts(villageStore.data, now));
      const due = dueAlerts(alerts, since, now, sent);
      upcoming = alerts.filter((alert) => alert.at > now);
      since = now;
      for (const alert of due) sent.add(alert.key);
      // 앱을 보고 있는 동안에는 게임이 화면에서 알려 주므로 띄우지 않는다.
      if (due.length === 0 || document.visibilityState !== 'hidden') return;
      // 서비스 워커가 막 설치되는 중이면 켜질 때까지 잠깐 기다린다. 끝내 없으면(개발 서버 같은 곳) 띄우지 않는다.
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
      ]);
      if (!registration) return;
      for (const alert of due) {
        await registration.showNotification(alert.title, {
          body: alert.body,
          tag: alert.key,
          icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
          lang: 'ko',
        });
      }
    } catch {
      // 알림을 못 띄웠어도 게임에는 지장이 없다.
    } finally {
      busy = false;
    }
  };
  window.setInterval(() => void tick(), TICK_MS);
  // 뒤로 보내는 순간에도 한 번 봐서, 그사이의 일이 다음 번까지 밀리지 않게 한다.
  document.addEventListener('visibilitychange', () => void tick());
}
