/**
 * 안개섬 등대마을의 저장. 마을은 하나뿐이고, 화면을 닫았다가 다시 열면 그대로 이어진다.
 * 기기에 읽고 쓰는 일과, 같은 기기의 다른 곳과 마을을 나눠 맡는 일은 core/live-store.ts가 한다.
 */
import { registerSavePart } from '../../core/bundle';
import { LiveStore } from '../../core/live-store';
import { FOG_GAME_ID } from './data';
import { normalizeVillage, type Village } from './rules';

export const villageStore = new LiveStore<Village>({
  database: 'pocket-arcade-fog-harbor',
  name: 'pocket-arcade:fog-harbor',
  normalize: normalizeVillage,
});

// 백업 파일과 기기 옮기기에 마을도 같이 실려 가게 한다.
registerSavePart(FOG_GAME_ID, {
  async read() {
    // 다른 곳(다른 탭)에서 더 늦게 저장한 마을이 있으면 그것을 내보낸다.
    await villageStore.refresh();
    return villageStore.data;
  },
  async write(raw) {
    await villageStore.load();
    // 이 게임이 생기기 전에 내보낸 묶음에는 마을이 아예 없다. 그때는 지금 마을을 그대로 둔다.
    if (raw === undefined) return;
    // null(기록 초기화)이나 맞지 않는 값이면 마을을 처음 상태로 돌린다. 다음에 열 때 새로 세운다.
    villageStore.set(normalizeVillage(raw));
  },
});
