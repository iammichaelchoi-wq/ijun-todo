import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_DATE } from '../js/version.js';

test('앱 버전과 서비스 워커 버전이 같다 (배포 때 둘 다 올리기)', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], APP_VERSION);
  assert.match(APP_DATE, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(sw.includes("'js/version.js'"));
});
