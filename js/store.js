// 앱 상태 저장 (localStorage, 바뀔 때마다 자동 저장) + 백업/복원

import { DEFAULT_RATIO } from './logic/quiz-math.js';
import { DEFAULT_SHOP } from './logic/shop.js';
import { normalizeWishes } from './logic/stickers.js';
import { normalizePages } from './logic/day.js';

const KEY = 'ijun-todo-v1';
export const DATA_VERSION = 1;
const EVERYDAY = [0, 1, 2, 3, 4, 5, 6];

let seq = 0;
export const newId = (p = 't') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

export function defaultRoutines() {
  return [
    { id: 'r1', title: '구몬 숙제', icon: '✏️', days: EVERYDAY, timer: 0, reps: 1 },
    { id: 'r2', title: '그림일기', icon: '🎨', days: EVERYDAY, timer: 0, reps: 1 },
    { id: 'r3', title: '책 소리 내서 읽기', icon: '📖', days: EVERYDAY, timer: 0, reps: 1 },
    { id: 'r4', title: '영어책 읽기', icon: '🔤', days: EVERYDAY, timer: 0, reps: 1 },
    { id: 'r5', title: '한 발 서기 (왼발 1분, 오른발 1분)', icon: '🦩', days: EVERYDAY, timer: 60, reps: 2, repNames: '왼발,오른발' },
    { id: 'r6', title: '영양제 먹기', icon: '💊', days: EVERYDAY, timer: 0, reps: 1 },
  ];
}

export function defaultState() {
  return {
    version: DATA_VERSION,
    pin: null, // 처음 실행 때 정한다
    sound: true,
    music: true, // 배경음악
    character: 'auto', // auto: 넣은 이미지와 토리를 번갈아 / tori: 토리만
    routines: defaultRoutines(),
    todayTasks: [], // {id,title,icon,date,timer,reps}
    pageLog: {}, // { 'YYYY-MM-DD': { 루틴 id: {from, to, prev} } } — 쪽수 할 일을 한 기록
    pageSet: {}, // { 'YYYY-MM-DD': { 루틴 id: {from, to} } } — 부모가 그날 쪽을 직접 정한 것
    skips: {}, // { 'YYYY-MM-DD': [루틴 id] } — 그날만 빼는 루틴
    checks: {}, // { 'YYYY-MM-DD': { taskId: 체크한 시각 } }
    days: {}, // { 'YYYY-MM-DD': { todo: 시각, bonus: 시각 } } — 달력 기록
    stickers: [], // {date, kind:'todo'|'bonus'|'gift'(옛 'manual'), at} — 판 3개 (logic/stickers.js)
    wishes: [], // {id, board, text, date, done} — 이준이가 적은 소원, done=들어준 날
    items: [], // {id, kind, date} — 게임에서 얻은 보물
    streakPaid: {}, // { 'YYYY-MM-DD': 그날 받은 연속 기록 코인 } (logic/quest.js)
    bossWins: {}, // { 주 월요일: 시각 } — 이번 주 보스 보상 받은 주
    questStart: null, // 보스·연속 기록을 처음 본 날 (첫 주 보스는 이날부터 센다)
    bossSeen: null, // 보스 설명 창을 보여 준 주 (주마다 한 번)
    requireApproval: true, // 할 일을 다 하면 엄마 검사(비밀번호)를 통과해야 ⭐ 를 준다
    approvalStart: null, // 엄마 검사를 시작한 날
    bioId: null, // 엄마 지문 검사 (WebAuthn 자격 id, 이 기기에서만)
    childName: '최이준', // 홈 화면 명찰
    nameTag: 'school', // 명찰 모양 (ui/nametag.js)
    bedtime: '21:00', // 홈 화면 «잠자기까지 남은 시간»
    bedtimeOn: true,
    xmasOn: true, // 🎄 12월 크리스마스 꾸미기
    coins: 0,
    coinDays: {}, // { 'YYYY-MM-DD': 그날 게임으로 모은 코인 }
    owned: [], // 상점에서 산 것 (무료 기본 장비는 빼고)
    equip: { weapon: 'bow0', car: 'car0' },
    shop: { ...DEFAULT_SHOP },
    adv: { level: 1, kills: 0 }, // 몬스터 게임 모험 레벨
    pinLock: { wrong: 0, until: 0, level: 0 }, // 비밀번호 틀림 잠금 (앱을 껐다 켜도 유지)
    game: {
      seconds: 90,
      questions: 10,
      pass: 8,
      maxHits: 15, // 몬스터 게임 한 판 최대 문제 수
      mathRatio: { ...DEFAULT_RATIO },
      englishShare: 50, // '섞기'에서 영어 비율(%)
      lastTheme: 'monster',
      lastSubject: 'math',
    },
    english: {
      words: [], // 이번 주 단어 {en, ko, emoji}
      sentences: [], // 직접 넣은 문장 {text, answer, options[], ko}
      phrases: [], // 따라 말하기 문장 [en, ko]
      useDefaults: true,
    },
    speakLog: {}, // { 'YYYY-MM-DD': 따라 말한 횟수 }
  };
}

/** 옛 데이터나 빠진 항목을 기본값으로 채운다 */
export function migrate(s) {
  const d = defaultState();
  return normalizePages(normalizeWishes({
    ...d,
    ...s,
    version: DATA_VERSION,
    game: { ...d.game, ...(s.game || {}), mathRatio: { ...d.game.mathRatio, ...(s.game?.mathRatio || {}) } },
    english: { ...d.english, ...(s.english || {}) },
    shop: { ...d.shop, ...(s.shop || {}) },
    equip: { ...d.equip, ...(s.equip || {}) },
    adv: { ...d.adv, ...(s.adv || {}) },
    wishes: (s.wishes || []).map((w) => ({ ...w })),
    coins: Number.isFinite(+s.coins) ? Math.max(0, Math.floor(+s.coins)) : 0, // 백업에서 글자가 와도 숫자로
  }));
}

let state = null;

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? migrate(JSON.parse(raw)) : defaultState();
  } catch (e) {
    console.error('저장된 데이터를 읽지 못했어요', e);
    state = defaultState();
  }
  return state;
}

export const get = () => state;

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('저장 실패', e);
  }
}

/** 상태를 바꾸고 바로 저장 */
export function update(fn) {
  const r = fn(state);
  save();
  return r;
}

export function exportJSON() {
  return JSON.stringify({ app: 'ijun-todo', exportedAt: new Date().toISOString(), state }, null, 2);
}

export function parseBackup(text) {
  const o = JSON.parse(text);
  const s = o && o.state ? o.state : o;
  if (!s || !Array.isArray(s.routines) || !Array.isArray(s.stickers)) {
    throw new Error('이 앱의 백업 파일이 아니에요.');
  }
  return migrate(s);
}

export function importJSON(text) {
  state = parseBackup(text);
  save();
  return state;
}

/** 브라우저가 저장 공간을 정리할 때 지우지 않도록 요청 */
export async function requestPersist() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {}
}
