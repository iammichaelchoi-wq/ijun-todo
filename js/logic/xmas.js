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

export const XMAS_COINS = 100;
/** 크리스마스 아침 깜짝 선물을 보여 줄 때인지 (25·26일, 올해 아직 안 받음) */
export const xmasMorningDue = (s, d = new Date()) =>
  s.xmasOn !== false && d.getMonth() === 11 && (d.getDate() === 25 || d.getDate() === 26) && !s.xmasGot?.[d.getFullYear()];
/** 선물 받기: 코인 + 크리스마스 명찰. 이미 받았으면 false */
export function takeXmasGift(s, d = new Date()) {
  if (!xmasMorningDue(s, d)) return false;
  s.xmasGot = { ...(s.xmasGot || {}), [d.getFullYear()]: d.getTime() };
  s.coins = (s.coins || 0) + XMAS_COINS;
  return true;
}
/** 크리스마스 명찰을 고를 수 있는지 (한 번이라도 선물을 받았으면) */
export const hasXmasTag = (s) => Object.keys(s.xmasGot || {}).length > 0;
