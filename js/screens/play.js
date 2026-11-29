// 타임어택 게임 (몬스터 / 자동차 경주)

import * as store from '../store.js';
import { mathQuestion } from '../logic/quiz-math.js';
import { englishQuestion } from '../logic/quiz-english.js';
import { awardBonus, todayStatus, wishProgress } from '../logic/stickers.js';
import { englishPool } from '../data/pool.js';
import { esc, delegate } from '../ui/dom.js';
import { characterHTML, isImageCharacter, monsterImages } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { speak, stopSpeaking } from '../ui/speech.js';
import { celebrate } from '../ui/celebrate.js';
import { equipped, earnGameCoins, gameReward } from '../logic/shop.js';
import { carSVG, weaponHTML } from '../ui/gear.js';
import { MON_COUNT, hpOf, hitsNeeded, effectivePower, rollDamage, roundSeconds, levelOf, levelUp, addKills, titleOf, monsterHp } from '../logic/battle.js';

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
};
// 칼·방패가 더 자주 나온다
const MONSTER_DROPS = ['sword', 'sword', 'shield', 'shield', 'bow', 'wand', 'boots', 'gem'];
const RACE_DROPS = ['trophy', 'trophy', 'medal', 'flag', 'engine'];
const MONSTERS = ['👾', '👻', '🐙', '🦇', '🐲', '👹', '🦂', '🐗'];

const RIVAL = { body: '#7e57c2', stripe: '#ffffff', style: 'basic' };

