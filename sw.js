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

/* copie commencée : ce qui est déjà là (fichier → octets) pour la version en cours, afin de reprendre après une coupure */
const MARK = '__copie';
async function readMark(cache, version) {
  const r = await cache.match(url(MARK));
  const m = r ? await r.json() : null;
  return m && m.version === version ? m : null;
}
const writeMark = (cache, m) => cache.put(url(MARK), new Response(JSON.stringify(m)));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

let busy = false, cancelled = false;
async function download() {
  if (busy) return;
  busy = true;
  let cache = null, mark = null;
  try {
    cancelled = false;
    const list = await listing(true);
    cache = await caches.open(CACHE);
    const files = list.files, total = list.octets || 0;
    mark = (await readMark(cache, list.version)) || { version: list.version, total, done: {} };
    const queue = [];
    for (const f of files) if (!(f in mark.done && await cache.match(url(f)))) { delete mark.done[f]; queue.push(f); }
    let done = files.length - queue.length, bytes = sum(mark.done);
    if (total && self.navigator.storage && self.navigator.storage.estimate) {
      const { quota, usage } = await self.navigator.storage.estimate();
      if (quota - usage < total - bytes) throw new DOMException('place insuffisante', 'QuotaExceededError');
    }
    let failed = null;
    const worker = async () => {
      while (queue.length && !failed) {
        try {
          if (cancelled) throw new Error('annulé');
          const f = queue.shift();
          const r = await fetch(url(f), { cache: 'reload' });
          if (!r.ok) throw new Error(f + ' : ' + r.status);
          await cache.put(url(f), r.clone());
          const size = (await r.blob()).size;
          mark.done[f] = size; bytes += size; done++;
          if (done % 10 === 0) await writeMark(cache, mark);
          if (done % 3 === 0 || done === files.length) broadcast({ type: 'progress', done, total: files.length, bytes, totalBytes: total });
        } catch (e) { failed = failed || e; }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (failed) throw failed;
    const keep = new Set(files.map(url).concat(url('__version')));
    for (const req of await cache.keys()) if (!keep.has(req.url) && !isRuntime(req.url)) await cache.delete(req);
    await cache.put(url('__version'), new Response(list.version));
    broadcast({ type: 'ready', version: list.version, total: files.length });
  } catch (e) {
    try { if (cache && mark) await writeMark(cache, mark); } catch (full) { /* plus de place même pour le repère */ }
    if (cancelled) broadcast({ type: 'cancelled' });
    else broadcast({ type: 'error', code: e && e.name === 'QuotaExceededError' ? 'quota' : 'reseau', message: String(e && e.message || e) });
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
      const m = latest && await readMark(await caches.open(CACHE), latest);
      const partial = m && mine !== latest ? { bytes: sum(m.done), total: m.total } : null;
      broadcast({ type: 'status', mine, latest, partial, online: latest !== null });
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
