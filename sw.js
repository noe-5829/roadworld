/* Road World : jouer hors connexion.
   Propriétaire : le chef. Un seul cache ; la liste des fichiers vient de precache.json (fabriqué par chef/build_root.py).
   - Les pages déjà visitées sont gardées et rechargées en tâche de fond (le jeu démarre toujours vite, même sans réseau).
   - Le bouton « Télécharger pour jouer hors connexion » du menu envoie {type:'download'} : tous les fichiers du jeu sont copiés. */
const CACHE = 'rw-cache';
const BASE = self.registration.scope;
const url = (p) => new URL(p, BASE).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function listing(fresh) {
  const r = await fetch(url('precache.json'), fresh ? { cache: 'reload' } : undefined);
  if (!r.ok) throw new Error('liste introuvable');
  return r.json();
}
async function savedVersion() {
  const c = await caches.open(CACHE);
  const r = await c.match(url('__version'));
  return r ? r.text() : null;
}
async function broadcast(msg) {
  for (const c of await self.clients.matchAll()) c.postMessage(msg);
}

let busy = false, cancelled = false;
async function download() {
  if (busy) return;
  busy = true;
  try {
    cancelled = false;
    const list = await listing(true);
    const cache = await caches.open(CACHE);
    const files = list.files;
    let done = 0;
    const queue = files.slice();
    const worker = async () => {
      while (queue.length) {
        if (cancelled) throw new Error('annulé');
        const f = queue.shift();
        const r = await fetch(url(f), { cache: 'reload' });
        if (!r.ok) throw new Error(f + ' : ' + r.status);
        await cache.put(url(f), r);
        done++;
        if (done % 3 === 0 || done === files.length) broadcast({ type: 'progress', done, total: files.length });
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const keep = new Set(files.map(url).concat(url('__version')));
    for (const req of await cache.keys()) if (!keep.has(req.url) && !isRuntime(req.url)) await cache.delete(req);
    await cache.put(url('__version'), new Response(list.version));
    broadcast({ type: 'ready', version: list.version, total: files.length });
  } catch (e) {
    if (cancelled) broadcast({ type: 'cancelled' }); else broadcast({ type: 'error', message: String(e && e.message || e) });
  } finally { busy = false; }
}
const isRuntime = () => false;

self.addEventListener('message', async (e) => {
  const d = e.data || {};
  if (d.type === 'download') e.waitUntil(download());
  if (d.type === 'cancel') cancelled = true;
  if (d.type === 'status') {
    e.waitUntil((async () => {
      const mine = await savedVersion();
      let latest = null;
      try { latest = (await listing(true)).version; } catch (err) { /* hors connexion */ }
      broadcast({ type: 'status', mine, latest, online: latest !== null });
    })());
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(BASE)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const refresh = fetch(req).then((r) => { if (r.ok && r.type === 'basic') cache.put(req, r.clone()); return r; });
    if (hit) {
      /* En ligne : la version à jour d'abord (on attend au plus 2,5 s) ; hors connexion ou réseau lent : la copie gardée. */
      const wait = new Promise((res) => setTimeout(() => res(hit), 2500));
      return Promise.race([refresh.then((r) => (r.ok ? r : hit), () => hit), wait]);
    }
    try { return await refresh; } catch (err) {
      if (req.mode === 'navigate') { const home = await cache.match(url('index.html')); if (home) return home; }
      return new Response('Hors connexion : ce fichier n\'a pas été téléchargé.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
