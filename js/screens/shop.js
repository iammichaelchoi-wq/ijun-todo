// 나의 가방 · 무기 상점 · 자동차 상점

import * as store from '../store.js';
import { WEAPONS, CARS, owns, buy, equip, equipped, gameCoinsOn, DEFAULT_SHOP } from '../logic/shop.js';
import { esc, delegate, toast, modal } from '../ui/dom.js';
import { characterHTML } from '../ui/character.js';
import { carSVG, weaponHTML } from '../ui/gear.js';
import * as sound from '../ui/sound.js';
import { confetti } from '../ui/confetti.js';
import { ITEMS } from './play.js';
import { levelOf, titleOf } from '../logic/battle.js';

const powerHTML = (w) => `<span class="gear-power">⚔ 공격력 ${'●'.repeat(w.power)}<i>${'●'.repeat(5 - w.power)}</i>${w.crit ? `<em class="gear-crit">치명타 ${Math.round(w.crit * 100)}%</em>` : ''}</span>`;

const TABS = [
  ['bag', '🎒 나의 가방'],
  ['weapon', '🏹 무기 상점'],
  ['car', '🚗 자동차 상점'],
];

const coinHTML = (n) => `<span class="coin-pill">🪙 <b>${n}</b></span>`;

export default function shop(root, ctx, args) {
  let tab = TABS.some(([t]) => t === args[0]) ? args[0] : 'bag';

  function cardHTML(it, slot, s) {
    const have = owns(s, it.id);
    const on = equipped(s, slot).id === it.id;
    const pic = slot === 'car' ? carSVG(it) : weaponHTML(it, 'big');
    const perk = (slot === 'weapon' ? powerHTML(it) : '') + (it.bonus ? `이기면 🪙 +${it.bonus} 더` : '기본 장비');
    let btn;
    if (on) btn = '<span class="gear-state on">✔ 장착 중</span>';
    else if (have) btn = '<span class="gear-state">장착하기</span>';
    else btn = `<span class="gear-price ${s.coins >= it.price ? 'ok' : ''}">🪙 ${it.price}</span>`;
    return `<button class="gear ${have ? 'have' : ''} ${on ? 'on' : ''} ${it.legend ? 'legend' : ''}" data-act="gear" data-id="${esc(it.id)}">
      <span class="gear-pic">${pic}</span>
      <span class="gear-name">${esc(it.name)}${it.legend ? ' <small>전설</small>' : ''}</span>
      <span class="gear-perk">${perk}</span>
      ${btn}
    </button>`;
  }

  function storeHTML(slot) {
    const s = store.get();
    const list = slot === 'car' ? CARS : WEAPONS;
    const next = list.find((it) => !owns(s, it.id));
    const hint = next
      ? s.coins >= next.price
        ? `${next.name}을(를) 살 수 있어!`
        : `${next.name}까지 🪙 ${next.price - s.coins}개 더 모으면 돼!`
      : '전부 다 모았어! 최고의 모험가!';
    return `<section class="panel shop-panel">
      <p class="shop-hint">${esc(hint)}</p>
      <div class="gear-grid">${list.map((it) => cardHTML(it, slot, s)).join('')}</div>
    </section>`;
  }

  function bagHTML() {
    const s = store.get();
    const w = equipped(s, 'weapon');
    const c = equipped(s, 'car');
    const cap = { ...DEFAULT_SHOP, ...s.shop }.dailyGameCap;
    const today = gameCoinsOn(s, ctx.today());
    const counts = {};
    for (const it of s.items) counts[it.kind] = (counts[it.kind] || 0) + 1;
    const treasures = Object.entries(ITEMS)
      .map(([kind, it]) => {
        const n = counts[kind] || 0;
        return `<div class="bag-item ${n ? 'have' : ''}">
          <span class="bag-icon">${n ? it.icon : '❔'}</span>
          <span class="bag-name">${n ? it.name : '???'}</span>
          ${n ? `<span class="bag-n">×${n}</span>` : ''}
        </div>`;
      })
      .join('');
    const ownedW = WEAPONS.filter((x) => owns(s, x.id)).length;
    const ownedC = CARS.filter((x) => owns(s, x.id)).length;
    return `<div class="bag-layout">
      <section class="panel bag-hero">
        ${characterHTML('happy', 'bag-char')}
        <div class="bag-gear">
          <div class="bag-slot" data-act="tab" data-t="weapon">${weaponHTML(w, 'mid')}<div><small>무기 · 공격력 ${w.power}</small><b>${esc(w.name)}</b></div></div>
          <div class="bag-slot" data-act="tab" data-t="car"><span class="slot-car">${carSVG(c)}</span><div><small>자동차</small><b>${esc(c.name)}</b></div></div>
        </div>
        <div class="bag-coins">
          <div>${coinHTML(s.coins)}</div>
          <small>오늘 게임 코인 ${today} / ${cap}${today >= cap ? ' · 오늘은 다 모았어! 내일 또!' : ''}</small>
        </div>
        <p class="adv-line">⚔ 모험 레벨 Lv.${levelOf(s)} · ${esc(titleOf(levelOf(s)))} · 물리친 몬스터 ${s.adv?.kills || 0}마리</p>
        <p class="legend">무기 ${ownedW}/${WEAPONS.length} · 자동차 ${ownedC}/${CARS.length}</p>
      </section>
      <section class="panel bag">
        <h2>보물 <small>게임에서 이기면 하나씩 생겨요</small></h2>
        <div class="bag-grid">${treasures}</div>
      </section>
    </div>`;
  }

  function paint() {
    const s = store.get();
    root.innerHTML = `<div class="page shop-page">
      <header class="page-head">
        <button class="btn home-btn" data-act="home">🏠 처음으로</button>
        <div class="tabs">
          ${TABS.map(([t, label]) => `<button class="tab ${tab === t ? 'on' : ''}" data-act="tab" data-t="${t}">${label}</button>`).join('')}
        </div>
        <div class="head-coins">${coinHTML(s.coins)}</div>
      </header>
      <div class="page-body">${tab === 'bag' ? bagHTML() : storeHTML(tab)}</div>
    </div>`;
  }

  async function onGear(id) {
    const s = store.get();
    const slot = tab === 'car' ? 'car' : 'weapon';
    const it = (slot === 'car' ? CARS : WEAPONS).find((x) => x.id === id);
    if (!it) return;
    if (owns(s, id)) {
      if (equipped(s, slot).id === id) return;
      store.update((st) => equip(st, id));
      sound.play('boost');
      toast(`${it.name} 장착!`);
      return paint();
    }
    if (s.coins < it.price) {
      sound.play('wrong');
      toast(`🪙 ${it.price - s.coins}개 더 모으면 살 수 있어!`);
      return;
    }
    sound.play('tap');
    const pic = slot === 'car' ? carSVG(it) : weaponHTML(it, 'big');
    const v = await modal(
      `<div class="buy-box"><div class="buy-pic">${pic}</div>
        <h2>${esc(it.name)}</h2>
        <p>🪙 <b>${it.price}</b> 코인으로 살까?<br><small>사고 나면 🪙 ${s.coins - it.price}개 남아요</small></p></div>`,
      {
        buttons: [
          { label: '다음에', value: false },
          { label: '살래!', value: true, cls: 'primary' },
        ],
      },
    );
    if (!v) return;
    if (store.update((st) => buy(st, id)) !== 'ok') return paint();
    sound.play('win');
    confetti({ count: 120, duration: 2500 });
    toast(`새 ${slot === 'car' ? '자동차' : '무기'}! ${it.name} 장착!`, 2600);
    paint();
  }

  const off = delegate(root, {
    home: () => ctx.go('home'),
    tab(b) {
      sound.play('tap');
      tab = b.dataset.t;
      paint();
    },
    gear: (b) => onGear(b.dataset.id),
  });
  paint();
  return off;
}
