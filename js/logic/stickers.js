// 칭찬스티커·소원 규칙 (tests/stickers.test.js 에서 검사)
// 스티커판은 3개로 따로 모은다:
//  - todo  ⭐ 할 일 다 함 (기본판, 하루 1개)
//  - bonus 🏅 보너스 게임 (하루 1개)
//  - gift  💖 엄마아빠 선물 (부모 설정에서 준다)
// 판마다 5개를 다 모으면 소원권 1장 → 이준이가 직접 소원을 적는다 → 엄마아빠가 들어주면 «들어줬어요» 표시

import { UNDO_MS } from './day.js';

export const PER_WISH = 5;
export const BOARDS = [
  { id: 'todo', icon: '⭐', name: '할 일 판', desc: '할 일을 다 하면 하나씩' },
  { id: 'bonus', icon: '🏅', name: '보너스 판', desc: '보너스 게임을 이기면 하루 하나' },
  { id: 'gift', icon: '💖', name: '엄마아빠 선물 판', desc: '엄마아빠가 칭찬할 때 주는 스티커' },
];
export const boardOf = (id) => BOARDS.find((b) => b.id === id) || BOARDS[0];

/** 스티커 종류 → 판 (옛 데이터의 'manual' 은 선물 판) */
export const stickerBoard = (st) => (st.kind === 'manual' || st.kind === 'gift' ? 'gift' : st.kind === 'bonus' ? 'bonus' : 'todo');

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
 * 체크를 취소해서 «다 함»이 풀리면 그날 받은 할 일 스티커도 되돌린다 (다시 다 하면 다시 받는다).
 * anytime:false 면 UNDO_MS 안에만 (옛 동작).
 */
export function revokeTodo(state, key, now, { anytime = false } = {}) {
  const d = state.days[key];
  if (!d?.todo || (!anytime && now - d.todo >= UNDO_MS)) return false;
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

/** 자동으로 받은(선물 제외) 오늘 스티커 수 — 최대 2 */
export function autoStickersOn(state, key) {
  return state.stickers.filter((s) => s.date === key && stickerBoard(s) !== 'gift').length;
}

export const stickersOf = (state, board) => state.stickers.filter((s) => stickerBoard(s) === board);
export const wishesOf = (state, board) => state.wishes.filter((w) => (w.board || 'todo') === board);

/** 판 하나의 진행: 모은 개수, 소원권(생긴/쓴/남은), 다음 소원까지 5개 중 n개 */
export function wishProgress(state, board = 'todo') {
  const total = stickersOf(state, board).length;
  const earned = Math.floor(total / PER_WISH);
  const used = wishesOf(state, board).length;
  return {
    total,
    earned,
    used,
    available: Math.max(0, earned - used),
    inNext: total % PER_WISH,
  };
}

/** 모든 판의 남은 소원권 합 */
export const wishesAvailable = (state) => BOARDS.reduce((n, b) => n + wishProgress(state, b.id).available, 0);

/** 부모: 판에 스티커를 더하거나 뺀다 (기본은 선물 판) */
export function adjustManual(state, delta, key, now, board = 'gift') {
  if (delta > 0) {
    const kind = board === 'gift' ? 'gift' : board;
    for (let i = 0; i < delta; i++) state.stickers.push({ date: key, kind, at: now, manual: true });
    return;
  }
  for (let i = 0; i < -delta; i++) {
    const idx = state.stickers.findLastIndex((s) => stickerBoard(s) === board);
    if (idx < 0) break;
    state.stickers.splice(idx, 1);
  }
}

/**
 * 부모: 스티커판을 처음부터 (3판 모두). 소원도 함께 지운다 —
 * 소원은 소원권(스티커 5개)을 쓴 기록이라, 남겨 두면 새로 모은 소원권이 옛 소원에 먹힌다.
 * 달력 기록(state.days)과 코인은 그대로 둔다.
 */
export function resetStickers(state) {
  const n = { stickers: state.stickers.length, wishes: state.wishes.length };
  state.stickers = [];
  state.wishes = [];
  return n;
}

/** 이준이가 소원을 적는다 (그 판에 소원권이 있어야). @returns 소원 또는 null */
export function makeWish(state, board, text, date, now) {
  if (wishProgress(state, board).available <= 0) return null;
  const w = { id: `w${now}${Math.floor(Math.random() * 1000)}`, board, text: text.trim() || '소원', date, done: null };
  state.wishes.push(w);
  return w;
}

/** 엄마아빠가 소원을 들어줬다 (다시 누르면 취소) */
export function grantWish(state, id, date) {
  const w = state.wishes.find((x) => x.id === id);
  if (!w) return false;
  w.done = w.done ? null : date;
  return true;
}

/** 옛 데이터: 판 정보가 없는 소원을 소원권이 남은 판에 차례로 나눠 준다 (할 일 → 보너스 → 선물) */
export function normalizeWishes(state) {
  const old = state.wishes.filter((w) => !w.board);
  if (!old.length) return state;
  for (const w of old) w.board = '_';
  for (const w of old) {
    const b = BOARDS.find((x) => wishProgress(state, x.id).available > 0);
    w.board = b ? b.id : 'todo';
    if (w.done === undefined) w.done = w.date; // 옛 기록은 '소원 사용' = 이미 들어준 것
  }
  return state;
}
