// 🎅 크리스마스 아침 깜짝 이벤트 — 25일(또는 26일) 처음 앱을 열면 한 번
// 선물 상자를 누르면 열리고: 코인 + 🎄 크리스마스 명찰 (+ 산타에게 녹음했으면 «잘 들었대!»)

import { el, esc } from './dom.js';
import * as sound from './sound.js';
import { confetti } from './confetti.js';
import { startSnow } from './snow.js';
import { XMAS_COINS } from '../logic/xmas.js';
import { givenName } from '../logic/praise.js';

/**
 * @param o.name 아이 이름 (명찰 이름)
 * @param o.santaHeard 산타에게 녹음한 게 있으면 true
 * @param o.preview 부모 미리 보기 (선물은 안 준다)
 * @param o.onOpen 상자를 열 때 (여기서 코인을 준다). false 를 돌려주면 이미 받은 것
 */
export function showXmasMorning({ name = '최이준', santaHeard = false, preview = false, onOpen = () => true } = {}) {
  return new Promise((resolve) => {
    const n = givenName(name);
    const last = n.charCodeAt(n.length - 1);
    const call = n + (last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 ? '아' : '야');
    const stopSnow = startSnow(60, true);
    const m = el(`<div class="xm-back">
      <div class="xm-box">
        ${preview ? '<p class="xm-preview">부모 미리 보기 — 코인은 주지 않아요</p>' : ''}
        <div class="xm-santa">🎅</div>
        <h1>메리 크리스마스, ${esc(call)}! 🎄</h1>
        <p class="xm-sub">밤사이 산타 할아버지가 다녀갔어!</p>
        <button class="xm-gift" data-a="open" aria-label="선물 상자 열기">🎁</button>
        <p class="xm-hint">선물 상자를 눌러 봐!</p>
        <div class="xm-got" hidden>
          <div class="cel-reward"><span class="rw-icon">🪙</span> 코인 +${XMAS_COINS}</div>
          <div class="cel-reward"><span class="rw-icon">🏷</span> 🎄 크리스마스 명찰이 생겼어! (명찰을 눌러 바꿔 봐)</div>
          ${santaHeard ? '<div class="cel-reward"><span class="rw-icon">🎙</span> 네가 녹음한 선물 이야기, 산타 할아버지가 잘 들었대!</div>' : ''}
          <button class="btn primary big" data-a="close">고마워요, 산타 할아버지!</button>
        </div>
      </div>
    </div>`);
    document.body.append(m);
    sound.play('sticker');
    let opened = false;
    m.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'open' && !opened) {
        opened = true;
        const gift = m.querySelector('.xm-gift');
        gift.classList.add('opening');
        sound.play('tap');
        setTimeout(() => {
          const ok = preview || onOpen() !== false;
          gift.classList.add('open');
          m.querySelector('.xm-box').classList.add('got');
          gift.textContent = '✨';
          m.querySelector('.xm-hint').hidden = true;
          m.querySelector('.xm-got').hidden = false;
          if (!ok) m.querySelector('.xm-got .cel-reward').textContent = '올해 선물은 벌써 받았어!';
          sound.play('cheer');
          confetti();
          [700, 1500].forEach((ms) => setTimeout(() => m.isConnected && confetti(), ms));
        }, 900);
      }
      if (a === 'close') {
        sound.play('tap');
        stopSnow();
        m.remove();
        resolve(true);
      }
    });
  });
}
