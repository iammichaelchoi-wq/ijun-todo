// 몬스터 게임 전투 규칙 (화면과 분리 — tests/battle.test.js)
// - 무기마다 공격력(power)과 치명타 확률(crit)이 다르다. 나무 활은 1이라 몬스터를 한 방에 못 잡는다.
// - 이길 때마다 모험 레벨이 1 오른다. 레벨이 오를수록 몬스터 체력이 늘어난다 → 좋은 무기가 필요해진다.
// - 한 판 = 몬스터 3마리 + 보스 1마리(체력 2배). 문제 수 = 필요한 공격 횟수.

export const NORMALS = 3;
export const MON_COUNT = NORMALS + 1;
export const MAX_HP = 10;

/** 레벨별 일반 몬스터 체력: Lv1~2 → 2, Lv3~4 → 3 … 최대 10 */
export function monsterHp(level) {
  return Math.min(MAX_HP, 2 + Math.floor((Math.max(1, level) - 1) / 2));
}

/** n번째 몬스터 체력 (마지막은 보스, 2배) */
export function hpOf(level, n) {
  const hp = monsterHp(level);
  return n === MON_COUNT - 1 ? hp * 2 : hp;
}

/** 치명타 없이 이번 판을 깨는 데 필요한 공격 횟수 */
export function hitsNeeded(level, power) {
  let n = 0;
  for (let i = 0; i < MON_COUNT; i++) n += Math.ceil(hpOf(level, i) / Math.max(1, power));
  return n;
}

/**
 * 한 판 최대 문제 수(maxHits)를 넘지 않게 하는 공격력.
 * 약한 무기로 높은 레벨에 가도 문제가 maxHits 개를 넘지 않는다 (센 무기는 여전히 더 적게 풀어도 된다).
 */
export function effectivePower(level, power, maxHits = 15) {
  let p = Math.max(1, power);
  while (hitsNeeded(level, p) > Math.max(MON_COUNT, maxHits)) p++;
  return p;
}

/** 한 번 쏠 때 데미지. rnd: 0~1 난수 */
export function rollDamage(weapon, rnd = Math.random) {
  const crit = rnd() < (weapon.crit || 0);
  return { dmg: (weapon.power || 1) * (crit ? 2 : 1), crit };
}

/** 이번 판 제한 시간(초): 부모가 정한 '문제당 시간' × 필요한 공격 횟수 */
export function roundSeconds(game, hits) {
  const per = game.seconds / Math.max(1, game.pass);
  return Math.round(per * hits);
}

export const levelOf = (s) => Math.max(1, s.adv?.level || 1);

/** 이기면 레벨 업. @returns 새 레벨 */
export function levelUp(s) {
  s.adv = { ...(s.adv || {}), level: levelOf(s) + 1 };
  return s.adv.level;
}

/** 물리친 몬스터 수 누적 */
export function addKills(s, n) {
  s.adv = { ...(s.adv || {}), level: levelOf(s), kills: (s.adv?.kills || 0) + n };
}

/** 레벨 칭호 (성취감) */
const TITLES = [
  [1, '꼬마 모험가'],
  [3, '숲의 사냥꾼'],
  [6, '용감한 기사'],
  [10, '전설의 궁수'],
  [15, '왕국의 영웅'],
  [20, '빛의 용사'],
];
export function titleOf(level) {
  let t = TITLES[0][1];
  for (const [lv, name] of TITLES) if (level >= lv) t = name;
  return t;
}
