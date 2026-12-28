/**
 * 화질 고르기: 프레임이 계속 밀리면 화질을 내린다. 화면과 떨어진 셈이라 테스트에서 그대로 돌려 본다.
 */

/** 화질 단계: 그리는 캔버스를 화면의 몇 배로 할지. */
export const QUALITY = [1, 0.75, 0.55] as const;

/** 한 프레임이 평균 이보다(ms) 오래 걸리면 느린 것으로 본다. */
const SLOW_FRAME = 23;
const SAMPLE_FRAMES = 50;
/** 이보다(ms) 느리면 한 칸씩 견줄 것 없이 바로 가장 가벼운 화질로 간다. 50장을 기다리면 몇 초씩 걸리기 때문이다. */
const CRAWL_FRAME = 60;
const CRAWL_SAMPLES = 5;
const CRAWL_WAIT = 1200;
/** 화면이 가려졌다 돌아온 것으로 보는 사이(ms). */
export const AWAY = 1000;

export class QualityWatch {
  level = 0;
  private samples: number[] = [];
  /** 화질을 내리기 바로 앞의 프레임 시간. 내려도 나아지지 않으면 되돌리고 더 내리지 않는다. */
  private before: number | null = null;
  private locked = false;

  /** 그리는 양이 다른 화면으로 넘어갈 때 부른다. 내린 효과는 같은 화면 안에서만 견준다. */
  restart(): void {
    this.samples = [];
    this.before = null;
  }

  /** 지난 프레임부터 실제로 흐른 시간(ms)을 적는다. 화질이 바뀌었으면 true다. */
  frame(ms: number): boolean {
    if (this.locked || ms > AWAY) return false;
    this.samples.push(ms);
    const count = this.samples.length;
    const total = this.samples.reduce((sum, value) => sum + value, 0);
    if (count < SAMPLE_FRAMES && (count < CRAWL_SAMPLES || total < CRAWL_WAIT)) return false;
    // 처음 그릴 때 한두 번 멈칫하는 것에 속지 않게 가운데 값으로 본다.
    const crawling = [...this.samples].sort((a, b) => a - b)[count >> 1] > CRAWL_FRAME;
    if (!crawling && count < SAMPLE_FRAMES) return false;
    const usual = this.samples.filter((value) => value <= 250);
    this.samples = [];
    const last = QUALITY.length - 1;
    if (crawling) {
      this.before = null;
      if (this.level === last) return false;
      this.level = last;
      return true;
    }
    const average = usual.reduce((sum, value) => sum + value, 0) / usual.length;
    if (this.before !== null && average > this.before * 0.93) {
      // 화소 수 때문이 아니라 절전 모드로 프레임이 묶인 것 같은 때다.
      this.level -= 1;
      this.locked = true;
      return true;
    }
    this.before = null;
    if (average <= SLOW_FRAME || this.level === last) return false;
    this.before = average;
    this.level += 1;
    return true;
  }
}
