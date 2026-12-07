#!/usr/bin/env python3
"""Road World · agent 8 : testeur automatique (Python + Playwright, rendu logiciel SwiftShader).

N'écrit jamais dans les jeux : tout ce qui est mesuré l'est de l'extérieur (script injecté par Playwright).
Résultats bruts : tools/results/*.json · captures : tools/results/screens/ · rapport : docs/TESTS.md

Usage (depuis la racine du dépôt) :
  python3 tools/smoke.py pages   [--only menu,libre,goofy,arcade,demo] [--wait 6] [--keys 30]
  python3 tools/smoke.py offline [--wait 6]
  python3 tools/smoke.py models
  python3 tools/smoke.py report          (assemble docs/TESTS.md à partir des résultats)
  python3 tools/smoke.py all             (pages + offline + models + report ; compter ~5 min)

Prérequis : pip install playwright && playwright install chromium.
Les fps mesurés ici sont ceux d'un rendu LOGICIEL : ils ne disent rien de la vitesse d'un MacBook M1.
Les appels de rendu et les triangles (renderer.info), eux, ne dépendent pas du GPU : c'est la mesure fiable.
"""
import argparse, functools, json, os, platform, struct, sys, threading, time, datetime
from http.server import ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import serve  # noqa: E402  (réutilise les types MIME du serveur du projet)

RES = os.path.join(ROOT, 'tools', 'results')
SHOTS = os.path.join(RES, 'screens')
GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
VIEW = {'width': 800, 'height': 450}

# Pages testées : nom → adresse relative à la racine du dépôt
PAGES = {
    'menu': 'index.html',
    'libre': 'games/libre/',
    'goofy': 'games/goofy/',
    'arcade': 'games/arcade/',
    'demo': 'common/vehicles/demo/',
    # démos du socle et pages annexes (ajoutées le 7 décembre : « tout le site »)
    'creatures': 'common/creatures/demo/',
    'ciel': 'common/sky/demo/',
    'cascades': 'common/stunts/demo/',
    'vitrine': 'menu/vitrine.html',
    'galerie': 'assets/models/galerie.html',
    'cheats': 'games/goofy/cheats.html',
}
EXPECT = {'menu': 'Road World', 'libre': 'Libre', 'goofy': 'Goofy', 'arcade': 'Arcade', 'demo': 'Garage',
          'creatures': 'Créatures', 'ciel': 'ciel', 'cascades': 'Cascades', 'vitrine': 'Vitrine', 'galerie': 'Galerie', 'cheats': 'Goofy'}   # cheats.html redirige vers Goofy (?triche)
NO_START = {'menu', 'vitrine', 'galerie', 'cheats'}   # pas de « Jouer » à cliquer (sur le menu il ouvre un jeu)
NO_3D = {'menu', 'vitrine', 'cheats', 'galerie'}       # pas de rendu 3D attendu au chargement (la galerie charge un modèle au clic ; cheats redirige vers Goofy)

# Budgets de docs/PERFORMANCE.md (palier high) ; au-delà : « lourd »
BUDGET_CALLS, BUDGET_TRIS, BUDGET_VEH_TRIS, BUDGET_TEX = 350, 1_200_000, 20_000, 1024
LOAD_BUDGET_S = 10      # un jeu doit être prêt à jouer en 10 s au plus

# Séquence de touches : (touches tenues, secondes) ; « taps » = pressions brèves
KEYSEQ = [
    (['z'], 3), (['z', 'q'], 2), (['z', 'd'], 2), (['z', 'ArrowLeft'], 2), (['z', 'ArrowRight'], 2),
    (['ArrowUp'], 2), (['s'], 2), (['ArrowDown'], 1.5), (['s', 'q'], 1.5), (['s', 'd'], 1.5),
    (['z', 'Space'], 2), ('taps:f,g,c,v,f,g,c,v', 3.2), (['z', 'd', 'Space'], 2), (['Space'], 1), (['z'], 99),
]

