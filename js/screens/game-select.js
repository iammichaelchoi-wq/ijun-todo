// 보너스 게임 고르기

import * as store from '../store.js';
import { todayStatus } from '../logic/stickers.js';
import { delegate } from '../ui/dom.js';
import { characterHTML } from '../ui/character.js';
import * as sound from '../ui/sound.js';

const SUBJECTS = [
  { id: 'math', icon: '🔢', name: '산수' },
  { id: 'english', icon: '🔤', name: '영어' },
  { id: 'mix', icon: '🎲', name: '섞어서' },
];
const THEMES = [
  { id: 'monster', icon: '👾', name: '몬스터 물리치기', desc: '정답을 맞히면 활을 쏴요!' },
  { id: 'race', icon: '🏎️', name: '자동차 경주', desc: '정답을 맞히면 부릉! 가속!' },
  { id: 'battle', icon: '✨', name: '몬스터 대모험', desc: '새 버전 (시험판) · 콤보 필살기!' },
];

export default function gameSelect(root, ctx) {
  const s = store.get();
  let subject = s.game.lastSubject || 'math';
  // 테마는 지난번과 다른 것을 먼저 골라 둔다 (번갈아 나오게)
  let theme = s.game.lastTheme === 'monster' ? 'race' : s.game.lastTheme === 'battle' ? 'battle' : 'monster';

  function paint() {
    const g = store.get().game;
    const st = todayStatus(store.get(), ctx.today());
    root.innerHTML = `<div class="page game-select">
      <header class="page-head">
        <button class="btn home-btn" data-act="home">🏠 처음으로</button>
        <h1>🎮 보너스 게임</h1>
      </header>
      <div class="gs-body">
        <div class="gs-intro">
          ${characterHTML('cheer', 'gs-char')}
          <div class="gs-rule">
            <p class="gs-big"><b>${g.seconds}초</b> 안에 <b>${g.questions}문제</b> 중 <b>${g.pass}개</b> 맞히면 성공!</p>
            <p class="gs-bonus ${st.bonus ? 'used' : ''}">${
              st.bonus ? '오늘 보너스 스티커는 받았어! 지금은 <b>연습 모드</b> (아이템은 얻을 수 있어)' : '성공하면 오늘의 보너스 스티커 🏅 를 받아요!'
            }</p>
          </div>
        </div>
        <h2>무슨 문제?</h2>
        <div class="choice-row">
          ${SUBJECTS.map((x) => `<button class="choice ${subject === x.id ? 'on' : ''}" data-act="subject" data-id="${x.id}"><span>${x.icon}</span>${x.name}</button>`).join('')}
        </div>
        <h2>어떤 게임?</h2>
        <div class="choice-row">
          ${THEMES.map((x) => `<button class="choice theme ${theme === x.id ? 'on' : ''}" data-act="theme" data-id="${x.id}"><span>${x.icon}</span>${x.name}<small>${x.desc}</small></button>`).join('')}
        </div>
        <button class="btn primary huge" data-act="start">시작! ▶</button>
      </div>
    </div>`;
  }

  const off = delegate(root, {
    home: () => ctx.go('home'),
    subject(b) {
      sound.play('tap');
      subject = b.dataset.id;
      paint();
    },
    theme(b) {
      sound.play('tap');
      theme = b.dataset.id;
      paint();
    },
    start() {
      store.update((st) => {
        st.game.lastSubject = subject;
        st.game.lastTheme = theme;
      });
      ctx.go(theme === 'battle' ? `battle/${subject}` : `play/${subject}/${theme}`);
    },
  });
  paint();
  return off;
}
