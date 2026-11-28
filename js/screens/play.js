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
  const pool = englishPool(s);
  const k = ctx.today();
  const weapon = equipped(s, 'weapon');
  const myCar = equipped(s, 'car');
  // 사진 캐릭터(예: 활 든 모습)면 무기 이모지를 겹치지 않고, 화살이 사진 속 활 위치에서 나간다
  const photoHero = isImageCharacter();
  const monImgs = monsterImages();
  const useMonImg = monImgs.normal.length > 0 || !!monImgs.boss;
  // n번째 몬스터 모습. 마지막 한 마리는 보스(있으면)
  function monsterFace(n) {
    if (!useMonImg) return MONSTERS[n % MONSTERS.length];
    const isBoss = n === pass - 1 && monImgs.boss;
    const url = isBoss ? monImgs.boss : monImgs.normal.length ? monImgs.normal[n % monImgs.normal.length] : monImgs.boss;
    return `<img src="${esc(url)}" alt="" draggable="false" class="${isBoss ? 'boss' : ''}">`;
  }

  let correct = 0;
  let wrong = 0;
  let timeLeft = seconds * 1000;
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
          <div class="hero ${photoHero ? 'photo' : ''}">${characterHTML('cheer', 'hero-char')}${photoHero ? `<span class="hero-badge">${weaponHTML(weapon)}</span>` : weaponHTML(weapon, 'hero-bow')}</div>
          <div class="monster ${useMonImg ? 'pic' : ''}"><span>${monsterFace(0)}</span><b class="boom">💥</b></div>
          <div class="arrow ${weapon.shot === '➶' ? 'tilt' : 'spin'}" style="color:${weapon.color}">${weapon.shot}</div>
          <div class="scene-info">남은 몬스터 <b class="m-left">${pass}</b></div>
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
      <div class="time"><div class="time-bar"><i></i></div><b class="time-num">${seconds}</b></div>
      <div class="score">⭕ <b class="sc-ok">0</b> / ${pass}</div>
    </header>
    ${sceneHTML}
    <section class="question">
      <div class="q-prompt"></div>
      <div class="answers"></div>
    </section>
    <div class="countdown"><span>3</span></div>
  </div>`;

  const $ = (sel) => root.querySelector(sel);
  const timeBar = $('.time-bar i');
  const timeNum = $('.time-num');

  function paintScene() {
    $('.m-left').textContent = pass - correct;
    $('.sc-ok').textContent = correct;
    if (theme === 'monster') {
      const steps = allowed + 1;
      const left = Math.max(0, steps - wrong);
      $('.monster').style.left = `${22 + (left / steps) * 62}%`;
    } else {
      $('.car.mine').style.left = `${(correct / pass) * 80}%`;
    }
  }
  function paintTime() {
    const frac = Math.max(0, timeLeft / (seconds * 1000));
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

  function shootAnim() {
    const arrow = $('.arrow');
    const mon = $('.monster');
    sound.play('shoot');
    arrow.style.transition = 'none';
    if (photoHero) {
      // 사진 속 활(캐릭터 오른쪽 위쯤)에서 출발
      const scene = $('.scene').getBoundingClientRect();
      const h = $('.hero').getBoundingClientRect();
      arrow.style.left = `${((h.left + h.width * 0.72 - scene.left) / scene.width) * 100}%`;
      arrow.style.top = `${h.top + h.height * 0.3 - scene.top}px`;
      arrow.style.bottom = 'auto';
    } else arrow.style.left = '16%';
    arrow.style.opacity = '1';
    void arrow.offsetWidth;
    arrow.style.transition = 'left .32s linear';
    arrow.style.left = mon.style.left;
    later(() => {
      arrow.style.opacity = '0';
      sound.play('hit');
      mon.classList.add('hit');
    }, 320);
    later(() => {
      mon.classList.remove('hit');
      mon.querySelector('span').innerHTML = monsterFace(correct);
      if (correct < pass) {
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
      if (theme === 'monster') shootAnim();
      else {
        sound.play('boost');
        const car = $('.car.mine');
        car.classList.add('boost');
        later(() => car.classList.remove('boost'), 700);
        paintScene();
      }
      $('.sc-ok').textContent = correct;
      $('.m-left').textContent = pass - correct;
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
      if (correct >= pass) return finish(true);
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
    const coinLine = coins
      ? `<span class="rw-icon">🪙</span> 코인 +${coins}${coins < want ? ' (오늘 게임 코인 끝!)' : ''}`
      : want
        ? '<span class="rw-icon">🪙</span> 오늘 게임 코인은 다 모았어! 내일 또!'
        : '';
    if (win) {
      const drops = theme === 'monster' ? MONSTER_DROPS : RACE_DROPS;
      const kind = drops[Math.floor(Math.random() * drops.length)];
      const before = wishProgress(store.get()).earned;
      const hadBonus = todayStatus(store.get(), k).bonus;
      const got = store.update((st) => {
        st.items.push({ id: `i${now}`, kind, date: k });
        return awardBonus(st, k, now);
      });
      const newWish = wishProgress(store.get()).earned > before;
      const rewards = [`<span class="rw-icon">${ITEMS[kind].icon}</span> ${ITEMS[kind].name} 획득!`];
      if (got) rewards.unshift('<span class="rw-icon">🏅</span> 보너스 스티커 1개!');
      if (coinLine) rewards.push(coinLine);
      if (newWish) rewards.push('<span class="rw-icon">🎟</span> 소원권이 생겼어!');
      const v = await celebrate({
        title: theme === 'monster' ? '몬스터를 다 물리쳤다!' : '1등으로 골인!',
        sub: hadBonus ? `${correct}개 맞혔어! (오늘 보너스 스티커는 이미 받았어 — 연습 성공!)` : `${correct}개 맞혔어! 정말 대단해!`,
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
      sub: `${msg} ${correct}개 맞혔어. 조금만 더 하면 돼!`,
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
    seq.forEach((t, i) =>
      later(() => {
        span.textContent = t;
        span.classList.remove('pulse');
        void span.offsetWidth;
        span.classList.add('pulse');
        sound.play(i === seq.length - 1 ? 'start' : 'tick');
      }, i * 700),
    );
    later(() => {
      cd.remove();
      showQuestion();
      paused = false;
      lastT = 0;
    }, seq.length * 700);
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
