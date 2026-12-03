import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isXmasSeason, xmasText } from '../js/logic/xmas.js';

const dec = (d) => new Date(2026, 11, d, 18, 0);

test('크리스마스 시즌: 12/1 ~ 12/26', () => {
  assert.equal(isXmasSeason(new Date(2026, 10, 30)), false);
  assert.equal(isXmasSeason(dec(1)), true);
  assert.equal(isXmasSeason(dec(26)), true);
  assert.equal(isXmasSeason(dec(27)), false);
});

test('크리스마스까지 며칠', () => {
  assert.equal(xmasText(dec(4)), '🎄 크리스마스 <b>21일</b> 전');
  assert.equal(xmasText(dec(23)), '🎄 크리스마스 <b>2일</b> 전');
  assert.equal(xmasText(dec(24)), '🎄 오늘은 <b>크리스마스 이브!</b>');
  assert.equal(xmasText(dec(25)), '🎄 <b>메리 크리스마스!</b>');
});

test('크리스마스 아침 선물: 25·26일 한 번만', async () => {
  const { xmasMorningDue, takeXmasGift, hasXmasTag, XMAS_COINS } = await import('../js/logic/xmas.js');
  const s = { coins: 5 };
  assert.equal(xmasMorningDue(s, dec(24)), false);
  assert.equal(xmasMorningDue(s, dec(25)), true);
  assert.equal(xmasMorningDue({ ...s, xmasOn: false }, dec(25)), false);
  assert.equal(takeXmasGift(s, dec(25)), true);
  assert.equal(s.coins, 5 + XMAS_COINS);
  assert.equal(takeXmasGift(s, dec(26)), false);
  assert.equal(s.coins, 5 + XMAS_COINS);
  assert.equal(hasXmasTag(s), true);
  assert.equal(xmasMorningDue(s, new Date(2027, 11, 25)), true);
});
