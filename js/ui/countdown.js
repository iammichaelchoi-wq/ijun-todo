// ⏱ 아무 때나 쓰는 타이머 (홈 화면 시계 옆 버튼)
// 분·초 숫자를 손가락으로 위로 올려서(굴려서) 맞춘다. 돌아가는 동안 창을 닫으면 위쪽에 작은 알약으로 남는다.
// 끝나면 소리 + 진동 + «시간 끝!» 창.

import { el } from './dom.js';
import * as sound from './sound.js';

const ITEM = 64; // 숫자 한 칸 높이(px) — css .wh-item 과 같아야 한다
const LAST = 'ijun-timer-last';

let run = null; // {total, end, left, paused}
let pill = null;
let tick = null;
let view = null; // 열려 있는 실행 창

const two = (n) => String(n).padStart(2, '0');
const fmt = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
};
const remaining = () => (run ? (run.paused ? run.left : Math.max(0, run.end - Date.now())) : 0);

/** 타이머 버튼을 누르면: 돌아가는 중이면 그 창, 아니면 맞추는 창 */
export function openTimer() {
  if (run) showRun();
  else showPick();
}

function wheelHTML(name, max) {
  const items = Array.from({ length: max + 1 }, (_, i) => `<div class="wh-item" data-v="${i}">${two(i)}</div>`).join('');
  return `<div class="wh-col"><div class="wh" data-w="${name}"><div class="wh-pad"></div>${items}<div class="wh-pad"></div></div><div class="wh-unit">${name === 'm' ? '분' : '초'}</div></div>`;
}

function showPick() {
  let last = { m: 5, s: 0 };
  try {
    last = { ...last, ...JSON.parse(localStorage.getItem(LAST) || '{}') };
  } catch {}
  const m = el(`<div class="modal-back"><div class="modal kt-box">
    <h2>⏱ 타이머</h2>
    <p class="kt-help">숫자를 손가락으로 <b>위로 올려서</b> 맞춰요</p>
    <div class="wh-wrap">${wheelHTML('m', 59)}<b class="wh-colon">:</b>${wheelHTML('s', 59)}<div class="wh-band"></div></div>
    <div class="kt-quick">${[1, 3, 5, 10, 20, 30].map((n) => `<button class="mini" data-q="${n}">${n}분</button>`).join('')}</div>
    <div class="modal-btns">
      <button class="btn" data-a="close">닫기</button>
      <button class="btn primary big" data-a="go">▶ 시작</button>
    </div>
  </div></div>`);
  document.body.append(m);
  const wheels = { m: m.querySelector('[data-w=m]'), s: m.querySelector('[data-w=s]') };
  const valueOf = (w) => Math.max(0, Math.min(59, Math.round(w.scrollTop / ITEM)));
  const mark = (w) => {
    const v = valueOf(w);
    w.querySelectorAll('.wh-item').forEach((x) => x.classList.toggle('on', +x.dataset.v === v));
  };
  const setTo = (w, v, smooth) => {
    w.scrollTo({ top: v * ITEM, behavior: smooth ? 'smooth' : 'auto' });
    if (!smooth) mark(w);
  };
  for (const [key, w] of Object.entries(wheels)) {
    let lastV = -1;
    w.addEventListener('scroll', () => {
      mark(w);
      const v = valueOf(w);
      if (v !== lastV) {
        lastV = v;
        sound.play('tick');
      }
    });
    // 숫자를 눌러도 그 숫자로
    w.addEventListener('click', (e) => {
      const it = e.target.closest('.wh-item');
      if (it) setTo(w, +it.dataset.v, true);
    });
    requestAnimationFrame(() => setTo(w, last[key], false));
  }
  const close = () => m.remove();
  m.addEventListener('click', (e) => {
    const q = e.target.closest('[data-q]');
    if (q) {
      setTo(wheels.m, +q.dataset.q, true);
      setTo(wheels.s, 0, true);
      sound.play('tap');
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') close();
    if (a === 'go') {
      const mm = valueOf(wheels.m);
      const ss = valueOf(wheels.s);
      const total = (mm * 60 + ss) * 1000;
      if (!total) {
        sound.play('wrong');
        return;
      }
      localStorage.setItem(LAST, JSON.stringify({ m: mm, s: ss }));
      close();
      start(total);
    }
  });
}

function start(total) {
  run = { total, end: Date.now() + total, left: total, paused: false };
  sound.play('start');
  clearInterval(tick);
  tick = setInterval(update, 250);
  showRun();
}

function stop() {
  clearInterval(tick);
  run = null;
  pill?.remove();
  pill = null;
  view?.remove();
  view = null;
}

function showRun() {
  pill?.remove();
  pill = null;
  if (view) return;
  view = el(`<div class="modal-back"><div class="modal kt-box kt-run">
    <h2>⏱ 타이머</h2>
    <div class="kt-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg"/></svg><b>0:00</b></div>
    <div class="modal-btns">
      <button class="btn" data-a="stop">그만</button>
      <button class="btn" data-a="pause">⏸ 멈춤</button>
      <button class="btn primary" data-a="hide">작게 보기</button>
    </div>
  </div></div>`);
  document.body.append(view);
  const ring = view.querySelector('.ring-fg');
  ring.style.strokeDasharray = 2 * Math.PI * 52;
  view.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'stop') stop();
    if (a === 'pause') {
      if (run.paused) {
        run.end = Date.now() + run.left;
        run.paused = false;
      } else {
        run.left = remaining();
        run.paused = true;
      }
      sound.play('tap');
      update();
    }
    if (a === 'hide') {
      view.remove();
      view = null;
      showPill();
    }
  });
  update();
}

function showPill() {
  pill = el(`<button class="kt-pill" aria-label="타이머 보기">⏱ <b>0:00</b></button>`);
  pill.addEventListener('click', showRun);
  document.body.append(pill);
  update();
}

function update() {
  if (!run) return;
  const ms = remaining();
  const txt = fmt(ms);
  if (view) {
    view.querySelector('.kt-ring b').textContent = txt;
    const C = 2 * Math.PI * 52;
    view.querySelector('.ring-fg').style.strokeDashoffset = C * (1 - ms / run.total);
    view.querySelector('[data-a=pause]').textContent = run.paused ? '▶ 계속' : '⏸ 멈춤';
    view.classList.toggle('paused', run.paused);
  }
  if (pill) {
    pill.querySelector('b').textContent = txt;
    pill.classList.toggle('paused', run.paused);
  }
  if (ms <= 0 && !run.paused) finish();
}

function finish() {
  const total = run.total;
  stop();
  let n = 0;
  const ring = () => {
    sound.play('win');
    navigator.vibrate?.([300, 150, 300]);
  };
  ring();
  const rep = setInterval(() => (++n >= 4 ? clearInterval(rep) : ring()), 2200);
  const m = el(`<div class="modal-back"><div class="modal kt-box kt-end">
    <div class="kt-bell">⏰</div>
    <h2>시간 끝!</h2>
    <p>${fmt(total)} 다 됐어요</p>
    <div class="modal-btns"><button class="btn primary big" data-a="ok">알겠어!</button></div>
  </div></div>`);
  document.body.append(m);
  m.querySelector('[data-a=ok]').addEventListener('click', () => {
    clearInterval(rep);
    m.remove();
  });
}
