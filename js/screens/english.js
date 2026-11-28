// 영어 놀이 (시간 제한 없음): 그림 보고 고르기 · 뜻 고르기 · 빈칸 · 스펠링 · 따라 말하기

import * as store from '../store.js';
import { englishQuestion, spellingWord, spellingTiles, speechMatches } from '../logic/quiz-english.js';
import { englishPool, speakItem } from '../data/pool.js';
import { esc, delegate } from '../ui/dom.js';
import { characterHTML, setMood } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { speak, stopSpeaking, canListen, hasEnglishVoice, canSpeak } from '../ui/speech.js';
import { listenOnce } from '../ui/speech.js';
import { confetti } from '../ui/confetti.js';
import { earnGameCoins, DEFAULT_SHOP } from '../logic/shop.js';

const MODES = [
  { id: 'pic', icon: '🖼️', name: '그림 보고 단어 고르기' },
  { id: 'meaning', icon: '💬', name: '단어 보고 뜻 고르기' },
  { id: 'blank', icon: '✍️', name: '문장 빈칸 채우기' },
  { id: 'spell', icon: '🔠', name: '듣고 스펠링 맞추기' },
  { id: 'speak', icon: '🎤', name: '따라 말하기' },
];

const PRAISE = ['Great job!', 'Awesome!', 'Wonderful!', 'You did it!', 'Super!', 'Excellent!'];
const PRAISE_KO = ['우와, 멋지다!', '정말 잘했어!', '목소리 최고!', '용감하게 말했어!', '와! 진짜 영어 잘한다!', '대단해, 또 해 볼까?'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export default function english(root, ctx, args) {
  const mode = args[0];
  const pool = englishPool(store.get());
  let score = 0;
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  if (!MODES.some((m) => m.id === mode)) return menu();

  function frame(title, inner) {
    root.innerHTML = `<div class="page eng">
      <header class="page-head">
        <button class="btn home-btn" data-act="back">◀ 영어 놀이</button>
        <h1>${title}</h1>
        <div class="eng-score">⭐ <b>${score}</b> <span class="coin-pill">🪙 <b class="eng-coins">${store.get().coins}</b></span></div>
      </header>
      <div class="eng-body">
        <div class="eng-buddy">${characterHTML('cheer', 'eng-char')}<div class="bubble eng-bubble"></div></div>
        <div class="eng-main">${inner}</div>
      </div>
    </div>`;
  }
  const bubble = (t) => {
    const b = root.querySelector('.eng-bubble');
    if (b) b.textContent = t;
  };
  const mood = (m) => setMood(root.querySelector('.eng-buddy'), m);
  // 맞히면 ⭐ +1, 코인도 +1 (따라 말하기는 칭찬만 — 버튼만 눌러도 되니까)
  const bump = (coin = true) => {
    score++;
    const e = root.querySelector('.eng-score b');
    if (e) e.textContent = score;
    if (!coin) return;
    store.update((st) => earnGameCoins(st, ctx.today(), { ...DEFAULT_SHOP, ...st.shop }.perCorrect));
    const c = root.querySelector('.eng-coins');
    if (c) c.textContent = store.get().coins;
  };

  // ── 메뉴 ──
  function menu() {
    const s = store.get();
    const spokeToday = s.speakLog[ctx.today()] || 0;
    root.innerHTML = `<div class="page eng">
      <header class="page-head">
        <button class="btn home-btn" data-act="home">🏠 처음으로</button>
        <h1>🔤 영어 놀이</h1>
      </header>
      <div class="eng-menu">
        ${MODES.map((m) => `<button class="eng-mode ${m.id === 'speak' ? 'featured' : ''}" data-act="mode" data-id="${m.id}"><span>${m.icon}</span>${m.name}</button>`).join('')}
      </div>
      <p class="eng-note">시간 제한 없이 천천히 해도 돼요. 🔊 를 누르면 몇 번이든 다시 들을 수 있어요.
        ${spokeToday ? `<br>오늘 따라 말한 횟수: <b>${spokeToday}</b>번! 👏` : ''}
        ${canSpeak() && !hasEnglishVoice() ? '<br><small>⚠️ 영어 음성이 아직 준비되지 않았어요. README 의 "영어 음성 설정"을 봐 주세요.</small>' : ''}
      </p>
    </div>`;
    return delegate(root, {
      home: () => ctx.go('home'),
      mode(b) {
        sound.play('tap');
        ctx.go(`english/${b.dataset.id}`);
      },
    });
  }

  // ── 4지선다 (그림/뜻/빈칸) ── 틀려도 다시 고를 수 있다
  function quizRound() {
    const q = englishQuestion(Math.random, { ...pool, kinds: [mode] });
    const title = MODES.find((m) => m.id === mode).name;
    let prompt;
    if (q.kind === 'pic') prompt = `<div class="q-emoji">${esc(q.big)}</div>`;
    else if (q.kind === 'meaning') prompt = `<div class="q-word">${esc(q.big)}</div>`;
    else prompt = `<div class="q-sentence">${esc(q.prompt).replace('___', '<span class="blank">?</span>')}</div>`;
    const say = q.sayBefore || (q.kind === 'blank' ? q.prompt.replace('___', '...') : '');
    frame(
      title,
      `<div class="q-prompt">${prompt}${say ? '<button class="speak-btn" data-act="say" aria-label="듣기">🔊</button>' : ''}</div>
       ${q.ko ? `<p class="q-ko" hidden>${esc(q.ko)}</p>` : ''}
       <div class="answers">${q.choices.map((c) => `<button class="ans" data-act="ans" data-v="${esc(c)}">${esc(c)}${q.kind === 'pic' ? '' : ''}</button>`).join('')}</div>`,
    );
    bubble(q.kind === 'pic' ? '이 그림은 영어로 뭘까?' : q.kind === 'meaning' ? '무슨 뜻일까?' : '빈칸에 뭐가 들어갈까?');
    if (q.sayBefore) speak(q.sayBefore);
    let done = false;
    return delegate(root, {
      back: () => ctx.go('english'),
      say: () => speak(say),
      ans(b) {
        if (done || b.disabled) return;
        if (b.dataset.v === q.answer) {
          done = true;
          b.classList.add('right');
          sound.play('correct');
          bump();
          mood('happy');
          bubble(pick(PRAISE_KO));
          root.querySelector('.q-ko')?.removeAttribute('hidden');
          const sentence = root.querySelector('.blank');
          if (sentence) sentence.textContent = q.answer;
          speak(q.sayAfter || '').then(() => later(next, 700));
        } else {
          b.disabled = true;
          b.classList.add('wrong');
          sound.play('wrong');
          mood('think');
          bubble('음… 다른 걸 골라 볼까?');
        }
      },
    });
  }

  // ── 스펠링: 듣고 글자 타일을 순서대로 ──
  function spellRound() {
    const w = spellingWord(Math.random, pool.words, pool.weekly);
    const word = w.en.toLowerCase();
    const tiles = spellingTiles(Math.random, word, word.length > 5 ? 1 : 2);
    let pos = 0;
    frame(
      '듣고 스펠링 맞추기',
      `<div class="spell-hint">${w.emoji ? `<span class="q-emoji small">${esc(w.emoji)}</span>` : ''}<span class="spell-ko">${esc(w.ko)}</span>
         <button class="speak-btn" data-act="say" aria-label="듣기">🔊</button></div>
       <div class="slots">${word.split('').map(() => '<span class="slot"></span>').join('')}</div>
       <div class="tiles">${tiles.map((t) => `<button class="tile" data-act="tile" data-ch="${t.ch}">${t.ch}</button>`).join('')}</div>`,
    );
    bubble('잘 듣고 글자를 순서대로 눌러 봐!');
    later(() => speak(w.en), 300);
    return delegate(root, {
      back: () => ctx.go('english'),
      say: () => speak(w.en),
      tile(b) {
        if (pos >= word.length || b.disabled) return;
        if (b.dataset.ch === word[pos]) {
          sound.play('tap');
          b.disabled = true;
          b.classList.add('used');
          const slot = root.querySelectorAll('.slot')[pos];
          slot.textContent = word[pos];
          slot.classList.add('filled');
          pos++;
          if (pos === word.length) {
            sound.play('correct');
            bump();
            mood('happy');
            bubble(`${pick(PRAISE)} ${w.en}!`);
            root.querySelector('.slots').classList.add('win');
            speak(w.en).then(() => later(next, 800));
          }
        } else {
          b.classList.remove('shake');
          void b.offsetWidth;
          b.classList.add('shake');
          sound.play('wrong');
          bubble('다시 들어 볼까? 🔊');
        }
      },
    });
  }

  // ── 따라 말하기: 절대 혼내지 않는다 ──
  function speakRound() {
    const item = speakItem(Math.random, pool);
    const listen = canListen();
    frame(
      '🎤 따라 말하기',
      `<div class="say-card">
         ${item.emoji ? `<div class="q-emoji small">${esc(item.emoji)}</div>` : ''}
         <div class="say-en">${esc(item.en)}</div>
         <div class="say-ko">${esc(item.ko || '')}</div>
       </div>
       <div class="say-btns">
         <button class="btn big" data-act="say">🔊 다시 듣기</button>
         ${listen ? '<button class="btn big mic" data-act="mic">🎤 말하기</button>' : ''}
         <button class="btn big primary" data-act="said">✅ 말했어요!</button>
       </div>
       <p class="say-status"></p>`,
    );
    bubble('먼저 잘 들어 봐! 그다음 따라 말해 볼까?');
    const status = (t) => (root.querySelector('.say-status').textContent = t);
    let busy = false;
    let finished = false;
    later(async () => {
      await speak(item.en, { rate: 0.8 });
      if (!finished) bubble(listen ? '이제 네 차례! 🎤 를 누르고 말해 봐. 그냥 말하고 ✅ 눌러도 돼!' : '이제 네 차례! 말하고 ✅ 를 눌러 줘!');
    }, 400);

    function praise(perfect) {
      if (finished) return;
      finished = true;
      store.update((s) => (s.speakLog[ctx.today()] = (s.speakLog[ctx.today()] || 0) + 1));
      bump(false);
      sound.play('win');
      confetti({ count: 90, duration: 2200 });
      mood('happy');
      root.querySelector('.eng-buddy .char')?.classList.add('big-praise');
      bubble(perfect ? `완벽해! ${pick(PRAISE)} 🌟` : pick(PRAISE_KO));
      speak(pick(PRAISE), { rate: 0.95 }).then(() => later(next, 1200));
    }

    return delegate(root, {
      back: () => ctx.go('english'),
      say: () => !busy && speak(item.en, { rate: 0.8 }),
      said: () => praise(false),
      async mic(b) {
        if (busy || finished) return;
        busy = true;
        stopSpeaking();
        b.classList.add('listening');
        status('듣고 있어요… 말해 봐!');
        bubble('듣고 있어! 🎧');
        const r = await listenOnce();
        b.classList.remove('listening');
        busy = false;
        if (r.heard?.length) {
          status('');
          praise(speechMatches(item.en, r.heard));
        } else {
          // 인식 실패·마이크 꺼짐 — 아이 탓이 아니다
          status(r.error === 'not-allowed' ? '마이크가 꺼져 있어도 괜찮아요. ✅ 를 눌러 주세요!' : '괜찮아! 다시 해 보거나 ✅ 말했어요! 를 눌러도 돼.');
          bubble('괜찮아! 한 번 더 해도 되고, ✅ 눌러도 돼!');
        }
      },
    });
  }

  let off = null;
  function next() {
    off?.();
    stopSpeaking();
    off = mode === 'spell' ? spellRound() : mode === 'speak' ? speakRound() : quizRound();
  }
  next();
  return () => {
    off?.();
    timers.forEach(clearTimeout);
    stopSpeaking();
  };
}
