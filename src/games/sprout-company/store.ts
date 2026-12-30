/**
 * 새싹 컴퍼니의 저장. 회사는 하나뿐이고, 화면을 닫았다가 다시 열면 그대로 이어진다.
 * 기기에 읽고 쓰는 일과, 같은 기기의 다른 곳과 회사를 나눠 맡는 일은 core/live-store.ts가 한다.
 */
import { registerSavePart } from '../../core/bundle';
import { LiveStore } from '../../core/live-store';
import { COMPANY_GAME_ID } from './data';
import { normalizeCompany, type CompanyState } from './rules';

export class CompanyStore extends LiveStore<CompanyState> {
  constructor() {
    super({ database: 'pocket-arcade-company', name: 'pocket-arcade:company', normalize: normalizeCompany });
  }
}

export const companyStore = new CompanyStore();

// 백업 파일과 기기 옮기기에 회사도 같이 실려 가게 한다.
registerSavePart(COMPANY_GAME_ID, {
  async read() {
    // 다른 곳(다른 탭)에서 더 늦게 저장한 회사가 있으면 그것을 내보낸다.
    await companyStore.refresh();
    return companyStore.data;
  },
  async write(raw) {
    await companyStore.load();
    // 이 게임이 생기기 전에 내보낸 묶음에는 회사가 아예 없다. 그때는 지금 회사를 그대로 둔다.
    if (raw === undefined) return;
    // null(기록 초기화)이나 맞지 않는 값이면 회사를 처음 상태로 돌린다. 다음에 열 때 새로 세운다.
    companyStore.set(normalizeCompany(raw));
  },
});
