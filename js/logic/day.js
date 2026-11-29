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
  logPages(state, key, id);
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
  unlogPages(state, key, id);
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
  for (const box of [state.pageLog, state.pageSet]) {
    for (const k of Object.keys(box || {})) if (k < limit) delete box[k];
  }
}

// ───── 쪽수 할 일 (예: 팡세 문제집 P30~P33) ─────
// 루틴에 pages: { per: 하루 몇 쪽, next: 다음에 시작할 쪽 } 을 둔다.
// 체크하면 그날 쪽을 pageLog 에 남기고 next 를 넘긴다 → 다음 날은 자동으로 이어서.
// 안 한 날은 next 가 그대로라 다음 날 같은 쪽이 다시 나온다.
// 부모가 특정 날짜 쪽을 바꾸면 pageSet 에 저장 (그 뒤 날짜는 거기서 이어서 예상).

/** 쪽 번호는 항상 1 이상의 정수 (백업 파일에서 이상한 값이 와도 화면에 글자로 새지 않게) */
export const pageInt = (v, d = 1) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 99999) : d;
};
const rangeOf = (r) => {
  const from = pageInt(r.from);
  return { from, to: Math.max(from, pageInt(r.to, from)) };
};

/** 루틴의 pages 를 {per, next} 정수로 고친다 (없거나 이상하면 지운다) */
export function normalizePages(state) {
  for (const t of state.routines || []) {
    if (!t.pages) continue;
    if (typeof t.pages !== 'object') delete t.pages;
    else t.pages = { per: Math.min(50, pageInt(t.pages.per)), next: pageInt(t.pages.next) };
  }
  for (const box of ['pageLog', 'pageSet']) {
    const src = state[box] && typeof state[box] === 'object' ? state[box] : {};
    const out = {};
    for (const [day, ids] of Object.entries(src)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !ids || typeof ids !== 'object') continue;
      out[day] = {};
      for (const [id, r] of Object.entries(ids)) {
        if (!r || typeof r !== 'object') continue;
        out[day][id] = box === 'pageLog' ? { ...rangeOf(r), prev: pageInt(r.prev) } : rangeOf(r);
      }
    }
    state[box] = out;
  }
  return state;
}

const appearsOn = (state, t, key) => routinesOn(state, key).some((r) => r.id === t.id) && !isSkipped(state, key, t.id);

/** 그날 할 쪽 {from, to, done?, set?}. 쪽수 할 일이 아니거나 지난날 안 했으면 null */
export function pagesFor(state, t, key, today) {
  if (!t?.pages) return null;
  const log = state.pageLog?.[key]?.[t.id];
  if (log) return { ...rangeOf(log), done: true };
  if (key < today) return null;
  const per = pageInt(t.pages.per);
  let cursor = pageInt(t.pages.next);
  for (let d = today; d < key; d = addDays(d, 1)) {
    if (!appearsOn(state, t, d) || state.pageLog?.[d]?.[t.id]) continue;
    const set = state.pageSet?.[d]?.[t.id];
    const r = set ? rangeOf(set) : { from: cursor, to: cursor + per - 1 };
    cursor = r.to + 1;
  }
  const set = state.pageSet?.[key]?.[t.id];
  return set ? { ...rangeOf(set), set: true } : { from: cursor, to: cursor + per - 1 };
}

export const pageLabel = (r) => {
  if (!r) return '';
  const { from, to } = rangeOf(r);
  return from === to ? `P${from}` : `P${from}~P${to}`;
};

/** 부모: 그날 쪽을 정한다 (null 이면 예상대로) */
export function setPages(state, key, id, range) {
  state.pageSet = state.pageSet || {};
  if (!range) {
    if (state.pageSet[key]) delete state.pageSet[key][id];
    if (state.pageSet[key] && !Object.keys(state.pageSet[key]).length) delete state.pageSet[key];
    return;
  }
  const from = Math.max(1, Math.round(range.from));
  const to = Math.max(from, Math.round(range.to));
  (state.pageSet[key] = state.pageSet[key] || {})[id] = { from, to };
}

function logPages(state, key, id) {
  const t = state.routines.find((x) => x.id === id);
  if (!t?.pages || state.pageLog?.[key]?.[id]) return;
  const r = pagesFor(state, t, key, key);
  state.pageLog = state.pageLog || {};
  (state.pageLog[key] = state.pageLog[key] || {})[id] = { from: r.from, to: r.to, prev: t.pages.next };
  t.pages.next = r.to + 1;
}

function unlogPages(state, key, id) {
  const log = state.pageLog?.[key]?.[id];
  if (!log) return;
  const t = state.routines.find((x) => x.id === id);
  if (t?.pages && t.pages.next === log.to + 1) t.pages.next = log.prev;
  delete state.pageLog[key][id];
  if (!Object.keys(state.pageLog[key]).length) delete state.pageLog[key];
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
