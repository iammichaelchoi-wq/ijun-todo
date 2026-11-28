// 첫 실행: 부모 비밀번호 정하기

import * as store from '../store.js';
import { characterHTML } from '../ui/character.js';
import { choosePin } from '../ui/pinpad.js';
import { delegate } from '../ui/dom.js';

export default function setup(root, ctx) {
  if (store.get().pin) {
    ctx.go('home');
    return;
  }
  root.innerHTML = `<div class="setup">
    ${characterHTML('cheer', 'setup-char')}
    <h1>이준이의 오늘 할 일</h1>
    <p>처음 오셨네요! 먼저 <b>부모님 비밀번호 4자리</b>를 정해 주세요.<br>
    할 일 바꾸기, 스티커 조정 같은 설정은 이 비밀번호로 잠겨요.</p>
    <button class="btn primary big" data-act="pin">비밀번호 정하기</button>
  </div>`;
  return delegate(root, {
    async pin() {
      const pin = await choosePin({ cancelable: true });
      if (!pin) return;
      store.update((s) => (s.pin = pin));
      ctx.go('home');
    },
  });
}
