// 장비 그림 (자동차 SVG, 무기 표시)

import { esc } from './dom.js';

const BODY = {
  // 동글동글 꼬마차
  basic: 'M10 48 q0 -14 16 -16 l22 -2 l20 -16 q6 -4 14 -4 h28 q10 0 16 8 l12 14 q16 2 18 14 v6 h-146 z',
  // 낮고 날렵한 차
  sport: 'M6 50 q0 -10 14 -12 l30 -4 l24 -14 q6 -3 14 -3 h18 q10 0 18 8 l14 10 q18 2 20 12 v5 h-152 z',
  // 네모난 지프
  jeep: 'M12 50 v-18 q0 -4 4 -4 h28 l8 -16 q2 -4 6 -4 h52 q4 0 6 4 l8 16 h16 q6 0 6 6 v16 z',
};
const WIN = {
  basic: 'M72 18 h22 v14 h-36 z M100 18 h10 q6 0 10 6 l6 8 h-26 z',
  sport: 'M80 21 h18 v11 h-34 z M104 21 h4 q8 0 12 5 l5 6 h-21 z',
  jeep: 'M58 14 h22 v14 h-28 z M86 14 h24 l6 14 h-30 z',
};

export function carSVG(car, extra = '') {
  const style = car.style || 'basic';
  const shape = style === 'racer' ? 'sport' : style === 'police' ? 'basic' : style;
  const wheelY = shape === 'jeep' ? 54 : 56;
  const wheel = (x) => `<circle cx="${x}" cy="${wheelY}" r="${shape === 'jeep' ? 14 : 12}" fill="#222"/><circle cx="${x}" cy="${wheelY}" r="5" fill="#ccc"/>`;
  let deco = '';
  if (style === 'sport' || style === 'racer') deco += '<path d="M4 34 h18 l-4 6 h-14 z" fill="#222"/><rect x="10" y="34" width="4" height="8" fill="#222"/>';
  if (style === 'racer') deco += `<circle cx="66" cy="42" r="8" fill="#fff" stroke="#222" stroke-width="2"/><text x="66" y="46.5" font-size="11" font-weight="900" text-anchor="middle" fill="#222">1</text><path d="M96 46 l10 -6 l-2 5 l10 -5 l-3 6 l9 -3 l-6 8 z" fill="#ffd23f"/>`;
  if (style === 'police') deco += '<rect x="80" y="2" width="10" height="7" rx="2" fill="#e53935"/><rect x="90" y="2" width="10" height="7" rx="2" fill="#1e88e5"/><rect x="40" y="36" width="80" height="8" fill="#263238"/><text x="80" y="43" font-size="7" font-weight="900" text-anchor="middle" fill="#fff">POLICE</text>';
  if (style === 'jeep') deco += '<rect x="2" y="30" width="10" height="20" rx="4" fill="#333"/>';
  if (car.legend) deco += '<path d="M128 10 l3 6 l6 1 l-5 4 l1 6 l-5 -3 l-5 3 l1 -6 l-5 -4 l6 -1 z" fill="#fff59d" stroke="#c9a227"/>';
  return `<svg viewBox="0 0 160 70" class="car-svg ${extra}"><path d="${BODY[shape]}" fill="${car.body}" stroke="#222" stroke-width="3" stroke-linejoin="round"/>
    <path d="${WIN[shape]}" fill="#CFEFFF" stroke="#222" stroke-width="2"/>
    ${style === 'police' ? '' : `<rect x="16" y="40" width="${shape === 'jeep' ? 130 : 120}" height="5" fill="${car.stripe}"/>`}
    ${deco}${wheel(40)}${wheel(122)}</svg>`;
}

export function weaponHTML(w, cls = '') {
  return `<span class="weapon ${cls} ${w.legend ? 'legend' : ''}" style="--w:${esc(w.color)}">${esc(w.icon)}</span>`;
}
