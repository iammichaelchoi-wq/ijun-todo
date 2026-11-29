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
import { checkUpdate } from './ui/update.js';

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

// ───── 새 버전 자동 적용 ─────
// 새 버전을 받으면(서비스 워커 교체) 잃을 것이 없는 화면에서만 한 번 다시 연다.
// 게임·영어 놀이·설정 중이거나 창(축하·확인·비밀번호·타이머)이 떠 있으면 기다렸다가, 그런 화면으로 갈 때 연다.
const SAFE_SCREENS = new Set(['home', 'game', 'board', 'shop']);
let updateReady = false;
const overlayOpen = () => Boolean(document.querySelector('.modal-back, .celebrate, .timer-back, .countdown, .kt-pill'));
function reloadIfSafe(name = currentName) {
  if (!updateReady || !SAFE_SCREENS.has(name) || overlayOpen()) return false;
  updateReady = false;
  location.reload();
  return true;
}

function render() {
  let { name, args } = parse();
  if (reloadIfSafe(name)) return;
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
    const hadController = Boolean(navigator.serviceWorker.controller); // 처음 설치 때는 다시 열 필요 없음
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      updateReady = true;
      reloadIfSafe();
    });
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        // 앱을 오래 켜 두는 태블릿: 다시 볼 때마다 새 버전이 있는지 확인
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          reg.update().catch(() => {});
          autoCheck();
        });
      })
      .catch((e) => console.warn('서비스워커 등록 실패', e));
    // 창이 닫힌 뒤에도 적용되게 (축하 창을 닫고 홈에 머무는 경우)
    setInterval(() => reloadIfSafe(), 5_000);
    autoCheck();
  }
}

// 켤 때·다시 볼 때 서버 버전과 비교 → 다르면 잃을 것이 없는 화면에서 새 버전으로 다시 연다
async function autoCheck() {
  if (!SAFE_SCREENS.has(currentName) || overlayOpen()) return;
  await checkUpdate().catch(() => {});
}

boot();
