// 🔥 연속 기록 · ⚔ 이번 주 보스 (tests/quest.test.js 에서 검사)
// 둘 다 이미 있는 기록(state.days = 할 일 다 한 날, state.checks = 체크)에서 계산한다.
// 따로 저장하는 것은 «보상을 이미 줬는지»뿐: streakPaid · bossWins.

import { addDays, weekday, tasksFor, checksFor } from './day.js';

// ───── 🔥 연속 기록 ─────
// 할 일을 다 한 날이 이어지면 1씩 오른다. 할 일이 없는 날은 건너뛴다(끊기지 않음).
// 🛡 방패: 처음 1개, 7일마다 1개 더 (최대 2개). 하루 빠뜨리면 방패가 대신 막아 준다.
export const MAX_SHIELDS = 2;
export const STREAK_COINS = { 3: 10, 7: 30, 14: 50, 21: 70, 30: 100 };
const LOOKBACK = 400;

/** n일째에 받는 코인 (30일 뒤로는 30일마다 100) */
export const streakCoinsFor = (n) => STREAK_COINS[n] || (n > 30 && n % 30 === 0 ? 100 : 0);

/** 다음으로 코인을 받는 날 수 */
export function nextMilestone(n) {
  for (let m = n + 1; m < n + 31; m++) if (streakCoinsFor(m)) return m;
  return n + 30;
}

/**
 * @returns {count, best, shields, todayDone, saved:[방패로 막은 날]}
 *  count: 지금 이어지는 날 수 (오늘을 아직 안 했으면 어제까지)
 */
export function streakInfo(state, today) {
  const doneDays = Object.keys(state.days || {}).filter((d) => state.days[d]?.todo && d <= today).sort();
  const info = { count: 0, best: 0, shields: 0, todayDone: Boolean(state.days?.[today]?.todo), saved: [] };
  if (!doneDays.length) return info;
  let d = doneDays[0] < addDays(today, -LOOKBACK) ? addDays(today, -LOOKBACK) : doneDays[0];
  let started = false;
  for (; d <= today; d = addDays(d, 1)) {
    const done = Boolean(state.days[d]?.todo);
    if (done) {
      if (!started) {
        started = true;
        info.shields = 1;
      }
      info.count++;
      info.best = Math.max(info.best, info.count);
      if (info.count % 7 === 0) info.shields = Math.min(MAX_SHIELDS, info.shields + 1);
      continue;
    }
    if (!started || d === today) continue; // 오늘은 아직 하는 중
    if (tasksFor(state, d).length === 0) continue; // 할 일이 없던 날
    if (info.shields > 0) {
      info.shields--;
      info.saved.push(d);
    } else info.count = 0;
  }
  return info;
}

/** 오늘 다 했을 때: 연속 날 수 코인 (하루 한 번). @returns {count, coins} */
export function payStreak(state, today) {
  const { count } = streakInfo(state, today);
  state.streakPaid = state.streakPaid || {};
  if (state.streakPaid[today] !== undefined) return { count, coins: 0 };
  const coins = streakCoinsFor(count);
  state.streakPaid[today] = coins;
  state.coins = (state.coins || 0) + coins;
  return { count, coins };
}

/** 오늘 «다 함»이 취소되면 연속 코인도 되돌린다 */
export function revokeStreak(state, today) {
  const c = state.streakPaid?.[today];
  if (c === undefined) return 0;
  delete state.streakPaid[today];
  state.coins = Math.max(0, (state.coins || 0) - c);
  return c;
}

// ───── ⚔ 이번 주 보스 (월~일) ─────
// 체력 = 이번 주 할 일 개수 × 0.85. 할 일 1개 = 공격 1, 하루를 다 하면 필살 +2.
// 일요일까지 쓰러뜨리면 코인 + 👑 왕관. 못 쓰러뜨리면 다음 주 새 보스.
// 처음 시작한 주(state.questStart 가 주 중간)는 시작한 날부터만 센다 — 지난 요일 몫까지 체력에 넣으면 못 이긴다.
export const BOSS_RATE = 0.85;
export const ALL_DONE_BONUS = 2;
export const BOSS_COINS = 50;
export const BOSSES = [
  { name: '숲의 거인 트롤', emoji: '🧌' },
  { name: '불꽃 드래곤', emoji: '🐉' },
  { name: '얼음 마왕', emoji: '🥶' },
  { name: '번개 그리폰', emoji: '🦅' },
  { name: '해골 기사', emoji: '💀' },
  { name: '바다 괴물 크라켄', emoji: '🦑' },
  { name: '어둠의 박쥐왕', emoji: '🦇' },
  { name: '독침 전갈왕', emoji: '🦂' },
];

/** 그 주 월요일 */
export function weekStart(key) {
  return addDays(key, -((weekday(key) + 6) % 7));
}

/** 이번 주 보스 상태 */
export function bossOf(state, today) {
  const start = weekStart(today);
  const from = state.questStart && state.questStart > start ? state.questStart : start;
  let total = 0;
  let dmg = 0;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    if (d < from) {
      days.push({ date: d, hit: 0, bonus: 0, total: 0, before: true });
      continue;
    }
    const tasks = tasksFor(state, d);
    total += tasks.length;
    let hit = 0;
    let bonus = 0;
    if (d <= today) {
      const c = checksFor(state, d);
      hit = tasks.filter((t) => c[t.id]).length;
      if (state.days?.[d]?.todo) bonus = ALL_DONE_BONUS;
    }
    dmg += hit + bonus;
    days.push({ date: d, hit, bonus, total: tasks.length });
  }
  const hp = Math.max(5, Math.round(total * BOSS_RATE));
  const weekNo = Math.floor(Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8)) / (7 * 86400000));
  const look = BOSSES[((weekNo % BOSSES.length) + BOSSES.length) % BOSSES.length];
  const left = Math.max(0, hp - dmg);
  // 오늘 남은 할 일을 다 하면 얼마나 깎이는지 (안내용)
  const tt = tasksFor(state, today);
  const tc = checksFor(state, today);
  const todayLeft = tt.filter((t) => !tc[t.id]).length;
  const todayGain = todayLeft + (todayLeft > 0 && tt.length > 0 && !state.days?.[today]?.todo ? ALL_DONE_BONUS : 0);
  return { week: start, ...look, hp, dmg: Math.min(dmg, hp), left, defeated: left === 0, won: Boolean(state.bossWins?.[start]), days, daysLeft: 7 - ((weekday(today) + 6) % 7), todayLeft, todayGain, firstWeek: from > start };
}

/** 쓰러뜨렸으면 보상 (주에 한 번). @returns 보상 줬으면 true */
export function payBoss(state, today, now) {
  const b = bossOf(state, today);
  if (!b.defeated || b.won) return false;
  state.bossWins = state.bossWins || {};
  state.bossWins[b.week] = now;
  state.coins = (state.coins || 0) + BOSS_COINS;
  state.items.push({ id: `boss-${b.week}`, kind: 'crown', date: today });
  return true;
}

/** 체크를 취소해서 보스가 다시 살아나면 보상도 되돌린다 */
export function revokeBoss(state, today) {
  const b = bossOf(state, today);
  if (b.defeated || !b.won) return false;
  delete state.bossWins[b.week];
  state.coins = Math.max(0, (state.coins || 0) - BOSS_COINS);
  const i = state.items.findIndex((it) => it.id === `boss-${b.week}`);
  if (i >= 0) state.items.splice(i, 1);
  return true;
}
