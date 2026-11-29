// 서비스워커 — 첫 실행 때 앱 파일을 저장해 두고, 인터넷이 없어도 동작하게 한다.
// 앱 파일을 고친 뒤 배포하면 다음에 앱을 열 때 자동으로 새 파일을 받아 온다(stale-while-revalidate).
// 파일 목록을 바꿨다면 VERSION 숫자를 올려 주세요.

const VERSION = 'v18';
const CACHE = `ijun-todo-${VERSION}`;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/main.js',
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
  'js/ui/pinpad.js',
  'js/ui/timer.js',
  'js/ui/celebrate.js',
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
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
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

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone()); // 캐릭터 이미지도 한 번 받으면 저장
          return res;
        })
        .catch(() => null);
      if (cached) {
        e.waitUntil(network);
        return cached;
      }
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') return cache.match('index.html');
      return new Response('', { status: 404 });
    }),
  );
});
