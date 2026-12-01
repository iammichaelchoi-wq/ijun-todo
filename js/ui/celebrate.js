// 큰 축하 화면 (할 일 완료, 게임 성공)

import { el, esc } from './dom.js';
import { confetti } from './confetti.js';
import * as sound from './sound.js';
import { characterHTML } from './character.js';

/**
 * @param {object} o
 * @param {string} o.title 큰 제목
 * @param {string[]} o.rewards 보상 줄 (HTML 허용 — 고정 문구만 넣는다)
 * @param {{label:string,value:any,cls?:string}[]} o.buttons
 */
export function celebrate({ title, sub = '', rewards = [], mood = 'happy', buttons = [{ label: '좋아!', value: 'ok', cls: 'primary' }], fail = false, quiet = false, fx = 'win', big = false }) {
  return new Promise((resolve) => {
    const m = el(`<div class="celebrate ${fail ? 'is-fail' : ''} ${big ? 'is-big' : ''}">
      <div class="cel-inner">
        <div class="cel-char">${characterHTML(mood, 'big bounce')}</div>
        <div class="cel-text">
          <h1>${esc(title)}</h1>
          ${sub ? `<p class="cel-sub">${esc(sub)}</p>` : ''}
          <div class="cel-rewards">${rewards.map((r, i) => `<div class="cel-reward" style="animation-delay:${0.5 + i * 0.35}s">${r}</div>`).join('')}</div>
          <div class="cel-btns">${buttons.map((b, i) => `<button class="btn big ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>
        </div>
      </div>
    </div>`);
    document.body.append(m);
    if (fail) sound.play('fail');
    else if (!quiet) {
      sound.play(fx);
      confetti();
      if (big) [700, 1500].forEach((ms) => setTimeout(() => m.isConnected && confetti(), ms));
      if (rewards.length) setTimeout(() => sound.play('sticker'), 600);
    }
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      sound.play('tap');
      m.remove();
      resolve(buttons[+b.dataset.i].value);
    });
  });
}
