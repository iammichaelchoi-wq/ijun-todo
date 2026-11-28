// 영어 퀴즈 생성
// pic: 그림(이모지) 보고 단어 고르기 / meaning: 단어 보고 뜻 고르기 / blank: 문장 빈칸 채우기

import { pick, shuffle } from './random.js';

export const QUIZ_KINDS = ['pic', 'meaning', 'blank'];

/**
 * 단어 하나 고르기. 엄마가 넣은 이번 주 단어(weekly)가 있으면 절반은 거기서.
 */
function pickWord(rnd, words, weekly, filter = () => true) {
  const w = weekly.filter(filter);
  if (w.length && rnd() < 0.5) return pick(rnd, w);
  const all = words.filter(filter);
  return pick(rnd, all.length ? all : words);
}

function distinctOthers(rnd, list, answer, key, n = 3) {
  const seen = new Set([answer[key].toLowerCase()]);
  const out = [];
  for (const x of shuffle(rnd, list)) {
    const v = x[key].toLowerCase();
    if (seen.has(v)) continue;
    seen.add(v);
    out.push(x[key]);
    if (out.length >= n) break;
  }
  return out;
}

export function englishQuestion(rnd, { words, weekly = [], sentences, kinds = QUIZ_KINDS }) {
  const all = [...weekly, ...words];
  const kind = pick(rnd, kinds);

  if (kind === 'blank' && sentences.length) {
    const s = pick(rnd, sentences);
    return {
      kind: 'blank',
      prompt: s.text,
      sayAfter: s.text.replace('___', s.answer),
      answer: s.answer,
      choices: shuffle(rnd, s.options.includes(s.answer) ? s.options : [s.answer, ...s.options.slice(0, 3)]),
      ko: s.ko,
    };
  }

  if (kind === 'pic') {
    const w = pickWord(rnd, words, weekly, (x) => x.emoji);
    if (w.emoji) {
      return {
        kind: 'pic',
        big: w.emoji,
        prompt: '이 그림은 영어로?',
        sayAfter: w.en, // 그림 문제는 미리 읽어주면 답이 들리므로 맞힌 뒤에 읽는다
        answer: w.en,
        choices: shuffle(rnd, [w.en, ...distinctOthers(rnd, all, w, 'en')]),
      };
    }
  }

  // meaning (기본)
  const w = pickWord(rnd, words, weekly);
  return {
    kind: 'meaning',
    big: w.en,
    prompt: '무슨 뜻일까?',
    sayBefore: w.en,
    answer: w.ko,
    choices: shuffle(rnd, [w.ko, ...distinctOthers(rnd, all, w, 'ko')]),
  };
}

/** 스펠링 타일용 단어 (영문자만, 3~8글자) */
export function spellingWord(rnd, words, weekly = []) {
  return pickWord(rnd, words, weekly, (x) => /^[a-zA-Z]{3,8}$/.test(x.en));
}

/** 스펠링 타일: 단어 글자 + 헷갈리는 글자 2개를 섞는다 */
export function spellingTiles(rnd, word, decoys = 2) {
  const letters = word.toLowerCase().split('');
  const pool = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((c) => !letters.includes(c));
  const extra = shuffle(rnd, pool).slice(0, decoys);
  return shuffle(rnd, [...letters, ...extra]).map((ch, i) => ({ id: i, ch }));
}

/**
 * 따라 말하기 판정 — 아주 너그럽게.
 * 인식된 말 중 목표 단어 하나라도 비슷하면 통과. (틀려도 절대 혼내지 않는다: 화면에서 칭찬만)
 */
export function speechMatches(target, heardList) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
  const want = norm(target);
  if (!want.length) return true;
  for (const heard of heardList) {
    const got = norm(heard);
    let hit = 0;
    for (const w of want) {
      if (got.some((g) => g === w || (w.length > 3 && (g.startsWith(w.slice(0, 3)) || w.startsWith(g.slice(0, 3)))))) hit++;
    }
    // 단어 하나짜리는 비슷하면, 문장은 1/3 이상 들리면 통과
    if (want.length === 1 ? hit >= 1 : hit / want.length >= 1 / 3) return true;
  }
  return false;
}
