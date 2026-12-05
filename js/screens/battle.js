// 몬스터 대모험 (시험판) — 규칙·보상은 예전 몬스터 게임과 같고, 장면만 Phaser 로 그린다.
// 연속 정답(콤보) 3번부터 공격력 +1, 3번 연속 맞힐 때마다(3·6·9…) 필살기 한 방 더.
// 멈춤 방지: 장면 연출(Phaser)이 어떤 이유로 끝나지 않아도(태블릿 그래픽 끊김·오류) 시간 안에 다음 문제로 넘어간다.

import * as store from '../store.js';
import { mathQuestion } from '../logic/quiz-math.js';
import { englishQuestion } from '../logic/quiz-english.js';
import { englishPool } from '../data/pool.js';
import { esc, delegate, toast } from '../ui/dom.js';
import { characterHTML, monsterImages } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { speak, stopSpeaking } from '../ui/speech.js';
import { endGame } from '../ui/game-end.js';
import { equipped } from '../logic/shop.js';
import { MON_COUNT, hpOf, hitsNeeded, effectivePower, rollDamage, roundSeconds, levelOf, titleOf, monsterHp } from '../logic/battle.js';
import { createBattle, loadImage } from '../game/battle-scene.js';

const MONSTERS = ['👾', '👻', '🐙', '🦇', '🐲', '👹', '🦂', '🐗'];

let phaserPromise = null;
/** Phaser 는 이 화면에서만 필요하니 그때 불러온다 (1.2MB) */
function loadPhaser() {
  if (window.Phaser) return Promise.resolve(window.Phaser);
  phaserPromise ||= new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'js/vendor/phaser.min.js';
    sc.onload = () => resolve(window.Phaser);
    sc.onerror = () => {
      phaserPromise = null;
      reject(new Error('phaser'));
    };
    document.head.appendChild(sc);
  });
  return phaserPromise;
}

/** 지금 캐릭터 그림 (사진이면 그 사진, 아니면 토리 SVG) */
function heroSource() {
  const div = document.createElement('div');
  div.innerHTML = characterHTML('cheer');
  const img = div.querySelector('img');
  if (img) return img.getAttribute('src');
  return div.querySelector('svg')?.outerHTML || '';
}

