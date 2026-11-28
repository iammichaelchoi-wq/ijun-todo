import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../js/logic/random.js';
import { mathQuestion, mathSet } from '../js/logic/quiz-math.js';
import { englishQuestion, spellingTiles, speechMatches } from '../js/logic/quiz-english.js';
import { WORDS } from '../js/data/words.js';
import { SENTENCES } from '../js/data/sentences.js';

test('산수: 답은 음수가 아니고 보기 4개 안에 정답', () => {
  const rnd = seeded(7);
  for (let i = 0; i < 2000; i++) {
    const q = mathQuestion(rnd);
    assert.ok(Number(q.answer) >= 0, q.prompt);
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.answer));
    assert.ok(q.choices.every((c) => Number(c) >= 0));
  }
});

test('산수: 비율이 대략 50/30/20', () => {
  const rnd = seeded(3);
  const n = 10000;
  const c = { single: 0, teen: 0, mul: 0 };
  for (let i = 0; i < n; i++) c[mathQuestion(rnd).cat]++;
  assert.ok(Math.abs(c.single / n - 0.5) < 0.03);
  assert.ok(Math.abs(c.teen / n - 0.3) < 0.03);
  assert.ok(Math.abs(c.mul / n - 0.2) < 0.03);
});

test('산수: 비율 0 인 종류는 나오지 않는다', () => {
  const rnd = seeded(5);
  for (let i = 0; i < 500; i++) assert.equal(mathQuestion(rnd, { single: 0, teen: 0, mul: 100 }).cat, 'mul');
});

test('산수: 한 판에 같은 문제 없음', () => {
  const set = mathSet(seeded(1), 10);
  assert.equal(new Set(set.map((q) => q.prompt)).size, 10);
});

test('영어: 기본 단어 100개 이상, 문장 세트 정상', () => {
  assert.ok(WORDS.length >= 100, `단어 ${WORDS.length}개`);
  for (const s of SENTENCES) {
    assert.ok(s.text.includes('___'), s.text);
    assert.ok(s.options.includes(s.answer), s.text);
    assert.equal(new Set(s.options).size, 4, s.text);
  }
});

test('영어: 보기 4개, 중복 없음, 정답 포함', () => {
  const rnd = seeded(11);
  for (let i = 0; i < 1000; i++) {
    const q = englishQuestion(rnd, { words: WORDS, sentences: SENTENCES });
    assert.equal(q.choices.length, 4, JSON.stringify(q));
    assert.equal(new Set(q.choices.map((c) => c.toLowerCase())).size, 4, JSON.stringify(q));
    assert.ok(q.choices.includes(q.answer));
  }
});

test('스펠링 타일: 단어 글자를 모두 포함', () => {
  const tiles = spellingTiles(seeded(2), 'apple');
  const letters = tiles.map((t) => t.ch);
  for (const ch of 'apple') {
    const i = letters.indexOf(ch);
    assert.ok(i >= 0);
    letters.splice(i, 1);
  }
  assert.equal(letters.length, 2);
});

test('따라 말하기 판정은 너그럽다', () => {
  assert.ok(speechMatches('elephant', ['elefant']));
  assert.ok(speechMatches('She goes to school every day.', ['she go to school']));
  assert.ok(speechMatches('cat', ['the cat']));
  assert.equal(speechMatches('cat', ['banana']), false);
});
