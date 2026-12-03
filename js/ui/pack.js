// 🔐 잠근 그림 꾸러미 (assets/pack.bin) — PC 에서 tools/pack.mjs 로 만든다
// 공개 사이트에는 잠긴 파일만 있고, 이 태블릿에 열쇠 글자를 넣어 두면 앱이 받아서 푼다.
// 열쇠(글자에서 만든 키)는 이 기기 localStorage 에만 (백업 파일에는 안 들어간다)

const SALT = 'ijun-todo-pack-v1'; // tools/pack.mjs 와 같아야 한다
const ITER = 310000;
const KEY_LS = 'ijun-pack-key';
const URL_ = 'assets/pack.bin';

const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const hasPackKey = () => !!localStorage.getItem(KEY_LS);
export const clearPackKey = () => localStorage.removeItem(KEY_LS);

async function deriveRaw(pass) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.trim()), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(SALT), iterations: ITER, hash: 'SHA-256' }, base, 256);
  return new Uint8Array(bits);
}

async function fetchPack() {
  const res = await fetch(URL_, { cache: 'no-cache' });
  if (!res.ok) throw new Error('nopack');
  return new Uint8Array(await res.arrayBuffer());
}

/** 꾸러미 풀기 → [{ path, blob }]. 열쇠가 틀리면 오류 */
async function open(raw, buf) {
  if (String.fromCharCode(...buf.slice(0, 4)) !== 'IJP1') throw new Error('badpack');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(4, 16) }, key, buf.slice(16)));
  const hlen = new DataView(plain.buffer).getUint32(0);
  const head = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + hlen)));
  let at = 4 + hlen;
  return head.map(({ path, type, len }) => {
    const blob = new Blob([plain.slice(at, at + len)], { type });
    at += len;
    return { path, blob };
  });
}

/**
 * 열쇠 글자를 넣는다. 꾸러미가 그 열쇠로 열려야 저장한다.
 * @returns 그림 장수 / 'wrong'(열쇠가 다름) / 'nopack'(꾸러미가 아직 없음·인터넷 없음)
 */
export async function setPackKey(pass) {
  const raw = await deriveRaw(pass);
  let buf;
  try {
    buf = await fetchPack();
  } catch {
    return 'nopack';
  }
  try {
    const items = await open(raw, buf);
    localStorage.setItem(KEY_LS, b64(raw));
    return items.length;
  } catch {
    return 'wrong';
  }
}

/** 저장된 열쇠로 꾸러미를 푼다 → { 'characters/kirby.png': blob, … } (열쇠·꾸러미가 없거나 안 열리면 {}) */
export async function loadPack() {
  const k = localStorage.getItem(KEY_LS);
  if (!k) return {};
  try {
    const items = await open(unb64(k), await fetchPack());
    return Object.fromEntries(items.map((i) => [i.path, i.blob]));
  } catch {
    return {};
  }
}
