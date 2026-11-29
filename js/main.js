// 시작점: 화면 이동(해시 라우팅), 날짜 바뀜 감지, 서비스워커 등록

import * as store from './store.js';
import { dateKey, pruneOld } from './logic/day.js';
import * as sound from './ui/sound.js';
import { loadCharacters, rotate } from './ui/character.js';
import home from './screens/home.js';
import gameSelect from './screens/game-select.js';
import play from './screens/play.js';
import battle from './screens/battle.js';
import english from './screens/english.js';
import board from './screens/board.js';
import settings from './screens/settings.js';
import setup from './screens/setup.js';
import shop from './screens/shop.js';

const ROUTES = { home, game: gameSelect, play, battle, english, board, settings, setup, shop };

const root = document.getElementById('app');
// 태블릿에서 길게 누르면 뜨는 «오른쪽 클릭» 메뉴(이미지 저장 등)를 막는다. 글 쓰는 칸은 붙여넣기 때문에 둔다
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('input, textarea')) e.preventDefault();
});
let cleanup = null;
let currentName = '';
let today = dateKey();

export const ctx = {
  today: () => today,
  go(path) {
    if (location.hash === `#/${path}`) render();
    else location.hash = `#/${path}`;
  },
  refresh: () => render(),
};

function parse() {
  const [name = 'home', ...args] = location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  return { name: ROUTES[name] ? name : 'home', args };
}

function render() {
  let { name, args } = parse();
  if (!store.get().pin && name !== 'setup') name = 'setup';
  if (cleanup) {
    try {
      cleanup();
    } catch (e) {
      console.error(e);
    }
    cleanup = null;
  }
  if (name !== currentName) rotate(); // 화면마다 캐릭터를 번갈아
  currentName = name;
  root.innerHTML = '';
  root.className = `screen-${name}`;
  // 화면에 맞는 배경음악 (전투·경주는 게임 화면, 설정 화면은 조용히)
  sound.music(name === 'battle' ? 'battle' : name === 'play' ? (args[1] === 'race' ? 'race' : 'battle') : name === 'settings' || name === 'setup' ? null : 'field');
  cleanup = ROUTES[name](root, ctx, args) || null;
  window.scrollTo(0, 0);
}

/** 날짜가 바뀌었는지 확인 (자정이 지나거나, 다음 날 앱을 다시 켰을 때) */
function checkDay() {
  const k = dateKey();
  if (k === today) return;
  today = k;
  store.update((s) => pruneOld(s, k));
  if (currentName === 'home') render();
}

async function boot() {
  store.load();
  store.update((s) => pruneOld(s, today));
  store.requestPersist();
  sound.unlockOnFirstTouch();
  await loadCharacters();
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkDay());
  window.addEventListener('focus', checkDay);
  setInterval(checkDay, 20_000);
  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('서비스워커 등록 실패', e));
  }
}

boot();
