// 🎄 크리스마스 시즌 (12월 1일 ~ 26일) — 눈 내리기, 크리스마스까지 며칠, 산타 선물 녹음

/** 시즌이면 true (12/1 ~ 12/26) */
export const isXmasSeason = (d = new Date()) => d.getMonth() === 11 && d.getDate() <= 26;

/** 홈 화면 한 줄 글자 */
export function xmasText(d = new Date()) {
  const n = 25 - d.getDate();
  if (n > 1) return `🎄 크리스마스 <b>${n}일</b> 전`;
  if (n === 1) return '🎄 오늘은 <b>크리스마스 이브!</b>';
  if (n === 0) return '🎄 <b>메리 크리스마스!</b>';
  return '🎄 즐거운 크리스마스 보냈어?';
}
