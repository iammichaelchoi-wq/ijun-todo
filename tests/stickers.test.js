import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awardTodo, awardBonus, revokeTodo, wishProgress, autoStickersOn, adjustManual, useWish } from '../js/logic/stickers.js';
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

test('스티커 5개마다 소원권 1장', () => {
  const s = defaultState();
  let day = D;
  const seen = [];
  for (let i = 0; i < 6; i++) {
    awardTodo(s, day, i);
    awardBonus(s, day, i);
    day = addDays(day, 1);
    seen.push(wishProgress(s).earned);
  }
  // 2,4,6,8,10,12 개 → 0,0,1,1,2,2 장
  assert.deepEqual(seen, [0, 0, 1, 1, 2, 2]);
  const p = wishProgress(s);
  assert.equal(p.total, 12);
  assert.equal(p.inNext, 2); // 5개 중 2개
  assert.equal(p.available, 2);
  useWish(s, '놀이터 30분 더', day, 9);
  assert.equal(wishProgress(s).available, 1);
  assert.equal(wishProgress(s).used, 1);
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

test('부모 수동 조정', () => {
  const s = defaultState();
  adjustManual(s, 3, D, 1);
  assert.equal(s.stickers.length, 3);
  adjustManual(s, -5, D, 1);
  assert.equal(s.stickers.length, 0);
  assert.equal(wishProgress(s).available, 0);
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
