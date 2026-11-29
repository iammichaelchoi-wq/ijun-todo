// 엄마 검사 통과 → 별 주기 연출 (화면 전체)
// 어두워지며 빛줄기가 돌고, 큰 금별이 빙글 날아와 쾅! → 반짝이 터짐 → «참 잘했어요» 도장 → 색종이.

import * as sound from './sound.js';
import { confetti } from './confetti.js';

export function starAward({ title = '엄마 검사 통과!' } = {}) {
  return new Promise((resolve) => {
    const sparks = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const d = 140 + Math.random() * 160;
      const ch = ['✦', '★', '✧', '⭐', '✨'][i % 5];
      return `<i style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--d:${(Math.random() * 0.25).toFixed(2)}s;font-size:${1 + Math.random() * 1.4}rem">${ch}</i>`;
    }).join('');
    const m = document.createElement('div');
    m.className = 'sa-back';
    m.innerHTML = `
      <div class="sa-rays"></div>
      <div class="sa-glow"></div>
      <div class="sa-star">⭐</div>
      <div class="sa-sparks">${sparks}</div>
      <div class="sa-ring"></div>
      <div class="sa-stamp">참 잘했어요</div>
      <div class="sa-title">${title}</div>`;
    document.body.append(m);
    sound.play('start');
    setTimeout(() => {
      sound.play('sticker');
      m.classList.add('boom');
    }, 900);
    setTimeout(() => {
      sound.play('win');
      confetti({ count: 260 });
      m.classList.add('stamped');
    }, 1500);
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      m.classList.add('out');
      setTimeout(() => {
        m.remove();
        resolve();
      }, 350);
    };
    setTimeout(close, 3300);
    m.addEventListener('click', () => m.classList.contains('stamped') && close());
  });
}
