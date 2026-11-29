import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockText, bedLabel, minutesToBed, bedtimeText } from '../js/logic/clock.js';

const at = (h, m) => new Date(2026, 10, 29, h, m);

test('시계: 오전/오후 12시간', () => {
  assert.equal(clockText(at(19, 42)), '오후 7:42');
  assert.equal(clockText(at(0, 5)), '오전 12:05');
  assert.equal(clockText(at(12, 0)), '오후 12:00');
});

test('잠자기까지: 남은 시간, 지나면 «잘 시간», 새벽은 지난 것으로', () => {
  assert.equal(bedLabel('21:00'), '9시');
  assert.equal(bedLabel('21:30'), '9시 30분');
  assert.equal(minutesToBed(at(19, 42), '21:00'), 78);
  assert.equal(bedtimeText(at(19, 42), '21:00'), '🌙 9시 잠자기까지 <b>1시간 18분</b>');
  assert.equal(bedtimeText(at(20, 0), '21:00'), '🌙 9시 잠자기까지 <b>1시간</b>');
  assert.equal(bedtimeText(at(20, 50), '21:00'), '🌙 9시 잠자기까지 <b>10분</b>');
  assert.equal(bedtimeText(at(21, 5), '21:00'), '🌙 9시 잘 시간이에요');
  assert.equal(bedtimeText(at(1, 0), '21:00'), '🌙 9시 잘 시간이에요');
});
