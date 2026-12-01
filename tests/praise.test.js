import { test } from 'node:test';
import assert from 'node:assert/strict';
import { praiseFor, givenName, PRAISE_COUNT } from '../js/logic/praise.js';
import { addDays } from '../js/logic/day.js';

test('칭찬: 이름 부르기 (받침에 맞춰)', () => {
  assert.equal(givenName('최이준'), '이준');
  assert.equal(givenName('민서'), '민서');
  const all = Array.from({ length: PRAISE_COUNT }, (_, i) => praiseFor(addDays('2026-12-01', i), '최이준'));
  assert.ok(all.some((p) => p.title.includes('이준아')));
  assert.ok(all.every((p) => !p.title.includes('{') && !p.line.includes('{')));
  const ms = Array.from({ length: PRAISE_COUNT }, (_, i) => praiseFor(addDays('2026-12-01', i), '김민서'));
  assert.ok(ms.some((p) => p.title.includes('민서야')));
  assert.ok(ms.every((p) => !/민서아|민서이가/.test(p.title + p.line)));
});

test('칭찬: 같은 날은 같은 말, 30일 동안 겹치지 않음', () => {
  assert.deepEqual(praiseFor('2026-12-01', '최이준'), praiseFor('2026-12-01', '최이준'));
  const titles = new Set(Array.from({ length: PRAISE_COUNT }, (_, i) => praiseFor(addDays('2026-12-25', i), '최이준').title + praiseFor(addDays('2026-12-25', i), '최이준').line));
  assert.equal(titles.size, PRAISE_COUNT);
});
