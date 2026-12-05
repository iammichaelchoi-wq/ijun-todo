// 서비스워커 — 첫 실행 때 앱 파일을 저장해 두고, 인터넷이 없어도 동작하게 한다.
// 인터넷이 되면 항상 새 파일을 먼저 받고(network-first, 3초 넘으면 저장본), 안 되면 저장본을 쓴다.
// → 배포하면 다음에 앱을 열 때 바로 새 버전. (예전에는 저장본을 먼저 보여 줘서 두 번 열어야 했다)
// 배포할 때마다 VERSION 을 올리고 js/version.js 의 APP_VERSION 도 같게 맞춰 주세요.

const VERSION = 'v35';
const CACHE = `ijun-todo-${VERSION}`;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/main.js',
  'js/version.js',
  'js/ui/update.js',
  'js/store.js',
  'js/logic/day.js',
  'js/logic/stickers.js',
  'js/logic/shop.js',
  'js/logic/battle.js',
  'js/logic/quest.js',
  'js/logic/random.js',
  'js/logic/quiz-math.js',
  'js/logic/quiz-english.js',
  'js/data/words.js',
  'js/data/sentences.js',
  'js/data/icons.js',
  'js/data/pool.js',
  'js/ui/dom.js',
  'js/ui/sound.js',
  'js/ui/speech.js',
  'js/ui/confetti.js',
  'js/ui/tori.js',
  'js/ui/gear.js',
  'js/ui/images.js',
  'js/ui/character.js',
  'js/ui/pack.js',
  'js/ui/pinpad.js',
  'js/ui/timer.js',
  'js/ui/celebrate.js',
  'js/ui/star-award.js',
  'js/ui/bio.js',
  'js/ui/countdown.js',
  'js/ui/voice.js',
  'js/ui/nametag.js',
  'js/logic/clock.js',
  'js/logic/praise.js',
  'js/logic/xmas.js',
  'js/ui/snow.js',
  'js/ui/xmas-morning.js',
  'js/ui/game-end.js',
  'js/game/battle-scene.js',
  'js/vendor/phaser.min.js',
  'js/screens/home.js',
  'js/screens/setup.js',
  'js/screens/board.js',
  'js/screens/game-select.js',
  'js/screens/play.js',
  'js/screens/battle.js',
  'js/screens/english.js',
  'js/screens/settings.js',
  'js/screens/shop.js',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ijun-todo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  const path = new URL(req.url).pathname;
  // 큰 파일·그림은 잘 안 바뀌니 저장본 먼저 (Phaser 1.2MB, 캐릭터 그림)
  const cacheFirst = path.includes('/js/vendor/') || path.includes('/assets/');

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached && cacheFirst) return cached;
      // no-cache: 브라우저 HTTP 캐시(GitHub Pages 10분)에 남은 옛 파일 대신 서버에 확인 (안 바뀌었으면 304 로 가볍게)
      // (페이지 이동 요청은 옵션을 붙여 다시 만들 수 없어서 주소로 새로 만든다)
      const netReq = cacheFirst ? req : req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
      const network = fetch(netReq)
        .then((res) => {
          if (res.ok && !path.endsWith('/js/version.js')) cache.put(req, res.clone()); // 캐릭터 이미지도 한 번 받으면 저장
          return res;
        })
        .catch(() => null);
      if (cached) {
        // 3초 안에 안 오면 저장본 (느린 인터넷에서 오래 기다리지 않게). 늦게 온 새 파일은 다음에 쓴다
        const slow = new Promise((r) => setTimeout(() => r(null), 3000));
        e.waitUntil(network);
        return (await Promise.race([network, slow])) || cached;
      }
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') return cache.match('index.html');
      return new Response('', { status: 404 });
    }),
  );
});