export default function battle(root, ctx, args) {
  const subject = args[0] || 'math';
  const s = store.get();
  const { questions } = s.game;
  const pass = Math.min(s.game.pass, questions);
  const allowed = questions - pass;
  const level = levelOf(s);
  const pool = englishPool(s);
  const k = ctx.today();
  const weapon = equipped(s, 'weapon');
  const power = effectivePower(level, weapon.power, s.game.maxHits);
  const boosted = power > weapon.power;
  const hits = hitsNeeded(level, power);
  const totalSec = roundSeconds(s.game, hits);
  const monImgs = monsterImages();
  const useMonImg = monImgs.normal.length > 0 || !!monImgs.boss;

  let correct = 0;
  let wrong = 0;
  let combo = 0;
  let timeLeft = totalSec * 1000;
  let monIdx = 0;
  let monHp = hpOf(level, 0);
  let kills = 0;
  let paused = true;
  let over = false;
  let q = null;
  let lastT = 0;
  let raf = 0;
  let scene = null;
  const timeouts = [];
  const later = (fn, ms) => timeouts.push(setTimeout(fn, ms));
  const seen = new Set();
  /** 연출을 기다리되, 끝나지 않거나 오류가 나도 ms 안에 넘어간다 (게임이 멈추지 않게) */
  function act(fn, ms = 4000) {
    let p;
    try {
      p = Promise.resolve(fn());
    } catch (err) {
      console.error(err);
      return Promise.resolve();
    }
    return Promise.race([p.catch((err) => console.error(err)), new Promise((r) => later(r, ms))]);
  }
  /** 몬스터 한 번 때리기 (+ 쓰러지면 다음 몬스터) */
  async function strike(dmg, crit, special) {
    const killed = monHp - dmg <= 0;
    monHp -= dmg;
    if (killed) kills++;
    $('.m-left').textContent = MON_COUNT - kills;
    await act(() => scene.attack({ dmg, crit, killed, special }), special ? 5000 : 4000);
    if (over) return;
    if (killed && kills < MON_COUNT) {
      monIdx = kills;
      monHp = hpOf(level, monIdx);
      await act(() => scene.enter(monIdx, monHp, monHp), 6000);
    }
  }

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

  root.innerHTML = `<div class="play play-monster play-battle">
    <header class="play-head">
      <button class="btn small" data-act="quit">✕ 그만</button>
      <div class="time"><div class="time-bar"><i></i></div><b class="time-num">${totalSec}</b></div>
      <div class="score">⭕ <b class="sc-ok">0</b></div>
    </header>
    <div class="scene bt-stage">
      <div class="bt-loading">모험 준비 중…</div>
      <div class="scene-info"><span class="lv">Lv.${level}</span> 남은 몬스터 <b class="m-left">${MON_COUNT}</b> · ⚔ 공격력 ${power}${boosted ? ' (용기 보너스)' : ''}</div>
    </div>
    <section class="question">
      <div class="q-prompt"></div>
      <div class="answers"></div>
    </section>
    <div class="countdown"><div class="cd-stage"><b>✨ 몬스터 대모험 · Lv.${level} ${esc(titleOf(level))}</b><small>몬스터 ${MON_COUNT}마리 · 체력 ${monsterHp(level)} (보스 ${monsterHp(level) * 2})<br>${esc(weapon.name)} 공격력 ${weapon.power}${boosted ? ` + 용기 보너스 ${power - weapon.power}` : ''} → 약 ${hits}번 맞히면 이겨!<br>🔥 연속 3번 맞히면 공격력 +1 · 💥 필살기 한 방 더!</small></div><span></span></div>
  </div>`;

  const $ = (sel) => root.querySelector(sel);
  const timeBar = $('.time-bar i');
  const timeNum = $('.time-num');
  const steps = allowed + 1;
  const distance = () => Math.max(0, steps - wrong) / steps; // 1=멀리, 0=코앞

  function paintTime() {
    const frac = Math.max(0, timeLeft / (totalSec * 1000));
    timeBar.style.width = `${frac * 100}%`;
    timeBar.classList.toggle('low', frac < 0.25);
    timeNum.textContent = Math.ceil(timeLeft / 1000);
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
    const dt = Math.min(250, t - lastT);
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

  async function answer(btn) {
    if (paused || over) return;
    paused = true;
    const ok = btn.dataset.v === q.answer;
    root.querySelectorAll('.ans').forEach((b) => {
      b.disabled = true;
      if (b.dataset.v === q.answer) b.classList.add('right');
    });
    if (ok) {
      correct++;
      combo++;
      sound.play('correct');
      if (q.sayAfter) speak(q.sayAfter);
      const r = rollDamage({ ...weapon, power: power + (combo >= 3 ? 1 : 0) });
      $('.sc-ok').textContent = correct;
      act(() => scene.combo(combo));
      await strike(r.dmg, r.crit, false);
      if (over) return;
      // 💥 3번 연속 맞힐 때마다 필살기 한 방 더
      if (combo % 3 === 0 && kills < MON_COUNT) {
        await strike(power + 1, false, true);
        if (over) return;
      }
    } else {
      wrong++;
      combo = 0;
      act(() => scene.combo(0));
      btn.classList.add('wrong');
      sound.play('wrong');
      await act(() => scene.miss(distance()));
      await new Promise((r) => later(r, 350));
      if (over) return;
    }
    if (kills >= MON_COUNT) {
      await act(() => scene.win());
      return finish(true);
    }
    if (wrong > allowed) {
      await act(() => scene.lose());
      return finish(false, 'wrong');
    }
    showQuestion();
    paused = false;
  }

  async function finish(win, why) {
    if (over) return;
    over = true;
    paused = true;
    cancelAnimationFrame(raf);
    stopSpeaking();
    sound.music(null);
    if (!win && why === 'time' && scene) await act(() => scene.lose());
    return endGame(ctx, { k, theme: 'monster', win, why, correct, kills, level, retryPath: `battle/${subject}` });
  }

  function countdown() {
    const cd = $('.countdown');
    const span = cd.querySelector('span');
    const seq = ['3', '2', '1', '시작!'];
    const wait = 1800;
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

  async function start() {
    try {
      const monList = Array.from({ length: MON_COUNT }, (_, n) => {
        const boss = n === MON_COUNT - 1;
        if (!useMonImg) return { emoji: boss ? '🐲' : MONSTERS[n % MONSTERS.length], boss };
        const url = boss && monImgs.boss ? monImgs.boss : monImgs.normal.length ? monImgs.normal[n % monImgs.normal.length] : monImgs.boss;
        return { url, boss };
      });
      const [Phaser, hero, ...imgs] = await Promise.all([
        loadPhaser(),
        loadImage(heroSource()),
        ...monList.map((m) => (m.url ? loadImage(m.url) : Promise.resolve(null))),
      ]);
      if (over) return;
      monList.forEach((m, i) => {
        m.img = imgs[i];
        if (m.url && !m.img) m.emoji = m.boss ? '🐲' : MONSTERS[i % MONSTERS.length];
      });
      const stage = $('.bt-stage');
      scene = await createBattle(Phaser, stage, {
        hero,
        monsters: monList,
        weapon,
        font: getComputedStyle(document.body).fontFamily,
        onShoot: () => sound.play('shoot'),
        onHit: () => sound.play('hit'),
        onBoss: () => sound.play('timerEnd'),
      });
      if (over) return scene.destroy();
      $('.bt-loading')?.remove();
      scene.setHp(monHp, monHp, true);
      paintTime();
      raf = requestAnimationFrame(loop);
      countdown();
    } catch (err) {
      console.error(err);
      if (over) return;
      toast('새 게임을 불러오지 못해서 예전 몬스터 게임으로 할게요', 3000);
      ctx.go(`play/${subject}/monster`);
    }
  }
  paintTime();
  start();

  return () => {
    over = true;
    off();
    cancelAnimationFrame(raf);
    timeouts.forEach(clearTimeout);
    stopSpeaking();
    scene?.destroy();
  };
}