# ---------------------------------------------------------------- instrumentation (injectée, jamais dans les jeux)
INSTRUMENT = r"""
(() => {
  const S = window.__rwTest = { rafMs: [], samples: [], renderer: null, audio: 0, last: 0, tFirst: null, tTitle: null, tClick: null };
  // Temps de chargement : premier rendu 3D, et apparition d'un bouton « Jouer » actif (écran-titre)
  const tIv = setInterval(() => {
    if (S.tTitle !== null) { clearInterval(tIv); return; }
    for (const e of document.querySelectorAll('button,a,[role=button]')) {
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || e.disabled) continue;
      if (/^\s*(jouer|commencer|démarrer|lancer|conduire)/i.test(e.textContent || '')) { S.tTitle = performance.now(); clearInterval(tIv); return; }
    }
  }, 50);
  S.timing = () => { const n = performance.getEntriesByType('navigation')[0] || {};
    return { dom: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0),
             first: S.tFirst === null ? null : Math.round(S.tFirst), title: S.tTitle === null ? null : Math.round(S.tTitle) }; };
  // Aucun son : on compte toute tentative de créer un contexte audio ou de lire un média
  for (const k of ['AudioContext', 'webkitAudioContext']) {
    const A = window[k]; if (!A) continue;
    window[k] = function (...a) { S.audio++; return new A(...a); }; window[k].prototype = A.prototype;
  }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { S.audio++; return play.apply(this, arguments); };
  const q = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  S.take = () => {
    const r = S.renderer, dur = S.rafMs.reduce((a, b) => a + b, 0) / 1000, n = S.samples.length;
    const col = (i) => S.samples.map((s) => s[i]);
    const out = {
      seconds: +dur.toFixed(2), rafFrames: S.rafMs.length, renderFrames: n,
      fps: dur ? +(n / dur).toFixed(1) : 0, rafFps: dur ? +(S.rafMs.length / dur).toFixed(1) : 0,
      msP50: +q(S.rafMs, 0.5).toFixed(1), msP95: +q(S.rafMs, 0.95).toFixed(1), msMax: +Math.max(0, ...S.rafMs).toFixed(0),
      calls: { p50: q(col(0), 0.5), p95: q(col(0), 0.95), max: Math.max(0, ...col(0)) },
      tris: { p50: q(col(1), 0.5), p95: q(col(1), 0.95), max: Math.max(0, ...col(1)) },
      points: q(col(2), 0.95), lines: q(col(3), 0.95),
      hasRenderer: !!r,
    };
    if (r) {
      out.geometries = r.info.memory.geometries; out.textures = r.info.memory.textures;
      out.programs = r.info.programs ? r.info.programs.length : 0;
      out.pixelRatio = r.getPixelRatio(); out.size = [r.domElement.width, r.domElement.height];
    }
    out.audio = S.audio;
    S.rafMs = []; S.samples = [];
    return out;
  };
  const tick = (t) => {
    if (S.last) S.rafMs.push(t - S.last); S.last = t;
    const r = S.renderer;
    if (r) {
      const i = r.info, c = i.render.calls;
      if (c > 0) S.samples.push([c, i.render.triangles, i.render.points, i.render.lines]);
      i.reset();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // THREE arrive par <script> : on attend qu'il existe, puis on observe render() (sans rien modifier au rendu)
  const iv = setInterval(() => {
    const T = window.THREE; if (!T || !T.WebGLRenderer || T.WebGLRenderer.__rwPatched) return;
    clearInterval(iv);
    // three r128 définit render() dans le constructeur (pas sur le prototype) : on enveloppe le constructeur
    const Orig = T.WebGLRenderer;
    class Watched extends Orig {
      constructor(...a) {
        super(...a);
        const orig = this.render;
        this.render = function (sc, cam) {
          const el = this.domElement, isGame = el && el.id === 'game';
          if (el && (!S.renderer || (isGame && S.renderer.domElement.id !== 'game')) && (isGame || (el.isConnected && el.width >= 200))) {
            S.renderer = this; if (S.tFirst === null) S.tFirst = performance.now(); this.info.autoReset = false; }
          return orig.call(this, sc, cam);
        };
      }
    }
    Watched.__rwPatched = true;
    try { T.WebGLRenderer = Watched; } catch (e) { Object.defineProperty(T, 'WebGLRenderer', { value: Watched }); }
  }, 2);
})();
"""

HARNESS = """<!doctype html><meta charset="utf-8"><title>harness modèles</title>
<script src="/vendor/three/three.min.js"></script><script src="/vendor/three/GLTFLoader.js"></script>
<script>
const TEXKEYS = ['map','normalMap','emissiveMap','roughnessMap','metalnessMap','aoMap','alphaMap','bumpMap'];
let R = null, SC = null, CAM = null;
function setup() {
  R = new THREE.WebGLRenderer({ antialias: false }); R.setSize(64, 64);
  SC = new THREE.Scene(); SC.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1)); CAM = new THREE.PerspectiveCamera(50, 1, 0.01, 1000);
}
window.loadModels = async (urls) => {
  if (!R) setup();
  const L = new THREE.GLTFLoader(), out = [];
  for (const u of urls) {
    const r = { url: u, ok: false };
    try {
      const g = await new Promise((ok, ko) => L.load(u, ok, undefined, (e) => ko(e && e.message ? e : new Error('échec réseau ou fichier invalide'))));
      const root = g.scene; let meshes = 0, tris = 0, verts = 0; const mats = new Set(), tex = [];
      root.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return; meshes++;
        const gm = o.geometry, pos = gm.attributes.position; verts += pos ? pos.count : 0;
        tris += (gm.index ? gm.index.count : (pos ? pos.count : 0)) / 3;
        for (const m of [].concat(o.material)) { if (!m || mats.has(m)) continue; mats.add(m);
          for (const k of TEXKEYS) { const t = m[k]; if (!t) continue; const im = t.image;
            tex.push({ slot: k, w: im ? (im.width || im.naturalWidth || 0) : 0, h: im ? (im.height || im.naturalHeight || 0) : 0 }); } }
      });
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
      Object.assign(r, { ok: true, meshes, tris: Math.round(tris), verts, materials: mats.size, textures: tex, anim: g.animations.length,
        size: [size.x, size.y, size.z].map((v) => +v.toFixed(2)) });
      if (!meshes) r.warn = 'aucun maillage';
      if (!isFinite(size.x + size.y + size.z)) r.warn = 'boîte englobante invalide';
      // dessin d'essai (compile les shaders, envoie les textures au GPU) : les erreurs GL arrivent dans la console
      SC.add(root); const c = box.getCenter(new THREE.Vector3()), d = Math.max(size.x, size.y, size.z, 0.01) * 2;
      CAM.position.set(c.x + d, c.y + d * 0.6, c.z + d); CAM.lookAt(c); R.render(SC, CAM); SC.remove(root);
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { for (const k of TEXKEYS) if (m[k]) m[k].dispose(); m.dispose(); } });
    } catch (e) { r.err = String(e && e.message || e).slice(0, 240); }
    out.push(r);
  }
  return out;
};
</script>"""


