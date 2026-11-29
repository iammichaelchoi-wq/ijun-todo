// 코인 · 상점 · 장비
// 코인은 게임에서 맞힌 개수·승리, 할 일 다 하기로 모은다.
// 게임에서 모으는 코인은 하루 한도가 있다 (게임만 계속하지 않게). 할 일 코인은 한도와 따로.
// 무기: 공격력(power)·치명타(crit)가 다르다 (logic/battle.js). 좋은 무기/자동차는 이길 때 코인도 조금 더.

export const WEAPONS = [
  { id: 'bow0', name: '나무 활', icon: '🏹', shot: '➶', color: '#8a5a2b', power: 1, crit: 0, fx: 'wood', price: 0, bonus: 0 },
  { id: 'bow1', name: '사냥꾼의 활', icon: '🏹', shot: '➶', color: '#2e7d32', power: 2, crit: 0.1, fx: 'leaf', price: 50, bonus: 1 },
  { id: 'sword1', name: '기사의 칼', icon: '🗡️', shot: '🗡️', color: '#607d8b', power: 2, crit: 0.15, fx: 'steel', price: 90, bonus: 1 },
  { id: 'bow2', name: '불꽃 활', icon: '🔥', shot: '🔥', color: '#e65100', power: 3, crit: 0.15, fx: 'fire', price: 150, bonus: 2 },
  { id: 'bow3', name: '얼음 활', icon: '❄️', shot: '❄️', color: '#0288d1', power: 3, crit: 0.25, fx: 'ice', price: 230, bonus: 3 },
  { id: 'sword2', name: '용사의 대검', icon: '⚔️', shot: '⚔️', color: '#455a64', power: 4, crit: 0.15, fx: 'steel', price: 300, bonus: 3 },
  { id: 'bow4', name: '번개 활', icon: '⚡', shot: '⚡', color: '#f9a825', power: 4, crit: 0.25, fx: 'bolt', price: 380, bonus: 4 },
  { id: 'bow5', name: '별빛 활', icon: '🌟', shot: '🌟', color: '#c9a227', power: 5, crit: 0.3, fx: 'star', price: 550, bonus: 5, legend: true },
];

export const CARS = [
  { id: 'car0', name: '빨강 꼬마차', body: '#e53935', stripe: '#ffd23f', price: 0, bonus: 0, style: 'basic' },
  { id: 'car1', name: '파랑 스포츠카', body: '#1e88e5', stripe: '#ffffff', price: 80, bonus: 1, style: 'sport' },
  { id: 'car2', name: '초록 지프', body: '#43a047', stripe: '#2e3b2f', price: 160, bonus: 2, style: 'jeep' },
  { id: 'car3', name: '경찰차', body: '#fafafa', stripe: '#263238', price: 240, bonus: 3, style: 'police' },
  { id: 'car4', name: '불꽃 레이서', body: '#ff6d00', stripe: '#212121', price: 360, bonus: 4, style: 'racer' },
  { id: 'car5', name: '황금 슈퍼카', body: '#d4a017', stripe: '#3e2723', price: 600, bonus: 5, style: 'racer', legend: true },
];

export const DEFAULT_SHOP = {
  perCorrect: 1, // 게임/영어 놀이에서 맞힐 때마다
  perWin: 10, // 게임에서 이기면
  perTodo: 20, // 할 일 다 하면 (하루 1번)
  dailyGameCap: 60, // 게임·영어 놀이로 모으는 하루 최대 코인
};

export const findItem = (id) => WEAPONS.find((w) => w.id === id) || CARS.find((c) => c.id === id) || null;
export const slotOf = (id) => (WEAPONS.some((w) => w.id === id) ? 'weapon' : CARS.some((c) => c.id === id) ? 'car' : null);

export const equipped = (s, slot) => findItem(s.equip?.[slot]) || (slot === 'weapon' ? WEAPONS[0] : CARS[0]);

const rules = (s) => ({ ...DEFAULT_SHOP, ...(s.shop || {}) });

/** 오늘 게임으로 모은 코인 */
export const gameCoinsOn = (s, day) => s.coinDays?.[day] || 0;

/**
 * 게임·영어 놀이 코인. 하루 한도를 넘으면 넘는 만큼은 버린다.
 * @returns 실제로 받은 코인
 */
export function earnGameCoins(s, day, amount) {
  const cap = rules(s).dailyGameCap;
  const got = Math.max(0, Math.min(amount, cap - gameCoinsOn(s, day)));
  if (got > 0) {
    s.coinDays = s.coinDays || {};
    s.coinDays[day] = gameCoinsOn(s, day) + got;
    s.coins = (s.coins || 0) + got;
  }
  return got;
}

/** 게임 한 판의 코인 계산 (한도 적용 전) */
export function gameReward(s, { correct, win, theme }) {
  const r = rules(s);
  const gear = equipped(s, theme === 'race' ? 'car' : 'weapon');
  return correct * r.perCorrect + (win ? r.perWin + gear.bonus : 0);
}

/** 할 일 다 하기 코인 (한도와 따로, 하루 1번 — 스티커와 같이 준다) */
export function earnTodoCoins(s) {
  const n = rules(s).perTodo;
  s.coins = (s.coins || 0) + n;
  return n;
}

/** 5초 안에 취소하면 할 일 코인도 되돌린다 */
export function revokeTodoCoins(s) {
  s.coins = Math.max(0, (s.coins || 0) - rules(s).perTodo);
}

export const owns = (s, id) => findItem(id)?.price === 0 || (s.owned || []).includes(id);

/** @returns 'ok' | 'owned' | 'poor' | 'unknown' */
export function buy(s, id) {
  const it = findItem(id);
  if (!it) return 'unknown';
  if (owns(s, id)) return 'owned';
  if ((s.coins || 0) < it.price) return 'poor';
  s.coins -= it.price;
  s.owned = [...(s.owned || []), id];
  s.equip = { ...(s.equip || {}), [slotOf(id)]: id };
  return 'ok';
}

export function equip(s, id) {
  if (!owns(s, id)) return false;
  s.equip = { ...(s.equip || {}), [slotOf(id)]: id };
  return true;
}

/** 부모가 코인을 더하거나 뺀다 */
export function adjustCoins(s, delta) {
  s.coins = Math.max(0, (s.coins || 0) + delta);
  return s.coins;
}
