// 4자리 비밀번호 입력판

import { el, modal } from './dom.js';
import * as sound from './sound.js';

export const FORGOT = '__forgot__';

/** 4자리를 받으면 문자열, 취소하면 null, «잊었어요»를 누르면 FORGOT. check(pin) 가 false 면 흔들고 다시 */
export function pinPad({ title = '비밀번호 4자리', sub = '', check = null, cancelable = true, forgot = false } = {}) {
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
      ${forgot ? '<button class="pin-forgot" data-forgot>비밀번호를 잊었어요</button>' : ''}
    </div></div>`);
    document.body.append(m);
    const dots = [...m.querySelectorAll('.pin-dots i')];
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    m.addEventListener('click', async (e) => {
      if (e.target.closest('[data-forgot]')) {
        m.remove();
        return resolve(FORGOT);
      }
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

/**
 * 비밀번호를 잊었을 때: 어른만 풀 수 있는 두 자리 곱셈을 맞히면 새 비밀번호를 정한다.
 * @returns 새 비밀번호 또는 null
 */
export async function resetPin() {
  for (;;) {
    const a = 13 + Math.floor(Math.random() * 27);
    const b = 13 + Math.floor(Math.random() * 17);
    const v = await modal(
      `<h2>비밀번호 다시 정하기</h2>
       <p class="modal-msg">부모님 확인 문제예요. 계산기 없이 풀어 주세요.<br><b style="font-size:1.8rem">${a} × ${b} = ?</b></p>
       <input class="reset-ans" type="number" inputmode="numeric" style="font-size:1.6rem;width:100%;padding:10px;text-align:center;border-radius:12px;border:2px solid #d0d5dd;box-sizing:border-box">`,
      {
        buttons: [
          { label: '취소', value: null },
          { label: '확인', cls: 'primary', collect: (m) => m.querySelector('.reset-ans').value.trim() || false },
        ],
        onMount: (m) => setTimeout(() => m.querySelector('.reset-ans').focus(), 100),
      },
    );
    if (v === null || v === undefined) return null;
    if (Number(v) === a * b) return choosePin({ cancelable: true });
    await modal('<p class="modal-msg">답이 달라요. 다른 문제로 다시 해 볼게요.</p>');
  }
}