# ---------------------------------------------------------------- serveur local
class _H(serve.Handler):
    def do_GET(self):
        if self.path.split('?')[0] == '/__harness.html':
            b = HARNESS.encode('utf-8')
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()

    def log_message(self, *a):
        pass


def start_server():
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_H, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


def stop_server(httpd):
    httpd.shutdown(); httpd.server_close()


# ---------------------------------------------------------------- collecte d'erreurs
class Collector:
    """pageerror, console.error, requestfailed (+ réponses HTTP ≥ 400, requêtes hors du serveur, sons)."""

    def __init__(self, page, origins, block_external=False):
        self.errors, self.warnings, self.loaded, self.phase, self.crashed = {}, {}, set(), 'chargement', False
        self.origins = origins
        page.on('pageerror', lambda e: self.add('pageerror', str(e)))
        page.on('console', self._console)
        page.on('requestfailed', lambda r: self.add('requestfailed', '%s (%s)' % (self._p(r.url), r.failure)))
        page.on('response', lambda r: self.add('http', '%s → %d' % (self._p(r.url), r.status)) if r.status >= 400 else None)
        page.on('request', self._request)
        page.on('crash', lambda: setattr(self, 'crashed', True))
        if block_external:
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(('data:', 'blob:') + tuple(origins)) else route.abort())

    def _p(self, url):
        for o in self.origins:
            if url.startswith(o):
                return url[len(o):] or '/'
        return url

    def _request(self, r):
        if r.url.startswith(tuple(self.origins)):
            self.loaded.add(self._p(r.url).split('?')[0])
        elif not r.url.startswith(('data:', 'blob:', 'about:', 'chrome-extension:')):
            self.add('externe', r.url)        # règle du projet : aucun CDN, que des fichiers du dépôt

    def _console(self, m):
        if m.type == 'error':
            loc = m.location or {}
            self.add('console.error', '%s  [%s:%s]' % (m.text[:400], self._p(loc.get('url', '')), loc.get('lineNumber', '?')))
        elif m.type == 'warning':
            k = m.text[:200]; self.warnings[k] = self.warnings.get(k, 0) + 1

    def add(self, kind, msg):
        k = (kind, msg[:500]); e = self.errors.setdefault(k, {'type': kind, 'msg': msg[:500], 'count': 0, 'phase': self.phase})
        e['count'] += 1

    def dump(self):
        return sorted(self.errors.values(), key=lambda e: (-e['count'], e['type']))


def new_browser(p):
    return p.chromium.launch(args=GL_ARGS, headless=True)


def fatal_text(page):
    """Texte des écrans d'échec du noyau (showFatal) ou du bandeau d'erreurs rouge."""
    try:
        return page.evaluate("""() => { const t = document.body ? document.body.innerText : '';
          const m = /Impossible de lancer le jeu|Ton navigateur ne peut pas|Three\\.js n.est pas charg/.exec(t); if (m) return t.slice(0, 400);
          for (const e of document.querySelectorAll('pre')) if (e.style.position === 'fixed') return 'bandeau : ' + e.textContent.slice(0, 400);
          return ''; }""")
    except Exception as e:  # page fermée / plantée
        return 'page inaccessible : %s' % e


def shot(page, path):
    """Capture d'écran ; en rendu logiciel une image peut durer des secondes : on laisse 2 min et on ne plante pas."""
    try:
        page.screenshot(path=path, timeout=120000)
    except Exception as e:
        print('  capture impossible (%s) : %s' % (os.path.basename(path), str(e).splitlines()[0][:80]))


