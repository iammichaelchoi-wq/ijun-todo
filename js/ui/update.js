// 새 버전 확인: 서버의 js/version.js 를 직접 읽어 지금 버전과 비교한다.
// 서비스 워커만 믿으면 «설치한 앱»은 껐다 켜도 예전 화면이 남는 경우가 있어서, 버전이 다르면 저장해 둔 파일을 비우고 다시 연다.

import { APP_VERSION } from '../version.js';

const TRIED = 'ijun-update-tried';

/** @returns {Promise<{state:'latest'|'reloading'|'stuck'|'offline', latest?:string}>} */
export async function checkUpdate() {
  let latest;
  try {
    const txt = await fetch(`js/version.js?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''));
    latest = txt.match(/APP_VERSION = '([^']+)'/)?.[1];
  } catch {
    /* 인터넷 없음 */
  }
  if (!latest) return { state: 'offline' };
  if (latest === APP_VERSION) {
    sessionStorage.removeItem(TRIED);
    return { state: 'latest', latest };
  }
  // 같은 버전으로 이미 한 번 다시 열었는데도 그대로면 무한히 다시 열지 않는다
  if (sessionStorage.getItem(TRIED) === latest) return { state: 'stuck', latest };
  sessionStorage.setItem(TRIED, latest);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
  } catch {
    /* 무시 */
  }
  for (const k of await caches.keys()) if (k.startsWith('ijun-todo-')) await caches.delete(k);
  location.reload();
  return { state: 'reloading', latest };
}
