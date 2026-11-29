// 날짜·할 일 규칙 (화면과 분리 — tests/day.test.js 에서 검사)

export const UNDO_MS = 5000; // 아이가 체크를 취소할 수 있는 시간

/** 기기 현지 시간 기준 'YYYY-MM-DD' */
export function dateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** 0=일 … 6=토 */
export function weekday(key) {
  return parseKey(key).getDay();
}

/** 요일이 맞는 루틴 (그날 뺀 것 포함) */
export function routinesOn(state, key) {
  const wd = weekday(key);
  return state.routines.filter((t) => !t.days || t.days.length === 0 || t.days.includes(wd));
}

export const isSkipped = (state, key, id) => Boolean(state.skips?.[key]?.includes(id));

/** 루틴을 그날만 빼거나 다시 넣는다 */
export function toggleSkip(state, key, id) {
  state.skips = state.skips || {};
  const list = state.skips[key] || [];
  state.skips[key] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  if (state.skips[key].length === 0) delete state.skips[key];
  return isSkipped(state, key, id);
}

/** 그날만 할 일을 다음 날로 복사 (같은 이름은 건너뜀). @returns 복사한 개수 */
export function copyOnceTo(state, from, to, makeId) {
  const have = new Set(state.todayTasks.filter((t) => t.date === to).map((t) => t.title));
  let n = 0;
  for (const t of state.todayTasks.filter((x) => x.date === from)) {
    if (have.has(t.title)) continue;
    state.todayTasks.push({ ...t, id: makeId(), date: to });
    n++;
  }
  return n;
}

/** 그날 보여줄 할 일: 요일이 맞는 루틴(그날 뺀 것 제외) + 그날만 할 일 */
export function tasksFor(state, key) {
  const routines = routinesOn(state, key)
    .filter((t) => !isSkipped(state, key, t.id))
    .map((t) => ({ ...t, kind: 'routine' }));
  const once = state.todayTasks
    .filter((t) => t.date === key)
    .map((t) => ({ ...t, kind: 'once' }));
  return [...routines, ...once];
}

/** 체크는 날짜별로 저장되므로 날짜가 바뀌면 자동으로 빈 상태(=리셋)가 된다 */
export function checksFor(state, key) {
  return state.checks[key] || {};
}

export function isChecked(state, key, id) {
  return Boolean(checksFor(state, key)[id]);
}

export function isAllDone(state, key) {
  const tasks = tasksFor(state, key);
  if (tasks.length === 0) return false;
  const c = checksFor(state, key);
  return tasks.every((t) => c[t.id]);
}

export function progress(state, key) {
  const tasks = tasksFor(state, key);
  const c = checksFor(state, key);
  return { done: tasks.filter((t) => c[t.id]).length, total: tasks.length };
}

export function check(state, key, id, now) {
  if (!state.checks[key]) state.checks[key] = {};
  if (state.checks[key][id]) return false;
  state.checks[key][id] = now;
  return true;
}

export function canUndo(checkedAt, now) {
  return now - checkedAt < UNDO_MS;
}

/** 아이는 UNDO_MS 안에만 취소 가능. 부모(parent:true)는 언제든 */
export function uncheck(state, key, id, now, { parent = false } = {}) {
  const at = state.checks[key]?.[id];
  if (!at) return false;
  if (!parent && !canUndo(at, now)) return false;
  delete state.checks[key][id];
  return true;
}

/** 오래된 체크·지난 '오늘만 할 일' 정리 (달력 기록 state.days 는 남긴다) */
export function pruneOld(state, today, keepDays = 60) {
  const limit = addDays(today, -keepDays);
  for (const k of Object.keys(state.checks)) {
    if (k < limit) delete state.checks[k];
  }
  for (const k of Object.keys(state.skips || {})) {
    if (k < limit) delete state.skips[k];
  }
  state.todayTasks = state.todayTasks.filter((t) => t.date >= limit);
}

// ───── 요일별 할 일 (루틴의 days 로 저장) ─────
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const daysOf = (t) => (!t.days || t.days.length === 0 ? ALL_DAYS : t.days);

/** 그 요일에 나오는 루틴 */
export function routinesOnWeekday(state, wd) {
  return state.routines.filter((t) => daysOf(t).includes(wd));
}

/** 루틴을 그 요일에서만 뺀다. 남은 요일이 없으면 루틴을 지운다. @returns 'removed' | 'deleted' | false */
export function removeWeekday(state, id, wd) {
  const t = state.routines.find((x) => x.id === id);
  if (!t || !daysOf(t).includes(wd)) return false;
  t.days = daysOf(t).filter((d) => d !== wd);
  if (t.days.length === 0) {
    state.routines = state.routines.filter((x) => x.id !== id);
    return 'deleted';
  }
  return 'removed';
}

/** from 요일 목록을 to 요일에도 똑같이 (to 요일에만 있던 것은 그대로 둔다). @returns 새로 들어간 개수 */
export function copyWeekday(state, from, to) {
  let n = 0;
  for (const t of routinesOnWeekday(state, from)) {
    if (daysOf(t).includes(to)) continue;
    t.days = [...daysOf(t), to].sort();
    n++;
  }
  return n;
}