def play_keys(page, seconds, col, click=False):
    """Simule des touches pendant `seconds` s (Z Q S D, flèches, Espace, F, G, C, V)."""
    end = time.time() + seconds
    if click:   # désactivé par défaut : le verrouillage du pointeur fait planter l'onglet en Chromium sans écran + SwiftShader
        try:
            page.mouse.click(VIEW['width'] // 2, VIEW['height'] // 2)
        except Exception:
            pass
    for keys, dur in KEYSEQ:
        if time.time() >= end or col.crashed:
            break
        if isinstance(keys, str):
            tl = keys.split(':')[1].split(',')
            for k in tl:
                if time.time() >= end:
                    break
                page.keyboard.down(k); page.wait_for_timeout(70); page.keyboard.up(k); page.wait_for_timeout(int(dur / len(tl) * 1000) - 70)
            continue
        for k in keys:
            page.keyboard.down(k)
        page.wait_for_timeout(int(min(dur, max(0, end - time.time())) * 1000))
        for k in reversed(keys):
            page.keyboard.up(k)


# Lance la partie depuis l'écran-titre. Clic programmatique (sans geste utilisateur : pas de verrouillage du pointeur).
START_JS = r"""(() => { for (const e of document.querySelectorAll('button,a,[role=button]')) {
  const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
  if (/^\s*(jouer|commencer|démarrer|lancer|conduire)/i.test(e.textContent || '')) { e.click(); return (e.textContent || '').trim(); } }
  return null; })()"""


# ---------------------------------------------------------------- mode « pages »
def run_pages(args):
    os.makedirs(SHOTS, exist_ok=True)
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    names = args.only.split(',') if args.only else list(PAGES)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = new_browser(p)
        for name in names:
            url = PAGES[name]; t0 = time.time()
            ctx = b.new_context(viewport=VIEW, service_workers='block')
            ctx.add_init_script(INSTRUMENT)
            page = ctx.new_page(); col = Collector(page, [base], block_external=True)
            res = {'page': name, 'url': url, 'date': datetime.datetime.now().isoformat(timespec='seconds')}
            try:
                page.goto(base + url, wait_until='load', timeout=60000)
                page.wait_for_timeout(int(args.wait * 1000))
                col.phase = 'attente'
                res['title'] = page.title()
                res['idle'] = page.evaluate('window.__rwTest.take()')
                tm = page.evaluate('window.__rwTest.timing()')
                # « prêt à jouer » = dernier des deux instants (premier rendu 3D, bouton Jouer actif) ; menu : fin du chargement de la page
                marks = [v for v in (tm['first'], tm['title']) if v is not None] if tm['first'] is not None else [tm['load']]
                tm['ready_ms'] = max(marks); res['timing'] = tm
                res['fatal'] = fatal_text(page)
                res['gpu'] = page.evaluate("""() => { const c = document.createElement('canvas'), g = c.getContext('webgl');
                  if (!g) return 'sans WebGL'; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); }""")
                shot(page, os.path.join(SHOTS, name + '.png'))
                res['errors_idle'] = len(col.dump())
                if name not in NO_START:   # (sur le menu, « Jouer » ouvre un jeu : ce n'est pas le but)
                    col.phase = 'démarrage'
                    res['started_via'] = page.evaluate(START_JS)
                    if res['started_via']:
                        page.wait_for_timeout(int(args.wait * 1000))
                        res['start'] = page.evaluate('window.__rwTest.take()')
                        res['fatal_start'] = fatal_text(page)
                        shot(page, os.path.join(SHOTS, name + '-jeu.png'))
                col.phase = 'touches'
                page.evaluate('window.__rwTest.take()')
                play_keys(page, args.keys, col, args.click)
                res['keys'] = page.evaluate('window.__rwTest.take()')
                res['fatal_after'] = fatal_text(page)
                shot(page, os.path.join(SHOTS, name + '-touches.png'))
            except Exception as e:
                res['crash'] = '%s: %s' % (type(e).__name__, str(e)[:300])
            res['crashed'] = col.crashed
            res['errors'] = col.dump(); res['warnings'] = dict(sorted(col.warnings.items(), key=lambda kv: -kv[1])[:8])
            res['loaded'] = sorted(col.loaded); res['seconds'] = round(time.time() - t0, 1)
            res['browser'] = b.version
            ctx.close()
            json.dump(res, open(os.path.join(RES, 'pages-%s.json' % name), 'w'), ensure_ascii=False, indent=1)
            print('%-7s erreurs=%d fps(repos)=%s fps(touches)=%s appels p95=%s tris p95=%s %s' % (
                name, len(res['errors']), res.get('idle', {}).get('fps'), res.get('keys', {}).get('fps'),
                res.get('keys', {}).get('calls', {}).get('p95'), res.get('keys', {}).get('tris', {}).get('p95'), res.get('crash', '')))
        b.close()
    stop_server(httpd)


# ---------------------------------------------------------------- mode « offline »
OFFLINE_PAGES = dict(PAGES)
OFFLINE_EXPECT = dict(EXPECT, legacy='Route Infinie')


def run_offline(args):
    import urllib.request, urllib.error
    from playwright.sync_api import sync_playwright
    os.makedirs(RES, exist_ok=True)
    httpd, port = start_server(); res = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'pages': []}
    base = 'http://localhost:%d/' % port       # « localhost » obligatoire : offline.js refuse 127.0.0.1
    pre = json.load(open(os.path.join(ROOT, 'precache.json')))
    res['precache'] = {'version': pre['version'], 'files': len(pre['files'])}
    # 1) chaque fichier de precache.json existe-t-il ?
    missing = []
    for f in pre['files']:
        try:
            urllib.request.urlopen(base + f).read(1)
        except urllib.error.HTTPError as e:
            missing.append('%s → %d' % (f, e.code))
        except Exception as e:
            missing.append('%s → %s' % (f, e))
    res['precache_missing'] = missing
    with sync_playwright() as p:
        b = new_browser(p)
        ctx = b.new_context(viewport=VIEW, service_workers='allow'); ctx.add_init_script(INSTRUMENT)
        page = ctx.new_page(); col = Collector(page, [base])
        page.goto(base + 'index.html?sw', wait_until='load'); page.wait_for_timeout(2500)
        btn = page.locator('#offline-btn')
        res['button_visible'] = btn.is_visible(); res['button_label_before'] = btn.inner_text() if res['button_visible'] else None
        t0 = time.time()
        if res['button_visible']:
            btn.click()
            try:
                page.wait_for_function("(() => { const t = document.getElementById('offline-btn').textContent; return /^Prêt|^Échec/.test(t); })()", timeout=240000)
            except Exception as e:
                res['download_timeout'] = str(e)[:200]
            res['button_label_after'] = btn.inner_text(); res['download_seconds'] = round(time.time() - t0, 1)
        page.reload(wait_until='load'); page.wait_for_timeout(1500)          # la page est maintenant contrôlée par le service worker
        res['sw_controls'] = page.evaluate('!!navigator.serviceWorker.controller')
        keys = page.evaluate("caches.open('rw-cache').then(c => c.keys()).then(k => k.map(r => new URL(r.url).pathname))")
        have = set(keys); res['cache_entries'] = len(keys)
        res['cache_missing'] = [f for f in pre['files'] if ('/' if f == './' else '/' + f) not in have][:40]
        res['online_errors'] = col.dump()
        # 2) on coupe le réseau : le serveur est arrêté ET Chromium passe hors ligne
        stop_server(httpd); ctx.set_offline(True)
        for name, url in OFFLINE_PAGES.items():
            pg = ctx.new_page(); c2 = Collector(pg, [base]); r = {'page': name, 'url': url, 'precached': (url in pre['files'] or url.rstrip('/') + '/index.html' in pre['files'] or url + 'index.html' in pre['files'])}
            try:
                pg.goto(base + url, wait_until='load', timeout=45000); pg.wait_for_timeout(int(args.wait * 1000))
                r['title'] = pg.title(); r['final_url'] = pg.url.replace(base, '/')
                r['stats'] = pg.evaluate('window.__rwTest.take()'); r['fatal'] = fatal_text(pg)
                r['controlled'] = pg.evaluate('!!navigator.serviceWorker.controller')
                r['right_page'] = (OFFLINE_EXPECT[name] in r['title']) if OFFLINE_EXPECT[name] else True
                os.makedirs(SHOTS, exist_ok=True); shot(pg, os.path.join(SHOTS, 'offline-%s.png' % name))
            except Exception as e:
                r['crash'] = '%s: %s' % (type(e).__name__, str(e)[:300])
            r['errors'] = c2.dump(); r['loaded'] = len(c2.loaded)
            res['pages'].append(r); pg.close()
            print('hors connexion %-7s titre=%r bonne page=%s erreurs=%d rendu=%s %s' % (name, r.get('title'), r.get('right_page'), len(r['errors']), (r.get('stats') or {}).get('hasRenderer'), r.get('crash', '')))
        b.close()
    json.dump(res, open(os.path.join(RES, 'offline.json'), 'w'), ensure_ascii=False, indent=1)


