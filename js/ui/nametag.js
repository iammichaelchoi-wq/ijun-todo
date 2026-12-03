// 🏷 홈 화면 명찰 — 누르면 색깔·모양 10가지 중에 아이가 골라요 (css .nt-*)

import { esc } from './dom.js';

export const NAMETAGS = [
  { id: 'school', name: '학교 명찰', emoji: '' },
  { id: 'pill', name: '노랑 알약', emoji: '🌟' },
  { id: 'ribbon', name: '하늘 리본', emoji: '🎀' },
  { id: 'hex', name: '초록 방패', emoji: '🛡' },
  { id: 'cloud', name: '분홍 구름', emoji: '☁️' },
  { id: 'gold', name: '용사 금메달', emoji: '🏅' },
  { id: 'night', name: '밤하늘', emoji: '✨' },
  { id: 'melon', name: '수박', emoji: '🍉' },
  { id: 'ticket', name: '주황 티켓', emoji: '🎟' },
  { id: 'tag', name: '모험 이름표', emoji: '🗺' },
  { id: 'xmas', name: '크리스마스', emoji: '🎄', locked: true }, // 크리스마스 아침 선물로 생김
];

export const nameTagOf = (id) => NAMETAGS.find((t) => t.id === id) || NAMETAGS[0];

/** 명찰 안쪽 (버튼·미리보기 공통) */
export function nameTagInner(id, name) {
  const t = nameTagOf(id);
  const head = t.id === 'school' ? '<i class="nt-head">이름</i>' : '';
  return `${head}<span class="nt-name">${t.emoji ? `<i class="nt-emoji">${t.emoji}</i>` : ''}${esc(name)}</span>`;
}
