// 스티커판 3개 (할 일 · 보너스 · 엄마아빠 선물) · 소원 적기 · 달력

import * as store from '../store.js';
import { wishProgress, PER_WISH, BOARDS, boardOf, stickersOf, wishesOf, makeWish } from '../logic/stickers.js';
import { dateKey } from '../logic/day.js';
import { esc, delegate, dayName, modal, toast } from '../ui/dom.js';
import { characterHTML } from '../ui/character.js';
import * as sound from '../ui/sound.js';
import { confetti } from '../ui/confetti.js';

const WISH_IDEAS = ['놀이터 30분 더', '아이스크림 먹기', '게임 10분 더', '엄마랑 보드게임', '아빠랑 자전거', '늦게 자기 30분', '장난감 가게 가기', '좋아하는 저녁 메뉴'];

export default function board(root, ctx, args) {
  let tab = args[0] === 'cal' || BOARDS.some((b) => b.id === args[0]) ? args[0] : 'todo';
  const now = new Date();
  let ym = { y: now.getFullYear(), m: now.getMonth() };

  function boardHTML(bid) {
    const s = store.get();
    const b = boardOf(bid);
    const wp = wishProgress(s, bid);
    const list = stickersOf(s, bid);
    const nRows = Math.max(1, Math.ceil((list.length + (list.length % PER_WISH === 0 ? 1 : 0)) / PER_WISH));
    const rows = [];
    for (let r = 0; r < nRows; r++) {
      const cells = [];
      for (let c = 0; c < PER_WISH; c++) {
        const st = list[r * PER_WISH + c];
        cells.push(st ? `<span class="stk on" title="${esc(st.date)}">${b.icon}</span>` : '<span class="stk"></span>');
      }
      const full = list.length >= (r + 1) * PER_WISH;
      rows.push(`<div class="stk-row ${full ? 'full' : ''}">${cells.join('')}<span class="stk-wish">${full ? '🎟' : ''}</span></div>`);
    }
    const dots = Array.from({ length: PER_WISH }, (_, i) => `<i class="${i < wp.inNext ? 'on' : ''}">${i < wp.inNext ? b.icon : ''}</i>`).join('');
    const wishes = wishesOf(s, bid)
      .slice()
      .reverse()
      .map(
        (w) => `<li class="${w.done ? 'done' : ''}"><span>${esc(w.date.slice(5).replace('-', '/'))}</span> ${esc(w.text)}
          <em>${w.done ? '✅ 들어줬어요' : '💭 기다리는 중'}</em></li>`,
      )
      .join('');
    return `<div class="board-grid">
      <section class="panel stk-board">
        <h2>${b.icon} ${esc(b.name)} <b>${wp.total}</b>개 <small>${esc(b.desc)}</small></h2>
        <div class="stk-rows">${rows.join('')}</div>
        <p class="legend">${PER_WISH}개를 다 모으면 🎟 소원권이 생겨요</p>
      </section>
      <section class="panel wish-panel">
        <div class="wish-next">
          ${characterHTML(wp.available ? 'happy' : 'cheer', 'wish-char')}
          <div>
            <h2>${wp.available && wp.inNext === 0 ? '5개 다 모았어! 🎉' : '다음 소원까지'}</h2>
            <div class="wish-dots">${dots}</div>
            <p>${wp.available && wp.inNext === 0 ? '소원을 적어 봐!' : `<b>${PER_WISH}개 중 ${wp.inNext}개</b> · ${PER_WISH - wp.inNext}개 남았어!`}</p>
          </div>
        </div>
        ${
          wp.available
            ? `<button class="wish-have yes" data-act="wish">🎟 소원권 <b>${wp.available}</b>장! <span class="wish-go">✏️ 소원 적기</span></button>`
            : '<div class="wish-have">🎟 스티커 5개를 다 모으면 소원을 적을 수 있어요</div>'
        }
        <h3>내 소원</h3>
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
        <span class="cal-marks">${rec.todo ? '✅' : ''}${rec.bonus ? '🏅' : ''}</span>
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
      <p class="legend">✅ 할 일 다 한 날 <b>${doneCount}</b>일 · 🏅 보너스 받은 날 <b>${bonusCount}</b>일</p>
    </section>`;
  }

  function paint() {
    const s = store.get();
    const tabBtn = (b) => {
      const n = wishProgress(s, b.id).available;
      return `<button class="tab ${tab === b.id ? 'on' : ''}" data-act="tab" data-t="${b.id}">${b.icon} ${esc(b.name)}${n ? ' <i class="tab-badge">🎟</i>' : ''}</button>`;
    };
    root.innerHTML = `<div class="page">
      <header class="page-head">
        <button class="btn home-btn" data-act="home">🏠 처음으로</button>
        <div class="tabs">
          ${BOARDS.map(tabBtn).join('')}
          <button class="tab ${tab === 'cal' ? 'on' : ''}" data-act="tab" data-t="cal">📅 달력</button>
        </div>
      </header>
      <div class="page-body">${tab === 'cal' ? calendarHTML() : boardHTML(tab)}</div>
    </div>`;
    const rows = root.querySelector('.stk-rows');
    if (rows) rows.scrollTop = rows.scrollHeight;
  }

  async function writeWish() {
    const bid = tab;
    sound.play('tap');
    const text = await modal(
      `<div class="wish-write">
        <h2>🎟 무슨 소원을 빌까?</h2>
        <p>이준이가 직접 적어 봐! 엄마아빠가 들어줄 거야.</p>
        <input class="wish-input" maxlength="40" placeholder="여기에 소원을 적어요">
        <div class="wish-ideas">${WISH_IDEAS.map((w) => `<button type="button" class="chip" data-idea="${esc(w)}">${esc(w)}</button>`).join('')}</div>
      </div>`,
      {
        buttons: [
          { label: '다음에', value: null },
          {
            label: '소원 보내기!',
            cls: 'primary',
            collect(m) {
              const v = m.querySelector('.wish-input').value.trim();
              if (!v) {
                toast('소원을 적거나 아래에서 골라 줘!');
                return false;
              }
              return v;
            },
          },
        ],
        onMount(m) {
          const input = m.querySelector('.wish-input');
          setTimeout(() => input.focus(), 100);
          m.querySelector('.wish-ideas').addEventListener('click', (e) => {
            const c = e.target.closest('[data-idea]');
            if (!c) return;
            sound.play('tap');
            input.value = c.dataset.idea;
          });
        },
      },
    );
    if (!text) return;
    if (!store.update((s) => makeWish(s, bid, text, ctx.today(), Date.now()))) return paint();
    sound.play('win');
    confetti({ count: 120, duration: 2500 });
    toast('소원을 적었어! 엄마아빠한테 보여 줘! 💌', 3000);
    paint();
  }

  const off = delegate(root, {
    home: () => ctx.go('home'),
    tab(b) {
      sound.play('tap');
      tab = b.dataset.t;
      paint();
    },
    wish: () => writeWish(),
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
