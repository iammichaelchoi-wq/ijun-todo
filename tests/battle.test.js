import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monsterHp, hpOf, hitsNeeded, rollDamage, roundSeconds, levelOf, levelUp, MON_COUNT, titleOf } from '../js/logic/battle.js';
import { WEAPONS } from '../js/logic/shop.js';
import { defaultState, parseBackup } from '../js/store.js';

test('나무 활은 몬스터를 한 방에 못 잡는다', () => {
  assert.equal(WEAPONS[0].power, 1);
  assert.ok(monsterHp(1) > WEAPONS[0].power);
});

test('좋은 무기일수록 공격력이 같거나 세다', () => {
  for (let i = 1; i < WEAPONS.length; i++) assert.ok(WEAPONS[i].power >= WEAPONS[i - 1].power);
  assert.equal(WEAPONS.at(-1).power, 5);
});

test('레벨이 오르면 몬스터가 튼튼해지고, 보스는 2배', () => {
  assert.equal(monsterHp(1), 2);
  assert.equal(monsterHp(3), 3);
  assert.equal(monsterHp(99), 10);
  assert.equal(hpOf(1, MON_COUNT - 1), 4);
});

test('필요한 공격 횟수: 센 무기일수록 적다', () => {
  assert.equal(hitsNeeded(1, 1), 10); // 2+2+2+4
  assert.equal(hitsNeeded(1, 2), 5);
  assert.ok(hitsNeeded(7, 5) < hitsNeeded(7, 3));
});

test('치명타는 2배', () => {
  const w = { power: 3, crit: 0.5 };
  assert.deepEqual(rollDamage(w, () => 0.1), { dmg: 6, crit: true });
  assert.deepEqual(rollDamage(w, () => 0.9), { dmg: 3, crit: false });
  assert.equal(rollDamage(WEAPONS[0], () => 0).crit, false); // 나무 활은 치명타 없음
});

test('제한 시간은 문제당 시간 × 공격 횟수', () => {
  assert.equal(roundSeconds({ seconds: 90, pass: 8 }, 10), 113);
});

test('이기면 레벨 업, 옛 데이터는 Lv.1', () => {
  const s = defaultState();
  assert.equal(levelOf(s), 1);
  assert.equal(levelUp(s), 2);
  assert.equal(levelOf(parseBackup(JSON.stringify({ routines: [], stickers: [] }))), 1);
  assert.equal(titleOf(1), '꼬마 모험가');
  assert.equal(titleOf(10), '전설의 궁수');
});

test('한 판 최대 문제 수를 넘지 않게 공격력을 올려 준다', async () => {
  const { effectivePower } = await import('../js/logic/battle.js');
  for (let lv = 1; lv <= 40; lv++) {
    for (const w of WEAPONS) {
      const p = effectivePower(lv, w.power, 15);
      assert.ok(p >= w.power);
      assert.ok(hitsNeeded(lv, p) <= 15);
    }
  }
  assert.equal(effectivePower(1, 1, 15), 1); // 처음엔 보너스 없음 (10문제)
  assert.equal(effectivePower(5, 1, 15), 2); // Lv5 나무 활: 원래 20문제 → 보너스
  assert.ok(hitsNeeded(19, effectivePower(19, 5, 15)) < hitsNeeded(19, effectivePower(19, 1, 15))); // 센 무기가 여전히 유리
});