# ---------------------------------------------------------------- mode « models »
def png_size(path):
    with open(path, 'rb') as f:
        h = f.read(24)
    return struct.unpack('>II', h[16:24]) if h[:8] == b'\x89PNG\r\n\x1a\n' else None


def static_glb(path):
    """Contrôle sans navigateur : en-tête, chunk JSON, fichiers d'images existants, extensions exigées."""
    out = {'path': os.path.relpath(path, ROOT), 'size': os.path.getsize(path), 'problems': [], 'images': []}
    try:
        d = open(path, 'rb').read()
        magic, ver, ln = struct.unpack('<4sII', d[:12])
        if magic != b'glTF' or ver != 2: out['problems'].append('en-tête glTF 2 invalide')
        if ln != len(d): out['problems'].append('longueur annoncée %d ≠ taille réelle %d' % (ln, len(d)))
        jl, jt = struct.unpack('<I4s', d[12:20])
        if jt != b'JSON': out['problems'].append('premier chunk n\'est pas JSON')
        g = json.loads(d[20:20 + jl])
        out['extensions_required'] = g.get('extensionsRequired', [])
        for im in g.get('images', []):
            u = im.get('uri')
            if u is None: continue
            if u.startswith('data:'): out['images'].append('(intégrée)'); continue
            fp = os.path.normpath(os.path.join(os.path.dirname(path), u.replace('%20', ' ')))
            if not os.path.exists(fp): out['problems'].append('texture introuvable : ' + u)
            else:
                s = png_size(fp); out['images'].append('%s %s' % (u, 'x'.join(map(str, s)) if s else ''))
                if s and max(s) > BUDGET_TEX: out['problems'].append('texture %s %dx%d > %d' % (u, s[0], s[1], BUDGET_TEX))
        for b_ in g.get('buffers', []):
            if 'uri' in b_ and not b_['uri'].startswith('data:'):
                if not os.path.exists(os.path.join(os.path.dirname(path), b_['uri'])): out['problems'].append('buffer externe introuvable : ' + b_['uri'])
    except Exception as e:
        out['problems'].append('lecture impossible : %s' % e)
    return out


