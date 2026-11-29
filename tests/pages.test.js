import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, uncheck, pagesFor, pageLabel, setPages, toggleSkip, addDays, pruneOld } from '../js/logic/day.js';
import { defaultState } from '../js/store.js';

const MON = '2026-11-30';
const TUE = '2026-12-01';
const WED = '2026-12-02';

function withBook(per = 4, next = 30, days = [0, 1, 2, 3, 4, 5, 6]) {
  const s = defaultState();
  s.routines = [{ id: 'b', title: '팡세 문제집', icon: '📘', days, pages: { per, next } }];
  return s;
}
const book = (s) => s.routines[0];

test('오늘은 next 부터 하루 쪽수만큼, 앞날은 이어서 예상', () => {
  const s = withBook();
  assert.deepEqual(pagesFor(s, book(s), MON, MON), { from: 30, to: 33 });
  assert.deepEqual(pagesFor(s, book(s), TUE, MON), { from: 34, to: 37 });
  assert.deepEqual(pagesFor(s, book(s), WED, MON), { from: 38, to: 41 });
  assert.equal(pageLabel({ from: 30, to: 33 }), 'P30~P33');
  assert.equal(pageLabel({ from: 5, to: 5 }), 'P5');
});

test('체크하면 다음 쪽으로 넘어가고, 되돌리면 원래대로', () => {
  const s = withBook();
  check(s, MON, 'b', 1000);
  assert.equal(book(s).pages.next, 34);
  assert.deepEqual(pagesFor(s, book(s), MON, MON), { from: 30, to: 33, done: true });
  assert.deepEqual(pagesFor(s, book(s), TUE, MON), { from: 34, to: 37 });
  uncheck(s, MON, 'b', 2000);
  assert.equal(book(s).pages.next, 30);
  assert.deepEqual(pagesFor(s, book(s), MON, MON), { from: 30, to: 33 });
});

test('안 한 날은 다음 날 같은 쪽이 다시 나온다, 지난날 안 한 건 null', () => {
  const s = withBook();
  assert.deepEqual(pagesFor(s, book(s), TUE, TUE), { from: 30, to: 33 });
  assert.equal(pagesFor(s, book(s), MON, TUE), null);
});

test('부모가 그날 쪽을 바꾸면 그 뒤는 거기서 이어서', () => {
  const s = withBook();
  setPages(s, MON, 'b', { from: 30, to: 31 });
  assert.deepEqual(pagesFor(s, book(s), MON, MON), { from: 30, to: 31, set: true });
  assert.deepEqual(pagesFor(s, book(s), TUE, MON), { from: 32, to: 35 });
  check(s, MON, 'b', 1);
  assert.equal(book(s).pages.next, 32);
  setPages(s, MON, 'b', null);
  assert.deepEqual(pagesFor(s, book(s), MON, MON), { from: 30, to: 31, done: true });
});

test('뺀 날·요일이 아닌 날은 쪽을 쓰지 않는다', () => {
  const s = withBook(2, 10, [1, 3]); // 월·수만
  assert.deepEqual(pagesFor(s, book(s), WED, MON), { from: 12, to: 13 }); // 화요일은 건너뜀
  toggleSkip(s, MON, 'b');
  assert.deepEqual(pagesFor(s, book(s), WED, MON), { from: 10, to: 11 });
});

test('쪽수 없는 할 일은 null, 오래된 기록은 정리', () => {
  const s = withBook();
  s.routines.push({ id: 'x', title: '일기', days: [] });
  assert.equal(pagesFor(s, s.routines[1], MON, MON), null);
  check(s, MON, 'b', 1);
  setPages(s, MON, 'b', { from: 1, to: 2 });
  pruneOld(s, addDays(MON, 90));
  assert.deepEqual(s.pageLog, {});
  assert.deepEqual(s.pageSet, {});
});

test('백업에서 온 이상한 쪽 값은 숫자로 고친다 (화면에 HTML 이 새지 않게)', async () => {
  const { migrate } = await import('../js/store.js');
  const bad = '<img src=x onerror=alert(1)>';
  const s = migrate({
    routines: [{ id: 'b', title: 'x', days: [], pages: { per: bad, next: bad } }],
    pageLog: { [MON]: { b: { from: bad, to: 5, prev: bad } } },
    pageSet: { [TUE]: { b: { from: 3, to: bad } }, '<x>': { b: { from: 1, to: 1 } } },
  });
  assert.deepEqual(s.routines[0].pages, { per: 1, next: 1 });
  assert.deepEqual(s.pageLog[MON].b, { from: 1, to: 5, prev: 1 });
  assert.deepEqual(s.pageSet[TUE].b, { from: 3, to: 3 });
  assert.equal(s.pageSet['<x>'], undefined);
  assert.equal(pageLabel({ from: bad, to: bad }), 'P1');
});

test('백업의 코인이 글자면 숫자로 고친다', async () => {
  const { migrate } = await import('../js/store.js');
  assert.equal(migrate({ routines: [], stickers: [], coins: '<b>x</b>' }).coins, 0);
  assert.equal(migrate({ routines: [], stickers: [], coins: '42' }).coins, 42);
  assert.equal(migrate({ routines: [], stickers: [], coins: -5 }).coins, 0);
});
