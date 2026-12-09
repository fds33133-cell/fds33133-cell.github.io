// 뜰과 공방 3D — 서비스 워커. 한 번 연 뒤에는 인터넷 없이도 열리게 하고, 홈 화면에 설치할 수 있게 한다.
// 코드(html·js·css)는 늘 새것을 먼저 받고(브라우저 HTTP 캐시도 건너뛰고 서버에 확인)(안 되면 저장해 둔 것), 모델·그림·라이브러리는 저장해 둔 것을 먼저 쓰고 뒤에서 새로 받아 둔다.
const CACHE = 'tteul-gongbang-v6';      // 배포할 때마다 올린다(옛 그림 · 모델 저장을 비운다)
const HEAVY = /\/(models|img|vendor|icons)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const put = (res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };
  if (HEAVY.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => { const net = fetch(req).then(put).catch(() => hit); return hit || net; }));
  } else {
    e.respondWith(fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' }).then(put).catch(() => caches.match(req).then((hit) => hit || caches.match('./'))));
  }
});
