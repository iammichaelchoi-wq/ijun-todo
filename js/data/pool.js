// 기본 세트 + 엄마가 넣은 단어·문장을 합친 영어 문제 재료

import { WORDS, PHRASES } from './words.js';
import { SENTENCES, fullSentence } from './sentences.js';

export function englishPool(state) {
  const e = state.english;
  const weekly = (e.words || []).filter((w) => w.en && w.ko);
  let words = e.useDefaults ? WORDS : [];
  if (words.length + weekly.length < 8) words = WORDS; // 보기를 만들 만큼 단어가 없으면 기본 세트 사용
  let sentences = [...(e.useDefaults ? SENTENCES : []), ...(e.sentences || [])];
  if (sentences.length === 0) sentences = SENTENCES;
  const phrases = [...(e.useDefaults ? PHRASES : []), ...(e.phrases || [])];
  return { words, weekly, sentences, phrases };
}

/** 따라 말하기 재료: 단어 · 짧은 표현 · 완성 문장 */
export function speakItem(rnd, pool) {
  const r = rnd();
  if (pool.weekly.length && r < 0.3) {
    const w = pool.weekly[Math.floor(rnd() * pool.weekly.length)];
    return { en: w.en, ko: w.ko, emoji: w.emoji };
  }
  if (r < 0.55) {
    const w = pool.words[Math.floor(rnd() * pool.words.length)];
    return { en: w.en, ko: w.ko, emoji: w.emoji };
  }
  if (r < 0.8 && pool.phrases.length) {
    const [en, ko] = pool.phrases[Math.floor(rnd() * pool.phrases.length)];
    return { en, ko };
  }
  const s = pool.sentences[Math.floor(rnd() * pool.sentences.length)];
  return { en: fullSentence(s), ko: s.ko };
}
