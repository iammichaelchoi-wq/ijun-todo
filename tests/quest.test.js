import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streakInfo, payStreak, revokeStreak, streakCoinsFor, nextMilestone, weekStart, bossOf, payBoss, revokeBoss, BOSS_COINS } from '../js/logic/quest.js';
import { addDays, tasksFor } from '../js/logic/day.js';
import { defaultState } from '../js/store.js';

const MON = '2026-11-30'; // 월요일

function doneOn(s, d) {
  s.days[d] = { ...(s.days[d] || {}), todo: 1 };
  s.checks[d] = Object.fromEntries(tasksFor(s, d).map((t) => [t.id, 1]));
}

test('연속 기록: 이어지면 오르고, 오늘 안 했으면 어제까지', () => {
  const s = defaultState();
  for (let i = 0; i < 4; i++) doneOn(s, addDays(MON, i));
  assert.equal(streakInfo(s, addDays(MON, 3)).count, 4);
  assert.equal(streakInfo(s, addDays(MON, 3)).todayDone, true);
  const next = streakInfo(s, addDays(MON, 4)); // 오늘 아직 안 함
  assert.equal(next.count, 4);
  assert.equal(next.todayDone, false);
});

test('방패: 처음 1개로 하루 빠뜨려도 이어지고, 방패 없으면 끊긴다', () => {
  const s = defaultState();
  doneOn(s, MON);
  doneOn(s, addDays(MON, 1));
  // 2일째 빠짐 → 방패 사용
  doneOn(s, addDays(MON, 3));
  let i = streakInfo(s, addDays(MON, 3));
  assert.equal(i.count, 3);
  assert.equal(i.shields, 0);
  assert.deepEqual(i.saved, [addDays(MON, 2)]);
  // 또 빠짐 → 끊김
  doneOn(s, addDays(MON, 5));
  i = streakInfo(s, addDays(MON, 5));
  assert.equal(i.count, 1);
  assert.equal(i.best, 3);
});

test('7일마다 방패 +1 (최대 2), 할 일 없는 날은 건너뜀', () => {
  const s = defaultState();
  for (let i = 0; i < 7; i++) doneOn(s, addDays(MON, i));
  assert.equal(streakInfo(s, addDays(MON, 6)).shields, 2);
  // 화요일 할 일을 모두 빼면 그날은 쉬는 날
  const tue = addDays(MON, 8);
  s.skips[tue] = s.routines.map((r) => r.id);
  doneOn(s, addDays(MON, 7));
  doneOn(s, addDays(MON, 9));
  const i = streakInfo(s, addDays(MON, 9));
  assert.equal(i.count, 9);
  assert.equal(i.shields, 2);
});

test('연속 코인: 3·7·14…일에 한 번만, 취소하면 회수', () => {
  assert.equal(streakCoinsFor(3), 10);
  assert.equal(streakCoinsFor(4), 0);
  assert.equal(streakCoinsFor(60), 100);
  assert.equal(nextMilestone(3), 7);
  const s = defaultState();
  for (let i = 0; i < 3; i++) doneOn(s, addDays(MON, i));
  const d = addDays(MON, 2);
  assert.deepEqual(payStreak(s, d), { count: 3, coins: 10 });
  assert.equal(payStreak(s, d).coins, 0); // 두 번은 안 줌
  assert.equal(s.coins, 10);
  revokeStreak(s, d);
  assert.equal(s.coins, 0);
  assert.equal(payStreak(s, d).coins, 10);
});

test('이번 주 보스: 월요일 시작, 할 일 1개=1, 다 하면 +2, 쓰러뜨리면 한 번 보상', () => {
  assert.equal(weekStart(addDays(MON, 6)), MON); // 일요일 → 그 주 월요일
  assert.equal(weekStart(addDays(MON, 7)), addDays(MON, 7));
  const s = defaultState(); // 할 일 6개 × 7일 = 42 → 체력 36
  let b = bossOf(s, MON);
  assert.equal(b.hp, 36);
  assert.equal(b.dmg, 0);
  assert.equal(b.daysLeft, 7);
  s.checks[MON] = { r1: 1, r2: 1 };
  assert.equal(bossOf(s, MON).dmg, 2);
  for (let i = 0; i < 5; i++) doneOn(s, addDays(MON, i)); // 5일 × (6+2) = 40
  const fri = addDays(MON, 4);
  b = bossOf(s, fri);
  assert.equal(b.defeated, true);
  assert.equal(payBoss(s, fri, 9), true);
  assert.equal(payBoss(s, fri, 9), false);
  assert.equal(s.coins, BOSS_COINS);
  assert.equal(s.items.filter((x) => x.kind === 'crown').length, 1);
  // 금요일 체크를 취소해 다시 살아나면 회수
  delete s.days[fri].todo;
  s.checks[fri] = {};
  assert.equal(revokeBoss(s, fri), true);
  assert.equal(s.coins, 0);
  assert.equal(s.items.length, 0);
});

test('처음 시작한 주는 시작한 날부터만 센다 (일요일에 시작하면 그날 할 일로 이길 수 있게)', () => {
  const s = defaultState();
  const sun = addDays(MON, 6);
  s.questStart = sun;
  let b = bossOf(s, sun);
  assert.equal(b.hp, 5); // 6개 × 0.85 = 5
  assert.equal(b.firstWeek, true);
  assert.equal(b.todayLeft, 6);
  assert.equal(b.todayGain, 8);
  s.checks[MON] = { r1: 1 }; // 시작 전 날은 안 셈
  assert.equal(bossOf(s, sun).dmg, 0);
  doneOn(s, sun);
  b = bossOf(s, sun);
  assert.equal(b.defeated, true);
  assert.equal(b.todayGain, 0);
  // 다음 주는 월요일부터 전부
  assert.equal(bossOf(s, addDays(MON, 7)).hp, 36);
});
