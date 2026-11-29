import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, tasksFor, isAllDone, check, uncheck, progress, pruneOld, UNDO_MS, addDays } from '../js/logic/day.js';
import { defaultState } from '../js/store.js';

const MON = '2026-11-30'; // 월요일
const TUE = '2026-12-01';

test('dateKey 는 현지 날짜 YYYY-MM-DD', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('날짜가 바뀌면 루틴 체크가 초기화된다', () => {
  const s = defaultState();
  for (const t of tasksFor(s, MON)) check(s, MON, t.id, 1);
  assert.equal(isAllDone(s, MON), true);
  // 다음 날: 같은 루틴이 다시 나타나고 체크는 비어 있다
  assert.equal(tasksFor(s, TUE).length, tasksFor(s, MON).length);
  assert.deepEqual(progress(s, TUE), { done: 0, total: 6 });
  assert.equal(isAllDone(s, TUE), false);
  // 전날 기록은 그대로
  assert.equal(isAllDone(s, MON), true);
});

test('요일을 고른 루틴은 그 요일에만 나온다', () => {
  const s = defaultState();
  s.routines = [{ id: 'a', title: '피아노', icon: '🎹', days: [1, 3] }]; // 월, 수
  assert.equal(tasksFor(s, MON).length, 1);
  assert.equal(tasksFor(s, TUE).length, 0);
});

test('오늘만 할 일은 그날만 나온다', () => {
  const s = defaultState();
  s.todayTasks.push({ id: 'o1', title: '도서관 책 반납', icon: '📚', date: MON });
  assert.equal(tasksFor(s, MON).length, 7);
  assert.equal(tasksFor(s, TUE).length, 6);
});

test('할 일이 하나도 없으면 완료로 치지 않는다', () => {
  const s = defaultState();
  s.routines = [];
  assert.equal(isAllDone(s, MON), false);
});

test('아이는 몇 초 안에만 체크 취소, 부모는 언제든', () => {
  const s = defaultState();
  check(s, MON, 'r1', 1000);
  assert.equal(uncheck(s, MON, 'r1', 1000 + UNDO_MS + 1), false);
  assert.equal(uncheck(s, MON, 'r1', 1000 + UNDO_MS + 1, { parent: true }), true);
  check(s, MON, 'r2', 1000);
  assert.equal(uncheck(s, MON, 'r2', 1000 + UNDO_MS - 1), true);
});

test('오래된 체크와 지난 오늘만 할 일 정리', () => {
  const s = defaultState();
  s.checks['2026-01-01'] = { r1: 1 };
  s.checks[MON] = { r1: 1 };
  s.todayTasks.push({ id: 'x', date: '2026-01-01' }, { id: 'y', date: MON });
  pruneOld(s, MON, 60);
  assert.deepEqual(Object.keys(s.checks), [MON]);
  assert.deepEqual(s.todayTasks.map((t) => t.id), ['y']);
});

import { toggleSkip, isSkipped, copyOnceTo, routinesOn } from '../js/logic/day.js';

test('루틴을 그날만 뺄 수 있고, 다른 날은 그대로', () => {
  const s = defaultState();
  const id = s.routines[0].id;
  assert.equal(toggleSkip(s, '2026-11-30', id), true);
  assert.ok(!tasksFor(s, '2026-11-30').some((t) => t.id === id));
  assert.ok(tasksFor(s, '2026-12-01').some((t) => t.id === id));
  assert.ok(routinesOn(s, '2026-11-30').some((t) => t.id === id)); // 설정 화면에는 남아 있음
  assert.equal(toggleSkip(s, '2026-11-30', id), false);
  assert.equal(isSkipped(s, '2026-11-30', id), false);
  assert.deepEqual(s.skips, {});
});

test('그날만 할 일을 다음 날로 복사 (중복은 건너뜀)', () => {
  const s = defaultState();
  s.todayTasks.push({ id: 'a', title: '피아노', icon: '🎹', date: '2026-11-30' });
  let n = 0;
  const mk = () => `c${n++}`;
  assert.equal(copyOnceTo(s, '2026-11-30', '2026-12-01', mk), 1);
  assert.equal(copyOnceTo(s, '2026-11-30', '2026-12-01', mk), 0);
  assert.equal(tasksFor(s, '2026-12-01').filter((t) => t.kind === 'once').length, 1);
});

import { routinesOnWeekday, removeWeekday, copyWeekday } from '../js/logic/day.js';

test('요일별 할 일: 빼기 · 마지막 요일이면 지우기 · 다른 요일로 복사', () => {
  const s = defaultState();
  s.routines.push({ id: 'p', title: '피아노', icon: '🎹', days: [1] }); // 월요일만
  assert.ok(routinesOnWeekday(s, 1).some((t) => t.id === 'p'));
  assert.ok(!routinesOnWeekday(s, 2).some((t) => t.id === 'p'));
  assert.equal(copyWeekday(s, 1, 3), 1); // 월 → 수 (매일 루틴은 이미 있음)
  assert.deepEqual(s.routines.find((t) => t.id === 'p').days, [1, 3]);
  assert.equal(removeWeekday(s, 'r1', 0), 'removed'); // 일요일엔 구몬 없음
  assert.ok(!routinesOnWeekday(s, 0).some((t) => t.id === 'r1'));
  assert.ok(tasksFor(s, '2026-11-29').every((t) => t.id !== 'r1')); // 2026-11-29 = 일요일
  removeWeekday(s, 'p', 1);
  assert.equal(removeWeekday(s, 'p', 3), 'deleted');
  assert.ok(!s.routines.some((t) => t.id === 'p'));
});
