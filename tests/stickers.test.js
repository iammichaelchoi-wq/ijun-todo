import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awardTodo, awardBonus, revokeTodo, wishProgress, autoStickersOn, adjustManual, makeWish, grantWish, resetStickers } from '../js/logic/stickers.js';
import { UNDO_MS, addDays } from '../js/logic/day.js';
import { defaultState } from '../js/store.js';

const D = '2026-11-30';

test('하루 최대 2개: 할 일 1개 + 보너스 1개', () => {
  const s = defaultState();
  assert.equal(awardTodo(s, D, 1), true);
  assert.equal(awardTodo(s, D, 2), false);
  assert.equal(awardBonus(s, D, 3), true);
  assert.equal(awardBonus(s, D, 4), false); // 오늘 보너스 이미 받음 → 연습만
  assert.equal(autoStickersOn(s, D), 2);
  assert.equal(s.stickers.length, 2);
});

test('다음 날에는 다시 받을 수 있다', () => {
  const s = defaultState();
  awardTodo(s, D, 1);
  awardBonus(s, D, 1);
  const next = addDays(D, 1);
  assert.equal(awardTodo(s, next, 2), true);
  assert.equal(awardBonus(s, next, 2), true);
  assert.equal(s.stickers.length, 4);
});

test('판마다 따로: 할 일 판 5개 → 소원권 1장 (보너스는 보너스 판에)', () => {
  const s = defaultState();
  let day = D;
  const seen = [];
  for (let i = 0; i < 6; i++) {
    awardTodo(s, day, i);
    awardBonus(s, day, i);
    day = addDays(day, 1);
    seen.push(wishProgress(s, 'todo').earned);
  }
  assert.deepEqual(seen, [0, 0, 0, 0, 1, 1]);
  assert.equal(wishProgress(s, 'todo').total, 6);
  assert.equal(wishProgress(s, 'todo').inNext, 1);
  assert.equal(wishProgress(s, 'bonus').available, 1);
  assert.equal(wishProgress(s, 'gift').total, 0);
});

test('이준이가 소원을 적는다: 소원권이 있어야, 엄마아빠가 들어주면 표시', () => {
  const s = defaultState();
  assert.equal(makeWish(s, 'todo', '놀이터', D, 1), null); // 소원권 없음
  let day = D;
  for (let i = 0; i < 5; i++) {
    awardTodo(s, day, i);
    day = addDays(day, 1);
  }
  const w = makeWish(s, 'todo', '  놀이터 30분 더 ', D, 2);
  assert.equal(w.text, '놀이터 30분 더');
  assert.equal(w.done, null);
  assert.equal(wishProgress(s, 'todo').available, 0);
  assert.equal(makeWish(s, 'todo', '하나 더', D, 3), null);
  grantWish(s, w.id, D);
  assert.equal(s.wishes[0].done, D);
});

test('옛 데이터: manual 은 선물 판, 판 없는 소원은 소원권 남은 판으로', async () => {
  const { parseBackup } = await import('../js/store.js');
  const stickers = [
    ...Array.from({ length: 5 }, (_, i) => ({ date: D, kind: 'bonus', at: i })),
    ...Array.from({ length: 2 }, (_, i) => ({ date: D, kind: 'todo', at: i })),
    { date: D, kind: 'manual', at: 9 },
  ];
  const m = parseBackup(JSON.stringify({ routines: [], stickers, wishes: [{ id: 'w1', text: '아이스크림', date: D }] }));
  assert.equal(wishProgress(m, 'gift').total, 1);
  assert.equal(m.wishes[0].board, 'bonus');
  assert.equal(m.wishes[0].done, D);
  assert.equal(wishProgress(m, 'bonus').available, 0);
});

test('실수로 마지막 체크 → 바로 취소하면 스티커도 되돌린다 (그 뒤에는 안 됨)', () => {
  const s = defaultState();
  awardTodo(s, D, 1000);
  assert.equal(revokeTodo(s, D, 1000 + UNDO_MS - 1), true);
  assert.equal(s.stickers.length, 0);
  awardTodo(s, D, 2000);
  assert.equal(revokeTodo(s, D, 2000 + UNDO_MS), false);
  assert.equal(s.stickers.length, 1);
});

test('부모 조정은 판마다 (기본은 선물 판)', () => {
  const s = defaultState();
  adjustManual(s, 3, D, 1);
  assert.equal(wishProgress(s, 'gift').total, 3);
  awardTodo(s, D, 1);
  adjustManual(s, -5, D, 1);
  assert.equal(wishProgress(s, 'gift').total, 0);
  assert.equal(wishProgress(s, 'todo').total, 1); // 다른 판은 그대로
  adjustManual(s, 2, D, 1, 'bonus');
  assert.equal(wishProgress(s, 'bonus').total, 2);
});

test('백업 파일 형식 확인과 복원', async () => {
  const { parseBackup } = await import('../js/store.js');
  const s = defaultState();
  awardTodo(s, D, 1);
  const text = JSON.stringify({ app: 'ijun-todo', state: s });
  const back = parseBackup(text);
  assert.equal(back.stickers.length, 1);
  assert.equal(back.routines.length, 6);
  assert.throws(() => parseBackup('{"hello":1}'));
  // 옛 백업에 빠진 설정은 기본값으로 채운다
  const old = { routines: [], stickers: [], game: { seconds: 60 } };
  const m = parseBackup(JSON.stringify(old));
  assert.equal(m.game.seconds, 60);
  assert.equal(m.game.questions, 10);
  assert.deepEqual(m.game.mathRatio, { single: 50, teen: 30, mul: 20 });
});

test('스티커 초기화: 3판·소원 모두 0, 달력과 코인은 그대로, 다시 모으면 소원권이 바로 생긴다', () => {
  const s = defaultState();
  for (let i = 0; i < 5; i++) adjustManual(s, 1, '2026-11-0' + (i + 1), 1, 'todo');
  makeWish(s, 'todo', '놀이터', '2026-11-05', 1);
  s.days['2026-11-05'] = { todo: 1 };
  s.coins = 30;
  assert.deepEqual(resetStickers(s), { stickers: 5, wishes: 1 });
  assert.equal(wishProgress(s, 'todo').total, 0);
  assert.equal(s.wishes.length, 0);
  assert.deepEqual(s.days['2026-11-05'], { todo: 1 });
  assert.equal(s.coins, 30);
  adjustManual(s, 5, '2026-11-29', 2, 'todo');
  assert.equal(wishProgress(s, 'todo').available, 1);
});

test('체크 취소(언제든)로 «다 함»이 풀리면 할 일 스티커를 되돌리고, 다시 다 하면 다시 준다', () => {
  const s = defaultState();
  const key = '2026-11-29';
  assert.equal(awardTodo(s, key, 1000), true);
  assert.equal(revokeTodo(s, key, 1000 + 60_000), false); // 옛 동작: 5초 지나면 안 됨
  assert.equal(revokeTodo(s, key, 1000 + 60_000, { anytime: true }), true);
  assert.equal(wishProgress(s, 'todo').total, 0);
  assert.equal(awardTodo(s, key, 2000), true);
  assert.equal(wishProgress(s, 'todo').total, 1);
});
