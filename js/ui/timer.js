// 할 일용 타이머 (예: 한 발 서기 왼발 1분 → 오른발 1분)

import { el } from './dom.js';
import * as sound from './sound.js';
import { characterHTML, setMood } from './character.js';

/** 끝까지 하면 true, 중간에 닫으면 false */
export function runTimer(task) {
  return new Promise((resolve) => {
    const total = task.timer || 60;
    const reps = Math.max(1, task.reps || 1);
    const names = (task.repNames || '').split(',').map((s) => s.trim()).filter(Boolean);
    let rep = 0;
    let left = total;
    let running = false;
    let iv = null;

    const m = el(`<div class="modal-back"><div class="modal timer-box">
      <div class="timer-title">${task.icon} <span></span></div>
      <div class="timer-main">
        <div class="timer-buddy">${characterHTML('cheer')}</div>
        <div class="timer-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg"/></svg><b>0</b></div>
      </div>
      <div class="timer-rep"></div>
      <div class="modal-btns">
        <button class="btn" data-a="close">그만하기</button>
        <button class="btn primary big" data-a="go">시작!</button>
      </div>
    </div></div>`);
    document.body.append(m);
    const ring = m.querySelector('.ring-fg');
    const C = 2 * Math.PI * 52;
    ring.style.strokeDasharray = C;
    const num = m.querySelector('.timer-ring b');
    const go = m.querySelector('[data-a=go]');
    const repEl = m.querySelector('.timer-rep');
    const title = m.querySelector('.timer-title span');

    function paint() {
      const label = names[rep] || (reps > 1 ? `${rep + 1}번째` : '');
      title.textContent = label ? `${label}` : task.title;
      repEl.textContent = reps > 1 ? `${rep + 1} / ${reps}` : '';
      num.textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left;
      ring.style.strokeDashoffset = C * (1 - left / total);
    }
    function stop() {
      clearInterval(iv);
      running = false;
    }
    function finish(ok) {
      stop();
      m.remove();
      resolve(ok);
    }
    function tick() {
      left--;
      if (left <= 3 && left > 0) sound.play('tick');
      paint();
      if (left <= 0) {
        stop();
        sound.play('timerEnd');
        rep++;
        if (rep >= reps) {
          setMood(m.querySelector('.timer-buddy'), 'happy');
          title.textContent = '다 했다! 최고야!';
          repEl.textContent = '';
          go.textContent = '완료 ✔';
          go.dataset.a = 'done';
        } else {
          left = total;
          paint();
          go.textContent = `${names[rep] || '다음'} 시작!`;
          go.dataset.a = 'go';
          go.hidden = false;
        }
      }
    }
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'close') return finish(false);
      if (a === 'done') return finish(true);
      if (a === 'go' && !running) {
        sound.play('start');
        running = true;
        go.hidden = true;
        iv = setInterval(tick, 1000);
      }
    });
    paint();
  });
}
