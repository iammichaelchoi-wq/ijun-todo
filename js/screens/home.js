// 홈: 오늘 할 일 체크

import * as store from '../store.js';
import { tasksFor, checksFor, check, uncheck, isAllDone, progress, canUndo, UNDO_MS, addDays, pagesFor, pageLabel } from '../logic/day.js';
import { awardTodo, revokeTodo, todayStatus, wishProgress, wishesAvailable } from '../logic/stickers.js';
import { esc, delegate, koreanDate, toast, confirmBox, modal } from '../ui/dom.js';
import { characterHTML, setMood, palsHTML } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { runTimer } from '../ui/timer.js';
import { openTimer } from '../ui/countdown.js';
import { recordDiary, playClip, recordFree, openVoiceBox, listClips } from '../ui/voice.js';
import { clockText, bedtimeText } from '../logic/clock.js';
import { NAMETAGS, nameTagInner } from '../ui/nametag.js';
import { celebrate } from '../ui/celebrate.js';
import { praiseFor } from '../logic/praise.js';
import { isXmasSeason, xmasText, xmasMorningDue, takeXmasGift, hasXmasTag } from '../logic/xmas.js';
import { showXmasMorning } from '../ui/xmas-morning.js';
import { startSnow } from '../ui/snow.js';
import { starAward } from '../ui/star-award.js';
import { bioVerify } from '../ui/bio.js';
import { pinPad, resetPin, FORGOT } from '../ui/pinpad.js';
import { unlockSettings } from './settings.js';
import { APP_VERSION, APP_DATE } from '../version.js';
import { checkUpdate } from '../ui/update.js';
import { earnTodoCoins, revokeTodoCoins, DEFAULT_SHOP } from '../logic/shop.js';
import { streakInfo, payStreak, revokeStreak, nextMilestone, streakCoinsFor, bossOf, payBoss, revokeBoss, BOSS_COINS, ALL_DONE_BONUS, MAX_SHIELDS } from '../logic/quest.js';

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

  const xmasOn = () => store.get().xmasOn !== false && isXmasSeason();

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
      ${t.record && !at && view === k ? `<button class="task-timer task-rec" data-act="record" data-id="${esc(t.id)}">🎙 녹음</button>` : ''}
      ${t.record && at ? `<button class="task-timer task-play" data-act="play" data-id="${esc(t.id)}">▶ 듣기</button>` : ''}
      ${undo ? `<button class="task-undo" data-act="undo" data-id="${esc(t.id)}">되돌리기 <b data-undo-at="${at}"></b></button>` : ''}
      <span class="task-check">${at ? '✔' : ''}</span>
    </div>`;
  }

  function streakText(si) {
    if (si.todayDone) return `<b>${si.count}</b>일 연속!`;
    if (si.count === 0) return '오늘 다 하면 <b>1</b>일째!';
    return `<b>${si.count}</b>일 연속 · 오늘 하면 ${si.count + 1}일!`;
  }
  function questHTML(s) {
    const si = streakInfo(s, k);
    const b = bossOf(s, k);
    const pct = Math.round((b.left / b.hp) * 100);
    return `<div class="quest-row">
      <button class="streak-chip ${si.todayDone ? 'lit' : ''}" data-act="streak" aria-label="연속 기록">
        <span class="fl">🔥</span><span class="st-txt">${streakText(si)}</span>
        <span class="shields">${'🛡'.repeat(si.shields)}${'<i>🛡</i>'.repeat(MAX_SHIELDS - si.shields)}</span>
      </button>
      <button class="boss-card ${b.defeated ? 'down' : ''}" data-act="boss" aria-label="이번 주 보스">
        <span class="boss-face">${b.defeated ? '👑' : b.emoji}</span>
        <span class="boss-info">
          <span class="boss-name">${b.defeated ? '보스를 물리쳤어! 👑' : `⚔ ${esc(b.name)}`}<small>${b.defeated ? '다음 주 월요일에 새 보스' : b.daysLeft === 1 ? '오늘까지!' : `${b.daysLeft}일 남음`}</small></span>
          <span class="boss-hp"><i style="width:${pct}%"></i><b>보스 체력 ❤ ${b.left}</b></span>
          ${b.defeated ? '' : `<span class="boss-hint">할 일 1개 = 공격 1번 · 눌러서 보기</span>`}
        </span>
      </button>
    </div>`;
  }
  /** 보스 설명 창 — 어떻게 때리는지, 오늘 다 하면 얼마나 깎이는지 */
  async function showBoss(intro = false) {
    const b = bossOf(store.get(), k);
    const W = ['월', '화', '수', '목', '금', '토', '일'];
    const row = b.days
      .map((d, i) => `<span class="bd ${d.date === k ? 'today' : ''} ${d.before ? 'off' : ''}"><small>${W[i]}</small>${d.before || d.date > k ? '·' : d.hit + d.bonus ? `⚔${d.hit + d.bonus}` : '-'}</span>`)
      .join('');
    const pct = Math.round((b.left / b.hp) * 100);
    const after = Math.max(0, b.left - b.todayGain);
    const todayLine = b.defeated
      ? '이번 주 보스는 물리쳤어! 다음 주 월요일에 새 보스가 와요.'
      : b.todayLeft
        ? `오늘 남은 할 일 <b>${b.todayLeft}개</b>를 다 하면 체력 <b>-${b.todayGain}</b> → ${after === 0 ? '<b class="win">오늘 물리칠 수 있어!</b>' : `<b>${after}</b> 남아요`}`
        : `오늘 할 일은 다 했어! ${b.daysLeft > 1 ? '내일 또 공격하자!' : ''}`;
    const v = await modal(
      `<div class="bm">
        ${intro ? `<div class="bm-intro">${b.firstWeek ? '새 모험 시작!' : '새로운 보스가 나타났다!'}</div>` : ''}
        <div class="bm-face">${b.defeated ? '👑' : b.emoji}</div>
        <div class="bm-name">${esc(b.name)}</div>
        <div class="bm-hp"><i style="width:${pct}%"></i><b>보스 체력 ❤ ${b.left} / ${b.hp}</b></div>
        <ul class="bm-rules">
          <li><span>✅</span> 할 일 <b>1개</b> 하면 → 보스를 <b>1번</b> 때려요 (체력 -1)</li>
          <li><span>⭐</span> 그날 할 일을 <b>다</b> 하면 → 필살기! (체력 <b>-${ALL_DONE_BONUS}</b> 더)</li>
          <li><span>👑</span> ${b.daysLeft === 1 ? '<b>오늘 밤까지</b>' : '<b>일요일</b>까지'} 체력을 0으로 만들면 → 보스 왕관 + 코인 ${BOSS_COINS}</li>
        </ul>
        <div class="bm-today">${todayLine}</div>
        <div class="boss-days">${row}</div>
      </div>`,
      {
        cls: 'boss-modal',
        buttons: b.todayLeft && !b.defeated ? [{ label: '닫기', value: false }, { label: '⚔ 할 일 하러 가기', value: 'go', cls: 'primary' }] : [{ label: '좋아!', value: false, cls: 'primary' }],
      },
    );
    if (v === 'go') {
      // 아직 안 한 할 일을 반짝여서 알려 준다
      const first = root.querySelector('.task:not(.done)');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      root.querySelectorAll('.task:not(.done)').forEach((el) => {
        el.classList.remove('nudge');
        void el.offsetWidth;
        el.classList.add('nudge');
      });
    }
  }

  async function bossCelebrate(boss) {
    await celebrate({
      title: '이번 주 보스를 물리쳤다!',
      sub: `${boss.name}을(를) 쓰러뜨렸어! 할 일로 이긴 진짜 용사!`,
      rewards: [`<span class="rw-icon">👑</span> 보스 왕관 획득! (가방에 있어)`, `<span class="rw-icon">🪙</span> 코인 +${BOSS_COINS}`],
      buttons: [{ label: '야호!', value: 'ok', cls: 'primary' }],
    });
    paint();
  }
  // 체크하면 보스 카드가 흔들리고 «-n» 이 뜬다
  function hitBoss(n) {
    const card = root.querySelector('.boss-card');
    if (!card || n <= 0) return;
    card.classList.remove('hit');
    void card.offsetWidth;
    card.classList.add('hit');
    const pop = document.createElement('b');
    pop.className = 'boss-pop';
    pop.textContent = n > 1 ? `-${n} 필살!` : `-${n}`;
    card.appendChild(pop);
    setTimeout(() => pop.remove(), 1100);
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
        <button class="nametag nt-${esc(s.nameTag || 'school')}" data-act="nametag" aria-label="명찰 바꾸기">${nameTagInner(s.nameTag, s.childName || '최이준')}</button>
        <div class="clock-box">
          <div class="clock-row"><b class="clock" data-clock>${clockText(new Date())}</b></div>
          <div class="tool-row"><button class="kt-btn" data-act="timerOpen">⏱ 타이머</button><button class="kt-btn" data-act="recFree">🎙 녹음</button><button class="kt-btn" data-act="voiceBox">🎧 녹음함</button></div>
          ${s.bedtimeOn !== false ? `<div class="bedtime" data-bed>${bedtimeText(new Date(), s.bedtime || '21:00')}</div>` : ''}
          ${xmasOn() ? `<button class="xmas-line" data-act="santa">${xmasText(new Date())} · <span>🎅 선물 말하기</span></button>` : ''}
        </div>
        <div class="home-date">${dayWord && view !== k ? `<small>${dayWord}</small> ` : ''}${koreanDate(view)}<button class="app-ver" data-act="ver" aria-label="새 버전 확인">${APP_VERSION} · ${+APP_DATE.slice(5, 7)}월 ${+APP_DATE.slice(8)}일 업데이트</button></div>
        <div class="buddy">
          <div class="bubble">${esc(bubbleText())}</div>
          <div class="buddy-stage">${characterHTML(total && done === total ? 'happy' : 'cheer', 'buddy-char')}${palsHTML()}</div>
        </div>
        <div class="today-stickers" aria-label="오늘 받은 스티커">
          <div class="ts-label">${dayWord || '그날'} 스티커</div>
          <div class="ts-slots">
            <span class="ts ${st.todo ? 'on' : ''} ${!st.todo && view === k && pendingDay() === k ? 'wait' : ''}" title="할 일 다 하기">${st.todo ? '⭐' : !st.todo && view === k && pendingDay() === k ? '⏳' : '☆'}<small>${!st.todo && view === k && pendingDay() === k ? '검사 대기' : '할 일'}</small></span>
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
        ${view === k && pendingDay() ? `<div class="inspect-bar"><span class="ib-star">⭐</span><span class="ib-txt">${pendingDay() === k ? '오늘' : '어제'} 할 일 다 했어! 엄마한테 검사 받으면 별을 받아요<small>엄마(아빠)가 비밀번호를 누르고 확인해요</small></span><button class="btn primary" data-act="inspect">👩 검사 받기</button></div>` : ''}
        ${view === k ? questHTML(s) : ''}
        ${view !== k ? `<div class="day-note">${view < k ? `${dayWord || md} 기록이에요. 체크는 오늘만 할 수 있어요.` : `${dayWord || md} 할 일 미리 보기예요. 체크는 그날 할 수 있어요.`} <button class="mini" data-act="day" data-d="0">오늘로 돌아가기</button></div>` : ''}
        <div class="tasks ${tasks.length > 6 ? 'many' : ''} ${view !== k ? 'preview' : ''}" style="--rows:${Math.max(4, Math.ceil(tasks.length / 2))}">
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

  const needsApproval = () => store.get().requireApproval !== false;
  /** 다 했는데 아직 엄마 검사를 안 받은 날 (오늘, 없으면 어제) */
  function pendingDay() {
    const s = store.get();
    if (!needsApproval()) return null;
    const start = s.approvalStart || k;
    for (const d of [k, addDays(k, -1)]) if (d >= start && isAllDone(s, d) && !s.days[d]?.todo) return d;
    return null;
  }

  async function startRecord(task) {
    if (view !== k) return;
    sound.play('tap');
    if (await recordDiary(task, k)) doCheck(task.id);
  }

  async function doCheck(id) {
    const now = Date.now();
    const bossBeforeLeft = bossOf(store.get(), k).left;
    const changed = store.update((s) => check(s, k, id, now));
    if (!changed) return;
    sound.play('check');
    const allDone = isAllDone(store.get(), k);
    const bossWon = store.update((st) => payBoss(st, k, now));
    const boss = bossOf(store.get(), k);
    paint();
    hitBoss(bossBeforeLeft - boss.left);
    const card = root.querySelector(`.task[data-id="${CSS.escape(id)}"]`);
    card?.classList.add('just');
    setMood(root.querySelector('.buddy'), 'happy');
    if (bossWon) {
      await new Promise((r) => setTimeout(r, 700));
      await bossCelebrate(boss);
    }
    if (!allDone) return;
    await new Promise((r) => setTimeout(r, 450));
    if (!needsApproval()) return grantStar(k, true);
    const pr = praiseFor(k, store.get().childName);
    const v = await celebrate({
      title: pr.title,
      sub: `${pr.line}\n이제 엄마(아빠)한테 검사 받자! 통과하면 ⭐ 별을 받아요.`,
      fx: 'cheer',
      big: true,
      rewards: ['<span class="rw-icon">👩</span> 엄마가 비밀번호를 누르고 하나씩 확인해요'],
      buttons: [
        { label: '나중에', value: 'later' },
        { label: '👩 엄마 검사 받기', value: 'inspect', cls: 'primary' },
      ],
    });
    if (v === 'inspect') inspect(k);
  }

  /** 엄마 검사: 비밀번호 → 하나씩 «잘했어 / 다시 하기» → 모두 잘했으면 별 */
  async function inspect(day) {
    const ok = await parentPin('👩 엄마 검사', `${day === k ? '오늘' : '어제'} 할 일을 확인해 주세요 · 비밀번호 4자리`, { bio: true });
    if (!ok) return;
    const s = store.get();
    const tasks = tasksFor(s, day);
    const redo = new Set();
    const v = await modal(
      `<h2>${day === k ? '오늘' : '어제'} 할 일 검사</h2>
      <p class="help">제대로 못 한 것은 «다시 하기»를 눌러 주세요. 모두 잘했으면 별을 줘요.</p>
      <ul class="insp-list">${tasks
        .map((t) => `<li data-id="${esc(t.id)}"><span>${esc(t.icon || '⭐')}</span><span class="it">${esc(t.title)}</span>${t.record ? `<button type="button" class="insp-play" data-play="${esc(t.id)}">▶ 듣기</button>` : ''}<button type="button" data-redo="${esc(t.id)}">✔ 잘했어</button></li>`)
        .join('')}</ul>`,
      {
        cls: 'inspect-modal',
        buttons: [
          { label: '닫기', value: false },
          { label: '⭐ 별 주기', value: true, cls: 'primary' },
        ],
        onMount(m) {
          const okBtn = m.querySelector('.modal-btns .primary');
          m.querySelector('.insp-list').addEventListener('click', (e) => {
            const pl = e.target.closest('[data-play]');
            if (pl) {
              playClip(day, pl.dataset.play).then((ok) => ok || toast('녹음이 없어요'));
              return;
            }
            const b = e.target.closest('[data-redo]');
            if (!b) return;
            const id = b.dataset.redo;
            if (redo.has(id)) redo.delete(id);
            else redo.add(id);
            const on = redo.has(id);
            b.textContent = on ? '↩ 다시 하기' : '✔ 잘했어';
            b.closest('li').classList.toggle('redo', on);
            okBtn.textContent = redo.size ? `↩ 다시 하기 ${redo.size}개 보내기` : '⭐ 별 주기';
            sound.play('tap');
          });
        },
      },
    );
    if (!v) return;
    if (redo.size) {
      store.update((st) => {
        for (const id of redo) uncheck(st, day, id, Date.now(), { parent: true });
        revokeBoss(st, k);
      });
      paint();
      toast(`다시 할 것 ${redo.size}개! 다 하고 또 검사 받자 💪`, 3500);
      return;
    }
    grantStar(day);
  }

  /** 별(⭐ 스티커) + 코인 + 연속 기록 + 보스 필살 — 검사 통과(또는 검사 끈 경우 다 했을 때) */
  async function grantStar(day, justDone = false) {
    const now = Date.now();
    const bossBeforeLeft = bossOf(store.get(), k).left;
    const before = wishProgress(store.get(), 'todo').earned;
    const got = store.update((st) => awardTodo(st, day, now) && earnTodoCoins(st) > 0);
    if (!got) return;
    const newWish = wishProgress(store.get(), 'todo').earned > before;
    const streak = store.update((st) => payStreak(st, day));
    const bossWon = store.update((st) => payBoss(st, k, now));
    const boss = bossOf(store.get(), k);
    if (needsApproval()) await starAward({ title: '엄마 검사 통과! ⭐' });
    paint();
    hitBoss(bossBeforeLeft - boss.left);
    if (bossWon) {
      await new Promise((r) => setTimeout(r, 600));
      await bossCelebrate(boss);
    }
    const s = store.get();
    const rewards = ['<span class="rw-icon">⭐</span> 할 일 판에 별 스티커 1개!', `<span class="rw-icon">🪙</span> 코인 +${{ ...DEFAULT_SHOP, ...s.shop }.perTodo}`];
    if (streak.count && day === k) {
      rewards.push(
        streak.coins
          ? `<span class="rw-icon">🔥</span> ${streak.count}일 연속! 코인 +${streak.coins} 더!`
          : `<span class="rw-icon">🔥</span> ${streak.count}일 연속! ${nextMilestone(streak.count)}일이 되면 코인 +${streakCoinsFor(nextMilestone(streak.count))}`,
      );
    } else if (streak.coins) rewards.push(`<span class="rw-icon">🔥</span> 연속 기록 코인 +${streak.coins}`);
    if (!bossWon && !boss.defeated) rewards.push(`<span class="rw-icon">⚔</span> 필살 공격! 보스 체력 ${boss.left} 남았어`);
    if (newWish) rewards.push('<span class="rw-icon">🎟</span> 할 일 판 5개 완성! 스티커판에서 소원을 적어 봐!');
    const st = todayStatus(s, k);
    const v = await celebrate({
      title: needsApproval() ? '⭐ 별을 받았다!' : praiseFor(day, s.childName).title,
      sub: needsApproval() ? '엄마 검사까지 통과! 정말 멋져!' : praiseFor(day, s.childName).line,
      fx: justDone ? 'cheer' : 'win',
      big: justDone,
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

  // 되돌리기: 5초 안 버튼은 바로, 그 뒤에는 체크된 카드를 눌러 «취소할까?» 확인 후 (오늘 안에는 언제든)
  function doUndo(id) {
    const now = Date.now();
    const ok = store.update((s) => {
      const r = uncheck(s, k, id, now, { parent: true });
      if (r && revokeTodo(s, k, now, { anytime: true })) {
        revokeTodoCoins(s);
        revokeStreak(s, k);
      }
      if (r) revokeBoss(s, k);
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
      `«${esc(t.title)}» 체크를 취소할까?<br><small>잘못 눌렀을 때만 취소해요. 보스 공격도 같이 취소돼요.${loseSticker ? '<br>오늘 받은 ⭐ 스티커와 코인도 같이 빠지고, 다시 다 하면 다시 받아요.' : ''}</small>`,
      '↩ 체크 취소',
      false,
      '그대로 두기',
    );
    if (ok) {
      doUndo(id);
      toast('체크를 취소했어요');
    }
  }

  // 비밀번호 확인 (틀리면 잠금 단계가 올라간다) — 설정 열기·엄마 검사가 같이 쓴다
  function pinCheck(p) {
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
  }
  const lockedSub = () => {
    const lock = store.get().pinLock;
    return Date.now() < lock.until ? `비밀번호를 여러 번 틀려서 ${Math.ceil((lock.until - Date.now()) / 60_000)}분 동안 잠겨 있어요` : '';
  };
  async function parentPin(title, sub, { bio = false } = {}) {
    // 지문을 등록해 두었으면 지문 먼저 (취소하거나 안 되면 비밀번호로)
    const bioId = bio && store.get().bioId;
    if (bioId) {
      toast('👆 엄마 지문을 대 주세요', 2500);
      if (await bioVerify(bioId)) return true;
      toast('지문이 안 되면 비밀번호를 눌러 주세요', 2500);
    }
    const pin = await pinPad({ title, sub: lockedSub() || sub, check: pinCheck });
    if (!pin) return false;
    store.update((st) => (st.pinLock = { wrong: 0, until: 0, level: 0 }));
    return true;
  }

  async function openSettings(path = 'settings') {
    const pin = await pinPad({
      title: '부모님 확인',
      sub: lockedSub() || '비밀번호 4자리를 눌러 주세요',
      forgot: true,
      check: pinCheck,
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
      const task = tasksFor(s, k).find((x) => x.id === id);
      if (task?.record) {
        startRecord(task);
        return;
      }
      doCheck(id);
    },
    record(b) {
      const t = tasksFor(store.get(), k).find((x) => x.id === b.dataset.id);
      if (t) startRecord(t);
    },
    async play(b) {
      sound.play('tap');
      if (!(await playClip(view, b.dataset.id))) toast('녹음이 없어요');
    },
    async nametag() {
      sound.play('tap');
      const s = store.get();
      const name = s.childName || '최이준';
      const v = await modal(
        `<h2>🏷 명찰 고르기</h2>
        <div class="nt-pick">${NAMETAGS.filter((t) => !t.locked || hasXmasTag(s)).map((t) => `<button type="button" class="nt-opt ${t.id === (s.nameTag || 'school') ? 'on' : ''}" data-nt="${t.id}"><span class="nametag nt-${t.id}">${nameTagInner(t.id, name)}</span><small>${esc(t.name)}</small></button>`).join('')}</div>`,
        {
          cls: 'nt-modal',
          buttons: [{ label: '닫기', value: null }],
          onMount(m, close) {
            m.querySelector('.nt-pick').addEventListener('click', (e) => {
              const b = e.target.closest('[data-nt]');
              if (b) close(b.dataset.nt);
            });
          },
        },
      );
      if (!v || v === s.nameTag) return;
      store.update((st) => (st.nameTag = v));
      sound.play('sticker');
      paint();
      root.querySelector('.nametag')?.classList.add('nt-new');
    },
    timerOpen() {
      sound.play('tap');
      openTimer();
    },
    async recFree() {
      sound.play('tap');
      if (await recordFree()) {
        sound.play('sticker');
        toast('🎧 녹음함에 넣었어요!');
      }
    },
    voiceBox() {
      sound.play('tap');
      openVoiceBox();
    },
    async santa() {
      sound.play('tap');
      if (await recordFree('santa')) {
        sound.play('sticker');
        toast('🎅 산타 할아버지께 잘 전해 줄게!', 3000);
      }
    },
    undo: (b) => doUndo(b.dataset.id),
    inspect() {
      sound.play('tap');
      const d = pendingDay();
      if (d) inspect(d);
    },
    async ver() {
      toast('새 버전이 있는지 확인하고 있어요…');
      const r = await checkUpdate();
      if (r.state === 'latest') toast(`최신 버전이에요 (${APP_VERSION})`);
      else if (r.state === 'offline') toast('인터넷이 연결되지 않아 확인하지 못했어요');
      else if (r.state === 'stuck') toast(`새 버전(${r.latest})을 받지 못했어요. 앱을 완전히 닫았다가 다시 열어 주세요`, 5000);
    },
    streak() {
      sound.play('tap');
      const si = streakInfo(store.get(), k);
      const m = nextMilestone(si.count);
      celebrate({
        title: `🔥 ${si.count}일 연속`,
        sub: '할 일을 다 한 날이 이어지면 불꽃이 커져요!',
        mood: 'cheer',
        rewards: [
          `<span class="rw-icon">🎯</span> ${m}일이 되면 코인 +${streakCoinsFor(m)}`,
          `<span class="rw-icon">🛡</span> 방패 ${si.shields}개 — 하루 빠뜨려도 방패가 막아 줘요 (7일마다 1개, 최대 ${MAX_SHIELDS}개)`,
          `<span class="rw-icon">🏆</span> 최고 기록 ${si.best}일`,
        ],
        buttons: [{ label: '알겠어!', value: 'ok', cls: 'primary' }],
        quiet: true,
      });
    },
    boss() {
      sound.play('tap');
      showBoss();
    },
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

  // 할 일을 바꿔서(예: 부모가 이번 주 할 일을 줄임) 체크 없이 보스 체력이 0이 됐거나 다시 생겼을 때도 맞춰 준다
  const lateWin = store.update((st) => {
    if (!st.questStart) st.questStart = k; // 보스·연속 기록을 처음 본 날 (첫 주는 이날부터 센다)
    if (!st.approvalStart) st.approvalStart = k; // 엄마 검사를 시작한 날 (그 전 날은 검사 대기로 안 띄움)
    revokeBoss(st, k);
    return payBoss(st, k, Date.now());
  });
  paint();
  const week = bossOf(store.get(), k).week;
  const introNeeded = store.get().bossSeen !== week && !lateWin;
  let lateT = lateWin
    ? setTimeout(() => bossCelebrate(bossOf(store.get(), k)), 500)
    : introNeeded
      ? setTimeout(() => {
          if (document.querySelector('.modal-back, .celebrate, .xm-back') || (location.hash.replace(/^#\/?/, '').split('/')[0] || 'home') !== 'home') return;
          store.update((st) => (st.bossSeen = week));
          showBoss(true);
        }, 700)
      : null;
  // 시계·잠자기까지: 다시 그리지 않고 글자만 바꾼다
  const clockT = setInterval(() => {
    const now = new Date();
    const c = root.querySelector('[data-clock]');
    if (c) c.textContent = clockText(now);
    const b = root.querySelector('[data-bed]');
    if (b) b.innerHTML = bedtimeText(now, store.get().bedtime || '21:00');
  }, 10_000);
  const stopSnow = xmasOn() ? startSnow() : () => {};
  // 🎅 크리스마스 아침 깜짝 선물 (25·26일 처음 열 때 한 번)
  const xmasT = xmasMorningDue(store.get())
    ? setTimeout(async () => {
        if (document.querySelector('.xm-back')) return;
        const santaHeard = (await listClips()).some((c) => c.kind === 'santa');
        await showXmasMorning({
          name: store.get().childName,
          santaHeard,
          onOpen: () => store.update((st) => takeXmasGift(st)),
        });
        paint();
      }, 300)
    : null;
  return () => {
    clearTimeout(xmasT);
    stopSnow();
    clearInterval(clockT);
    clearTimeout(lateT);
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
