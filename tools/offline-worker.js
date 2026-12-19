const prefix = `cybertron-learning-quest:${self.registration.scope}:`;
const cacheName = prefix + RELEASE;
const scope = new URL(self.registration.scope);
const index = new URL('index.html', scope).href;
const files = ASSETS.map(file => new URL(file, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll(files.map(file => new Request(file, { cache: 'reload' })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('message', event => {
  const { data } = event;
  // Keep answering tabs that opened before automatic updates were introduced.
  if (data === 'verify-offline' || data?.type === 'verify-offline') event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const cached = new Set((await cache.keys()).map(request => request.url));
    const sameBuild = data === 'verify-offline' || files.includes(data.entry);
    event.source?.postMessage({ offlineReady: sameBuild && files.every(file => cached.has(file)) });
  })());
});

async function findAsset(current, url) {
  const found = await current.match(url);
  if (found) return found;
  // An open tab may still be playing with the old bundle. Its URLs include content hashes.
  for (const name of await caches.keys()) {
    if (name === cacheName || !name.startsWith(prefix)) continue;
    const asset = await (await caches.open(name)).match(url);
    if (asset) return asset;
  }
}

async function serve(request) {
  const current = await caches.open(cacheName);
  if (request.mode === 'navigate') {
    let response;
    try {
      response = await fetch(request, { cache: 'no-store' });
      if (response.status < 500) return response;
    } catch {
      // The installed release can still open without a connection.
    }
    return await current.match(index) ?? response ?? Response.error();
  }
  const response = await findAsset(current, request.url);
  if (!response) return fetch(request);
  const range = request.headers.get('range');
  if (!range) return response;

  // Same-origin audio can start with a byte-range request even when loaded from disk.
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return response;
  const body = await response.arrayBuffer();
  const start = match[1] ? Number(match[1]) : Math.max(0, body.byteLength - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), body.byteLength - 1) : body.byteLength - 1;
  if (start > end || start >= body.byteLength) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.byteLength}` } });
  }
  return new Response(body.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
    'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
  } });
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return;
  if (request.mode === 'navigate' || new URL(request.url).pathname.startsWith(`${scope.pathname}assets/`)) {
    event.respondWith(serve(request));
  }
});
