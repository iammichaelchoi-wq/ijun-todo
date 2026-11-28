// 스티커판 · 달력 · 보관함

import * as store from '../store.js';
import { wishProgress, PER_WISH } from '../logic/stickers.js';
import { dateKey } from '../logic/day.js';
import { esc, delegate, dayName } from '../ui/dom.js';
import { characterHTML } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { ITEMS } from './play.js';

const STICKER_ICON = { todo: '⭐', bonus: '🏅', manual: '💖' };

export default function board(root, ctx, args) {
  let tab = args[0] || 'stickers';
  const now = new Date();
  let ym = { y: now.getFullYear(), m: now.getMonth() };

  function stickersHTML() {
    const s = store.get();
    const wp = wishProgress(s);
    const rows = [];
    const list = s.stickers;
    const nRows = Math.max(1, Math.ceil((list.length + (list.length % PER_WISH === 0 ? 1 : 0)) / PER_WISH));
    for (let r = 0; r < nRows; r++) {
      const cells = [];
      for (let c = 0; c < PER_WISH; c++) {
        const st = list[r * PER_WISH + c];
        cells.push(st ? `<span class="stk on" title="${esc(st.date)}">${STICKER_ICON[st.kind] || '⭐'}</span>` : '<span class="stk"></span>');
      }
      const full = list.length >= (r + 1) * PER_WISH;
      rows.push(`<div class="stk-row ${full ? 'full' : ''}">${cells.join('')}<span class="stk-wish">${full ? '🎟' : ''}</span></div>`);
    }
    const dots = Array.from({ length: PER_WISH }, (_, i) => `<i class="${i < wp.inNext ? 'on' : ''}"></i>`).join('');
    const wishes = s.wishes
      .slice()
      .reverse()
      .map((w) => `<li><span>${esc(w.date.slice(5).replace('-', '/'))}</span> ${esc(w.text)}</li>`)
      .join('');
    return `<div class="board-grid">
      <section class="panel stk-board">
        <h2>내 스티커 <b>${wp.total}</b>개</h2>
        <div class="stk-rows">${rows.join('')}</div>
        <p class="legend">⭐ 할 일 다 함 · 🏅 보너스 게임 · 💖 엄마아빠 선물</p>
      </section>
      <section class="panel wish-panel">
        <div class="wish-next">
          ${characterHTML(wp.available ? 'happy' : 'cheer', 'wish-char')}
          <div>
            <h2>다음 소원까지</h2>
            <div class="wish-dots">${dots}</div>
            <p><b>${PER_WISH}개 중 ${wp.inNext}개</b> · ${PER_WISH - wp.inNext}개 남았어!</p>
          </div>
        </div>
        <div class="wish-have ${wp.available ? 'yes' : ''}">
          ${wp.available ? `🎟 소원권 <b>${wp.available}</b>장! 엄마아빠한테 보여 주고 소원을 말해 봐!` : '🎟 지금 가진 소원권은 없어요'}
        </div>
        <h3>소원 사용 기록</h3>
        <ul class="wish-list">${wishes || '<li class="muted">아직 없어요</li>'}</ul>
      </section>
    </div>`;
  }

  function calendarHTML() {
    const s = store.get();
    const first = new Date(ym.y, ym.m, 1);
    const days = new Date(ym.y, ym.m + 1, 0).getDate();
    const today = dateKey();
    let cells = '';
    for (let i = 0; i < first.getDay(); i++) cells += '<div class="cal-cell empty"></div>';
    let doneCount = 0;
    let bonusCount = 0;
    for (let d = 1; d <= days; d++) {
      const key = dateKey(new Date(ym.y, ym.m, d));
      const rec = s.days[key] || {};
      if (rec.todo) doneCount++;
      if (rec.bonus) bonusCount++;
      cells += `<div class="cal-cell ${key === today ? 'today' : ''} ${rec.todo ? 'done' : ''}">
        <span class="cal-d">${d}</span>
        <span class="cal-marks">${rec.todo ? '✅' : ''}${rec.bonus ? '⭐' : ''}</span>
      </div>`;
    }
    return `<section class="panel cal">
      <div class="cal-head">
        <button class="icon-btn" data-act="month" data-d="-1" aria-label="이전 달">◀</button>
        <h2>${ym.y}년 ${ym.m + 1}월</h2>
        <button class="icon-btn" data-act="month" data-d="1" aria-label="다음 달">▶</button>
      </div>
      <div class="cal-grid">
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<div class="cal-wd">${dayName(i)}</div>`).join('')}
        ${cells}
      </div>
      <p class="legend">✅ 할 일 다 한 날 <b>${doneCount}</b>일 · ⭐ 보너스 받은 날 <b>${bonusCount}</b>일</p>
    </section>`;
  }

  function bagHTML() {
    const s = store.get();
    const counts = {};
    for (const it of s.items) counts[it.kind] = (counts[it.kind] || 0) + 1;
    const cells = Object.entries(ITEMS)
      .map(([kind, it]) => {
        const n = counts[kind] || 0;
        return `<div class="bag-item ${n ? 'have' : ''}">
          <span class="bag-icon">${n ? it.icon : '❔'}</span>
          <span class="bag-name">${n ? it.name : '???'}</span>
          ${n ? `<span class="bag-n">×${n}</span>` : ''}
        </div>`;
      })
      .join('');
    return `<section class="panel bag">
      <h2>🎒 보관함 <small>게임에서 이기면 아이템을 얻어요</small></h2>
      <div class="bag-grid">${cells}</div>
    </section>`;
  }

  function paint() {
    root.innerHTML = `<div class="page">
      <header class="page-head">
        <button class="btn home-btn" data-act="home">🏠 처음으로</button>
        <div class="tabs">
          <button class="tab ${tab === 'stickers' ? 'on' : ''}" data-act="tab" data-t="stickers">⭐ 스티커판</button>
          <button class="tab ${tab === 'cal' ? 'on' : ''}" data-act="tab" data-t="cal">📅 달력</button>
          <button class="tab ${tab === 'bag' ? 'on' : ''}" data-act="tab" data-t="bag">🎒 보관함</button>
        </div>
      </header>
      <div class="page-body">${tab === 'cal' ? calendarHTML() : tab === 'bag' ? bagHTML() : stickersHTML()}</div>
    </div>`;
    const rows = root.querySelector('.stk-rows');
    if (rows) rows.scrollTop = rows.scrollHeight;
  }

  const off = delegate(root, {
    home: () => ctx.go('home'),
    tab(b) {
      sound.play('tap');
      tab = b.dataset.t;
      paint();
    },
    month(b) {
      sound.play('tap');
      const d = new Date(ym.y, ym.m + Number(b.dataset.d), 1);
      ym = { y: d.getFullYear(), m: d.getMonth() };
      paint();
    },
  });
  paint();
  return off;
}
