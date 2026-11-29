// 보너스 게임이 끝났을 때: 코인 · 보물 · 보너스 스티커 · 레벨 업 · 축하/아쉬움 화면
// (예전 몬스터·자동차 게임과 새 몬스터 대모험이 함께 쓴다)

import * as store from '../store.js';
import { awardBonus, todayStatus, wishProgress } from '../logic/stickers.js';
import { esc } from './dom.js';
import { celebrate } from './celebrate.js';
import { earnGameCoins, gameReward } from '../logic/shop.js';
import { MON_COUNT, levelUp, addKills, titleOf, monsterHp } from '../logic/battle.js';

export const ITEMS = {
  bow: { icon: '🏹', name: '용사의 활' },
  sword: { icon: '🗡️', name: '용사의 칼' },
  shield: { icon: '🛡️', name: '튼튼 방패' },
  wand: { icon: '🪄', name: '마법 지팡이' },
  boots: { icon: '👢', name: '날쌘 장화' },
  gem: { icon: '💎', name: '용기의 보석' },
  trophy: { icon: '🏆', name: '우승 트로피' },
  medal: { icon: '🥇', name: '금메달' },
  flag: { icon: '🏁', name: '결승 깃발' },
  engine: { icon: '⚙️', name: '터보 엔진' },
  crown: { icon: '👑', name: '보스 왕관' }, // 이번 주 보스를 쓰러뜨리면 (logic/quest.js)
};
// 칼·방패가 더 자주 나온다
const MONSTER_DROPS = ['sword', 'sword', 'shield', 'shield', 'bow', 'wand', 'boots', 'gem'];
const RACE_DROPS = ['trophy', 'trophy', 'medal', 'flag', 'engine'];

/**
 * 보상을 주고 결과 화면을 띄운 뒤 다음 화면으로 간다.
 * @param o {k, theme:'monster'|'race', win, why:'time'|'wrong', correct, kills, level, retryPath}
 */
export async function endGame(ctx, o) {
  const { k, theme, win, why, correct, kills = 0, level = 1, retryPath } = o;
  const isMon = theme === 'monster';
  const now = Date.now();
  const want = gameReward(store.get(), { correct, win, theme });
  const coins = store.update((st) => earnGameCoins(st, k, want));
  if (isMon && kills) store.update((st) => addKills(st, kills));
  const coinLine = coins
    ? `<span class="rw-icon">🪙</span> 코인 +${coins}${coins < want ? ' (오늘 게임 코인 끝!)' : ''}`
    : want
      ? '<span class="rw-icon">🪙</span> 오늘 게임 코인은 다 모았어! 내일 또!'
      : '';
  const again = () => ctx.go(`${retryPath}?${now}`);
  if (win) {
    const drops = isMon ? MONSTER_DROPS : RACE_DROPS;
    const kind = drops[Math.floor(Math.random() * drops.length)];
    const before = wishProgress(store.get(), 'bonus').earned;
    const hadBonus = todayStatus(store.get(), k).bonus;
    const got = store.update((st) => {
      st.items.push({ id: `i${now}`, kind, date: k });
      return awardBonus(st, k, now);
    });
    const newWish = wishProgress(store.get(), 'bonus').earned > before;
    const rewards = [`<span class="rw-icon">${ITEMS[kind].icon}</span> ${ITEMS[kind].name} 획득!`];
    if (got) rewards.unshift('<span class="rw-icon">🏅</span> 보너스 판에 스티커 1개!');
    if (coinLine) rewards.push(coinLine);
    if (newWish) rewards.push('<span class="rw-icon">🎟</span> 보너스 판 5개 완성! 스티커판에서 소원을 적어 봐!');
    let title = '1등으로 골인!';
    let sub = hadBonus ? `${correct}개 맞혔어! (오늘 보너스 스티커는 이미 받았어 — 연습 성공!)` : `${correct}개 맞혔어! 정말 대단해!`;
    if (isMon) {
      const nl = store.update((st) => levelUp(st));
      title = `레벨 업! Lv.${level} → Lv.${nl}`;
      rewards.unshift(`<span class="rw-icon">⬆️</span> ${titleOf(nl) !== titleOf(level) ? `새 칭호 «${esc(titleOf(nl))}»!` : `Lv.${nl} ${esc(titleOf(nl))}`}`);
      if (monsterHp(nl) > monsterHp(level)) rewards.push(`<span class="rw-icon">💪</span> 다음 몬스터는 더 튼튼해! (체력 ${monsterHp(nl)}) 상점에서 센 무기를 사 봐!`);
      sub = `몬스터 ${MON_COUNT}마리를 다 물리쳤어! ${correct}개 맞혔어!`;
    }
    const v = await celebrate({
      title,
      sub,
      rewards,
      buttons: [
        { label: '한 번 더!', value: 'again' },
        { label: '🏠 처음으로', value: 'home', cls: 'primary' },
      ],
    });
    return v === 'again' ? again() : ctx.go('home');
  }
  const msg = why === 'time' ? '시간이 다 됐어!' : isMon ? '몬스터가 너무 가까이 왔어!' : '아쉽게 2등!';
  const v = await celebrate({
    title: '아깝다! 한 번 더?',
    sub: isMon ? `${msg} 몬스터 ${kills}마리 물리쳤어. Lv.${level} 다시 도전!` : `${msg} ${correct}개 맞혔어. 조금만 더 하면 돼!`,
    mood: 'cheer',
    fail: true,
    rewards: coins ? [coinLine] : [],
    buttons: [
      { label: '🏠 처음으로', value: 'home' },
      { label: '다시 하기 ↻', value: 'again', cls: 'primary' },
    ],
  });
  return v === 'again' ? again() : ctx.go('home');
}