export default function play(root, ctx, args) {
  const subject = args[0] || 'math';
  const theme = args[1] === 'race' ? 'race' : 'monster';
  const s = store.get();
  const { seconds, questions } = s.game;
  const pass = Math.min(s.game.pass, questions);
  const allowed = questions - pass; // 틀려도 되는 개수
  const isMon = theme === 'monster';
  // 몬스터 게임: 레벨·무기 공격력에 따라 필요한 공격 횟수와 제한 시간이 정해진다
  const level = levelOf(s);
  const pool = englishPool(s);
  const k = ctx.today();
  const weapon = equipped(s, 'weapon');
  // 한 판 최대 문제 수를 넘으면 '용기 보너스'로 공격력을 올려 준다
  const power = effectivePower(level, weapon.power, s.game.maxHits);
  const boosted = power > weapon.power;
  const atk = { ...weapon, power };
  const hits = hitsNeeded(level, power);
  const totalSec = isMon ? roundSeconds(s.game, hits) : seconds;
  const myCar = equipped(s, 'car');
  // 사진 캐릭터(예: 활 든 모습)면 무기 이모지를 겹치지 않고, 화살이 사진 속 활 위치에서 나간다
  const photoHero = isImageCharacter();
  const monImgs = monsterImages();
  const useMonImg = monImgs.normal.length > 0 || !!monImgs.boss;
  // n번째 몬스터 모습. 마지막 한 마리는 보스(있으면)
  function monsterFace(n) {
    if (!useMonImg) return n === MON_COUNT - 1 ? '<b class="boss-emoji">🐲</b>' : MONSTERS[n % MONSTERS.length];
    const isBoss = n === MON_COUNT - 1 && monImgs.boss;
    const url = isBoss ? monImgs.boss : monImgs.normal.length ? monImgs.normal[n % monImgs.normal.length] : monImgs.boss;
    return `<img src="${esc(url)}" alt="" draggable="false" class="${isBoss ? 'boss' : ''}">`;
  }

  let correct = 0;
  let wrong = 0;
  let timeLeft = totalSec * 1000;
  let monIdx = 0; // 지금 싸우는 몬스터
  let monHp = hpOf(level, 0);
  let kills = 0;
  let paused = true;
  let over = false;
  let q = null;
  let lastT = 0;
  let raf = 0;
  const timeouts = [];
  const later = (fn, ms) => timeouts.push(setTimeout(fn, ms));
  const seen = new Set();

  function nextQuestion() {
    const share = s.game.englishShare / 100;
    for (let i = 0; i < 30; i++) {
      const useEn = subject === 'english' || (subject === 'mix' && Math.random() < share);
      const nq = useEn ? englishQuestion(Math.random, pool) : mathQuestion(Math.random, s.game.mathRatio);
      const key = (nq.big || '') + nq.prompt;
      if (!seen.has(key)) {
        seen.add(key);
        return nq;
      }
    }
    return mathQuestion(Math.random, s.game.mathRatio);
  }

  const sceneHTML =
    theme === 'monster'
      ? `<div class="scene monster-scene">
          <div class="hills"></div>
          <div class="hero ${photoHero ? 'photo' : ''} fx-${weapon.fx}" style="--w:${weapon.color}">${characterHTML('cheer', 'hero-char')}<i class="bow-glow"></i>${photoHero ? `<span class="hero-badge">${weaponHTML(weapon)}</span>` : weaponHTML(weapon, 'hero-bow')}</div>
          <div class="monster ${useMonImg ? 'pic' : ''}"><div class="hpbar"><i></i><b></b></div><span>${monsterFace(0)}</span><b class="boom">💥</b></div>
          <div class="arrow ${weapon.shot === '➶' ? 'tilt' : 'spin'} fx-${weapon.fx}" style="color:${weapon.color};--w:${weapon.color}">${weapon.shot}</div>
          <div class="scene-info"><span class="lv">Lv.${level}</span> 남은 몬스터 <b class="m-left">${MON_COUNT}</b> · ⚔ 공격력 ${power}${boosted ? ' (용기 보너스)' : ''}</div>
        </div>`
      : `<div class="scene race-scene">
          <div class="road">
            <div class="lane"><div class="car rival">${carSVG(RIVAL)}</div></div>
            <div class="lane"><div class="car mine">${carSVG(myCar)}<div class="driver">${characterHTML('cheer', 'driver-char')}</div><span class="flame">🔥</span></div></div>
            <div class="finish-line"></div>
          </div>
          <div class="scene-info">결승선까지 <b class="m-left">${pass}</b></div>
        </div>`;

  root.innerHTML = `<div class="play play-${theme}">
    <header class="play-head">
      <button class="btn small" data-act="quit">✕ 그만</button>
      <div class="time"><div class="time-bar"><i></i></div><b class="time-num">${totalSec}</b></div>
      <div class="score">${isMon ? '⭕ <b class="sc-ok">0</b>' : `⭕ <b class="sc-ok">0</b> / ${pass}`}</div>
    </header>
    ${sceneHTML}
    <section class="question">
      <div class="q-prompt"></div>
      <div class="answers"></div>
    </section>
    <div class="countdown">${isMon ? `<div class="cd-stage"><b>Lv.${level} ${esc(titleOf(level))}</b><small>몬스터 ${MON_COUNT}마리 · 체력 ${monsterHp(level)} (보스 ${monsterHp(level) * 2})<br>${esc(weapon.name)} 공격력 ${weapon.power}${boosted ? ` + 용기 보너스 ${power - weapon.power}` : ''} → 약 ${hits}번 맞히면 이겨!</small></div>` : ''}<span>3</span></div>
  </div>`;

  const $ = (sel) => root.querySelector(sel);
  const timeBar = $('.time-bar i');
  const timeNum = $('.time-num');

  function paintHp() {
    const max = hpOf(level, monIdx);
    const bar = $('.hpbar');
    bar.querySelector('i').style.width = `${(Math.max(0, monHp) / max) * 100}%`;
    bar.querySelector('b').textContent = `${Math.max(0, monHp)} / ${max}`;
    bar.classList.toggle('boss', monIdx === MON_COUNT - 1);
  }
  function paintScene() {
    $('.m-left').textContent = isMon ? MON_COUNT - kills : pass - correct;
    $('.sc-ok').textContent = correct;
    if (isMon) {
      paintHp();
      const steps = allowed + 1;
      const left = Math.max(0, steps - wrong);
      $('.monster').style.left = `${22 + (left / steps) * 62}%`;
    } else {
      $('.car.mine').style.left = `${(correct / pass) * 80}%`;
    }
  }
  function paintTime() {
    const frac = Math.max(0, timeLeft / (totalSec * 1000));
    timeBar.style.width = `${frac * 100}%`;
    timeBar.classList.toggle('low', frac < 0.25);
    timeNum.textContent = Math.ceil(timeLeft / 1000);
    if (theme === 'race') $('.car.rival').style.left = `${(1 - frac) * 80}%`;
  }

  function showQuestion() {
    q = nextQuestion();
    const say = q.sayBefore || (q.kind === 'blank' ? q.prompt.replace('___', '...') : '');
    let promptHTML;
    if (q.kind === 'math') promptHTML = `<div class="q-math">${esc(q.prompt)}</div>`;
    else if (q.kind === 'pic') promptHTML = `<div class="q-emoji">${esc(q.big)}</div><div class="q-sub">${esc(q.prompt)}</div>`;
    else if (q.kind === 'meaning') promptHTML = `<div class="q-word">${esc(q.big)}</div><div class="q-sub">${esc(q.prompt)}</div>`;
    else promptHTML = `<div class="q-sentence">${esc(q.prompt).replace('___', '<span class="blank">?</span>')}</div>`;
    $('.q-prompt').innerHTML = `${promptHTML}${say ? `<button class="speak-btn" data-act="say" aria-label="듣기">🔊</button>` : ''}`;
    $('.q-prompt').dataset.say = say;
    $('.answers').innerHTML = q.choices
      .map((c) => `<button class="ans ${q.kind === 'math' ? 'num' : ''}" data-act="ans" data-v="${esc(c)}">${esc(c)}</button>`)
      .join('');
    if (q.sayBefore) speak(q.sayBefore);
  }

  function loop(t) {
    if (over) return;
    if (!lastT) lastT = t;
    const dt = Math.min(250, t - lastT); // 앱이 잠깐 가려졌다 돌아와도 시간이 한꺼번에 줄지 않게
    lastT = t;
    if (!paused) {
      timeLeft -= dt;
      paintTime();
      if (timeLeft <= 0) {
        timeLeft = 0;
        paintTime();
        return finish(false, 'time');
      }
    }
    raf = requestAnimationFrame(loop);
  }

  // 무기별 이펙트 조각
  const FX = {
    wood: ['✦'],
    leaf: ['🍃', '✦'],
    steel: ['✨'],
    fire: ['🔥', '🔥', '✨'],
    ice: ['❄️', '💠'],
    bolt: ['⚡', '✨'],
    star: ['🌟', '✨', '⭐'],
  };
  function burst(x, y, crit) {
    const scene = $('.scene');
    const parts = FX[weapon.fx] || FX.wood;
    const n = (weapon.power + 3) * (crit ? 2 : 1);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'fx-p';
      p.textContent = parts[i % parts.length];
      const ang = Math.random() * Math.PI * 2;
      const dist = 50 + Math.random() * (60 + weapon.power * 18);
      p.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 30}px;font-size:${1 + Math.random() * (0.6 + weapon.power * 0.15)}rem;color:${weapon.color}`;
      scene.appendChild(p);
      later(() => p.remove(), 800);
    }
    if (weapon.fx === 'bolt' || crit) {
      scene.classList.remove('flash');
      void scene.offsetWidth;
      scene.classList.add('flash');
    }
    if (crit || weapon.power >= 4) {
      scene.classList.remove('shake');
      void scene.offsetWidth;
      scene.classList.add('shake');
    }
  }
  function damagePop(x, y, dmg, crit) {
    const d = document.createElement('div');
    d.className = `dmg ${crit ? 'crit' : ''}`;
    d.style.cssText = `left:${x}px;top:${y}px;--w:${weapon.color}`;
    d.innerHTML = crit ? `<small>치명타!</small>-${dmg}` : `-${dmg}`;
    $('.scene').appendChild(d);
    later(() => d.remove(), 1000);
  }

  function shootAnim(dmg, crit, killed) {
    const arrow = $('.arrow');
    const mon = $('.monster');
    const hero = $('.hero');
    sound.play('shoot');
    hero.classList.remove('charge');
    void hero.offsetWidth;
    hero.classList.add('charge');
    arrow.style.transition = 'none';
    if (photoHero) {
      // 사진 속 활(캐릭터 오른쪽 위쯤)에서 출발
      const scene = $('.scene').getBoundingClientRect();
      const h = hero.getBoundingClientRect();
      arrow.style.left = `${((h.left + h.width * 0.72 - scene.left) / scene.width) * 100}%`;
      arrow.style.top = `${h.top + h.height * 0.3 - scene.top}px`;
      arrow.style.bottom = 'auto';
    } else arrow.style.left = '16%';
    arrow.style.opacity = '1';
    arrow.classList.add('fly');
    void arrow.offsetWidth;
    arrow.style.transition = 'left .32s linear';
    arrow.style.left = mon.style.left;
    later(() => {
      arrow.style.opacity = '0';
      arrow.classList.remove('fly');
      sound.play('hit');
      const sc = $('.scene').getBoundingClientRect();
      const m = (mon.querySelector('img') || mon.querySelector('span')).getBoundingClientRect();
      const x = m.left + m.width / 2 - sc.left;
      const y = m.top + m.height * 0.4 - sc.top;
      burst(x, y, crit);
      damagePop(x, m.top - sc.top, dmg, crit);
      monHp -= dmg;
      paintHp();
      if (weapon.fx === 'ice' || weapon.fx === 'fire') {
        mon.classList.add(weapon.fx === 'ice' ? 'frozen' : 'burn');
        later(() => mon.classList.remove('frozen', 'burn'), 650);
      }
      mon.classList.add(killed ? 'hit' : 'hurt');
    }, 320);
    later(() => {
      mon.classList.remove('hit', 'hurt');
      if (!killed) return;
      if (kills < MON_COUNT) {
        monIdx = kills;
        monHp = hpOf(level, monIdx);
        mon.querySelector('span').innerHTML = monsterFace(monIdx);
        mon.classList.add('enter');
        mon.style.transition = 'none';
        mon.style.left = '100%';
        void mon.offsetWidth;
        mon.style.transition = '';
        paintScene();
        later(() => mon.classList.remove('enter'), 400);
      } else mon.style.opacity = '0';
    }, 700);
  }

  function answer(btn) {
    if (paused || over) return;
    paused = true;
    const ok = btn.dataset.v === q.answer;
    root.querySelectorAll('.ans').forEach((b) => {
      b.disabled = true;
      if (b.dataset.v === q.answer) b.classList.add('right');
    });
    if (ok) {
      correct++;
      sound.play('correct');
      if (q.sayAfter) speak(q.sayAfter);
      if (isMon) {
        const { dmg, crit } = rollDamage(atk);
        const killed = monHp - dmg <= 0;
        if (killed) kills++;
        $('.m-left').textContent = MON_COUNT - kills;
        shootAnim(dmg, crit, killed);
      }
      else {
        sound.play('boost');
        const car = $('.car.mine');
        car.classList.add('boost');
        later(() => car.classList.remove('boost'), 700);
        paintScene();
      }
      $('.sc-ok').textContent = correct;
      if (!isMon) $('.m-left').textContent = pass - correct;
    } else {
      wrong++;
      btn.classList.add('wrong');
      sound.play('wrong');
      if (theme === 'monster') {
        $('.monster').classList.add('step');
        later(() => $('.monster')?.classList.remove('step'), 500);
        paintScene();
      } else {
        const car = $('.car.mine');
        car.classList.add('wobble');
        later(() => car.classList.remove('wobble'), 600);
      }
    }
    const delay = ok ? (theme === 'monster' ? 900 : 650) : 1100;
    later(() => {
      if (isMon ? kills >= MON_COUNT : correct >= pass) return finish(true);
      if (wrong > allowed) return finish(false, 'wrong');
      showQuestion();
      paused = false;
    }, delay);
  }

  async function finish(win, why) {
    if (over) return;
    over = true;
    paused = true;
    cancelAnimationFrame(raf);
    stopSpeaking();
    sound.music(null); // 축하/아쉬움 음악이 잘 들리게
    const now = Date.now();
    const want = gameReward(store.get(), { correct, win, theme });
    const coins = store.update((st) => earnGameCoins(st, k, want));
    if (isMon && kills) store.update((st) => addKills(st, kills));
    const coinLine = coins
      ? `<span class="rw-icon">🪙</span> 코인 +${coins}${coins < want ? ' (오늘 게임 코인 끝!)' : ''}`
      : want
        ? '<span class="rw-icon">🪙</span> 오늘 게임 코인은 다 모았어! 내일 또!'
        : '';
    if (win) {
      const drops = theme === 'monster' ? MONSTER_DROPS : RACE_DROPS;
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
      return v === 'again' ? ctx.go(`play/${subject}/${theme}?${now}`) : ctx.go('home');
    }
    const msg = why === 'time' ? '시간이 다 됐어!' : theme === 'monster' ? '몬스터가 너무 가까이 왔어!' : '아쉽게 2등!';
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
    return v === 'again' ? ctx.go(`play/${subject}/${theme}?${now}`) : ctx.go('home');
  }

  // 3, 2, 1, 시작!
  function countdown() {
    const cd = $('.countdown');
    const span = cd.querySelector('span');
    const seq = ['3', '2', '1', '시작!'];
    const wait = isMon ? 1800 : 0; // 레벨 안내를 먼저 보여 준다
    if (wait) span.textContent = '';
    seq.forEach((t, i) =>
      later(() => {
        span.textContent = t;
        span.classList.remove('pulse');
        void span.offsetWidth;
        span.classList.add('pulse');
        sound.play(i === seq.length - 1 ? 'start' : 'tick');
      }, wait + i * 700),
    );
    later(() => {
      cd.remove();
      showQuestion();
      paused = false;
      lastT = 0;
    }, wait + seq.length * 700);
  }

  const off = delegate(root, {
    ans: (b) => answer(b),
    say: () => speak($('.q-prompt').dataset.say),
    quit() {
      over = true;
      ctx.go('game');
    },
  });

  paintScene();
  paintTime();
  raf = requestAnimationFrame(loop);
  countdown();

  return () => {
    over = true;
    off();
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout);
    stopSpeaking();
  };
}
