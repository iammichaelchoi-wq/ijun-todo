import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earnGameCoins, gameReward, buy, equip, equipped, owns, earnTodoCoins, revokeTodoCoins, adjustCoins, WEAPONS, CARS } from '../js/logic/shop.js';
import { defaultState, parseBackup } from '../js/store.js';

const D = '2026-11-30';

test('게임 코인은 하루 한도까지만, 다음 날 다시', () => {
  const s = defaultState();
  assert.equal(earnGameCoins(s, D, 40), 40);
  assert.equal(earnGameCoins(s, D, 40), 20); // 한도 60
  assert.equal(earnGameCoins(s, D, 5), 0);
  assert.equal(s.coins, 60);
  assert.equal(earnGameCoins(s, '2026-12-01', 10), 10);
  assert.equal(s.coins, 70);
});

test('할 일 코인은 게임 한도와 따로, 취소하면 되돌린다', () => {
  const s = defaultState();
  earnGameCoins(s, D, 60);
  assert.equal(earnTodoCoins(s), 20);
  assert.equal(s.coins, 80);
  revokeTodoCoins(s);
  assert.equal(s.coins, 60);
});

test('좋은 장비는 이길 때만 코인을 더 준다', () => {
  const s = defaultState();
  assert.equal(gameReward(s, { correct: 8, win: true, theme: 'monster' }), 18);
  assert.equal(gameReward(s, { correct: 5, win: false, theme: 'monster' }), 5);
  s.coins = 1000;
  buy(s, 'bow5');
  assert.equal(gameReward(s, { correct: 8, win: true, theme: 'monster' }), 23);
  assert.equal(gameReward(s, { correct: 8, win: true, theme: 'race' }), 18); // 자동차는 기본
});

test('사기: 코인 부족 / 성공하면 바로 장착 / 이미 있음', () => {
  const s = defaultState();
  s.coins = 49;
  assert.equal(buy(s, 'bow1'), 'poor');
  assert.equal(s.coins, 49);
  s.coins = 130;
  assert.equal(buy(s, 'car1'), 'ok');
  assert.equal(s.coins, 50);
  assert.equal(equipped(s, 'car').id, 'car1');
  assert.equal(buy(s, 'car1'), 'owned');
  assert.equal(buy(s, 'car0'), 'owned'); // 기본 차는 처음부터 있음
  assert.equal(buy(s, 'nope'), 'unknown');
});

test('가진 것만 장착할 수 있다', () => {
  const s = defaultState();
  assert.equal(equip(s, 'bow3'), false);
  assert.equal(equipped(s, 'weapon').id, 'bow0');
  s.coins = 500;
  buy(s, 'bow3');
  assert.equal(equip(s, 'bow0'), true);
  assert.equal(equipped(s, 'weapon').id, 'bow0');
  assert.ok(owns(s, 'bow3'));
});

test('가격은 점점 비싸지고, 부모 조정은 0 아래로 안 간다', () => {
  for (const list of [WEAPONS, CARS]) {
    for (let i = 1; i < list.length; i++) assert.ok(list[i].price > list[i - 1].price);
    assert.equal(list[0].price, 0);
  }
  const s = defaultState();
  adjustCoins(s, 30);
  assert.equal(adjustCoins(s, -100), 0);
});

test('옛 백업을 열어도 코인·장비 기본값이 생긴다', () => {
  const m = parseBackup(JSON.stringify({ routines: [], stickers: [] }));
  assert.equal(m.coins, 0);
  assert.equal(m.equip.weapon, 'bow0');
  assert.equal(m.shop.dailyGameCap, 60);
});
