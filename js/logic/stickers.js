// 칭찬스티커·소원권 규칙 (tests/stickers.test.js 에서 검사)
// - 하루 최대 2개: 할 일 전부 완료 1개 + 보너스 게임 성공 1개
// - 스티커 5개마다 소원권 1장

import { UNDO_MS } from './day.js';

export const PER_WISH = 5;

function dayRec(state, key) {
  if (!state.days[key]) state.days[key] = {};
  return state.days[key];
}

export function todayStatus(state, key) {
  const d = state.days[key] || {};
  return { todo: Boolean(d.todo), bonus: Boolean(d.bonus) };
}

/** 할 일 전부 완료 스티커. 이미 받았으면 false */
export function awardTodo(state, key, now) {
  const d = dayRec(state, key);
  if (d.todo) return false;
  d.todo = now;
  state.stickers.push({ date: key, kind: 'todo', at: now });
  return true;
}

/**
 * 마지막 체크를 실수로 눌렀다가 바로(UNDO_MS 안) 취소하면 방금 준 스티커도 되돌린다.
 * 그 뒤에는 되돌리지 않는다.
 */
export function revokeTodo(state, key, now) {
  const d = state.days[key];
  if (!d?.todo || now - d.todo >= UNDO_MS) return false;
  const idx = state.stickers.findLastIndex((s) => s.date === key && s.kind === 'todo');
  if (idx >= 0) state.stickers.splice(idx, 1);
  delete d.todo;
  return true;
}

/** 보너스 게임 성공 스티커. 하루 1번까지 */
export function awardBonus(state, key, now) {
  const d = dayRec(state, key);
  if (d.bonus) return false;
  d.bonus = now;
  state.stickers.push({ date: key, kind: 'bonus', at: now });
  return true;
}

/** 자동으로 받은(수동 조정 제외) 오늘 스티커 수 — 최대 2 */
export function autoStickersOn(state, key) {
  return state.stickers.filter((s) => s.date === key && s.kind !== 'manual').length;
}

export function wishProgress(state) {
  const total = state.stickers.length;
  const earned = Math.floor(total / PER_WISH);
  const used = state.wishes.length;
  return {
    total,
    earned,
    used,
    available: Math.max(0, earned - used),
    inNext: total % PER_WISH, // 다음 소원권까지 모은 개수 (5개 중 n개)
  };
}

/** 부모의 수동 조정: delta 만큼 더하거나 뺀다 */
export function adjustManual(state, delta, key, now) {
  if (delta > 0) {
    for (let i = 0; i < delta; i++) state.stickers.push({ date: key, kind: 'manual', at: now });
  } else {
    state.stickers.splice(Math.max(0, state.stickers.length + delta));
  }
}

export function useWish(state, text, date, now) {
  state.wishes.push({ id: `w${now}`, text: text.trim() || '소원', date });
}
