// 부모 설정 (비밀번호로 잠김)

import * as store from '../store.js';
import { newId } from '../store.js';
import { tasksFor, checksFor, check, uncheck, isAllDone, routinesOn, isSkipped, toggleSkip, copyOnceTo, addDays, weekday, routinesOnWeekday, removeWeekday, copyWeekday, pagesFor, pageLabel, setPages, pageInt } from '../logic/day.js';
import { wishProgress, adjustManual, awardTodo, PER_WISH, BOARDS, boardOf, grantWish, resetStickers } from '../logic/stickers.js';
import { DEFAULT_RATIO } from '../logic/quiz-math.js';
import { WORDS, PHRASES } from '../data/words.js';
import { SENTENCES } from '../data/sentences.js';
import { PRESETS, ICONS } from '../data/icons.js';
import { esc, delegate, modal, confirmBox, toast, dayName, download, koreanDate } from '../ui/dom.js';
import { choosePin } from '../ui/pinpad.js';
import { bioSupported, bioRegister, bioVerify } from '../ui/bio.js';
import { listClips, deleteClip, clearClips, kindOf, secLabel } from '../ui/voice.js';
import { clockText } from '../logic/clock.js';
import { showXmasMorning } from '../ui/xmas-morning.js';
import { toriSVG, TORI_MOODS } from '../ui/tori.js';
import { loadCharacters, folderStatus, packCount, FOLDER_NAMES, MOODS, MONSTER_FILES, PAL_FILES } from '../ui/character.js';
import { hasPackKey, setPackKey, clearPackKey } from '../ui/pack.js';
import { listImages, putImage, deleteImage, clearImages, shrink, blobToDataURL, dataURLToBlob } from '../ui/images.js';
import { ITEMS } from './play.js';
import { adjustCoins, equipped, gameCoinsOn, DEFAULT_SHOP, WEAPONS, CARS, owns } from '../logic/shop.js';

let unlocked = false;
export const unlockSettings = () => (unlocked = true);

const TABS = [
  ['tasks', '📝 할 일'],
  ['checks', '✅ 오늘 체크'],
  ['stickers', '⭐ 스티커·코인'],
  ['game', '🎮 게임'],
  ['english', '🔤 영어'],
  ['character', '🐱 캐릭터'],
  ['backup', '💾 백업·비밀번호'],
];
const TIMER_OPTS = [0, 30, 60, 120, 180, 300];
const timerLabel = (s) => (s === 0 ? '없음' : s < 60 ? `${s}초` : `${s / 60}분`);
const MOOD_KO = { all: '모든 상황', happy: '기뻐하기', cheer: '응원하기', think: '생각하기', sad: '아쉬워하기', pal: '🤝 옆 친구 (캐릭터 옆에 작게)', monster: '👾 몬스터 (게임의 적)', boss: '👹 보스 몬스터 (마지막 적)' };

