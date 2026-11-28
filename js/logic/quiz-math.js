// 산수 문제 생성 (답이 음수가 되지 않음)
// single: 한 자리 수 덧셈·뺄셈 / teen: 10~20 과 한 자리 수의 덧셈·뺄셈 / mul: 곱셈 1~3단

import { int, shuffle, weighted } from './random.js';

export const DEFAULT_RATIO = { single: 50, teen: 30, mul: 20 };

function makeChoices(rnd, answer) {
  const set = new Set([answer]);
  const offsets = shuffle(rnd, [1, -1, 2, -2, 3, -3, 10, -10]);
  for (const o of offsets) {
    if (set.size >= 4) break;
    const v = answer + o;
    if (v >= 0) set.add(v);
  }
  let extra = answer + 4;
  while (set.size < 4) set.add(extra++);
  return shuffle(rnd, [...set]).map(String);
}

export function mathQuestion(rnd, ratio = DEFAULT_RATIO) {
  const cat = weighted(rnd, ratio);
  let a, b, op;
  if (cat === 'mul') {
    a = int(rnd, 1, 3);
    b = int(rnd, 1, 9);
    op = '×';
  } else if (cat === 'teen') {
    op = rnd() < 0.5 ? '+' : '−';
    a = int(rnd, 10, 20);
    b = int(rnd, 1, 9); // a ≥ 10 > b 이므로 뺄셈도 음수 없음
  } else {
    op = rnd() < 0.5 ? '+' : '−';
    a = int(rnd, 1, 9);
    b = int(rnd, 1, 9);
    if (op === '−' && b > a) [a, b] = [b, a];
  }
  const answer = op === '+' ? a + b : op === '−' ? a - b : a * b;
  return {
    kind: 'math',
    cat,
    prompt: `${a} ${op} ${b} = ?`,
    answer: String(answer),
    choices: makeChoices(rnd, answer),
  };
}

/** 같은 문제가 겹치지 않게 n개 */
export function mathSet(rnd, n, ratio = DEFAULT_RATIO) {
  const out = [];
  const seen = new Set();
  let guard = 0;
  while (out.length < n && guard++ < n * 50) {
    const q = mathQuestion(rnd, ratio);
    if (seen.has(q.prompt)) continue;
    seen.add(q.prompt);
    out.push(q);
  }
  return out;
}
