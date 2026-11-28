// 캐릭터 고르기
// 1) 부모 설정에서 올린 이미지(IndexedDB, 기기 안에만)
// 2) assets/characters/ 폴더의 이미지 (kirby.png, link.png, kirby-happy.png …)
// 3) 둘 다 없으면 오리지널 고양이 "토리"

import * as store from '../store.js';
import { toriSVG } from './tori.js';
import { listImages } from './images.js';
import { esc } from './dom.js';

export const FOLDER_NAMES = ['kirby', 'link'];
export const MOODS = ['happy', 'cheer', 'think', 'sad']; // 파일명 뒤에 붙는 상황 (예: kirby-happy.png)

// { 캐릭터이름: { base: url, happy: url, … } }
let groups = {};
let folderFound = [];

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
  // 폴더 이미지
  folderFound = [];
  // 기본 파일(kirby.png)이 있을 때만 상황별 파일을 찾아본다 (없는 파일 요청을 줄이려고)
  await Promise.all(
    FOLDER_NAMES.map(async (name) => {
      const baseUrl = `assets/characters/${name}.png`;
      if (!(await probe(baseUrl))) return;
      folderFound.push(`${name}.png`);
      next[name] = { base: baseUrl };
      await Promise.all(
        MOODS.map(async (m) => {
          const file = `${name}-${m}.png`;
          if (await probe(`assets/characters/${file}`)) {
            folderFound.push(file);
            next[name][m] = `assets/characters/${file}`;
          }
        }),
      );
    }),
  );
  // 올린 이미지 (폴더보다 우선)
  for (const g of Object.values(groups)) for (const u of Object.values(g)) if (u.startsWith('blob:')) URL.revokeObjectURL(u);
  for (const rec of await listImages()) {
    const key = `up:${rec.name}`;
    (next[key] ||= {})[rec.mood === 'all' ? 'base' : rec.mood] = URL.createObjectURL(rec.blob);
  }
  // base 가 없는 그룹은 아무 이미지나 base 로
  for (const g of Object.values(next)) if (!g.base) g.base = Object.values(g)[0];
  groups = next;
}

export const folderStatus = () => folderFound.slice().sort();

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