export default function settings(root, ctx, args) {
  if (!unlocked) {
    ctx.go('home');
    return;
  }
  let tab = TABS.some(([id]) => id === args[0]) ? args[0] : 'tasks';
  const k = ctx.today();
  // 할 일 탭에서 보고 있는 날 (오늘부터 7일). 주소에 #/settings/tasks/2026-12-01 처럼 올 수도 있다
  let planWd = weekday(k); // 요일별 할 일에서 보고 있는 요일 (0=일)
  let planDay = /^\d{4}-\d{2}-\d{2}$/.test(args[1] || '') && args[1] >= k ? args[1] : k;

  // ───────── 할 일 ─────────
  const daysText = (d) => (!d || d.length === 7 || d.length === 0 ? '매일' : d.slice().sort().map(dayName).join('·'));
  const bookText = (t) => (t.pages ? ` · 📖 하루 ${pageInt(t.pages.per)}쪽 · 다음 P${pageInt(t.pages.next)}` : '');
  const timerText = (t) => (t.timer ? ` · ⏱ ${timerLabel(t.timer)}${t.reps > 1 ? ` ×${t.reps}` : ''}` : '') + (t.record ? ' · 🎙 녹음' : '');
  const dayLabel = (d) => (d === k ? '오늘' : d === addDays(k, 1) ? '내일' : `${+d.slice(5, 7)}/${+d.slice(8)}`);

  function tasksTab() {
    const s = store.get();
    let first = k; // 7칸 안에 보고 있는 날이 들어오게
    while (addDays(first, 6) < planDay) first = addDays(first, 1);
    const strip = Array.from({ length: 7 }, (_, i) => addDays(first, i))
      .map((d) => {
        const n = tasksFor(s, d).length;
        return `<button class="pday ${d === planDay ? 'on' : ''}" data-act="planDay" data-d="${d}"><b>${dayLabel(d)}</b><small>${dayName(weekday(d))} · ${n}개</small></button>`;
      })
      .join('');
    // 그날 목록: 매일 루틴(뺄 수 있음) + 그날만 할 일
    const routineRows = routinesOn(s, planDay)
      .map((t) => {
        const off = isSkipped(s, planDay, t.id);
        const pg = off ? null : pagesFor(s, t, planDay, k);
        return `<li class="set-row ${off ? 'skipped' : ''}">
          <span class="row-icon">${esc(t.icon)}</span>
          <span class="row-main"><b>${esc(t.title)}${pg ? ` <span class="row-pages">${pageLabel(pg)}</span>` : ''}</b><small>반복 (${daysText(t.days)})${timerText(t)}${pg ? (pg.done ? ' · 📖 이 쪽 다 했어요' : pg.set ? ' · 📖 이날 쪽을 바꿨어요' : ` · 📖 예상 (하루 ${pageInt(t.pages.per)}쪽)`) : ''}${off ? ' · 이날은 빼요' : ''}</small></span>
          ${pg && !pg.done ? `<button class="mini strong" data-act="pages" data-id="${t.id}">쪽 바꾸기</button>` : ''}
          <button class="mini" data-act="skip" data-id="${t.id}">${off ? '다시 넣기' : '이날 빼기'}</button>
        </li>`;
      })
      .join('');
    const onceRows = s.todayTasks
      .filter((t) => t.date === planDay)
      .map(
        (t) => `<li class="set-row">
          <span class="row-icon">${esc(t.icon)}</span>
          <span class="row-main"><b>${esc(t.title)}</b><small>${dayLabel(planDay)}만${timerText(t)}</small></span>
          <button class="mini" data-act="edit" data-kind="once" data-id="${t.id}">수정</button>
          <button class="mini del" data-act="del" data-kind="once" data-id="${t.id}" aria-label="삭제">🗑</button>
        </li>`,
      )
      .join('');
    const hasOnce = s.todayTasks.some((t) => t.date === planDay);
    const next = addDays(planDay, 1);
    const WEEK = [1, 2, 3, 4, 5, 6, 0];
    const wdStrip = WEEK.map(
      (d) => `<button class="pday ${d === planWd ? 'on' : ''}" data-act="planWd" data-wd="${d}"><b>${dayName(d)}요일</b><small>${routinesOnWeekday(s, d).length}개</small></button>`,
    ).join('');
    const wdRows = routinesOnWeekday(s, planWd)
      .map(
        (t) => `<li class="set-row">
          <span class="row-icon">${esc(t.icon)}</span>
          <span class="row-main"><b>${esc(t.title)}</b><small>${daysText(t.days)}${timerText(t)}${bookText(t)}</small></span>
          <button class="mini" data-act="edit" data-kind="routine" data-id="${t.id}">수정</button>
          <button class="mini" data-act="wdRemove" data-id="${t.id}">${dayName(planWd)}요일에서 빼기</button>
        </li>`,
      )
      .join('');
    return `
      <section class="set-sec">
        <h2>요일별 할 일 <small>요일마다 목록을 정해 두면 매주 그 요일에 자동으로 나와요</small></h2>
        <div class="pdays">${wdStrip}</div>
        <h3 class="plan-title">매주 ${dayName(planWd)}요일 할 일 <b>${routinesOnWeekday(s, planWd).length}개</b></h3>
        <ul class="set-list">${wdRows || '<li class="muted">없어요</li>'}</ul>
        <p class="hint">${dayName(planWd)}요일에 추가 — 누르면 바로 들어가요 (매주 ${dayName(planWd)}요일)</p>
        <div class="presets">${PRESETS.map((p, i) => `<button class="preset" data-act="wdPreset" data-i="${i}"><span>${p.icon}</span>${esc(p.title)}</button>`).join('')}</div>
        <div class="btn-row">
          <button class="btn primary" data-act="wdNew">＋ ${dayName(planWd)}요일 할 일 직접 쓰기</button>
        </div>
        <p class="hint">${dayName(planWd)}요일 목록을 다른 요일에도 똑같이 넣기</p>
        <div class="btn-row">${WEEK.filter((d) => d !== planWd)
          .map((d) => `<button class="mini" data-act="wdCopy" data-wd="${d}">→ ${dayName(d)}</button>`)
          .join('')}<button class="mini" data-act="wdCopy" data-wd="weekdays">→ 평일 전체</button></div>
      </section>
      <section class="set-sec" id="plan-date">
        <h2>날짜별로 바꾸기 <small>특별한 날만: 그날만 빼거나, 그날만 할 일을 넣어요</small></h2>
        <div class="pdays">${strip}</div>
        <h3 class="plan-title">${dayLabel(planDay)} (${koreanDate(planDay)}) 이준이 화면에 나올 할 일 <b>${tasksFor(s, planDay).length}개</b></h3>
        <ul class="set-list">${routineRows}${onceRows}${routineRows || onceRows ? '' : '<li class="muted">없어요</li>'}</ul>
        <p class="hint">${dayLabel(planDay)}만 할 일 추가 — 누르면 바로 들어가요</p>
        <div class="presets">${PRESETS.map((p, i) => `<button class="preset" data-act="preset" data-i="${i}"><span>${p.icon}</span>${esc(p.title)}</button>`).join('')}</div>
        <div class="btn-row">
          <button class="btn primary" data-act="new">＋ ${dayLabel(planDay)} 할 일 직접 쓰기</button>
          ${hasOnce ? `<button class="btn" data-act="copyNext">📋 ${dayLabel(planDay)}만 할 일 → ${dayLabel(next)}로 복사</button>` : ''}
        </div>
      </section>
      <section class="set-sec">
        <h2>전체 반복 할 일 · 순서 <small>위에서 정한 요일별 할 일이 모두 여기 있어요 · 아이 화면에 이 순서로 나와요</small></h2>
        <ul class="set-list">${s.routines
          .map(
            (t, i) => `<li class="set-row">
          <span class="row-icon">${esc(t.icon)}</span>
          <span class="row-main"><b>${esc(t.title)}</b><small>${daysText(t.days)}${timerText(t)}${bookText(t)}</small></span>
          <button class="mini" data-act="move" data-id="${t.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="위로">▲</button>
          <button class="mini" data-act="move" data-id="${t.id}" data-d="1" ${i === s.routines.length - 1 ? 'disabled' : ''} aria-label="아래로">▼</button>
          <button class="mini" data-act="edit" data-kind="routine" data-id="${t.id}">수정</button>
          <button class="mini del" data-act="del" data-kind="routine" data-id="${t.id}" aria-label="삭제">🗑</button>
        </li>`,
          )
          .join('') || '<li class="muted">없어요</li>'}</ul>
        <button class="btn" data-act="newRoutine">＋ 반복 할 일 추가 (요일 고르기)</button>
      </section>`;
  }

  async function editTask(kind, existing, days = [0, 1, 2, 3, 4, 5, 6]) {
    const t = existing ? { ...existing } : { title: '', icon: '⭐', days, timer: 0, reps: 1, record: 0, date: planDay };
    const isNew = !existing;
    const res = await modal(
      `<h2>${isNew ? '할 일 추가' : '할 일 수정'}</h2>
       ${isNew ? `<div class="seg"><label><input type="radio" name="kind" value="routine" ${kind === 'routine' ? 'checked' : ''}> 매주 반복 (요일)</label>
         <label><input type="radio" name="kind" value="once" ${kind === 'once' ? 'checked' : ''}> 정한 날짜에만</label></div>` : ''}
       <label class="fld">이름<input name="title" maxlength="40" value="${esc(t.title)}" placeholder="예: 줄넘기 100번"></label>
       <div class="fld">아이콘 <span class="icon-now">${esc(t.icon)}</span>
         <div class="icon-grid">${ICONS.map((ic) => `<button type="button" class="ic ${ic === t.icon ? 'on' : ''}" data-ic="${ic}">${ic}</button>`).join('')}</div></div>
       <div class="fld only-routine">요일 <div class="days">${[1, 2, 3, 4, 5, 6, 0]
         .map((d) => `<label class="day"><input type="checkbox" name="day" value="${d}" ${!t.days || t.days.includes(d) ? 'checked' : ''}><span>${dayName(d)}</span></label>`)
         .join('')}</div></div>
       <label class="fld only-once">날짜<input type="date" name="date" value="${esc(t.date || k)}" min="${k}"></label>
       <div class="fld row2">
         <label>타이머 <select name="timer">${TIMER_OPTS.map((v) => `<option value="${v}" ${v === (t.timer || 0) ? 'selected' : ''}>${timerLabel(v)}</option>`).join('')}</select></label>
         <label>횟수 <select name="reps">${[1, 2, 3].map((v) => `<option value="${v}" ${v === (t.reps || 1) ? 'selected' : ''}>${v}번</option>`).join('')}</select></label>
         <label>이름(쉼표로) <input name="repNames" value="${esc(t.repNames || '')}" placeholder="예: 왼발,오른발"></label>
       </div>
       <label class="fld">🎙 녹음 <select name="record"><option value="0">없음</option><option value="1" ${t.record ? 'selected' : ''}>켜기 (말하는 일기)</option></select>
         <small class="hint">켜면 이 할 일을 누를 때 녹음 창이 떠요. 녹음 시작 → 일시중지·다시하기 → 다 하면 체크돼요.</small></label>
       <div class="fld only-routine book-fld">
         <label class="chk"><input type="checkbox" name="pagesOn" ${t.pages ? 'checked' : ''}> 📖 쪽수 표시 <small>문제집처럼 매일 이어서 풀 때 (예: P30~P33)</small></label>
         <div class="row2 book-nums">
           <label>하루 몇 쪽 <input name="per" type="number" inputmode="numeric" min="1" max="50" value="${pageInt(t.pages?.per, 2)}"></label>
           <label>다음에 풀 쪽 <input name="next" type="number" inputmode="numeric" min="1" max="9999" value="${pageInt(t.pages?.next)}"></label>
         </div>
         <p class="hint">체크하면 다음 날은 자동으로 이어서 나와요. 안 한 날은 다음 날 같은 쪽이 다시 나와요.</p>
       </div>`,
      {
        cls: 'wide',
        buttons: [
          { label: '취소', value: null },
          {
            label: '저장',
            cls: 'primary',
            collect(m) {
              const f = (n) => m.querySelector(`[name=${n}]`);
              const title = f('title').value.trim();
              if (!title) {
                toast('이름을 적어 주세요');
                return false;
              }
              const k2 = m.querySelector('[name=kind]:checked')?.value || kind;
              const days = [...m.querySelectorAll('[name=day]:checked')].map((x) => +x.value);
              if (k2 === 'routine' && days.length === 0) {
                toast('요일을 하나 이상 골라 주세요');
                return false;
              }
              return {
                kind: k2,
                title,
                icon: m.querySelector('.icon-now').textContent,
                days,
                date: f('date').value || k,
                timer: +f('timer').value,
                reps: +f('reps').value,
                repNames: f('repNames').value.trim(),
                record: +f('record').value,
                pages: f('pagesOn').checked ? { per: Math.min(50, Math.max(1, Math.round(+f('per').value) || 1)), next: Math.max(1, Math.round(+f('next').value) || 1) } : null,
              };
            },
          },
        ],
        onMount(m) {
          const sync = () => {
            const k2 = m.querySelector('[name=kind]:checked')?.value || kind;
            m.querySelectorAll('.only-routine').forEach((x) => (x.hidden = k2 !== 'routine'));
            m.querySelector('.book-nums').hidden = !m.querySelector('[name=pagesOn]').checked;
            m.querySelector('.only-once').hidden = k2 !== 'once';
          };
          sync();
          m.addEventListener('change', sync);
          m.querySelector('.icon-grid').addEventListener('click', (e) => {
            const b = e.target.closest('[data-ic]');
            if (!b) return;
            m.querySelectorAll('.ic.on').forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
            m.querySelector('.icon-now').textContent = b.dataset.ic;
          });
        },
      },
    );
    if (!res) return;
    store.update((s) => {
      const base = { title: res.title, icon: res.icon, timer: res.timer, reps: res.reps, repNames: res.repNames, record: res.record || 0 };
      if (existing) {
        const list = kind === 'routine' ? s.routines : s.todayTasks;
        const it = list.find((x) => x.id === existing.id);
        Object.assign(it, base, kind === 'routine' ? { days: res.days } : { date: res.date });
        if (kind === 'routine') {
          if (res.pages) it.pages = res.pages;
          else delete it.pages;
        }
      } else if (res.kind === 'routine') s.routines.push({ id: newId('r'), ...base, days: res.days, ...(res.pages ? { pages: res.pages } : {}) });
      else s.todayTasks.push({ id: newId('o'), ...base, date: res.date });
    });
    paint();
  }

  // ───────── 오늘 체크 (부모는 언제든 고칠 수 있음) ─────────
  function checksTab() {
    const s = store.get();
    const c = checksFor(s, k);
    const list = tasksFor(s, k);
    return `<section class="set-sec">
      <h2>${koreanDate(k)} 체크 상태</h2>
      <p class="help">아이는 체크한 뒤 5초 안에만 되돌릴 수 있어요. 잘못 체크된 것은 여기서 고쳐 주세요.<br>
      (이미 받은 스티커는 자동으로 빠지지 않아요 — 필요하면 «스티커·코인» 에서 조정)</p>
      <ul class="set-list">${list
        .map(
          (t) => `<li class="set-row"><span class="row-icon">${esc(t.icon)}</span><span class="row-main"><b>${esc(t.title)}</b></span>
          <label class="switch"><input type="checkbox" data-act="pcheck" data-id="${t.id}" ${c[t.id] ? 'checked' : ''}><span></span></label></li>`,
        )
        .join('') || '<li class="muted">오늘 할 일이 없어요</li>'}</ul>
    </section>
    <section class="set-sec">
      <h2>🎙 녹음 듣기 (책 읽기·일기·자유) <small>녹음은 이 태블릿 안에만 있어요 (백업 파일에는 안 들어가요)</small></h2>
      <div id="voiceList"><p class="muted">불러오는 중…</p></div>
    </section>`;
  }

  // ───────── 스티커·소원 ─────────
  function stickersTab() {
    const s = store.get();
    const boardRow = (b) => {
      const wp = wishProgress(s, b.id);
      return `<li class="set-row">
        <span class="row-icon">${b.icon}</span>
        <span class="row-main"><b>${esc(b.name)} ${wp.total}개</b><small>다음 소원까지 ${wp.inNext}/${PER_WISH} · 남은 소원권 ${wp.available} · 쓴 소원권 ${wp.used}</small></span>
        <button class="mini" data-act="adj" data-b="${b.id}" data-d="-1">−1</button>
        <button class="mini ${b.id === 'gift' ? 'strong' : ''}" data-act="adj" data-b="${b.id}" data-d="1">${b.id === 'gift' ? '💖 선물 주기 +1' : '+1'}</button>
      </li>`;
    };
    const wishes = s.wishes
      .slice()
      .reverse()
      .map((w) => {
        const b = boardOf(w.board);
        return `<li class="set-row ${w.done ? 'skipped-soft' : ''}">
          <span class="row-icon">${b.icon}</span>
          <span class="row-main"><b>${esc(w.text)}</b><small>${esc(w.date)} 적음 · ${esc(b.name)}${w.done ? ` · ${esc(w.done)} 들어줌` : ' · 아직 안 들어줌'}</small></span>
          <button class="mini ${w.done ? '' : 'strong'}" data-act="grant" data-id="${w.id}">${w.done ? '들어준 것 취소' : '✔ 들어줬어요'}</button>
          <button class="mini del" data-act="delwish" data-id="${w.id}" aria-label="삭제">🗑</button>
        </li>`;
      })
      .join('');
    return `<section class="set-sec">
      <h2>스티커판 <small>판마다 ${PER_WISH}개를 모으면 소원권 1장 · 이준이가 스티커판에서 직접 소원을 적어요</small></h2>
      <ul class="set-list">${BOARDS.map(boardRow).join('')}</ul>
      <label class="check-line"><input type="checkbox" data-act="approvalToggle" ${s.requireApproval !== false ? 'checked' : ''}> 할 일을 다 하면 <b>엄마 검사</b>(비밀번호)를 통과해야 ⭐ 별을 줘요</label>
      <p class="help">⭐ 할 일 판: 할 일을 다 하고 엄마 검사를 통과하면 (검사를 끄면 다 하면 바로) · 🏅 보너스 판: 보너스 게임을 이기면 하루 1개 자동 · 💖 엄마아빠 선물 판: 칭찬할 일이 있을 때 여기서 주세요.</p>
      <div class="btn-row"><button class="btn danger" data-act="stkReset">스티커 초기화 (3판 모두 0개로)</button></div>
    </section>
    <section class="set-sec">
      <h2>이준이 소원 <small>들어주면 «✔ 들어줬어요»를 눌러 주세요 — 스티커판에 ✅ 로 보여요</small></h2>
      <ul class="set-list">${wishes || '<li class="muted">아직 없어요</li>'}</ul>
    </section>
    <section class="set-sec">
      <h2>코인 · 장비</h2>
      <div class="stat-row">
        <div class="stat"><b>${s.coins}</b><span>가진 코인</span></div>
        <div class="stat"><b>${gameCoinsOn(s, k)} / ${s.shop.dailyGameCap}</b><span>오늘 게임 코인</span></div>
        <div class="stat"><b>${esc(equipped(s, 'weapon').name)}</b><span>무기 (${WEAPONS.filter((x) => owns(s, x.id)).length}/${WEAPONS.length})</span></div>
        <div class="stat"><b>${esc(equipped(s, 'car').name)}</b><span>자동차 (${CARS.filter((x) => owns(s, x.id)).length}/${CARS.length})</span></div>
      </div>
      <div class="btn-row">
        <button class="btn" data-act="coinAdj" data-d="-10">코인 −10</button>
        <button class="btn" data-act="coinAdj" data-d="10">코인 ＋10</button>
        <button class="btn" data-act="coinAdj" data-d="50">코인 ＋50</button>
      </div>
      <p class="help">코인 규칙은 «🎮 게임» 탭에서 바꿀 수 있어요.</p>
    </section>
    <section class="set-sec">
      <h2>보물 (게임에서 얻은 것)</h2>
      <p>${s.items.length ? Object.entries(s.items.reduce((a, it) => ((a[it.kind] = (a[it.kind] || 0) + 1), a), {})).map(([kk, n]) => `${ITEMS[kk]?.icon || '❔'} ${ITEMS[kk]?.name || kk} ×${n}`).join(' · ') : '아직 없어요'}</p>
    </section>`;
  }

  // ───────── 게임 ─────────
  function gameTab() {
    const g = store.get().game;
    const r = g.mathRatio;
    return `<section class="set-sec">
      <h2>타임어택 규칙</h2>
      <div class="num-grid">
        <label>제한 시간(초)<input type="number" data-g="seconds" min="20" max="600" step="10" value="${g.seconds}"></label>
        <label>문제 수<input type="number" data-g="questions" min="3" max="30" value="${g.questions}"></label>
        <label>통과 기준(맞힌 개수)<input type="number" data-g="pass" min="1" max="30" value="${g.pass}"></label>
        <label>몬스터 게임 한 판 최대 문제<input type="number" data-g="maxHits" min="5" max="30" value="${g.maxHits}"></label>
      </div>
      <p class="help">자동차 경주: ${g.seconds}초 안에 ${g.questions}문제 중 ${g.pass}개 이상.<br>
      몬스터 게임: 무기 공격력·레벨에 따라 맞혀야 할 문제 수가 정해지고, 많아도 ${g.maxHits}문제까지만이에요(넘으면 «용기 보너스»로 공격력을 올려 줘요). 한 문제당 ${Math.round(g.seconds / g.pass)}초 · 틀려도 되는 개수 ${g.questions - g.pass}개.</p>
    </section>
    <section class="set-sec">
      <h2>산수 문제 비율 (%)</h2>
      <div class="num-grid">
        <label>한 자리 덧셈·뺄셈<input type="number" data-r="single" min="0" max="100" value="${r.single}"></label>
        <label>10~20 덧셈·뺄셈<input type="number" data-r="teen" min="0" max="100" value="${r.teen}"></label>
        <label>곱셈 1~3단<input type="number" data-r="mul" min="0" max="100" value="${r.mul}"></label>
      </div>
      <p class="help">합이 100이 아니어도 비율대로 나눠서 내요. (예: 1·1·0 → 반반)</p>
      <h2>«섞어서» 에서 영어 문제 비율</h2>
      <div class="num-grid"><label>영어 (%)<input type="number" data-g="englishShare" min="0" max="100" step="10" value="${g.englishShare}"></label></div>
      <button class="btn" data-act="gameReset">기본값으로 (90초 · 10문제 · 8개 · 최대 15 · 50/30/20)</button>
    </section>
    <section class="set-sec">
      <h2>코인 규칙</h2>
      <div class="num-grid">
        <label>맞힐 때마다<input type="number" data-c="perCorrect" min="0" max="10" value="${store.get().shop.perCorrect}"></label>
        <label>게임에서 이기면<input type="number" data-c="perWin" min="0" max="100" value="${store.get().shop.perWin}"></label>
        <label>할 일 다 하면<input type="number" data-c="perTodo" min="0" max="200" value="${store.get().shop.perTodo}"></label>
        <label>게임·영어 하루 최대<input type="number" data-c="dailyGameCap" min="0" max="1000" step="10" value="${store.get().shop.dailyGameCap}"></label>
      </div>
      <p class="help">게임과 영어 놀이로 모으는 코인에만 하루 최대가 있어요(게임만 오래 하지 않게). 할 일 코인은 따로예요.<br>
      좋은 무기·자동차를 가지면 이길 때 코인을 1~5개 더 받아요. 문제 난이도는 그대로예요.</p>
      <button class="btn" data-act="shopReset">기본값으로 (1 · 10 · 20 · 하루 60)</button>
    </section>`;
  }

  // ───────── 영어 ─────────
  function englishTab() {
    const e = store.get().english;
    return `<section class="set-sec">
      <h2>이번 주 단어 <small>게임·영어 놀이에서 절반쯤 이 단어가 나와요</small></h2>
      <div class="inline-form">
        <input id="wEn" placeholder="영어 (예: brave)" maxlength="30" autocapitalize="off">
        <input id="wKo" placeholder="뜻 (예: 용감한)" maxlength="30">
        <input id="wEmoji" placeholder="그림 이모지(선택) 🦁" maxlength="8" class="short">
        <button class="btn primary" data-act="addWord">추가</button>
      </div>
      <ul class="chips">${e.words.map((w, i) => `<li>${esc(w.emoji || '')} <b>${esc(w.en)}</b> ${esc(w.ko)} <button class="x" data-act="delWord" data-i="${i}" aria-label="삭제">✕</button></li>`).join('') || '<li class="muted">아직 없어요</li>'}</ul>
      ${e.words.length ? '<button class="btn small" data-act="clearWords">이번 주 단어 모두 지우기</button>' : ''}
    </section>
    <section class="set-sec">
      <h2>빈칸 문장 추가</h2>
      <p class="help">빈칸 자리에 <b>___</b> (밑줄 3개)를 넣어 주세요. 예: She ___ to school every day.</p>
      <div class="inline-form wrap">
        <input id="sText" placeholder="문장" maxlength="100" class="grow" autocapitalize="off">
        <input id="sAns" placeholder="정답 (goes)" maxlength="30" autocapitalize="off">
        <input id="sWrong" placeholder="틀린 보기 3개, 쉼표로 (go,going,gone)" maxlength="80" class="grow" autocapitalize="off">
        <input id="sKo" placeholder="뜻 (선택)" maxlength="80" class="grow">
        <button class="btn primary" data-act="addSentence">추가</button>
      </div>
      <ul class="set-list">${e.sentences.map((s, i) => `<li class="set-row"><span class="row-main"><b>${esc(s.text)}</b><small>정답 ${esc(s.answer)} · 보기 ${esc(s.options.join(', '))}</small></span><button class="mini del" data-act="delSentence" data-i="${i}" aria-label="삭제">🗑</button></li>`).join('') || '<li class="muted">아직 없어요</li>'}</ul>
    </section>
    <section class="set-sec">
      <h2>따라 말하기 문장 추가</h2>
      <div class="inline-form wrap">
        <input id="pEn" placeholder="영어 문장 (I can ride a bike.)" maxlength="100" class="grow" autocapitalize="off">
        <input id="pKo" placeholder="뜻 (선택)" maxlength="80" class="grow">
        <button class="btn primary" data-act="addPhrase">추가</button>
      </div>
      <ul class="set-list">${e.phrases.map((p, i) => `<li class="set-row"><span class="row-main"><b>${esc(p[0])}</b><small>${esc(p[1])}</small></span><button class="mini del" data-act="delPhrase" data-i="${i}" aria-label="삭제">🗑</button></li>`).join('') || '<li class="muted">아직 없어요</li>'}</ul>
    </section>
    <section class="set-sec">
      <h2>기본 세트</h2>
      <label class="check-line"><input type="checkbox" data-act="useDefaults" ${e.useDefaults ? 'checked' : ''}> 기본 단어 ${WORDS.length}개 · 빈칸 문장 ${SENTENCES.length}개 · 말하기 표현 ${PHRASES.length}개 함께 쓰기</label>
      <p class="help">끄면 엄마가 넣은 것 위주로 나와요. (보기를 만들 단어가 모자라면 기본 단어를 씁니다)</p>
    </section>`;
  }

  // ───────── 캐릭터 ─────────
  async function characterTab() {
    const s = store.get();
    const imgs = await listImages();
    const found = folderStatus();
    const expected = [...FOLDER_NAMES.map((n) => `${n}.png`), ...PAL_FILES.map((n) => `${n}.png`), ...Object.keys(MONSTER_FILES).map((n) => `monsters/${n}.png`)];
    const urls = [];
    const html = `<section class="set-sec">
      <h2>어떤 캐릭터를 보여 줄까요?</h2>
      <div class="radio-col">
        <label><input type="radio" name="charMode" value="auto" ${s.character === 'auto' ? 'checked' : ''}> 넣은 이미지 (없으면 토리)</label>
        <label><input type="radio" name="charMode" value="mix" ${s.character === 'mix' ? 'checked' : ''}> 넣은 이미지 + 토리 번갈아</label>
        <label><input type="radio" name="charMode" value="tori" ${s.character === 'tori' ? 'checked' : ''}> 토리만</label>
      </div>
    </section>
    <section class="set-sec">
      <h2>이 태블릿에 캐릭터 이미지 넣기 <small>추천 — 기기 안에만 저장돼요</small></h2>
      <p class="help">사진첩의 이미지를 고르면 이 태블릿에만 저장되고 인터넷에 올라가지 않아요. 배경이 투명한 PNG 가 가장 예뻐요.<br>
      상황에서 «몬스터»를 고르면 몬스터 게임의 적으로, «보스 몬스터»를 고르면 마지막에 나오는 큰 적으로 나와요(몬스터는 여러 장 넣을 수 있어요).</p>
      <div class="inline-form wrap">
        <input id="upName" placeholder="캐릭터 이름 (예: kirby)" maxlength="20" value="kirby" autocapitalize="off">
        <select id="upMood">${Object.entries(MOOD_KO).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        <label class="btn primary file-btn">이미지 고르기<input type="file" id="upFile" accept="image/*" hidden></label>
      </div>
      <div class="up-grid">${imgs
        .map((r) => {
          const u = URL.createObjectURL(r.blob);
          urls.push(u);
          return `<div class="up-item"><img src="${u}" alt=""><span>${esc(r.name)} · ${MOOD_KO[r.mood] || r.mood}</span><button class="mini del" data-act="delImg" data-id="${esc(r.id)}" aria-label="삭제">🗑</button></div>`;
        })
        .join('') || '<p class="muted">아직 넣은 이미지가 없어요</p>'}</div>
    </section>
    <section class="set-sec">
      <h2>🔐 그림 꾸러미 열쇠 <small>PC 에서 넣은 캐릭터를 자동으로 받기</small></h2>
      <p class="help">아빠 PC 에서 만든 «잠근 그림 꾸러미»를 받아서 풀어요. 정한 열쇠 글자를 이 태블릿에 <b>한 번만</b> 넣으면, 그 뒤로는 캐릭터가 바뀔 때마다 앱이 알아서 받아요.<br>
      꾸러미 그림보다 위에서 «이 태블릿에 넣은 이미지»가 먼저 나와요 (같은 상황이면).</p>
      ${hasPackKey()
        ? `<p>✅ 열쇠가 들어 있어요 — 꾸러미 그림 <b>${packCount()}장</b>${packCount() ? '' : ' (지금은 못 받았어요. 인터넷을 확인해 주세요)'}</p>
      <div class="inline-form"><button class="btn mini" data-act="packReload">다시 받기</button><button class="btn mini" data-act="packOff">열쇠 지우기</button></div>`
        : `<div class="inline-form wrap"><input id="packPass" type="password" placeholder="열쇠 글자" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn primary" data-act="packOn">열쇠 넣기</button></div>`}
    </section>
    <section class="set-sec">
      <h2>assets 폴더 이미지 (characters · monsters)</h2>
      <p class="help">PC 에서 직접 실행하거나 배포할 때 폴더에 넣은 이미지예요. 파일명 규칙은 README 를 봐 주세요.</p>
      <p>${expected.map((f) => `${found.includes(f) ? '✅' : '⬜'} ${f}`).join(' &nbsp; ')}${found.filter((f) => !expected.includes(f)).length ? ` &nbsp; (상황별: ${found.filter((f) => !expected.includes(f)).join(', ')})` : ''}</p>
    </section>
    <section class="set-sec">
      <h2>오리지널 캐릭터 «토리»</h2>
      <div class="tori-row">${TORI_MOODS.map((m) => `<figure>${toriSVG(m)}<figcaption>${{ idle: '기본', cheer: '응원', happy: '기뻐하기', think: '생각하기', sad: '아쉬워하기', surprise: '놀람' }[m]}</figcaption></figure>`).join('')}</div>
    </section>`;
    return { html, urls };
  }

  // ───────── 백업·비밀번호 ─────────
  function backupTab() {
    const s = store.get();
    return `<section class="set-sec">
      <h2>백업 내보내기</h2>
      <p class="help">할 일, 스티커, 소원 기록, 아이템, 영어 단어, 설정을 JSON 파일 하나로 저장해요. 태블릿에서는 «다운로드» 폴더에 저장됩니다.
      한 달에 한 번쯤 내보내서 PC·클라우드에 보관해 두세요.</p>
      <label class="check-line"><input type="checkbox" id="bkImg" checked> 넣은 캐릭터 이미지도 함께 (파일이 커질 수 있어요)</label>
      <button class="btn primary" data-act="export">백업 파일 내보내기</button>
    </section>
    <section class="set-sec">
      <h2>백업 불러오기 (복원)</h2>
      <p class="help">지금 데이터가 백업 파일 내용으로 <b>바뀝니다</b>.</p>
      <label class="btn file-btn">백업 파일 고르기<input type="file" id="bkFile" hidden></label>
    </section>
    <section class="set-sec">
      <h2>비밀번호</h2>
      <button class="btn" data-act="pin">비밀번호 바꾸기</button>
    </section>
    <section class="set-sec">
      <h2>👆 엄마 지문으로 검사 <small>비밀번호는 아이가 옆에서 보고 외우기 쉬워요 — 엄마 검사를 지문으로 해요</small></h2>
      ${s.bioId
        ? `<p class="help">지문 검사를 쓰고 있어요. 지문이 안 되면 비밀번호로도 할 수 있어요.</p>
           <div class="btn-row"><button class="btn" data-act="bioTest">지문 시험해 보기</button><button class="btn danger" data-act="bioOff">지문 검사 끄기</button></div>`
        : `<p class="help">태블릿 «설정 → 생체 인식»에 등록된 지문을 써요. <b>이준이 지문이 등록돼 있으면 이준이도 통과</b>하니, 엄마 아빠 지문만 등록돼 있는지 확인해 주세요.</p>
           <button class="btn primary" data-act="bioOn">지문 검사 켜기</button>`}
    </section>
    <section class="set-sec">
      <h2>기타</h2>
      <label class="check-line"><input type="checkbox" data-act="soundToggle" ${s.sound ? 'checked' : ''}> 효과음 켜기</label>
      <label class="check-line">🏷 명찰 이름 <input data-act="childName" maxlength="8" value="${esc(s.childName || '최이준')}" style="width:9em"></label>
      <label class="check-line"><input type="checkbox" data-act="xmasOn" ${s.xmasOn !== false ? 'checked' : ''}> 🎄 크리스마스 꾸미기 (12월 1~26일: 눈 내리기 · 크리스마스까지 며칠 · 🎅 선물 녹음 · 25일 아침 깜짝 선물 🪙100)</label>
      <button type="button" class="btn mini" data-act="xmasPreview">🎅 크리스마스 아침 미리 보기</button>
      <label class="check-line"><input type="checkbox" data-act="bedOn" ${s.bedtimeOn !== false ? 'checked' : ''}> 🌙 홈 화면에 «잠자기까지 남은 시간» 보이기 · 잠자는 시간 <input type="time" data-act="bedtime" value="${esc(s.bedtime || '21:00')}"></label>
      <p class="help">저장 공간: <span id="persistInfo">확인 중…</span></p>
      <button class="btn danger" data-act="reset">모든 데이터 지우기</button>
    </section>`;
  }

  let urlsToFree = [];
  async function paint() {
    urlsToFree.forEach((u) => URL.revokeObjectURL(u));
    urlsToFree = [];
    let body;
    if (tab === 'character') {
      const r = await characterTab();
      body = r.html;
      urlsToFree = r.urls;
    } else body = { tasks: tasksTab, checks: checksTab, stickers: stickersTab, game: gameTab, english: englishTab, backup: backupTab }[tab]();
    const y = root.querySelector('.set-body')?.scrollTop || 0;
    root.innerHTML = `<div class="page settings">
      <header class="page-head">
        <button class="btn home-btn" data-act="exit">🏠 아이 화면으로</button>
        <h1>⚙️ 부모 설정</h1>
      </header>
      <div class="set-wrap">
        <nav class="set-tabs">${TABS.map(([id, label]) => `<button class="${tab === id ? 'on' : ''}" data-act="tab" data-t="${id}">${label}</button>`).join('')}</nav>
        <div class="set-body">${body}</div>
      </div>
    </div>`;
    if (paint.keepScroll) root.querySelector('.set-body').scrollTop = y;
    paint.keepScroll = false;
    if (tab === 'checks') fillVoice();
    if (tab === 'backup') {
      navigator.storage?.persisted?.().then((p) => {
        const e = root.querySelector('#persistInfo');
        if (e) e.textContent = p ? '보호됨 (브라우저가 자동으로 지우지 않아요)' : '보호 안 됨 — 홈 화면에 추가해서 쓰면 보통 보호돼요. 백업을 자주 해 주세요.';
      });
    }
  }
  let voiceUrls = [];
  async function fillVoice() {
    const box = root.querySelector('#voiceList');
    if (!box) return;
    const clips = await listClips();
    voiceUrls.forEach((u) => URL.revokeObjectURL(u));
    voiceUrls = clips.map((c) => URL.createObjectURL(c.blob));
    box.innerHTML = clips.length
      ? `<ul class="set-list voice-list">${clips
          .map((c, i) => `<li class="set-row"><span class="row-main"><b>${kindOf(c).icon} ${koreanDate(c.date)} ${clockText(new Date(c.at))} · ${esc(c.title)}</b><small>${secLabel(c.sec)}</small><audio controls preload="none" src="${voiceUrls[i]}"></audio></span><button class="mx-del" data-act="voiceDel" data-id="${esc(c.id)}" aria-label="녹음 지우기">🗑</button></li>`)
          .join('')}</ul>`
      : '<p class="muted">아직 녹음이 없어요. 할 일에 «🎙 녹음»을 켜면 여기서 들을 수 있어요.</p>';
  }

  const repaint = () => {
    paint.keepScroll = true;
    paint();
  };

  const val = (id) => root.querySelector(`#${id}`)?.value.trim() || '';

  const off = delegate(root, {
    exit() {
      unlocked = false;
      ctx.go('home');
    },
    tab(b) {
      tab = b.dataset.t;
      paint();
    },
    planWd(b) {
      planWd = +b.dataset.wd;
      repaint();
    },
    wdPreset(b) {
      const p = PRESETS[+b.dataset.i];
      store.update((s) => {
        // 같은 이름의 반복 할 일이 있으면 요일만 더한다
        const same = s.routines.find((t) => t.title === p.title);
        if (same) {
          const d = !same.days || same.days.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : same.days;
          if (!d.includes(planWd)) same.days = [...d, planWd].sort();
        } else s.routines.push({ id: newId('r'), title: p.title, icon: p.icon, days: [planWd], timer: 0, reps: 1, record: p.record || 0 });
      });
      toast(`«${p.title}» 을(를) 매주 ${dayName(planWd)}요일에 넣었어요`);
      repaint();
    },
    wdNew: () => editTask('routine', null, [planWd]),
    async wdRemove(b) {
      const t = store.get().routines.find((x) => x.id === b.dataset.id);
      if (!t) return;
      const last = t.days && t.days.length === 1;
      if (last && !(await confirmBox(`«${esc(t.title)}» 은(는) ${dayName(planWd)}요일에만 있어요. 빼면 지워져요. 뺄까요?`, '빼기', true))) return;
      store.update((s) => removeWeekday(s, t.id, planWd));
      toast(`${dayName(planWd)}요일에서 뺐어요`);
      repaint();
    },
    wdCopy(b) {
      const to = b.dataset.wd === 'weekdays' ? [1, 2, 3, 4, 5].filter((d) => d !== planWd) : [+b.dataset.wd];
      const n = store.update((s) => to.reduce((sum, d) => sum + copyWeekday(s, planWd, d), 0));
      toast(n ? `${to.map((d) => dayName(d)).join('·')}요일에 넣었어요` : '이미 똑같아요');
      repaint();
    },
    planDay(b) {
      planDay = b.dataset.d;
      repaint();
    },
    preset(b) {
      const p = PRESETS[+b.dataset.i];
      store.update((s) => s.todayTasks.push({ id: newId('o'), title: p.title, icon: p.icon, date: planDay, timer: 0, reps: 1, record: p.record || 0 }));
      toast(`«${p.title}» 을(를) ${dayLabel(planDay)} 할 일에 넣었어요`);
      repaint();
    },
    new: () => editTask('once', null),
    newRoutine: () => editTask('routine', null),
    async pages(b) {
      const s0 = store.get();
      const t = s0.routines.find((x) => x.id === b.dataset.id);
      const pg = t && pagesFor(s0, t, planDay, k);
      if (!pg) return;
      const res = await modal(
        `<h2>📖 ${esc(t.title)}</h2>
         <p>${dayLabel(planDay)} (${koreanDate(planDay)}) 풀 쪽 — 숫자만 적으면 돼요</p>
         <div class="fld row2 book-nums">
           <label>P <input name="from" type="number" inputmode="numeric" min="1" value="${pageInt(pg.from)}"></label>
           <label>~ P <input name="to" type="number" inputmode="numeric" min="1" value="${pageInt(pg.to)}"></label>
         </div>
         <p class="hint">그다음 날부터는 여기서 이어서 하루 ${pageInt(t.pages.per)}쪽씩 예상해요.</p>`,
        {
          buttons: [
            { label: '취소', value: null },
            ...(pg.set ? [{ label: '예상대로 되돌리기', value: 'reset' }] : []),
            {
              label: '저장',
              cls: 'primary',
              collect(m) {
                const from = Math.round(+m.querySelector('[name=from]').value);
                const to = Math.round(+m.querySelector('[name=to]').value);
                if (!(from >= 1) || !(to >= from)) {
                  toast('끝 쪽은 시작 쪽보다 크거나 같아야 해요');
                  return false;
                }
                return { from, to };
              },
            },
          ],
          onMount(m) {
            setTimeout(() => m.querySelector('[name=from]').select(), 100);
          },
        },
      );
      if (!res) return;
      store.update((s) => setPages(s, planDay, t.id, res === 'reset' ? null : res));
      toast(res === 'reset' ? '예상대로 되돌렸어요' : `${dayLabel(planDay)}은 ${pageLabel(res)}`);
      repaint();
    },
    skip(b) {
      const off = store.update((s) => toggleSkip(s, planDay, b.dataset.id));
      toast(off ? `${dayLabel(planDay)}은 빼요` : '다시 넣었어요');
      repaint();
    },
    copyNext() {
      const to = addDays(planDay, 1);
      const n = store.update((s) => copyOnceTo(s, planDay, to, () => newId('o')));
      toast(n ? `${dayLabel(to)}로 ${n}개 복사했어요` : '이미 다 있어요');
      planDay = to;
      repaint();
    },
    edit(b) {
      const s = store.get();
      const list = b.dataset.kind === 'routine' ? s.routines : s.todayTasks;
      const t = list.find((x) => x.id === b.dataset.id);
      if (t) editTask(b.dataset.kind, t);
    },
    async del(b) {
      const s = store.get();
      const list = b.dataset.kind === 'routine' ? s.routines : s.todayTasks;
      const t = list.find((x) => x.id === b.dataset.id);
      if (!t || !(await confirmBox(`«${esc(t.title)}» 을(를) 지울까요?`, '지우기', true))) return;
      store.update((st) => {
        const key = b.dataset.kind === 'routine' ? 'routines' : 'todayTasks';
        st[key] = st[key].filter((x) => x.id !== t.id);
      });
      repaint();
    },
    move(b) {
      store.update((s) => {
        const i = s.routines.findIndex((x) => x.id === b.dataset.id);
        const j = i + Number(b.dataset.d);
        if (i < 0 || j < 0 || j >= s.routines.length) return;
        [s.routines[i], s.routines[j]] = [s.routines[j], s.routines[i]];
      });
      repaint();
    },
    coinAdj(b) {
      store.update((s) => adjustCoins(s, Number(b.dataset.d)));
      repaint();
    },
    shopReset() {
      store.update((s) => (s.shop = { ...DEFAULT_SHOP }));
      toast('기본값으로 돌렸어요');
      repaint();
    },
    adj(b) {
      store.update((s) => adjustManual(s, Number(b.dataset.d), k, Date.now(), b.dataset.b || 'gift'));
      repaint();
    },
    grant(b) {
      store.update((s) => grantWish(s, b.dataset.id, k));
      repaint();
    },
    async stkReset() {
      const s0 = store.get();
      const waiting = s0.wishes.filter((w) => !w.done).length;
      const msg = `스티커 <b>${s0.stickers.length}개</b>와 소원 <b>${s0.wishes.length}개</b>를 모두 지우고 3판을 0개부터 다시 시작해요.${
        waiting ? `<br>아직 안 들어준 소원이 <b>${waiting}개</b> 있어요.` : ''
      }<br>달력 기록과 코인은 그대로예요. 되돌릴 수 없어요 — 걱정되면 먼저 «백업»을 받아 두세요.`;
      if (!(await confirmBox(msg, '초기화', true))) return;
      store.update((s) => resetStickers(s));
      toast('스티커를 초기화했어요');
      repaint();
    },
    async delwish(b) {
      if (!(await confirmBox('이 소원 기록을 지울까요? (소원권 1장이 다시 생겨요)', '지우기', true))) return;
      store.update((s) => (s.wishes = s.wishes.filter((w) => w.id !== b.dataset.id)));
      repaint();
    },
    gameReset() {
      store.update((s) => Object.assign(s.game, { seconds: 90, questions: 10, pass: 8, maxHits: 15, mathRatio: { ...DEFAULT_RATIO }, englishShare: 50 }));
      toast('기본값으로 돌렸어요');
      repaint();
    },
    addWord() {
      const en = val('wEn');
      const ko = val('wKo');
      if (!en || !ko) return toast('영어와 뜻을 모두 적어 주세요');
      store.update((s) => s.english.words.push({ en, ko, emoji: val('wEmoji') }));
      repaint();
      root.querySelector('#wEn')?.focus();
    },
    delWord(b) {
      store.update((s) => s.english.words.splice(+b.dataset.i, 1));
      repaint();
    },
    async clearWords() {
      if (await confirmBox('이번 주 단어를 모두 지울까요?', '지우기', true)) {
        store.update((s) => (s.english.words = []));
        repaint();
      }
    },
    addSentence() {
      const text = val('sText');
      const answer = val('sAns');
      const wrongs = val('sWrong').split(',').map((x) => x.trim()).filter(Boolean);
      if (!text.includes('___')) return toast('문장에 빈칸 ___ (밑줄 3개)를 넣어 주세요');
      if (!answer) return toast('정답을 적어 주세요');
      const opts = [...new Set([answer, ...wrongs])];
      if (opts.length < 4) return toast('정답과 다른 틀린 보기 3개를 쉼표로 적어 주세요');
      store.update((s) => s.english.sentences.push({ text, answer, options: opts.slice(0, 4), ko: val('sKo') }));
      repaint();
    },
    delSentence(b) {
      store.update((s) => s.english.sentences.splice(+b.dataset.i, 1));
      repaint();
    },
    addPhrase() {
      const en = val('pEn');
      if (!en) return toast('영어 문장을 적어 주세요');
      store.update((s) => s.english.phrases.push([en, val('pKo')]));
      repaint();
    },
    delPhrase(b) {
      store.update((s) => s.english.phrases.splice(+b.dataset.i, 1));
      repaint();
    },
    async packOn() {
      const pass = root.querySelector('#packPass')?.value || '';
      if (pass.trim().length < 8) return toast('열쇠 글자는 8글자 이상이에요');
      toast('꾸러미를 받아서 여는 중…');
      const r = await setPackKey(pass);
      if (r === 'wrong') return toast('열쇠가 맞지 않아요. 다시 넣어 주세요', 3500);
      if (r === 'nopack') return toast('꾸러미를 받지 못했어요. 인터넷을 확인해 주세요', 3500);
      await loadCharacters();
      toast(`열었어요 — 그림 ${r}장`, 3000);
      repaint();
    },
    async packReload() {
      await loadCharacters();
      toast(`꾸러미 그림 ${packCount()}장`);
      repaint();
    },
    async packOff() {
      if (!(await confirmBox('그림 꾸러미 열쇠를 지울까요?<br>꾸러미 그림이 안 보이게 돼요. (다시 넣으면 돼요)', '지우기', true))) return;
      clearPackKey();
      await loadCharacters();
      repaint();
    },
    async delImg(b) {
      if (!(await confirmBox('이 이미지를 지울까요?', '지우기', true))) return;
      await deleteImage(b.dataset.id);
      await loadCharacters();
      repaint();
    },
    async export() {
      const withImg = root.querySelector('#bkImg')?.checked;
      const data = JSON.parse(store.exportJSON());
      if (withImg) {
        data.images = await Promise.all((await listImages()).map(async (r) => ({ id: r.id, name: r.name, mood: r.mood, data: await blobToDataURL(r.blob) })));
      }
      download(`이준이할일-백업-${k}.json`, JSON.stringify(data, null, 2));
      toast('백업 파일을 내보냈어요');
    },
    async voiceDel(b) {
      if (!(await confirmBox('이 녹음을 지울까요? 지우면 다시 들을 수 없어요.', '지우기', true))) return;
      await deleteClip(b.dataset.id);
      toast('녹음을 지웠어요');
      fillVoice();
    },
    xmasPreview() {
      showXmasMorning({ name: store.get().childName, santaHeard: true, preview: true });
    },
    async bioOn() {
      if (!(await bioSupported())) {
        toast('이 기기·브라우저에서는 지문을 쓸 수 없어요. 태블릿 설정에서 지문을 먼저 등록해 주세요', 5000);
        return;
      }
      try {
        const id = await bioRegister();
        store.update((s) => (s.bioId = id));
        toast('지문 검사를 켰어요 👆');
        paint();
      } catch (err) {
        toast(`지문을 등록하지 못했어요 (${esc(err.name || '취소')})`, 4000);
      }
    },
    async bioTest() {
      toast(store.get().bioId && (await bioVerify(store.get().bioId)) ? '지문 확인 성공 ✔' : '지문 확인이 안 됐어요', 3000);
    },
    async bioOff() {
      store.update((s) => (s.bioId = null));
      toast('지문 검사를 껐어요 (비밀번호로 검사)');
      paint();
    },
    async pin() {
      const p = await choosePin();
      if (p) {
        store.update((s) => (s.pin = p));
        toast('비밀번호를 바꿨어요');
      }
    },
    async reset() {
      if (!(await confirmBox('정말 <b>모든 데이터</b>를 지울까요?<br>스티커·기록이 모두 사라지고 되돌릴 수 없어요.<br>먼저 백업을 내보내는 걸 추천해요.', '모두 지우기', true))) return;
      if (!(await confirmBox('마지막 확인이에요. 정말 지울까요?', '지우기', true))) return;
      try {
        await clearImages();
        await clearClips(); // 녹음도 같이 지운다
      } catch {
        toast('그림·녹음을 다 지우지 못했어요. 다시 해 주세요');
        return;
      }
      localStorage.clear();
      location.hash = '#/setup';
      location.reload();
    },
  });

  // 입력값 바로 저장 (게임 숫자, 체크 스위치, 라디오 등)
  async function onChange(e) {
    const t = e.target;
    if (t.dataset.c) {
      const n = Math.round(Number(t.value));
      const max = { perCorrect: 10, perWin: 100, perTodo: 200, dailyGameCap: 1000 }[t.dataset.c];
      if (Number.isFinite(n)) store.update((s) => (s.shop[t.dataset.c] = Math.max(0, Math.min(max, n))));
      repaint();
    } else if (t.dataset.g || t.dataset.r) {
      store.update((s) => {
        const n = Math.round(Number(t.value));
        if (!Number.isFinite(n)) return;
        if (t.dataset.r) s.game.mathRatio[t.dataset.r] = Math.max(0, Math.min(100, n));
        else {
          const lim = { seconds: [20, 600], questions: [3, 30], pass: [1, 30], englishShare: [0, 100], maxHits: [5, 30] }[t.dataset.g];
          s.game[t.dataset.g] = Math.max(lim[0], Math.min(lim[1], n));
          if (s.game.pass > s.game.questions) s.game.pass = s.game.questions;
        }
        if (s.game.mathRatio.single + s.game.mathRatio.teen + s.game.mathRatio.mul === 0) s.game.mathRatio = { ...DEFAULT_RATIO };
      });
      repaint();
    } else if (t.dataset.act === 'pcheck') {
      const now = Date.now();
      store.update((s) => {
        if (t.checked) {
          check(s, k, t.dataset.id, now);
          if (isAllDone(s, k)) awardTodo(s, k, now);
        } else uncheck(s, k, t.dataset.id, now, { parent: true });
      });
    } else if (t.dataset.act === 'useDefaults') {
      store.update((s) => (s.english.useDefaults = t.checked));
    } else if (t.dataset.act === 'approvalToggle') {
      store.update((s) => (s.requireApproval = t.checked));
    } else if (t.dataset.act === 'childName') {
      const n = t.value.trim().slice(0, 8);
      if (n) store.update((s) => (s.childName = n));
    } else if (t.dataset.act === 'xmasOn') {
      store.update((s) => (s.xmasOn = t.checked));
    } else if (t.dataset.act === 'bedOn') {
      store.update((s) => (s.bedtimeOn = t.checked));
    } else if (t.dataset.act === 'bedtime') {
      if (/^\d{2}:\d{2}$/.test(t.value)) store.update((s) => (s.bedtime = t.value));
    } else if (t.dataset.act === 'soundToggle') {
      store.update((s) => (s.sound = t.checked));
    } else if (t.name === 'charMode') {
      store.update((s) => (s.character = t.value));
    } else if (t.id === 'upFile' && t.files[0]) {
      try {
        const blob = await shrink(t.files[0]);
        const name = (val('upName') || 'kirby').toLowerCase().replace(/[^a-z0-9가-힣_-]/g, '') || 'char';
        await putImage({ id: newId('img'), name, mood: val('upMood') || 'all', blob });
        await loadCharacters();
        toast('이미지를 넣었어요');
        repaint();
      } catch (err) {
        toast(err.message || '이미지를 넣지 못했어요');
      }
    } else if (t.id === 'bkFile' && t.files[0]) {
      try {
        const text = await t.files[0].text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error('백업 파일(.json)이 아니에요. «이준이할일-백업-….json» 파일을 골라 주세요.');
        }
        const ns = store.parseBackup(text); // 형식 확인
        const imgN = Array.isArray(data.images) ? data.images.length : 0;
        const when = data.exportedAt ? new Date(data.exportedAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
        const summary = `할 일 <b>${ns.routines.length}개</b> · 스티커 <b>${ns.stickers.length}개</b> · 코인 <b>${Number(ns.coins) || 0}</b> · 그림 <b>${imgN}장</b>${when ? `<br>백업한 때: ${esc(when)}` : ''}`;
        const ok = await confirmBox(
          `이 백업으로 지금 데이터를 바꿀까요?<br>${summary}${imgN ? '' : '<br>그림이 없는 백업이라 지금 넣어 둔 그림은 그대로 둬요.'}<br>비밀번호도 백업 때 비밀번호로 바뀌어요.`,
          '복원하기',
          true,
        );
        if (!ok) return;
        store.importJSON(text);
        if (Array.isArray(data.images)) {
          await clearImages();
          for (const im of data.images) await putImage({ id: im.id, name: im.name, mood: im.mood, blob: await dataURLToBlob(im.data) });
        }
        await loadCharacters();
        toast(`복원했어요 — 할 일 ${store.get().routines.length}개${imgN ? ` · 그림 ${imgN}장` : ''}`, 3500);
        ctx.go('home'); // 바뀐 것을 바로 보이게
      } catch (err) {
        toast(`복원하지 못했어요: ${err.message}`, 5000);
      } finally {
        t.value = '';
      }
    }
  }
  root.addEventListener('change', onChange);

  // 홈의 «이날 할 일 바꾸기»로 날짜를 받아 왔으면: 위 요일도 그 요일로, 날짜별 칸으로 스크롤
  const fromHome = planDay !== k;
  if (fromHome) planWd = weekday(planDay);
  paint();
  if (fromHome) root.querySelector('#plan-date')?.scrollIntoView({ block: 'start' });
  return () => {
    unlocked = false; // 설정 화면을 떠나면 다시 잠긴다 (뒤로가기 포함)
    off();
    root.removeEventListener('change', onChange);
    urlsToFree.forEach((u) => URL.revokeObjectURL(u));
  };
}
