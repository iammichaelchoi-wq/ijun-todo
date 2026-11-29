// 홈: 오늘 할 일 체크

import * as store from '../store.js';
import { tasksFor, checksFor, check, uncheck, isAllDone, progress, canUndo, UNDO_MS, addDays, pagesFor, pageLabel } from '../logic/day.js';
import { awardTodo, revokeTodo, todayStatus, wishProgress, wishesAvailable } from '../logic/stickers.js';
import { esc, delegate, koreanDate, toast, confirmBox } from '../ui/dom.js';
import { characterHTML, setMood } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { runTimer } from '../ui/timer.js';
import { celebrate } from '../ui/celebrate.js';
import { pinPad, resetPin, FORGOT } from '../ui/pinpad.js';
import { unlockSettings } from './settings.js';
import { earnTodoCoins, revokeTodoCoins, DEFAULT_SHOP } from '../logic/shop.js';

const CHEERS_START = ['오늘 할 일을 시작해 볼까?', '이준아, 오늘도 화이팅!', '하나씩 해 보자!'];
const CHEERS_MID = ['벌써 {n}개! 멋져!', '잘하고 있어!', '조금만 더 힘내!', '대단해, 계속 가 보자!'];

// 비밀번호를 5번 틀리면 잠근다. 잠글 때마다 1분 → 5분 → 15분 → 30분. 저장해 두므로 앱을 껐다 켜도 유지.
const LOCK_STEPS = [60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000];
const MAX_WRONG = 5;

