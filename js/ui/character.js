// 캐릭터 고르기
// 1) 부모 설정에서 올린 이미지(IndexedDB, 기기 안에만)
// 2) assets/characters/ 폴더의 이미지 (kirby.png, link.png, kirby-happy.png …)
//    — 또는 잠근 그림 꾸러미(assets/pack.bin, js/ui/pack.js) 안의 같은 이름 그림 (꾸러미가 먼저)
// 3) 둘 다 없으면 오리지널 고양이 "토리"

import * as store from '../store.js';
import { toriSVG } from './tori.js';
import { listImages } from './images.js';
import { esc } from './dom.js';
import { loadPack } from './pack.js';

export const FOLDER_NAMES = ['kirby', 'link'];
export const MOODS = ['happy', 'cheer', 'think', 'sad']; // 파일명 뒤에 붙는 상황 (예: kirby-happy.png)

// { 캐릭터이름: { base: url, happy: url, … } }
let groups = {};
let folderFound = [];
// 몬스터 게임의 적 이미지 (없으면 이모지 몬스터)
export const MONSTER_FILES = { bokoblin: 'normal', guardian: 'normal', lynel: 'boss' };
let monsters = { normal: [], boss: null };
export const monsterImages = () => monsters;
// 🤝 캐릭터 옆에 작게 같이 나오는 친구들 (assets/characters/pal1~3.png 또는 올린 이미지 «옆 친구»)
export const PAL_FILES = ['pal1', 'pal2', 'pal3'];
let pals = [];
export const palImages = () => pals;
/** 홈 캐릭터 옆 친구들 HTML (없으면 빈 글자) */
export const palsHTML = () =>
  pals.length ? `<div class="buddy-pals">${pals.map((u, i) => `<img src="${esc(u)}" alt="" draggable="false" style="animation-delay:${-i * 0.8}s">`).join('')}</div>` : '';

let packUrls = [];
let packed = {}; // 'characters/kirby.png' → blob URL
/** 폴더 그림 찾기: 꾸러미에 있으면 그 주소, 아니면 assets/ 폴더에 있는지 확인 */
async function find(path) {
  if (packed[path]) return packed[path];
  const url = `assets/${path}`;
  return (await probe(url)) ? url : null;
}

function probe(url) {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(true);
    i.onerror = () => resolve(false);
    i.src = url;
  });
}

export async function loadCharacters() {
  const next = {};
  // 잠근 꾸러미 (열쇠가 있을 때만)
  for (const u of packUrls) URL.revokeObjectURL(u);
  packed = Object.fromEntries(Object.entries(await loadPack()).map(([p, b]) => [p, URL.createObjectURL(b)]));
  packUrls = Object.values(packed);
  // 폴더 이미지
  folderFound = [];
  // 기본 파일(kirby.png)이 있을 때만 상황별 파일을 찾아본다 (없는 파일 요청을 줄이려고)
  await Promise.all(
    FOLDER_NAMES.map(async (name) => {
      const baseUrl = await find(`characters/${name}.png`);
      if (!baseUrl) return;
      folderFound.push(`${name}.png`);
      next[name] = { base: baseUrl };
      await Promise.all(
        MOODS.map(async (m) => {
          const file = `${name}-${m}.png`;
          const u = await find(`characters/${file}`);
          if (u) {
            folderFound.push(file);
            next[name][m] = u;
          }
        }),
      );
    }),
  );
  // 몬스터 폴더 이미지 (assets/monsters/)
  const mon = { normal: [], boss: null };
  await Promise.all(
    Object.entries(MONSTER_FILES).map(async ([name, kind]) => {
      const url = await find(`monsters/${name}.png`);
      if (!url) return;
      folderFound.push(`monsters/${name}.png`);
      if (kind === 'boss') mon.boss = url;
      else mon.normal.push(url);
    }),
  );
  // 옆 친구 (폴더)
  const folderPals = [];
  await Promise.all(
    PAL_FILES.map(async (name) => {
      const url = await find(`characters/${name}.png`);
      if (url) {
        folderFound.push(`${name}.png`);
        folderPals.push(url);
      }
    }),
  );
  folderPals.sort();
  // 올린 이미지 (폴더보다 우선)
  for (const g of Object.values(groups)) for (const u of Object.values(g)) if (u.startsWith('blob:')) URL.revokeObjectURL(u);
  for (const u of [...monsters.normal, monsters.boss, ...pals]) if (u?.startsWith('blob:')) URL.revokeObjectURL(u);
  const upPals = [];
  const upMon = { normal: [], boss: null };
  for (const rec of await listImages()) {
    if (rec.mood === 'pal') {
      upPals.push(URL.createObjectURL(rec.blob));
      continue;
    }
    if (rec.mood === 'monster' || rec.mood === 'boss') {
      const u = URL.createObjectURL(rec.blob);
      if (rec.mood === 'boss') upMon.boss = u;
      else upMon.normal.push(u);
      continue;
    }
    const key = `up:${rec.name}`;
    (next[key] ||= {})[rec.mood === 'all' ? 'base' : rec.mood] = URL.createObjectURL(rec.blob);
  }
  // base 가 없는 그룹은 아무 이미지나 base 로
  for (const g of Object.values(next)) if (!g.base) g.base = Object.values(g)[0];
  groups = next;
  monsters = {
    normal: upMon.normal.length ? upMon.normal : mon.normal,
    boss: upMon.boss || mon.boss,
  };
  monsters.normal.sort();
  pals = (upPals.length ? upPals : folderPals).slice(0, 3);
}

/** 지금 캐릭터가 사진(이미지)인지 — 사진이면 무기 이모지를 겹쳐 그리지 않는다 */
export const isImageCharacter = () => {
  if (!current || !pool().includes(current)) rotate();
  return current !== 'tori';
};

export const folderStatus = () => folderFound.slice().sort();
/** 꾸러미에서 푼 그림 장수 */
export const packCount = () => packUrls.length;

/** 지금 보여줄 캐릭터 이름 목록 */
function pool() {
  const mode = store.get().character;
  const names = Object.keys(groups);
  if (mode === 'tori' || names.length === 0) return ['tori'];
  if (mode === 'mix') return [...names, 'tori'];
  return names;
}

let current = null;
/** 화면이 바뀔 때마다 캐릭터를 번갈아 고른다 */
export function rotate() {
  const p = pool();
  const i = p.indexOf(current);
  current = p[(i + 1) % p.length];
  return current;
}

function urlFor(name, mood) {
  const g = groups[name];
  if (!g) return null;
  const alias = { idle: 'base', surprise: 'happy' }[mood] || mood;
  return g[alias] || g.base;
}

/** 캐릭터 HTML. mood: idle/cheer/happy/think/sad/surprise */
export function characterHTML(mood = 'idle', cls = '') {
  if (!current || !pool().includes(current)) rotate();
  const url = current === 'tori' ? null : urlFor(current, mood);
  if (!url) return `<div class="char ${cls}" data-mood="${mood}">${toriSVG(mood)}</div>`;
  return `<div class="char ${cls}" data-mood="${mood}"><img src="${esc(url)}" alt="캐릭터" draggable="false"></div>`;
}

/** 이미 그려진 캐릭터의 표정만 바꾼다 */
export function setMood(container, mood) {
  const c = container?.querySelector('.char');
  if (!c) return;
  c.outerHTML = characterHTML(mood, c.className.replace(/\bchar\b/, '').trim());
  const n = container.querySelector('.char');
  n.classList.add('pop');
}
