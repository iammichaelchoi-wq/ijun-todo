// 4자리 비밀번호 입력판

import { el, modal } from './dom.js';
import * as sound from './sound.js';

/** 4자리를 받으면 문자열, 취소하면 null. check(pin) 가 false 면 흔들고 다시 */
export function pinPad({ title = '비밀번호 4자리', sub = '', check = null, cancelable = true } = {}) {
  return new Promise((resolve) => {
    let pin = '';
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', cancelable ? 'x' : '', '0', '<'];
    const m = el(`<div class="modal-back pin-back"><div class="modal pinpad">
      <h2>${title}</h2>
      <p class="pin-sub">${sub}</p>
      <div class="pin-dots">${'<i></i>'.repeat(4)}</div>
      <div class="pin-keys">${keys
        .map((k) =>
          k === ''
            ? '<span></span>'
            : `<button class="pin-key ${k === 'x' || k === '<' ? 'fn' : ''}" data-k="${k}">${k === 'x' ? '닫기' : k === '<' ? '⌫' : k}</button>`,
        )
        .join('')}</div>
    </div></div>`);
    document.body.append(m);
    const dots = [...m.querySelectorAll('.pin-dots i')];
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    m.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      const k = b.dataset.k;
      sound.play('tap');
      if (k === 'x') {
        m.remove();
        return resolve(null);
      }
      if (k === '<') pin = pin.slice(0, -1);
      else if (pin.length < 4) pin += k;
      paint();
      if (pin.length === 4) {
        const ok = check ? await check(pin) : true;
        if (ok) {
          setTimeout(() => {
            m.remove();
            resolve(pin);
          }, 120);
        } else {
          const box = m.querySelector('.pinpad');
          box.classList.remove('shake');
          void box.offsetWidth;
          box.classList.add('shake');
          pin = '';
          setTimeout(paint, 250);
        }
      }
    });
  });
}

/** 새 비밀번호를 두 번 입력받아 정한다 */
export async function choosePin({ cancelable = true } = {}) {
  for (;;) {
    const a = await pinPad({ title: '새 비밀번호 4자리', sub: '부모님만 아는 숫자로 정해 주세요', cancelable });
    if (a === null) return null;
    const b = await pinPad({ title: '한 번 더 입력', sub: '확인을 위해 같은 숫자를 다시 눌러 주세요', cancelable });
    if (b === null) return null;
    if (a === b) return a;
    await modal('<p class="modal-msg">두 번 입력한 숫자가 달라요.<br>처음부터 다시 정해 볼게요.</p>');
  }
}