def run_models(args):
    from playwright.sync_api import sync_playwright
    os.makedirs(RES, exist_ok=True)
    files = []
    for dp, _, fn in os.walk(os.path.join(ROOT, 'assets', 'models')):
        files += [os.path.join(dp, f) for f in fn if f.lower().endswith(('.glb', '.gltf'))]
    files.sort()
    static = {s['path']: s for s in map(static_glb, files)}
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    models = []
    with sync_playwright() as p:
        b = new_browser(p); page = b.new_context(viewport={'width': 200, 'height': 200}, service_workers='block').new_page()
        col = Collector(page, [base]); page.goto(base + '__harness.html')
        urls = ['/' + os.path.relpath(f, ROOT) for f in files]
        for i in range(0, len(urls), 40):
            models += page.evaluate('urls => window.loadModels(urls)', urls[i:i + 40]); print('  %d/%d' % (min(i + 40, len(urls)), len(urls)), flush=True)
        b.close()
    stop_server(httpd)
    for m in models:
        m['static'] = static[m['url'][1:]]
    json.dump({'date': datetime.datetime.now().isoformat(timespec='seconds'), 'count': len(models), 'models': models, 'console': col.dump(), 'browser_warnings': col.warnings},
              open(os.path.join(RES, 'models.json'), 'w'), ensure_ascii=False)
    bad = [m for m in models if not m['ok'] or m['static']['problems']]
    print('%d modèles, %d en défaut' % (len(models), len(bad)))


# ---------------------------------------------------------------- mode « report »
def load(name):
    fp = os.path.join(RES, name)
    return json.load(open(fp)) if os.path.exists(fp) else None


def f(n):
    return '{:,}'.format(int(n)).replace(',', '\u202f')


def weight(calls, tris):
    if calls > BUDGET_CALLS or tris > BUDGET_TRIS: return 'LOURD'
    if calls > BUDGET_CALLS * 0.6 or tris > BUDGET_TRIS * 0.6: return 'limite'
    return 'ok'