export default function home(root, ctx) {
  const k = ctx.today();
  // 이전날·다음날 보기 (체크는 오늘만). 홈에 다시 오면 항상 오늘부터
  let view = k;
  const setView = (d) => (view = d);
  let undoTimer = null;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function bubbleText() {
    if (view < k) return '이날은 이렇게 했어!';
    if (view > k) return '이날 할 일 미리 보기야!';
    const { done, total } = progress(store.get(), k);
    if (total === 0) return '오늘은 할 일이 없어! 신나게 놀자!';
    if (done === total) return '오늘 할 일 끝! 최고야!';
    if (done === 0) return pick(CHEERS_START);
    return pick(CHEERS_MID).replace('{n}', done);
  }

  function cardHTML(t, checks, now) {
    const at = checks[t.id];
    const undo = view === k && at && canUndo(at, now);
    const pg = pagesFor(store.get(), t, view, k);
    return `<div class="task ${at ? 'done' : ''}" data-act="task" data-id="${esc(t.id)}" role="button" tabindex="0">
      <span class="task-icon">${esc(t.icon || '⭐')}</span>
      <span class="task-title">${esc(t.title)}${pg ? `<em class="task-pages">📖 ${pageLabel(pg)}</em>` : ''}${t.kind === 'once' ? '<small>오늘만</small>' : ''}</span>
      ${t.timer && !at && view === k ? `<button class="task-timer" data-act="timer" data-id="${esc(t.id)}">⏱ ${t.timer >= 60 ? t.timer / 60 + '분' : t.timer + '초'}${t.reps > 1 ? ` ×${t.reps}` : ''}</button>` : ''}
      ${undo ? `<button class="task-undo" data-act="undo" data-id="${esc(t.id)}">되돌리기 <b data-undo-at="${at}"></b></button>` : ''}
      <span class="task-check">${at ? '✔' : ''}</span>
    </div>`;
  }

  function paint() {
    const s = store.get();
    const tasks = tasksFor(s, view);
    const checks = checksFor(s, view);
    const now = Date.now();
    const { done, total } = progress(s, view);
    const st = todayStatus(s, view);
    const md = `${+view.slice(5, 7)}월 ${+view.slice(8)}일`;
    const dayWord = view === k ? '오늘' : view === addDays(k, -1) ? '어제' : view === addDays(k, 1) ? '내일' : '';
    const wp = wishProgress(s, 'todo');
    const tickets = wishesAvailable(s);
    const pct = total ? Math.round((done / total) * 100) : 0;

    root.innerHTML = `<div class="home">
      <aside class="home-side">
        <div class="home-date">${dayWord && view !== k ? `<small>${dayWord}</small> ` : ''}${koreanDate(view)}</div>
        <div class="buddy">
          <div class="bubble">${esc(bubbleText())}</div>
          ${characterHTML(total && done === total ? 'happy' : 'cheer', 'buddy-char')}
        </div>
        <div class="today-stickers" aria-label="오늘 받은 스티커">
          <div class="ts-label">${dayWord || '그날'} 스티커</div>
          <div class="ts-slots">
            <span class="ts ${st.todo ? 'on' : ''}" title="할 일 다 하기">${st.todo ? '⭐' : '☆'}<small>할 일</small></span>
            <span class="ts ${st.bonus ? 'on' : ''}" title="보너스 게임">${st.bonus ? '🏅' : '☆'}<small>게임</small></span>
          </div>
          <div class="ts-coins" data-act="go" data-to="shop/bag">🪙 <b>${s.coins}</b> 코인</div>
          <div class="ts-wish" data-act="go" data-to="board/todo">⭐ 소원까지 <b>${wp.inNext}</b> / 5${tickets ? ` · 🎟 <b>${tickets}</b>장!` : ''}</div>
        </div>
        <nav class="home-nav">
          <button class="nav-btn game" data-act="go" data-to="game"><span>🎮</span>보너스 게임</button>
          <button class="nav-btn eng" data-act="go" data-to="english"><span>🔤</span>영어 놀이</button>
          <button class="nav-btn shop" data-act="go" data-to="shop/bag"><span>🎒</span>가방·상점</button>
          <button class="nav-btn board" data-act="go" data-to="board"><span>⭐</span>스티커판</button>
        </nav>
      </aside>
      <main class="home-main">
        <header class="home-head">
          <div class="progress-wrap">
            <div class="progress-text"><b>${done}</b> / ${total} 했어요</div>
            <div class="progress"><i style="width:${pct}%"></i></div>
          </div>
          <button class="day-btn" data-act="day" data-d="-1" aria-label="이전날">◀ 이전날</button>
          <button class="day-btn" data-act="day" data-d="1" aria-label="다음날">다음날 ▶</button>
          <button class="edit-tasks ${view > k ? 'this-day' : ''}" data-act="editTasks" aria-label="할 일 바꾸기 (부모님)">✏️ ${view > k ? '이날 할 일 바꾸기' : '할 일 바꾸기'}</button>
          <button class="icon-btn ${s.music ? '' : 'off'}" data-act="music" aria-label="배경음악 켜기/끄기">🎵</button>
          <button class="icon-btn" data-act="sound" aria-label="효과음 켜기/끄기">${s.sound ? '🔊' : '🔇'}</button>
          <button class="icon-btn lock" data-hold="lock" data-act="lock" aria-label="부모 설정 (길게 누르기)">🔒<i class="hold-ring"></i></button>
        </header>
        ${view !== k ? `<div class="day-note">${view < k ? `${dayWord || md} 기록이에요. 체크는 오늘만 할 수 있어요.` : `${dayWord || md} 할 일 미리 보기예요. 체크는 그날 할 수 있어요.`} <button class="mini" data-act="day" data-d="0">오늘로 돌아가기</button></div>` : ''}
        <div class="tasks ${tasks.length > 6 ? 'many' : ''} ${view !== k ? 'preview' : ''}">
          ${tasks.length ? tasks.map((t) => cardHTML(t, checks, now)).join('') : '<div class="empty">오늘은 할 일이 없어요 🎉<br><small>엄마 아빠가 «✏️ 할 일 바꾸기»에서 넣어 줄 거예요</small></div>'}
        </div>
      </main>
    </div>`;
    tickUndo();
  }

  function tickUndo() {
    const now = Date.now();
    let any = false;
    for (const b of root.querySelectorAll('[data-undo-at]')) {
      const left = Math.ceil((+b.dataset.undoAt + UNDO_MS - now) / 1000);
      if (left <= 0) b.closest('.task-undo')?.remove();
      else {
        b.textContent = left;
        any = true;
      }
    }
    clearTimeout(undoTimer);
    if (any) undoTimer = setTimeout(tickUndo, 250);
  }

  async function doCheck(id) {
    const now = Date.now();
    const changed = store.update((s) => check(s, k, id, now));
    if (!changed) return;
    sound.play('check');
    const s = store.get();
    let gotSticker = false;
    let newWish = false;
    if (isAllDone(s, k)) {
      const before = wishProgress(s, 'todo').earned;
      gotSticker = store.update((st) => awardTodo(st, k, now) && earnTodoCoins(st) > 0);
      newWish = wishProgress(store.get(), 'todo').earned > before;
    }
    paint();
    const card = root.querySelector(`.task[data-id="${CSS.escape(id)}"]`);
    card?.classList.add('just');
    setMood(root.querySelector('.buddy'), 'happy');
    if (gotSticker) {
      await new Promise((r) => setTimeout(r, 450));
      const rewards = ['<span class="rw-icon">⭐</span> 할 일 판에 스티커 1개!', `<span class="rw-icon">🪙</span> 코인 +${{ ...DEFAULT_SHOP, ...s.shop }.perTodo}`];
      if (newWish) rewards.push('<span class="rw-icon">🎟</span> 할 일 판 5개 완성! 스티커판에서 소원을 적어 봐!');
      const st = todayStatus(store.get(), k);
      const v = await celebrate({
        title: '오늘 할 일 다 했다!',
        sub: '이준이 최고! 정말 멋져!',
        rewards,
        buttons: st.bonus
          ? [{ label: '좋아!', value: 'ok', cls: 'primary' }]
          : [
              { label: '좋아!', value: 'ok' },
              { label: '🎮 보너스 게임 하러 가기', value: 'game', cls: 'primary' },
            ],
      });
      if (v === 'game') return ctx.go('game');
      paint();
    }
  }

  // 되돌리기: 5초 안 버튼은 바로, 그 뒤에는 체크된 카드를 눌러 «취소할까?» 확인 후 (오늘 안에는 언제든)
  function doUndo(id) {
    const now = Date.now();
    const ok = store.update((s) => {
      const r = uncheck(s, k, id, now, { parent: true });
      if (r && revokeTodo(s, k, now, { anytime: true })) revokeTodoCoins(s);
      return r;
    });
    if (ok) {
      sound.play('undo');
      paint();
    }
  }

  async function askUndo(id) {
    const s = store.get();
    const t = tasksFor(s, k).find((x) => x.id === id);
    if (!t) return;
    const loseSticker = todayStatus(s, k).todo;
    sound.play('tap');
    const ok = await confirmBox(
      `«${esc(t.title)}» 체크를 취소할까?<br><small>잘못 눌렀을 때만 취소해요.${loseSticker ? '<br>오늘 받은 ⭐ 스티커와 코인도 같이 빠지고, 다시 다 하면 다시 받아요.' : ''}</small>`,
      '↩ 체크 취소',
      false,
      '그대로 두기',
    );
    if (ok) {
      doUndo(id);
      toast('체크를 취소했어요');
    }
  }

  async function openSettings(path = 'settings') {
    const lock = store.get().pinLock;
    const locked = Date.now() < lock.until;
    const pin = await pinPad({
      title: '부모님 확인',
      sub: locked ? `비밀번호를 여러 번 틀려서 ${Math.ceil((lock.until - Date.now()) / 60_000)}분 동안 잠겨 있어요` : '비밀번호 4자리를 눌러 주세요',
      forgot: true,
      check: (p) => {
        if (Date.now() < store.get().pinLock.until) return false;
        if (p === store.get().pin) return true;
        store.update((st) => {
          const l = st.pinLock;
          l.wrong++;
          if (l.wrong >= MAX_WRONG) {
            l.until = Date.now() + LOCK_STEPS[Math.min(l.level, LOCK_STEPS.length - 1)];
            l.level++;
            l.wrong = 0;
          }
        });
        return false;
      },
    });
    if (pin === FORGOT) {
      const np = await resetPin();
      if (!np) return;
      store.update((st) => {
        st.pin = np;
        st.pinLock = { wrong: 0, until: 0, level: 0 };
      });
      toast('새 비밀번호로 바꿨어요');
      unlockSettings();
      return ctx.go(path);
    }
    if (pin) {
      store.update((st) => (st.pinLock = { wrong: 0, until: 0, level: 0 }));
      unlockSettings();
      ctx.go(path);
    }
  }

  // 🔒 길게 누르기 (1초) — 아이가 실수로 열지 않게
  let holdT = null;
  // 🔒 길게 누르기 (1초). 태블릿은 0.5초쯤 누르면 브라우저가 «오른쪽 클릭 메뉴»를 띄우고
  // 터치를 가져가(pointercancel) 타이머가 끊겼다 → 메뉴를 막고, 메뉴가 뜨려는 순간도 «길게 누름»으로 친다.
  let held = false; // 길게 눌러 열었으면 뒤따르는 click 의 «꾹 누르세요» 안내를 건너뛴다
  const openFromHold = () => {
    clearTimeout(holdT);
    root.querySelector('.holding')?.classList.remove('holding');
    if (held) return;
    held = true;
    openSettings();
  };
  const onDown = (e) => {
    const b = e.target.closest('[data-hold=lock]');
    if (!b) return;
    held = false;
    b.classList.add('holding');
    holdT = setTimeout(openFromHold, 1000);
  };
  const onUp = () => {
    clearTimeout(holdT);
    root.querySelector('.holding')?.classList.remove('holding');
  };
  const onMenu = (e) => {
    e.preventDefault();
    if (e.target.closest('[data-hold=lock]') && root.querySelector('.holding')) openFromHold();
  };
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointerleave', onUp, true);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('contextmenu', onMenu);

  const off = delegate(root, {
    task(t, e) {
      if (e.target.closest('button')) return;
      if (view !== k) {
        toast(view < k ? '지난날은 바꿀 수 없어요' : '그날이 되면 체크할 수 있어요');
        return;
      }
      const id = t.dataset.id;
      const s = store.get();
      if (checksFor(s, k)[id]) {
        if (canUndo(checksFor(s, k)[id], Date.now())) return; // 5초 안에는 «되돌리기» 버튼으로
        askUndo(id);
        return;
      }
      doCheck(id);
    },
    undo: (b) => doUndo(b.dataset.id),
    async timer(b) {
      const t = tasksFor(store.get(), k).find((x) => x.id === b.dataset.id);
      if (!t) return;
      if (await runTimer(t)) doCheck(t.id);
    },
    go(b) {
      sound.play('tap');
      ctx.go(b.dataset.to);
    },
    sound() {
      store.update((s) => (s.sound = !s.sound));
      sound.play('tap');
      paint();
    },
    music() {
      store.update((s) => (s.music = !s.music));
      sound.refreshMusic();
      sound.play('tap');
      paint();
    },
    lock() {
      if (held) return (held = false);
      toast('🔒 부모님 설정: 1초 동안 꾹 누르고 있어 주세요');
    },
    day(b) {
      sound.play('tap');
      const d = Number(b.dataset.d);
      const next = d === 0 ? k : addDays(view, d);
      if (next < addDays(k, -60)) return toast('더 옛날 기록은 없어요');
      setView(next);
      paint();
    },
    editTasks() {
      sound.play('tap');
      // 다음날을 보고 있으면 그 날짜 편집 화면으로 바로 (지난날·오늘은 오늘 화면)
      openSettings(view > k ? `settings/tasks/${view}` : 'settings/tasks');
    },
  });

  paint();
  return () => {
    off();
    clearTimeout(undoTimer);
    clearTimeout(holdT);
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('contextmenu', onMenu);
    root.removeEventListener('pointerup', onUp);
    root.removeEventListener('pointerleave', onUp, true);
    root.removeEventListener('pointercancel', onUp);
  };
}
