// 🔐 캐릭터 그림 잠근 꾸러미 만들기 (PC 에서)
//   node tools/pack.mjs
// assets/characters/*.png 와 assets/monsters/*.png 를 열쇠 글자로 잠가서 assets/pack.bin 하나로 만든다.
// pack.bin 은 잠겨 있어서 공개 저장소에 올려도 열쇠 없이는 그림을 볼 수 없다.
// 태블릿: 부모 설정 → 캐릭터 → «그림 꾸러미 열쇠» 에 같은 글자를 한 번 넣으면 앱이 알아서 받아 푼다.
//
// 열쇠 글자는 처음 실행할 때 물어보고 .pack-pass 파일에 저장한다(.gitignore — 저장소에 안 올라감).
// 열쇠를 바꾸려면 .pack-pass 를 지우고 다시 실행한 뒤, 태블릿에도 새 열쇠를 넣는다.
//
// 형식: 'IJP1' + iv(12) + AES-256-GCM(평문)+tag(16)
//   평문 = 머리 길이(4바이트, 빅엔디안) + 머리 JSON [{ path, type, len }] + 그림 바이트들
//   키 = PBKDF2-SHA256(열쇠 글자, SALT, ITER) — js/ui/pack.js 와 같아야 한다.

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
import { createInterface } from 'node:readline';

const SALT = 'ijun-todo-pack-v1';
const ITER = 310000;
const PASS_FILE = '.pack-pass';
const OUT = 'assets/pack.bin';
const DIRS = ['characters', 'monsters'];

function askHidden(q) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(q)) process.stdout.write(s);
      else if (s.includes('\n') || s.includes('\r')) process.stdout.write('\n');
      else process.stdout.write('*');
    };
    rl.question(q, (a) => {
      rl.close();
      resolve(a);
    });
  });
}

async function passphrase() {
  if (existsSync(PASS_FILE)) return readFileSync(PASS_FILE, 'utf8').trim();
  console.log('처음이라 열쇠 글자를 정해요. 태블릿에도 똑같이 넣어야 해요. (8글자 이상, 띄어쓰기 가능)');
  for (;;) {
    const a = (await askHidden('열쇠 글자: ')).trim();
    if (a.length < 8) {
      console.log('8글자 이상으로 해 주세요.');
      continue;
    }
    const b = (await askHidden('한 번 더: ')).trim();
    if (a !== b) {
      console.log('두 번 넣은 글자가 달라요. 다시 해 주세요.');
      continue;
    }
    writeFileSync(PASS_FILE, a + '\n');
    console.log(`열쇠를 ${PASS_FILE} 에 저장했어요 (저장소에는 안 올라가요).`);
    return a;
  }
}

const pass = await passphrase();
const files = [];
for (const d of DIRS) {
  const dir = `assets/${d}`;
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).sort()) {
    if (!/\.(png|webp|jpe?g)$/i.test(f)) continue;
    const bytes = readFileSync(`${dir}/${f}`);
    const ext = f.split('.').pop().toLowerCase();
    files.push({ path: `${d}/${f}`, type: ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, bytes });
  }
}
if (!files.length) {
  console.log('넣을 그림이 없어요 (assets/characters, assets/monsters).');
  process.exit(1);
}

const head = Buffer.from(JSON.stringify(files.map(({ path, type, bytes }) => ({ path, type, len: bytes.length }))));
const len = Buffer.alloc(4);
len.writeUInt32BE(head.length);
const plain = Buffer.concat([len, head, ...files.map((f) => f.bytes)]);

const key = pbkdf2Sync(pass, SALT, ITER, 32, 'sha256');
const iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
writeFileSync(OUT, Buffer.concat([Buffer.from('IJP1'), iv, ct]));
console.log(`${OUT} 를 만들었어요 — 그림 ${files.length}장 (${Math.round((ct.length + 16) / 1024)}KB): ${files.map((f) => f.path).join(', ')}`);