def run_report(args):
    pages = {n: load('pages-%s.json' % n) for n in PAGES}; off = load('offline.json'); mod = load('models.json')
    notes = open(os.path.join(RES, 'notes.md'), encoding='utf-8').read() if os.path.exists(os.path.join(RES, 'notes.md')) else ''
    pre = set(json.load(open(os.path.join(ROOT, 'precache.json')))['files'])
    L = ['# Résultats des tests automatiques (mission 8, testeur)', '',
         'Généré par `python3 tools/smoke.py report` le %s. Navigateur : %s sur %s, rendu **logiciel** (SwiftShader), fenêtre %dx%d.' % (
             datetime.date.today().isoformat(), next((p['browser'] for p in pages.values() if p and 'browser' in p), '?'), platform.platform(), VIEW['width'], VIEW['height']), '',
         '> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c\'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ %d appels, ≤ %s triangles par image.' % (BUDGET_CALLS, f(BUDGET_TRIS)), '']
    L += ['## 1. Pages : erreurs, images/s, rendu', '',
          '| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |', '|---|---|---|---|---|---|---|']
    for n, r in pages.items():
        if not r: L.append('| %s | non testée | | | | | |' % n); continue
        k, i = r.get('keys') or {}, r.get('idle') or {}
        e_idle = r.get('errors_idle', 0); e_all = len(r['errors'])
        note = []
        if r.get('crash'): note.append('PLANTAGE : ' + r['crash'])
        if r.get('crashed'): note.append('onglet planté')
        if r.get('fatal'): note.append('écran d\'échec : ' + r['fatal'][:80].replace('\n', ' '))
        if not i.get('hasRenderer') and n not in NO_3D: note.append('aucun rendu détecté')
        if (i.get('audio', 0) + k.get('audio', 0)): note.append('SON : %d tentative(s)' % (i.get('audio', 0) + k.get('audio', 0)))
        if any(e['type'] == 'externe' for e in r['errors']): note.append('requête externe (CDN ?)')
        st = r.get('start') or {}
        if r.get('started_via'): note.append('partie lancée par « %s »' % r['started_via'])
        elif n not in NO_START: note.append('pas d\'écran-titre')
        if st.get('hasRenderer') and st.get('calls', {}).get('max', 0) > 600: note.append('pic au lancement : %d appels, %s triangles' % (st['calls']['max'], f(st['tris']['max'])))
        calls, tris = k.get('calls', {}), k.get('tris', {})
        w = weight(calls.get('p95', 0), tris.get('p95', 0)) if i.get('hasRenderer') else '—'
        L.append('| %s (`%s`) | %d / %d | %s / %s | %s (%s) | %s (%s) | %s | %s |' % (
            n, r['url'], e_idle, e_all - e_idle, i.get('fps', '—'), k.get('fps', '—'), calls.get('p95', '—'), calls.get('max', '—'),
            f(tris.get('p95', 0)) if tris else '—', f(tris.get('max', 0)) if tris else '—', w, '; '.join(note) or '—'))
    L += ['', '### Temps de chargement (budget : %d s)' % LOAD_BUDGET_S, '',
          'Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.', '',
          '| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ %d s |' % LOAD_BUDGET_S, '|---|---|---|---|---|---|---|']
    sec = lambda v: '—' if v is None else '%.1f' % (v / 1000)
    for n, r in pages.items():
        tm = (r or {}).get('timing')
        if not tm: L.append('| %s | non mesuré | | | | | |' % n); continue
        stall = ((r.get('start') or {}).get('msMax'))
        ok = tm['ready_ms'] <= LOAD_BUDGET_S * 1000
        L.append('| %s | %s | %s | %s | **%s** | %s | %s |' % (n, sec(tm['load']), sec(tm['first']), sec(tm['title']), sec(tm['ready_ms']), sec(stall) if stall is not None else '—', 'oui' if ok else '**NON**'))
    L += ['', '### Détail des erreurs', '']
    any_err = False
    for n, r in pages.items():
        if not r or not r['errors']: continue
        any_err = True; L.append('**%s**' % n)
        for e in r['errors'][:15]: L.append('- `%s` ×%d (%s) : %s' % (e['type'], e['count'], e['phase'], e['msg'].replace('\n', ' ')[:260]))
        L.append('')
    if not any_err: L.append('Aucune erreur sur aucune page.')
    L += ['', '### Mémoire GPU et rendu (fin de la séquence de touches)', '', '| Page | Géométries | Textures | Programmes | Taille du canvas |', '|---|---|---|---|---|']
    for n, r in pages.items():
        k = (r or {}).get('keys') or {}
        if k.get('hasRenderer'): L.append('| %s | %s | %s | %s | %s |' % (n, k.get('geometries'), k.get('textures'), k.get('programs'), 'x'.join(map(str, k.get('size', [])))))
    L += ['', '### Fichiers chargés mais absents de `precache.json`', '(les jeux resteraient incomplets hors connexion)', '']
    miss = {}
    for n, r in pages.items():
        for u in (r or {}).get('loaded', []):
            rel = u.lstrip('/')
            if rel not in pre and not (rel + 'index.html') in pre and rel not in ('', 'favicon.ico', '__harness.html') and (rel + '/') not in pre and '/demo/' not in '/' + rel and not rel.startswith('legacy/') and rel not in ('assets/models/galerie.html', 'menu/vitrine.html', 'menu/vitrine.js'): miss.setdefault(rel, []).append(n)
    L += ['- `%s` (%s)' % (u, ', '.join(v)) for u, v in sorted(miss.items())] or ['Aucun.']
    L += ['', '## 2. Hors connexion', '']
    if off:
        L += ['- `precache.json` : version `%s`, %d fichiers ; **introuvables sur le serveur** : %s' % (off['precache']['version'], off['precache']['files'], ('%d (%s)' % (len(off['precache_missing']), ', '.join(off['precache_missing'][:5]))) if off['precache_missing'] else 'aucun'),
              '- Bouton visible avec `?sw` : %s ; avant : « %s » ; après : « %s » ; durée du téléchargement : %s s' % (off.get('button_visible'), off.get('button_label_before'), off.get('button_label_after'), off.get('download_seconds')),
              '- Service worker aux commandes après rechargement : %s ; entrées en cache : %s ; fichiers de la liste absents du cache : %s' % (off.get('sw_controls'), off.get('cache_entries'), len(off.get('cache_missing', []))),
              '- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).', '',
              '| Page | Bonne page affichée | Titre obtenu | Rendu 3D | Erreurs | Notes |', '|---|---|---|---|---|---|']
        for r in off['pages']:
            st = r.get('stats') or {}
            note = r.get('crash') or (r.get('fatal') or '')[:80].replace('\n', ' ') or '—'
            if not r.get('precached', True):    # voulu : chef/build_root.py exclut démos et legacy du précache
                L.append('| %s | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |' % r['page']); continue
            L.append('| %s | %s | %s | %s | %d | %s |' % (r['page'], 'oui' if r.get('right_page') else '**NON**', (r.get('title') or '—')[:50], ('oui, %s i/s' % st.get('fps')) if st.get('hasRenderer') else ('—' if r['page'] in NO_3D else 'non'), len(r['errors']), note))
        L += ['', 'Erreurs hors connexion :', '']
        lines = ['- **%s** `%s` ×%d : %s' % (r['page'], e['type'], e['count'], e['msg'][:200]) for r in off['pages'] if r.get('precached', True) for e in r['errors'][:8]]
        L += lines or ['Aucune.']
    else:
        L.append('Non exécuté.')
    L += ['', '## 3. Modèles 3D (`assets/models/`)', '']
    if mod:
        ms = mod['models']; bad = [m for m in ms if not m['ok']]; probs = [m for m in ms if m['static']['problems']]; warn = [m for m in ms if m.get('warn')]
        L += ['%d fichiers GLB lus avec `GLTFLoader` (dessin d\'essai compris) : **%d chargés**, %d en échec, %d avec un défaut de fichier ou de texture, %d avertissements.' % (len(ms), len(ms) - len(bad), len(bad), len(probs), len(warn)), '']
        by = {}
        for m in ms: by.setdefault(m['url'].split('/')[3], []).append(m)
        L += ['| Dossier | Modèles | Échecs | Triangles (médiane / max) | Max (modèle) |', '|---|---|---|---|---|']
        for d, lst in sorted(by.items()):
            t = sorted(m.get('tris', 0) for m in lst); mx = max(lst, key=lambda m: m.get('tris', 0))
            L.append('| %s | %d | %d | %s / %s | %s |' % (d, len(lst), sum(1 for m in lst if not m['ok']), f(t[len(t) // 2]), f(t[-1]), mx['url'].split('/')[-1]))
        L += ['', 'Les 8 plus lourds (triangles) :', '']
        for m in sorted(ms, key=lambda m: -m.get('tris', 0))[:8]: L.append('- `%s` : %s triangles, %s matériaux' % (m['url'][1:], f(m.get('tris', 0)), m.get('materials')))
        over = [m for m in ms if m['url'].split('/')[3].startswith('vehicles') and m.get('tris', 0) > BUDGET_VEH_TRIS]
        L += ['', 'Véhicules au-dessus du budget (%s triangles) : %s' % (f(BUDGET_VEH_TRIS), ', '.join('`%s` (%s)' % (m['url'].split('/')[-1], f(m['tris'])) for m in over) or 'aucun')]
        L += ['', 'Défauts :', '']
        L += ['- `%s` : %s' % (m['url'][1:], m.get('err') or m.get('warn')) for m in bad + warn] + ['- `%s` : %s' % (m['static']['path'], '; '.join(m['static']['problems'])) for m in probs] or ['Aucun.']
        tex = {}
        for m in ms:
            for im in m['static']['images']: tex[im] = tex.get(im, 0) + 1
        L += ['', 'Textures référencées : ' + (', '.join('`%s` (×%d)' % (k, v) for k, v in sorted(tex.items())) or 'aucune'), '',
              'Erreurs de la console pendant le chargement : %s' % ('; '.join('`%s` ×%d' % (e['msg'][:100], e['count']) for e in mod['console'][:5]) or 'aucune'),
              'Avertissements de GLTFLoader : %s' % ('; '.join('`%s` ×%d' % (k[:110], v) for k, v in mod.get('browser_warnings', {}).items()) or 'aucun')]
    else:
        L.append('Non exécuté.')
    if notes: L += ['', '## 4. Analyse et défauts', '', notes]
    L += ['', '## Rejouer', '', '```', 'pip install playwright && playwright install chromium', 'python3 tools/smoke.py all', '```', '']
    open(os.path.join(ROOT, 'docs', 'TESTS.md'), 'w', encoding='utf-8').write('\n'.join(L))
    print('docs/TESTS.md écrit')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['pages', 'offline', 'models', 'report', 'all'])
    ap.add_argument('--only', help='liste de pages séparées par des virgules (%s)' % ','.join(PAGES))
    ap.add_argument('--wait', type=float, default=6, help='secondes d\'attente après le chargement (défaut 6)')
    ap.add_argument('--click', action='store_true', help='clique sur le canvas avant les touches (verrouille le pointeur ; plante Chromium sans écran)')
    ap.add_argument('--keys', type=float, default=30, help='secondes de touches simulées (défaut 30)')
    a = ap.parse_args(); os.makedirs(RES, exist_ok=True)
    for m in (['pages', 'offline', 'models', 'report'] if a.mode == 'all' else [a.mode]):
        {'pages': run_pages, 'offline': run_offline, 'models': run_models, 'report': run_report}[m](a)


if __name__ == '__main__':
    main()
