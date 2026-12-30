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
import subprocess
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
EXPECT = {'menu': 'Road World', 'libre': 'Libre', 'goofy': 'Chaos Road', 'arcade': 'Arcade', 'demo': 'Garage',
          'creatures': 'Créatures', 'ciel': 'ciel', 'cascades': 'Cascades', 'vitrine': 'Vitrine', 'galerie': 'Galerie', 'cheats': 'Chaos Road'}   # cheats.html redirige vers Goofy (?triche)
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
  const S = window.__rwTest = { rafMs: [], samples: [], renderer: null, audio: 0, last: 0, tFirst: null, tTitle: null, tClick: null, all: [], scene: null, scenes: new Set(), log: [] };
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
    if (S.last) { S.rafMs.push(t - S.last); if (S.log.length < 40000) S.log.push([Math.round(t), Math.round((t - S.last) * 10) / 10]); } S.last = t;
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
        S.all.push(this);           // tous les renderers créés (le garage d'Arcade en crée un second)
        const orig = this.render;
        this.render = function (sc, cam) {
          const el = this.domElement, isGame = el && el.id === 'game';
          if (el && (!S.renderer || (isGame && S.renderer.domElement.id !== 'game')) && (isGame || (el.isConnected && el.width >= 200))) {
            S.renderer = this; if (S.tFirst === null) S.tFirst = performance.now(); this.info.autoReset = false; }
          if (this === S.renderer) { S.scene = sc; S.camera = cam; }
          S.scenes.add(sc);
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
<script src="/vendor/three/three.min.js"></script><script src="/vendor/three/GLTFLoader.js"></script><script src="/vendor/meshopt/meshopt_decoder.js"></script>
<script>
const TEXKEYS = ['map','normalMap','emissiveMap','roughnessMap','metalnessMap','aoMap','alphaMap','bumpMap'];
let R = null, SC = null, CAM = null;
function setup() {
  R = new THREE.WebGLRenderer({ antialias: false }); R.setSize(64, 64);
  SC = new THREE.Scene(); SC.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1)); CAM = new THREE.PerspectiveCamera(50, 1, 0.01, 1000);
}
window.loadModels = async (urls) => {
  if (!R) setup();
  const L = new THREE.GLTFLoader(), out = []; L.setMeshoptDecoder(MeshoptDecoder);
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


GZ_EXT = {'.js', '.mjs', '.json', '.css', '.html', '.svg', '.webmanifest', '.txt'}
_GZ_CACHE = {}


class _HGz(_H):
    """Comme _H, mais compresse en gzip les fichiers texte (ce que fait GitHub Pages ; pas les .glb ni les images)."""
    def do_GET(self):
        if self.path.split('?')[0] == '/__harness.html':
            return super().do_GET()
        path = self.translate_path(self.path)
        if os.path.isdir(path): path = os.path.join(path, 'index.html')
        if os.path.splitext(path)[1].lower() in GZ_EXT and os.path.isfile(path) and 'gzip' in (self.headers.get('Accept-Encoding') or ''):
            import gzip
            data = _GZ_CACHE.get(path)
            if data is None: data = _GZ_CACHE[path] = gzip.compress(open(path, 'rb').read(), 6)
            self.send_response(200); self.send_header('Content-Type', self.guess_type(path)); self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data); return
        super().do_GET()


def start_server(gzip=False):
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_HGz if gzip else _H, directory=ROOT))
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
def head_commit():
    return os.popen('git -C "%s" rev-parse --short HEAD' % ROOT).read().strip()


def run_pages(args):
    os.makedirs(SHOTS, exist_ok=True)
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    names = args.only.split(',') if args.only else list(PAGES)
    mauvaises = []                       # code de sortie 1 : erreur, plantage ou écran d'erreur (pour chef/verifier.py)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = new_browser(p)
        for name in names:
            url = PAGES[name]; t0 = time.time()
            ctx = b.new_context(viewport=VIEW, service_workers='block')
            ctx.add_init_script(INSTRUMENT)
            page = ctx.new_page(); col = Collector(page, [base], block_external=True)
            res = {'page': name, 'url': url, 'date': datetime.datetime.now().isoformat(timespec='seconds'), 'commit': head_commit()}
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
                if name not in NO_START and res.get('started_via') is not None or name in ('libre', 'demo'):
                    # recharger la page APRÈS une partie : la sauvegarde existe maintenant (un profil neuf ne montre pas ces défauts)
                    n_err = len(col.errors); col.phase = 'rechargement'
                    page.reload(wait_until='load'); page.wait_for_timeout(int(args.wait * 1000))
                    res['rechargement'] = {'fatal': fatal_text(page), 'rendu': page.evaluate('window.__rwTest.take()').get('hasRenderer'),
                                           'erreurs_nouvelles': [e['msg'][:160] for e in col.dump() if e['phase'] == 'rechargement'][:3], 'titre': page.title()}
                    shot(page, os.path.join(SHOTS, name + '-rechargement.png'))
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
            if res['errors'] or res.get('crash') or res['crashed'] or res.get('fatal') or res.get('fatal_start') or res.get('fatal_after'):
                mauvaises.append(name)
                for e in res['errors'][:3]: print('   ', str(e.get('msg', e))[:200])
        b.close()
    stop_server(httpd)
    if mauvaises: sys.exit(1)


# ---------------------------------------------------------------- mode « offline »
OFFLINE_PAGES = dict(PAGES)
OFFLINE_EXPECT = dict(EXPECT)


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
                if r['precached'] and name not in NO_3D:       # 20 s de jeu réel, réseau coupé (le lancement charge d'autres fichiers)
                    r['started_via'] = pg.evaluate(START_JS) if name not in NO_START else None
                    pg.wait_for_timeout(5000); pg.evaluate('window.__rwTest.take()')
                    c2.phase = 'jeu hors ligne'; play_keys(pg, 20, c2)
                    r['jeu'] = pg.evaluate('window.__rwTest.take()'); r['fatal_jeu'] = fatal_text(pg)
                os.makedirs(SHOTS, exist_ok=True); shot(pg, os.path.join(SHOTS, 'offline-%s.png' % name))
            except Exception as e:
                r['crash'] = '%s: %s' % (type(e).__name__, str(e)[:300])
            r['errors'] = c2.dump(); r['loaded'] = len(c2.loaded)
            res['pages'].append(r); pg.close()
            print('hors connexion %-7s titre=%r bonne page=%s erreurs=%d rendu=%s %s' % (name, r.get('title'), r.get('right_page'), len(r['errors']), (r.get('stats') or {}).get('hasRenderer'), r.get('crash', '')))
        b.close()
    res['commit'] = head_commit()
    json.dump(res, open(os.path.join(RES, 'offline.json'), 'w'), ensure_ascii=False, indent=1)
    # échec si un fichier manque, ou si le menu ou un des trois jeux casse sans réseau (les pages de démonstration ne sont pas bloquantes)
    casse = [r['page'] for r in res['pages'] if r['page'] in ('menu', 'libre', 'goofy', 'arcade') and (r['errors'] or r.get('crash') or not r.get('right_page'))]
    if missing or res['cache_missing'] or casse: print('hors connexion en échec :', casse or missing[:5] or res['cache_missing'][:5]); sys.exit(1)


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


# ---------------------------------------------------------------- mode « soak » : séance longue (fuites, rendu, effacement)
SOAK_DIR = os.path.join(RES, 'soak')
# Sauvegarde de départ de Libre : de l'argent, pour que les achats de la boutique B soient possibles
LIBRE_SEED = {'v': 1, 'data': {'launches': 1, 'vehicle': 'vieille', 'color': 'creme', 'money': 20000}}
# Sauvegarde de départ « riche » de Goofy (progression : niveau 6, étape 2, voitures possédées, beaucoup d'argent pour exercer la boutique)
GOOFY_SEED = {'v': 1, 'data': {'progress': {'money': 2000000, 'armor': False, 'cannon': False, 'lev': False, 'a': 7, 'c': 7, 'p': 7, 'o': 7,
                                            'eggs': [], 'cars': ['compact', 'sport', 'sedan'], 'car': 'sport', 'biomes': [1, 2, 3], 'points': 20000, 'step': 2, 'engine': False}}}
SEED_JS = """(() => { try { if (sessionStorage.getItem('rwSeeded')) return; sessionStorage.setItem('rwSeeded', '1');
  if (!localStorage.getItem('roadworld.%s')) localStorage.setItem('roadworld.%s', %s); } catch (e) {} })();"""

SOAK_JS = r"""(() => { const S = window.__rwTest;
  const g = { renderers: 0, alive: 0, geometries: 0, textures: 0, programs: 0 };
  for (const r of (S.all || [])) { g.renderers++; let up = false; try { up = !r.getContext().isContextLost(); } catch (e) {}
    if (!up) continue;       // un renderer libéré (contexte perdu) ne compte plus : ses compteurs ne baissent pas, mais sa mémoire GPU est rendue
    g.alive++; g.geometries += r.info.memory.geometries; g.textures += r.info.memory.textures; g.programs += r.info.programs ? r.info.programs.length : 0; }
  let sc = null;
  if (S.scene) { let n = 0, meshes = 0; const names = {}; const re = /train|rail|wagon|loco|creature|animal|wildlife|monster|boss|deer|cerf|bird|oiseau|fish|poisson|stunt|ramp|rampe/i;
    S.scene.traverse((o) => { n++; if (o.isMesh) meshes++; const nm = o.name ? String(o.name) : ''; if (nm) { const m = re.exec(nm); if (m) { const k = m[0].toLowerCase(); names[k] = (names[k] || 0) + 1; } } });
    sc = { objects: n, meshes, names }; }
  const m = /\$\s*([\d\u202f\u00a0 ]+)/.exec(document.body.innerText || '');
  return { gpu: g, scene: sc, money: m ? m[1].replace(/[\s\u202f\u00a0]/g, '') : null };
})()"""

VISIBLE_BTNS = """() => [...document.querySelectorAll('button,a,[role=button],li')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; })
  .map(e => (e.textContent || '').trim().slice(0, 40))"""
CLICK_TEXT = """([t, last]) => { const els = [...document.querySelectorAll('button,a,[role=button]')].filter(e => { const r = e.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && (e.textContent || '').trim().toLowerCase().startsWith(t); });
  const e = last ? els[els.length - 1] : els[0]; if (!e) return false; e.click(); return true; }"""
CLICK_NEW = """(before) => { const bad = /^(fermer|retour|quitter|menu|×|x|reprendre|garder|annuler)/i; const seen = {}; before.forEach(t => seen[t] = (seen[t] || 0) + 1);
  let n = 0; for (const e of document.querySelectorAll('button,a,[role=button],li')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || e.disabled) continue;
    const t = (e.textContent || '').trim().slice(0, 40); if (seen[t] > 0) { seen[t]--; continue; } if (bad.test(t)) continue; e.click(); n++; if (n >= 2) break; } return n; }"""


def rss_mb():
    """Mémoire résidente du navigateur (Mo) : total, processus GPU (SwiftShader y vit), processus de rendu."""
    import subprocess
    tot = gpu = rend = 0
    for line in subprocess.run(['ps', '-eo', 'rss=,args='], capture_output=True, text=True).stdout.splitlines():
        if 'pw-browsers' not in line and 'chrom' not in line.lower():
            continue
        try:
            kb = int(line.split(None, 1)[0])
        except ValueError:
            continue
        tot += kb
        if '--type=gpu-process' in line: gpu += kb
        elif '--type=renderer' in line: rend += kb
    return round(tot / 1024), round(gpu / 1024), round(rend / 1024)


def flat(o, pre=''):
    out = {}
    if isinstance(o, dict):
        for k, v in o.items(): out.update(flat(v, pre + '/' + str(k)))
    elif isinstance(o, list):
        out[pre] = json.dumps(o, sort_keys=True)
    else:
        out[pre] = json.dumps(o)
    return out


class Session:
    def __init__(self, page, cdp, col, game, minutes, interval):
        self.page, self.cdp, self.col, self.game = page, cdp, col, game
        self.t0 = time.time(); self.end = self.t0 + minutes * 60; self.interval = interval
        self.next_sample = self.t0; self.next_shot = self.t0 + 300
        self.rows, self.fail, self.phase, self.ui_log, self.shots = [], 0, 'démarrage', {}, []
        self.extra = {}

    def elapsed(self):
        return time.time() - self.t0

    @property
    def done(self):
        return time.time() >= self.end or self.col.crashed or self.fail >= 4

    def sample(self):
        row = {'t': round(self.elapsed()), 'phase': self.phase, 'errors': len(self.col.errors)}
        try:
            self.cdp.send('HeapProfiler.collectGarbage')
            m = {x['name']: x['value'] for x in self.cdp.send('Performance.getMetrics')['metrics']}
            row.update(heap_mb=round(m['JSHeapUsedSize'] / 1e6, 1), nodes=int(m['Nodes']), listeners=int(m['JSEventListeners']), documents=int(m['Documents']))
            st = self.page.evaluate('window.__rwTest.take()')
            ex = self.page.evaluate(SOAK_JS)
            row.update(fps=st['fps'], raf_fps=st['rafFps'], ms_p95=st['msP95'], ms_max=st['msMax'], frames=st['renderFrames'], calls_p95=st['calls']['p95'], calls_max=st['calls']['max'],
                       tris_p95=st['tris']['p95'], tris_max=st['tris']['max'], gpu=ex['gpu'], scene=ex['scene'])
            try:
                sv = json.loads(self.page.evaluate("(k) => localStorage.getItem(k)", 'roadworld.' + self.game) or '{}').get('data', {})
                pr = sv.get('progress', sv)
                row['save'] = {k: pr[k] for k in ('money', 'points', 'step') if k in pr}
                if 'car' in pr: row['save']['car'] = pr['car']
                if 'vehicle' in pr: row['save']['car'] = pr['vehicle']
            except Exception:
                pass
            self.fail = 0
        except Exception as e:
            self.fail += 1; row['blocked'] = str(e).splitlines()[0][:120]
        row['rss_mb'], row['rss_gpu_mb'], row['rss_renderer_mb'] = rss_mb()
        self.rows.append(row)
        print('  t=%4ds %-8s tas=%s Mo nœuds=%s rss=%s Mo géom=%s tex=%s appels=%s fps=%s err=%d %s' % (
            row['t'], self.phase, row.get('heap_mb'), row.get('nodes'), row['rss_mb'], (row.get('gpu') or {}).get('geometries'), (row.get('gpu') or {}).get('textures'),
            row.get('calls_p95'), row.get('fps'), row['errors'], row.get('blocked', '')), flush=True)

    def counts(self):
        """Nœuds DOM (avec les nœuds détachés, après ramasse-miettes), nœuds attachés, ressources GPU."""
        out = {}
        try:
            self.cdp.send('HeapProfiler.collectGarbage')
            m = {x['name']: x['value'] for x in self.cdp.send('Performance.getMetrics')['metrics']}
            out['noeuds_cdp'] = int(m['Nodes']); out['ecouteurs'] = int(m['JSEventListeners'])
            out['noeuds_attaches'] = self.page.evaluate("document.getElementsByTagName('*').length")
            out.update(self.page.evaluate(SOAK_JS)['gpu'])
        except Exception as e:
            out['erreur'] = str(e).splitlines()[0][:80]
        return out

    def tick(self):
        now = time.time()
        if now >= self.next_sample:
            self.sample(); self.next_sample = time.time() + self.interval
        if now >= self.next_shot:
            os.makedirs(SOAK_DIR, exist_ok=True)
            fp = os.path.join(SOAK_DIR, '%s-%02dmin.jpg' % (self.game, round(self.elapsed() / 60)))
            try:
                self.page.screenshot(path=fp, type='jpeg', quality=55, timeout=120000); self.shots.append(os.path.relpath(fp, ROOT))
            except Exception as e:
                print('  capture impossible :', str(e).splitlines()[0][:80])
            self.next_shot = time.time() + 300

    def wait(self, sec):
        end = time.time() + sec
        while time.time() < end and not self.done:
            self.page.wait_for_timeout(int(min(1000, max(50, (end - time.time()) * 1000))))
            self.tick()

    def hold(self, keys, sec):
        try:
            for k in keys: self.page.keyboard.down(k)
            self.wait(sec)
        finally:
            for k in reversed(keys):
                try: self.page.keyboard.up(k)
                except Exception: pass

    def tap(self, key, pause=0.35):
        try:
            self.page.keyboard.press(key)
        except Exception:
            pass
        self.wait(pause)

    def click(self, text, last=False):
        try:
            return self.page.evaluate(CLICK_TEXT, [text, last])
        except Exception:
            return False

    def ensure_playing(self):
        for t in ('reprendre', 'rejouer', 'continuer', 'recommencer'):
            self.click(t)

    def toggle_ui(self, key, label):
        """Ouvre un écran du jeu (touche), clique un ou deux de ses boutons, le referme ; note ce qu'on y a vu."""
        try:
            before = self.page.evaluate(VISIBLE_BTNS)
            self.page.keyboard.press(key); self.wait(1.8)
            after = self.page.evaluate(VISIBLE_BTNS)
            new = [t for t in after if t not in before]
            clicked = self.page.evaluate(CLICK_NEW, before)
            self.wait(1.0)
            self.page.keyboard.press(key); self.wait(1.0)
            self.ensure_playing()
            log = self.ui_log.setdefault(label, {'ouvertures': 0, 'boutons_vus': new[:12], 'boutons_cliques': 0})
            log['ouvertures'] += 1; log['boutons_cliques'] += clicked or 0
            if new and not log['boutons_vus']: log['boutons_vus'] = new[:12]
        except Exception as e:
            self.ui_log.setdefault(label, {'ouvertures': 0, 'erreur': str(e).splitlines()[0][:100]})


# ----- scénarios de conduite : un cycle ≈ 50 à 70 s de jeu
def libre_cycle(s, i):
    s.phase = 'jeu'
    s.hold(['z'], 7); s.hold(['z', 'd'], 3); s.hold(['z'], 5); s.hold(['z', 'q'], 3)
    s.hold(['z', 'Shift'], 5)                         # turbo
    s.hold(['z', 'Space'], 1.5); s.hold(['s'], 2)     # frein à main / saut, marche arrière
    s.tap('c'); s.hold(['z'], 4)                      # caméra
    if i % 2 == 0: s.toggle_ui('b', 'boutique (B)')
    if i % 3 == 1: s.toggle_ui('j', 'journal (J)')
    if i % 3 == 2: s.toggle_ui('g', 'garage (G)')
    if i % 4 == 3: s.tap('f'); s.hold(['z'], 6); s.hold(['d'], 2); s.tap('f')   # à pied, puis retour dans la voiture
    if i % 5 == 4: s.tap('p'); s.wait(3); s.tap('p')                           # mode photo


def goofy_cycle(s, i):
    s.phase = 'jeu'
    s.hold(['z'], 6); s.hold(['z', 'q'], 3); s.hold(['z', 'd'], 3); s.hold(['z', 'Shift'], 3); s.hold(['z', 'Space'], 2)
    s.tap('v'); s.hold(['z'], 3)
    if i % 2 == 0:
        for d in '123456789': s.tap(d, 0.4)          # boutique : achats 1 à 9 (monstres, blindage, canon…)
        s.hold(['z'], 3)
    s.tap('u')                                       # amélioration de la voiture
    if i % 3 == 0: s.toggle_ui('k', 'concession (K)')
    s.tap('g'); s.tap('c')
    if i % 4 == 2: s.tap('e'); s.hold(['z'], 5); s.tap('x')     # vol, puis mode normal
    if i % 5 == 3: s.tap('r'); s.hold(['z'], 4); s.tap('x')     # turbo
    if i % 6 == 5: s.tap('f'); s.hold(['z'], 4); s.tap('f')     # à pied
    s.ensure_playing()


def arcade_hub(s):
    """Hub d'Arcade : garage (second WebGLRenderer), personnage, missions, easter eggs ; Échap referme chaque écran.
    D'abord 6 ouvertures de CHAQUE écran avec mesure avant/après (attribution d'une éventuelle fuite), puis un passage mélangé."""
    s.phase = 'hub'
    attrib = {}
    for label in ('garage', 'personnage', 'missions', 'easter'):
        if s.done: return
        before = s.counts(); n = 0
        for _ in range(6):
            if s.click(label):
                s.wait(2.5); s.tap('Escape', 1.2); n += 1
        attrib[label] = {'ouvertures': n, 'avant': before, 'apres': s.counts()}
        s.ui_log['hub : ' + label] = {'ouvertures': n}
    s.extra['hub_par_ecran'] = attrib
    for rnd in range(3):
        for label in ('garage', 'personnage', 'missions', 'easter'):
            if s.done: return
            if s.click(label):
                s.wait(2.5); s.tap('Escape', 1.2); s.ui_log['hub : ' + label]['ouvertures'] += 1
    s.click('jouer'); s.wait(6)


def arcade_cycle(s, i):
    s.phase = 'jeu'
    s.hold(['z'], 6); s.hold(['z', 'd'], 3); s.hold(['z', 'q'], 3); s.hold(['z', 'Shift'], 4); s.hold(['z', 'Space'], 2); s.hold(['s'], 2)
    s.hold(['ArrowUp'], 4); s.hold(['ArrowUp', 'ArrowLeft'], 2); s.hold(['ArrowUp', 'ArrowRight'], 2)
    if i % 3 == 1:
        s.tap('Escape', 1.5); s.click('reprendre'); s.wait(1)                      # pause / reprise
    if i % 5 == 4:
        s.tap('Escape', 1.5); s.click('réglages'); s.wait(1.5); s.click('retour'); s.wait(1); s.click('reprendre'); s.wait(1)
    s.ensure_playing()


def ls_get(page, game):
    try:
        return page.evaluate("(k) => localStorage.getItem(k)", 'roadworld.' + game)
    except Exception:
        return 'ERREUR'


def reset_test(s, game, fresh):
    """« Effacer la partie » : réglages → Effacer → confirmer ; contrôle de la sauvegarde, puis après rechargement et relance, contre une partie neuve."""
    page, res = s.page, {}
    res['avant'] = (ls_get(page, game) or '')[:400]
    try:
        page.evaluate('window.__rwMarker = 1')
        for attempt in range(3):                      # ouvrir la pause (si elle ne l'est pas déjà), puis les réglages
            btns = page.evaluate(VISIBLE_BTNS)
            if not any(t.lower().startswith('reprendre') for t in btns):
                page.keyboard.press('Escape'); s.wait(2); btns = page.evaluate(VISIBLE_BTNS)
            res['boutons_pause'] = [t for t in btns if t][:10]
            if s.click('réglages'): break
        s.wait(1.5)
        res['boutons_reglages'] = [t for t in page.evaluate(VISIBLE_BTNS) if t][:20]
        res['bouton_effacer'] = bool(s.click('effacer')); s.wait(1.5)
        res['confirmation_vue'] = 'Garder' in page.evaluate(VISIBLE_BTNS)
        res['confirmation_cliquee'] = bool(s.click('effacer', last=True)); s.wait(3)
        try:
            res['page_rechargee_par_le_jeu'] = page.evaluate('window.__rwMarker === undefined')
        except Exception:
            res['page_rechargee_par_le_jeu'] = True
        s.wait(10)                                    # le jeu continue : une sauvegarde automatique ne doit pas ressusciter la partie
        res['apres_10s'] = (ls_get(page, game) or 'ABSENTE')[:400]
        page.reload(wait_until='load'); s.wait(8)
        res['apres_rechargement'] = (ls_get(page, game) or 'ABSENTE')[:400]
        page.evaluate(START_JS); s.wait(8)
        after = ls_get(page, game)
        res['apres_relance'] = (after or 'ABSENTE')[:400]
        if after and after != 'ERREUR' and fresh:
            try:
                a, f_ = flat(json.loads(after)), flat(json.loads(fresh))
                ignore = ('launches', 'updated', 'lastPlayed', 'time', 'ts', 'sessions', 'playtime')
                diff = [k for k in sorted(set(a) | set(f_)) if a.get(k) != f_.get(k) and not any(w in k for w in ignore)]
                res['ecarts_avec_partie_neuve'] = diff[:15]
            except Exception as e:
                res['ecarts_avec_partie_neuve'] = ['comparaison impossible : %s' % e]
        elif not after:
            res['ecarts_avec_partie_neuve'] = []
    except Exception as e:
        res['erreur'] = str(e).splitlines()[0][:200]
    res['verdict'] = ('efface' if (res.get('bouton_effacer') and res.get('confirmation_cliquee') and not res.get('erreur')
                                   and res.get('ecarts_avec_partie_neuve') == []) else 'a verifier')
    return res


def fresh_save(b, base, game):
    """Sauvegarde d'une partie neuve (profil vierge), pour comparer après « Effacer »."""
    ctx = b.new_context(viewport=VIEW, service_workers='block'); pg = ctx.new_page()
    try:
        pg.goto(base + PAGES[game], wait_until='load'); pg.wait_for_timeout(6000)
        pg.evaluate(START_JS); pg.wait_for_timeout(6000)
        return ls_get(pg, game)
    finally:
        ctx.close()


def run_soak(args):
    from playwright.sync_api import sync_playwright
    game = args.game; os.makedirs(SOAK_DIR, exist_ok=True)
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    print('séance %s : %.1f min, relevé toutes les %d s' % (game, args.minutes, args.interval), flush=True)
    with sync_playwright() as p:
        b = new_browser(p)
        fresh = fresh_save(b, base, game)
        ctx = b.new_context(viewport=VIEW, service_workers='block')
        ctx.add_init_script(INSTRUMENT)
        if game in ('goofy', 'libre'):
            ctx.add_init_script(SEED_JS % (game, game, json.dumps(json.dumps(GOOFY_SEED if game == 'goofy' else LIBRE_SEED))))
        page = ctx.new_page(); page.set_default_timeout(120000)
        page.on('dialog', lambda d: d.accept())
        col = Collector(page, [base], block_external=True)
        cdp = ctx.new_cdp_session(page); cdp.send('Performance.enable')
        res = {'game': game, 'date': datetime.datetime.now().isoformat(timespec='seconds'), 'minutes_voulues': args.minutes, 'interval_s': args.interval,
               'browser': b.version, 'viewport': VIEW, 'sauvegarde_de_depart': {'goofy': 'riche (GOOFY_SEED)', 'libre': 'avec argent (LIBRE_SEED)'}.get(game, 'neuve')}
        s = None
        try:
            page.goto(base + PAGES[game], wait_until='load'); page.wait_for_timeout(int(args.wait * 1000))
            tm = page.evaluate('window.__rwTest.timing()')
            marks = [v for v in (tm['first'], tm['title']) if v is not None] if tm['first'] is not None else [tm['load']]
            tm['ready_ms'] = max(marks); res['timing'] = tm
            res['title_screen'] = None if game == 'arcade' else page.evaluate(START_JS)    # Arcade : on reste d'abord sur son hub
            page.wait_for_timeout(int(args.wait * 1000)); page.evaluate('window.__rwTest.take()')
            s = Session(page, cdp, col, game, args.minutes, args.interval)
            s.sample()
            i = 0
            if game == 'arcade':
                # Arcade démarre sur son hub : on le fait tourner d'abord (la partie n'est pas encore lancée)
                arcade_hub(s)
            while not s.done:
                {'libre': libre_cycle, 'goofy': goofy_cycle, 'arcade': arcade_cycle}[game](s, i); i += 1
            res['cycles'] = i
            if not col.crashed:
                s.sample(); s.phase = 'fin'
                fp = os.path.join(SOAK_DIR, '%s-fin.jpg' % game)
                try: page.screenshot(path=fp, type='jpeg', quality=55, timeout=120000); s.shots.append(os.path.relpath(fp, ROOT))
                except Exception: pass
                s.end = time.time() + 600; s.fail = 0
                res['effacer'] = reset_test(s, game, fresh)
        except Exception as e:
            res['crash'] = '%s: %s' % (type(e).__name__, str(e)[:300])
        res['crashed'] = col.crashed
        res['rows'] = s.rows if s else []
        res['ui'] = s.ui_log if s else {}
        res['extra'] = s.extra if s else {}
        res['screenshots'] = s.shots if s else []
        res['errors'] = col.dump(); res['warnings'] = dict(sorted(col.warnings.items(), key=lambda kv: -kv[1])[:10])
        res['duree_reelle_s'] = round(s.elapsed()) if s else 0
        ctx.close(); b.close()
    stop_server(httpd)
    json.dump(res, open(os.path.join(RES, 'soak-%s.json' % game), 'w'), ensure_ascii=False, indent=1)
    print('fini : %d relevés, %d erreurs, plantage=%s, effacer=%s' % (len(res['rows']), len(res['errors']), res['crashed'], (res.get('effacer') or {}).get('verdict')))


# ---------------------------------------------------------------- mode « orphans » : géométries GPU qui ne sont plus dans aucune scène
ORPH_INIT = r"""(() => { const R = window.__rwOrph = { reg: new Map(), tex: new Map() };
  const iv = setInterval(() => { const T = window.THREE; if (!T || !T.EventDispatcher || T.EventDispatcher.prototype.__rwO) return; clearInterval(iv);
    const P = T.EventDispatcher.prototype; P.__rwO = 1; const add = P.addEventListener;
    P.addEventListener = function (type, fn) {                // three s'abonne à « dispose » quand une géométrie est envoyée au GPU
      if (type === 'dispose' && this.isBufferGeometry && !R.reg.has(this)) { const g = this, a = g.attributes || {};
        R.reg.set(g, { t: performance.now(), v: a.position ? a.position.count : 0, i: g.index ? g.index.count : 0, attrs: Object.keys(a).join(','), n: g.name || '', inst: !!(g.userData && g.userData.shared) });
        add.call(g, 'dispose', () => R.reg.delete(g)); }
      if (type === 'dispose' && this.isTexture && !R.tex.has(this)) { const t = this, im = t.image || {};
        R.tex.set(t, { t: performance.now(), w: im.width || im.videoWidth || 0, h: im.height || im.videoHeight || 0, n: t.name || '', kind: t.isCanvasTexture ? 'canvas' : (t.isCompressedTexture ? 'compressée' : (t.isDataTexture ? 'data' : 'image')) });
        add.call(t, 'dispose', () => R.tex.delete(t)); }
      return add.apply(this, arguments); };
  }, 2); })();"""
ORPH_STATS = r"""(() => { const S = window.__rwTest, R = window.__rwOrph, live = new Set();
  for (const sc of S.scenes) sc.traverse((o) => { if (o.geometry) live.add(o.geometry); });
  const now = performance.now(), groups = {}; let orphans = 0, old = 0;
  for (const [g, m] of R.reg) { if (live.has(g)) continue; orphans++; const age = (now - m.t) / 1000; if (age > 120) old++;
    const k = m.v + ' sommets / ' + m.i + ' indices [' + m.attrs + ']' + (m.n ? ' nom=' + m.n : '') + (m.inst ? ' (shared)' : '');
    const o = groups[k] || (groups[k] = { count: 0, ageMax: 0 }); o.count++; o.ageMax = Math.max(o.ageMax, Math.round(age)); }
  const top = Object.entries(groups).sort((a, b) => b[1].count - a[1].count).slice(0, 8).map(([k, v]) => ({ forme: k, count: v.count, age_max_s: v.ageMax }));
  const alive = (r) => { try { return !r.getContext().isContextLost(); } catch (e) { return false; } };
  const liveT = new Set(), isT = (v) => v && v.isTexture;
  for (const sc of S.scenes) { if (isT(sc.background)) liveT.add(sc.background); if (isT(sc.environment)) liveT.add(sc.environment);
    sc.traverse((o) => { for (const m of [].concat(o.material || [])) { if (!m) continue; for (const k in m) if (isT(m[k])) liveT.add(m[k]);
      if (m.uniforms) for (const u in m.uniforms) if (m.uniforms[u] && isT(m.uniforms[u].value)) liveT.add(m.uniforms[u].value); } }); }
  const tg = {}; let torph = 0;
  for (const [t, m] of R.tex) { if (liveT.has(t)) continue; torph++; const k = m.kind + ' ' + m.w + 'x' + m.h + (m.n ? ' nom=' + m.n : ''); const o = tg[k] || (tg[k] = { count: 0, ageMax: 0 }); o.count++; o.ageMax = Math.max(o.ageMax, Math.round((now - m.t) / 1000)); }
  const ttop = Object.entries(tg).sort((a, b) => b[1].count - a[1].count).slice(0, 8).map(([k, v]) => ({ forme: k, count: v.count, age_max_s: v.ageMax }));
  return { tex_gpu_total: S.all.filter(alive).reduce((n, r) => n + r.info.memory.textures, 0), tex_suivies: R.tex.size, tex_dans_scene: R.tex.size - torph, tex_orphelines: torph, tex_top: ttop, gpu_total: S.all.filter(alive).reduce((n, r) => n + r.info.memory.geometries, 0), suivies: R.reg.size, dans_scene: R.reg.size - orphans, orphelines: orphans, orphelines_de_plus_2min: old, scenes_rendues: S.scenes.size, top }; })()"""


def run_orphans(args):
    from playwright.sync_api import sync_playwright
    game = args.game; httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    print('orphans %s : %.1f min' % (game, args.minutes), flush=True)
    with sync_playwright() as p:
        b = new_browser(p); ctx = b.new_context(viewport=VIEW, service_workers='block')
        ctx.add_init_script(INSTRUMENT); ctx.add_init_script(ORPH_INIT)
        if game in ('goofy', 'libre'):
            ctx.add_init_script(SEED_JS % (game, game, json.dumps(json.dumps(GOOFY_SEED if game == 'goofy' else LIBRE_SEED))))
        page = ctx.new_page(); page.set_default_timeout(120000); page.on('dialog', lambda d: d.accept())
        col = Collector(page, [base], block_external=True)
        cdp = ctx.new_cdp_session(page); cdp.send('Performance.enable')
        page.goto(base + PAGES[game], wait_until='load'); page.wait_for_timeout(6000)
        if game != 'arcade': page.evaluate(START_JS)
        else: page.evaluate(START_JS)
        page.wait_for_timeout(6000)
        s = Session(page, cdp, col, game, args.minutes, 3600); s.next_sample = s.t0 + 99999; s.next_shot = s.t0 + 99999
        series, i, nxt = [], 0, time.time()
        while not s.done:
            if time.time() >= nxt:
                try:
                    st = page.evaluate(ORPH_STATS); st['t'] = round(s.elapsed()); series.append(st)
                    print('  t=%4ds GÉOM GPU=%s suivies=%s orphelines=%s (>2 min : %s) | TEXTURES GPU=%s suivies=%s orphelines=%s' % (st['t'], st['gpu_total'], st['suivies'], st['orphelines'], st['orphelines_de_plus_2min'], st['tex_gpu_total'], st['tex_suivies'], st['tex_orphelines']), flush=True)
                except Exception as e:
                    print('  relevé impossible :', str(e).splitlines()[0][:80])
                nxt = time.time() + 60
            {'libre': libre_cycle, 'goofy': goofy_cycle, 'arcade': arcade_cycle}[game](s, i); i += 1
        try: series.append(dict(page.evaluate(ORPH_STATS), t=round(s.elapsed())))
        except Exception: pass
        ctx.close(); b.close()
    stop_server(httpd)
    json.dump({'game': game, 'minutes': args.minutes, 'series': series, 'errors': col.dump()}, open(os.path.join(RES, 'orphans-%s.json' % game), 'w'), ensure_ascii=False, indent=1)
    print('fini')


# ---------------------------------------------------------------- mode « network » : chargement à froid, gzip, réseau lent
NET_PROFILES = {'correct': {'latency': 40, 'down': 20e6 / 8, 'up': 5e6 / 8, 'label': 'correct (20 Mbit/s, 40 ms)'},
                'lent': {'latency': 150, 'down': 1.6e6 / 8, 'up': 0.75e6 / 8, 'label': 'lent (1,6 Mbit/s, 150 ms)'}}


def run_network(args):
    from playwright.sync_api import sync_playwright
    names = args.only.split(',') if args.only else ['menu', 'libre', 'goofy', 'arcade']
    out = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'rows': []}
    with sync_playwright() as p:
        b = new_browser(p)
        for gz in (False, True):
            httpd, port = start_server(gzip=gz); base = 'http://127.0.0.1:%d/' % port
            for prof, cfg in NET_PROFILES.items():
                for name in names:
                    ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
                    page = ctx.new_page(); page.set_default_timeout(180000)
                    col = Collector(page, [base], block_external=True)
                    cdp = ctx.new_cdp_session(page); cdp.send('Network.enable'); cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
                    cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': cfg['latency'], 'downloadThroughput': cfg['down'], 'uploadThroughput': cfg['up']})
                    st = {'wire': 0, 'decoded': 0, 'n': 0, 'last': 0.0}
                    cdp.on('Network.loadingFinished', lambda e: st.update(wire=st['wire'] + e.get('encodedDataLength', 0), n=st['n'] + 1, last=e.get('timestamp', 0)))
                    cdp.on('Network.dataReceived', lambda e: st.update(decoded=st['decoded'] + e.get('dataLength', 0)))
                    t0 = time.time(); row = {'page': name, 'gzip': gz, 'profil': prof}
                    try:
                        page.goto(base + PAGES[name], wait_until='load', timeout=240000)
                        deadline = time.time() + 120
                        while time.time() < deadline:                       # attendre le « prêt à jouer » (premier rendu + bouton Jouer)
                            tm = page.evaluate('window.__rwTest.timing()')
                            if name == 'menu' or (tm['first'] is not None and (tm['title'] is not None or name == 'libre')): break
                            page.wait_for_timeout(250)
                        marks = [v for v in (tm['first'], tm['title']) if v is not None] if tm['first'] is not None else [tm['load']]
                        row.update(pret_s=round(max(marks) / 1000, 1), page_chargee_s=round(tm['load'] / 1000, 1))
                    except Exception as e:
                        row['erreur'] = str(e).splitlines()[0][:120]
                    row.update(octets_reseau=st['wire'], octets_decompresses=st['decoded'], requetes=st['n'], erreurs=len(col.errors), duree_totale_s=round(time.time() - t0, 1))
                    out['rows'].append(row)
                    print('%-7s gzip=%-5s réseau %-7s prêt=%ss réseau=%.1f Mo (décompressé %.1f Mo) %d requêtes err=%d %s' % (name, gz, prof, row.get('pret_s'), st['wire'] / 1e6, st['decoded'] / 1e6, st['n'], len(col.errors), row.get('erreur', '')), flush=True)
                    ctx.close()
            stop_server(httpd)
        b.close()
    json.dump(out, open(os.path.join(RES, 'network.json'), 'w'), ensure_ascii=False, indent=1)


def network_section(L):
    d = load('network.json')
    if not d: return
    L += ['', '## 3b. Chargement à froid : gzip et réseau lent', '',
          'Chaque page est chargée à froid (cache désactivé) depuis un serveur local, avec le réseau bridé par Chromium. « Prêt » = premier rendu 3D et bouton « Jouer » actif ; il inclut le calcul du rendu logiciel (pessimiste). « Sans gzip » = serveur du dépôt tel quel ; « avec gzip » = fichiers texte compressés (ce que fait GitHub Pages ; les `.glb` et images restent bruts). Budget : prêt en 10 s au plus.', '',
          '| Page | Réseau | Sans gzip : octets / prêt | Avec gzip : octets / prêt | Gain gzip | ≤ 10 s (avec gzip) |', '|---|---|---|---|---|---|']
    rows = d['rows']
    for prof, cfg in NET_PROFILES.items():
        for name in dict.fromkeys(r['page'] for r in rows):
            a = next((r for r in rows if r['page'] == name and r['profil'] == prof and not r['gzip']), None)
            g = next((r for r in rows if r['page'] == name and r['profil'] == prof and r['gzip']), None)
            if not a or not g: continue
            gain = (1 - g['octets_reseau'] / a['octets_reseau']) * 100 if a['octets_reseau'] else 0
            ok = 'oui' if (g.get('pret_s') is not None and g['pret_s'] <= 10) else '**NON**'
            L.append('| %s | %s | %.1f Mo / %s s | %.1f Mo / %s s | −%.0f %% | %s |' % (name, cfg['label'], a['octets_reseau'] / 1e6, a.get('pret_s', '—'), g['octets_reseau'] / 1e6, g.get('pret_s', '—'), gain, ok))
    L.append('')


# ---------------------------------------------------------------- mode « hitches » : saccades pendant la conduite, trois vitesses
def run_hitches(args):
    from playwright.sync_api import sync_playwright
    games = args.game.split(',') if args.game else ['libre', 'goofy', 'arcade']
    out = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'phase_s': args.phase, 'games': {}}
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    raw = {}
    with sync_playwright() as p:
        b = new_browser(p)
        for game in games:
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
            if game in ('goofy', 'libre'):
                ctx.add_init_script(SEED_JS % (game, game, json.dumps(json.dumps(GOOFY_SEED if game == 'goofy' else LIBRE_SEED))))
            page = ctx.new_page(); page.set_default_timeout(120000); page.on('dialog', lambda d: d.accept())
            col = Collector(page, [base], block_external=True)
            page.goto(base + PAGES[game], wait_until='load'); page.wait_for_timeout(6000)
            page.evaluate(START_JS); page.wait_for_timeout(8000)
            marks = []
            plan = [('arrêt', None), ('lent', None), ('normal', ['z']), ('turbo', ['z', 'Shift'])]   # « arrêt » = témoin sans aucune touche
            for name, keys in plan:
                t_start = page.evaluate('performance.now()'); end = time.time() + args.phase
                while time.time() < end and not col.crashed:
                    if name == 'arrêt':
                        page.wait_for_timeout(1000)
                    elif name == 'lent':                    # petite vitesse : accélérations brèves, virages
                        page.keyboard.down('z'); page.wait_for_timeout(500); page.keyboard.up('z'); page.wait_for_timeout(1200)
                        k = 'q' if int(time.time()) % 2 else 'd'; page.keyboard.down(k); page.wait_for_timeout(400); page.keyboard.up(k)
                    else:
                        for k in keys: page.keyboard.down(k)
                        page.wait_for_timeout(4000)
                        for k in reversed(keys): page.keyboard.up(k)
                        k = 'q' if int(time.time()) % 2 else 'd'; page.keyboard.down(k); page.wait_for_timeout(600); page.keyboard.up(k)
                marks.append((name, t_start, page.evaluate('performance.now()')))
            log = page.evaluate('window.__rwTest.log')
            res = {'phases': {}, 'erreurs': len(col.errors), 'plantage': col.crashed}
            allv = sorted(dt for _, dt in log); med = allv[len(allv) // 2] if allv else 0
            res['image_mediane_ms'] = med
            slow = sorted(dt for _, dt in log if dt >= 50)
            typ = slow[len(slow) // 2] if len(slow) >= 10 else med          # durée typique d'une image réellement dessinée (rendu logiciel : 100 à 300 ms)
            res['image_lente_typique_ms'] = typ
            thr = max(3 * typ, 500)
            raw[game] = {}
            for name, a, z in marks:
                fr = [(t, dt) for t, dt in log if a <= t <= z]
                dts = sorted(dt for _, dt in fr)
                if not dts: continue
                raw[game][name] = [dt for _, dt in fr]
                hits = [(round((t - a) / 1000, 1), dt) for t, dt in fr if dt > thr]
                lents = [dt for dt in dts if dt >= 50]
                res['phases'][name] = {'images': len(fr), 'duree_s': round((z - a) / 1000), 'mediane_ms': dts[len(dts) // 2], 'p95_ms': dts[int(len(dts) * .95)], 'pire_ms': dts[-1],
                                       'seuil_saccade_ms': round(thr), 'saccades': len(hits), 'saccades_par_min': round(len(hits) / ((z - a) / 60000), 1),
                                       'plus_de_50ms': len(lents), 'part_plus_de_50ms': round(100 * len(lents) / len(dts)), 'pires': sorted(hits, key=lambda h: -h[1])[:5]}
            out['games'][game] = res
            print(game, {k: (v['saccades'], v['pire_ms']) for k, v in res['phases'].items()}, 'médiane', med, 'ms ; image lente typique', typ, 'ms', flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    json.dump(out, open(os.path.join(RES, 'hitches.json'), 'w'), ensure_ascii=False, indent=1)
    json.dump(raw, open(os.path.join(RES, 'hitches-raw.json'), 'w'))


def hitches_section(L):
    d = load('hitches.json')
    if not d: return
    L += ['', '## 3c. Saccades pendant la conduite (images lentes)', '',
          'Chaque image est enregistrée (`requestAnimationFrame`) pendant un **témoin à l\'arrêt** (aucune touche) puis trois vitesses : **lent** (accélérations brèves), **normal** (Z tenu) et **turbo** (Maj, également le nitro de Goofy depuis le lot 26), %d s chacune, **sans aucun relevé pendant la mesure** (les relevés des séances de 30 min bloquent la page, on ne s\'en sert pas ici). Une **saccade** = une image plus longue que 3 fois la durée **typique d\'une image lente** du jeu (médiane des images de 50 ms et plus) et d\'au moins 500 ms : elle distingue un à-coup (chargement d\'un morceau de monde, compilation d\'un shader) du rythme normal du rendu logiciel.' % d['phase_s'], '',
          '> **Le critère absolu de la fiche (images > 50 ms) n\'est pas évaluable ici** : en rendu logiciel presque toutes les images rendues dépassent 50 ms (colonne « part > 50 ms »). Seuls les à-coups relatifs sont significatifs ; la mesure absolue doit se faire sur le M1 (F3, ou `?fps=1`).', '',
          '| Jeu | Vitesse | Images | Image lente typique (ms) | Pire (ms) | Seuil de saccade (ms) | Saccades | Par minute | Part > 50 ms |', '|---|---|---|---|---|---|---|---|---|']
    for g, r in d['games'].items():
        for name, v in r['phases'].items():
            L.append('| %s | %s | %d | %g | %g | %g | %d | %.1f | %d %% |' % (g, name, v['images'], r.get('image_lente_typique_ms', 0), v['pire_ms'], v['seuil_saccade_ms'], v['saccades'], v['saccades_par_min'], v['part_plus_de_50ms']))
    L.append('')


# ---------------------------------------------------------------- mode « ground » : trous dans le sol (maillage rendu vs hauteur logique)
GROUND_MODS = {'libre': ('/common/world/terrain.js', None, '/common/world/shape.js'),
               'goofy': (['/games/goofy/world/world.js', '/games/goofy/world/world-1.js'], '/games/goofy/player/player-1.js', None),      # surfaceAt (le vrai sol, ville comprise) et origin()
               'goofy-ville': (['/games/goofy/world/world.js', '/games/goofy/world/world-1.js'], '/games/goofy/player/player-1.js', None),
               'arcade': (None, None, None)}
GROUND_INIT = """async ([hp, op, sp]) => { const G = window.__rwG = { h: null, o: null, of: null, sea: null, rc: new THREE.Raycaster() };
  const imp = async (c) => { for (const q of [].concat(c)) { try { return await import(q); } catch (e) {} } return null; };
  if (hp) { const m = await imp(hp); G.h = m.surfaceAt || m.heightAt; G.hn = m.surfaceAt ? 'surfaceAt' : 'heightAt'; G.town = m.inTown || null; }
  if (op) { const m = await imp(op); G.of = m.origin || null; G.o = m.uOrigin || null; } if (sp) { const m = await import(sp); G.sea = m.SEA; }
  return { h: G.hn || false, o: !!G.o, origin_fn: !!G.of, sea: G.sea }; }"""
GROUND_SAMPLE = """() => { const S = window.__rwTest, G = window.__rwG, cam = S.camera, sc = S.scene; if (!cam || !sc || !G) return null;
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir); dir.y = 0; const flat = dir.lengthSq() > 1e-4; if (flat) dir.normalize();
  const signs = G.of ? [1] : (G.o ? [1, -1] : [0]), res = {};
  for (const sg of signs) { let ox = 0, oz = 0; if (G.of) { const o = G.of(); ox = o[0]; oz = o[1]; } else if (G.o) { ox = G.o.value.x * sg; oz = G.o.value.y * sg; } const out = [];
    for (const [d, lat] of (flat ? [[0, 0], [7, 0], [15, 0], [30, 0], [60, 0], [7, 8], [7, -8], [15, 8], [15, -8], [30, 10], [30, -10]] : [[0, 0]])) {   // devant, et sur les bas-côtés
      const x = cam.position.x + dir.x * d - dir.z * lat, z = cam.position.z + dir.z * d + dir.x * lat, h = G.h ? G.h(x + ox, z + oz) : 0;
      if (G.sea !== null && h < G.sea + 0.5) continue;                    // sous l'eau : le plan d'eau n'est pas le sol
      G.rc.set(new THREE.Vector3(x, h + 60, z), new THREE.Vector3(0, -1, 0)); G.rc.far = 140; G.rc.camera = cam;     // les sprites exigent une caméra
      let hits; try { hits = G.rc.intersectObjects(sc.children, true).filter((i) => i.object.isMesh && i.object.visible); } catch (e) { return { erreur: String(e).slice(0, 160) }; }
      let best = null; for (const i of hits) { const dy = i.point.y - h; if (best === null || Math.abs(dy) < Math.abs(best)) best = dy; }
      out.push({ town: G.town ? !!G.town(x + ox, z + oz) : null, x: Math.round((x + ox) * 10) / 10, z: Math.round((z + oz) * 10) / 10, d, lat, h: Math.round(h * 100) / 100, n: hits.length, best: best === null ? null : Math.round(best * 100) / 100 }); }
    res[sg] = out; }
  return res; }"""


TELEPORT_JS = """async () => { const { GS } = await import('/games/goofy/engine/shared.js'); const P = GS.P, G = window.__rwG;
  if (G && G.town) {                                              // Goofy sur le monde commun : on va au centre de la première ville de l'autoroute
    const W = await import('/common/world/index.js');
    for (let z = -300; z > -12000; z -= 40) { const x = W.roadX(0, z), s = W.settlementNear(x, z);
      if (s && W.settlementWeight(x, z, s) > 0.8) { P.x = x; P.z = z; P.px = x; P.pz = z; return { ok: true, mode: 'monde commun', x: Math.round(x), z: Math.round(z) }; } }
    return { ok: false, mode: 'monde commun' }; }
  const sp = Math.hypot(P.vx || 0, P.vz || 0);                    // v17 : « ?city » place la voiture 560 m avant la ville ; on avance de 650 m dans le sens de la marche
  if (sp < 0.5) return { ok: false, mode: 'v17', vitesse: sp };
  const dx = P.vx / sp, dz = P.vz / sp; P.x += dx * 650; P.z += dz * 650; P.px = P.x; P.pz = P.z;
  return { ok: true, mode: 'v17 (+650 m)', x: Math.round(P.x), z: Math.round(P.z) }; }"""


def run_ground(args):
    from playwright.sync_api import sync_playwright
    games = args.game.split(',') if args.game else ['libre', 'goofy', 'arcade']
    out = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'phase_s': args.phase, 'games': {}}
    os.makedirs(os.path.join(RES, 'ground'), exist_ok=True)
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    with sync_playwright() as p:
        b = new_browser(p)
        for game in games:
            bg = 'goofy' if game.startswith('goofy') else game
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
            if bg in ('goofy', 'libre'):
                ctx.add_init_script(SEED_JS % (bg, bg, json.dumps(json.dumps(GOOFY_SEED if bg == 'goofy' else LIBRE_SEED))))
            page = ctx.new_page(); page.set_default_timeout(120000); page.on('dialog', lambda d: d.accept())
            col = Collector(page, [base], block_external=True)
            page.goto(base + ('games/goofy/?city' if game == 'goofy-ville' else PAGES[game]), wait_until='load'); page.wait_for_timeout(6000)
            page.evaluate(START_JS); page.wait_for_timeout(8000)
            res = {'init': None, 'echantillons': {}, 'evenements': {}, 'captures': []}
            try:
                res['init'] = page.evaluate(GROUND_INIT, list(GROUND_MODS[game]))
            except Exception as e:
                res['init'] = 'ECHEC : %s' % str(e).splitlines()[0][:150]
            if game == 'goofy-ville' and isinstance(res['init'], dict):
                try:
                    page.keyboard.down('z'); page.wait_for_timeout(5000)           # (v17 : il faut une vitesse pour connaître le sens de la marche)
                    res['teleport'] = page.evaluate(TELEPORT_JS)
                except Exception as e:
                    res['teleport'] = {'ok': False, 'erreur': str(e).splitlines()[0][:120]}
                page.wait_for_timeout(1500); page.keyboard.up('z'); page.wait_for_timeout(16000)
            plan = [('lent', None), ('normal', ['z']), ('turbo', ['z', 'Shift'])]
            if game == 'goofy-ville': plan = [('turbo A', ['z', 'Shift']), ('turbo B', ['z', 'Shift'])]
            samples = {}                                    # signe -> liste d'échantillons anormaux / total
            tot = {}; bad = {}; absb = {}; trail = {}; vtot = {}; vbad = {}
            if isinstance(res['init'], dict):
                for name, keys in plan:
                    end = time.time() + args.phase; turn = 0
                    while time.time() < end and not col.crashed:
                        if keys:
                            for k in keys: page.keyboard.down(k)
                        else:
                            page.keyboard.down('z'); page.wait_for_timeout(400); page.keyboard.up('z')
                        page.wait_for_timeout(1000)
                        turn += 1
                        if turn % 5 == 0:
                            k = 'q' if (turn // 5) % 2 else 'd'; page.keyboard.down(k); page.wait_for_timeout(500); page.keyboard.up(k)
                        if keys:
                            for k in reversed(keys): page.keyboard.up(k)
                        try:
                            r = page.evaluate(GROUND_SAMPLE)
                        except Exception:
                            r = None
                        if not r: continue
                        if 'erreur' in r:
                            res['erreur_releve'] = r['erreur']; continue
                        for sg, pts in r.items():
                            for pt in pts:
                                tol = 1.0 + 0.02 * pt['d']
                                tot[sg] = tot.get(sg, 0) + 1
                                if pt.get('town'): vtot[sg] = vtot.get(sg, 0) + 1
                                if pt['best'] is not None: absb.setdefault(sg, []).append(abs(pt['best']))
                                if pt['d'] == 0 and pt.get('lat', 0) == 0: trail.setdefault(sg, []).append((pt['x'], pt['z']))
                                kind = 'trou' if pt['best'] is None else ('sol_incoherent' if abs(pt['best']) > tol else None)
                                if kind:
                                    bad[sg] = bad.get(sg, 0) + 1
                                    if pt.get('town'): vbad[sg] = vbad.get(sg, 0) + 1
                                    ev = dict(pt, kind=kind, phase=name, t=round(time.time() - end + args.phase))
                                    res['evenements'].setdefault(sg, []).append(ev)
                                    if len(res['captures']) < 5 and sg in ('0', '1'):
                                        fp = os.path.join(RES, 'ground', '%s-%d.jpg' % (game, len(res['captures']) + 1))
                                        try: page.screenshot(path=fp, type='jpeg', quality=55, timeout=60000); res['captures'].append({'fichier': os.path.relpath(fp, ROOT), 'x': pt['x'], 'z': pt['z'], 'kind': kind})
                                        except Exception: pass
            try:
                fp = os.path.join(RES, 'ground', '%s-fin.jpg' % game); page.screenshot(path=fp, type='jpeg', quality=55, timeout=120000); res['capture_fin'] = os.path.relpath(fp, ROOT)
            except Exception: pass
            res['total'] = tot; res['anormaux'] = bad
            res['en_ville'] = {'points': vtot, 'anormaux': vbad}
            res['parcours'] = {}
            for sg, tr in trail.items():
                dist = sum(((x2 - x1) ** 2 + (z2 - z1) ** 2) ** 0.5 for (x1, z1), (x2, z2) in zip(tr, tr[1:]))
                res['parcours'][sg] = {'distance_m': round(dist), 'zones_20m': len({(round(x / 20), round(z / 20)) for x, z in tr}), 'etendue_x_m': round(max(x for x, _ in tr) - min(x for x, _ in tr)), 'etendue_z_m': round(max(z for _, z in tr) - min(z for _, z in tr))}
            res['ecarts'] = {sg: {'n': len(v), 'mediane': round(sorted(v)[len(v) // 2], 2), 'p95': round(sorted(v)[int(len(v) * .95)], 2), 'max': round(max(v), 2)} for sg, v in absb.items() if v}
            # Goofy : on garde le signe de décalage d'origine qui donne le moins d'écarts (l'autre est faux)
            res['signe_retenu'] = min(tot, key=lambda k: (bad.get(k, 0) / tot[k]) if tot[k] else 9) if tot else None
            res['erreurs'] = len(col.errors); res['plantage'] = col.crashed
            out['games'][game] = res
            print(game, 'init', res['init'], 'total', tot, 'anormaux', bad, 'signe', res['signe_retenu'], flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    json.dump(out, open(os.path.join(RES, 'ground.json'), 'w'), ensure_ascii=False, indent=1)


def ground_section(L):
    d = load('ground.json')
    if not d: return
    L += ['', '## 3d. Trous dans le sol', '',
          'Pendant la conduite (trois vitesses, %d s chacune), chaque seconde on prend 11 points : devant la voiture (0, 7, 15, 30 et 60 m) et sur les bas-côtés (±8 à ±10 m), et on compare la **hauteur logique** du terrain (`heightAt` du jeu : ce que touchent les roues) au **maillage réellement présent** dans la scène (rayon vertical). **Trou** = aucun maillage sous le point ; **sol incohérent** = le maillage le plus proche est à plus de 1 m + 2 cm par mètre de la hauteur logique (la voiture s\'enfoncerait ou volerait). Les points sous l\'eau sont ignorés. Le test lit la scène de l\'extérieur : une anomalie ici est un **indice à confirmer** sur la capture, pas une preuve.' % d['phase_s'], '',
          '| Jeu | Points testés (dont en ville) | Trous | Sol incohérent | Écart maillage − logique : médiane / p95 / max (m) | Parcours (distance, zones de 20 m, étendue x × z) | Calibrage | Erreurs |', '|---|---|---|---|---|---|---|---|']
    for g, r in d['games'].items():
        sg = r.get('signe_retenu'); tot = (r.get('total') or {}).get(sg, 0)
        evs = (r.get('evenements') or {}).get(sg, []) if sg is not None else []
        ec = (r.get('ecarts') or {}).get(sg) or {}
        pc = (r.get('parcours') or {}).get(sg) or {}
        vt = ((r.get('en_ville') or {}).get('points') or {}).get(sg)
        L.append('| %s | %s | %d | %d | %s | %s | %s | %d |' % (g, ('%d (%s)' % (tot, vt if vt is not None else '—')),  sum(1 for e in evs if e['kind'] == 'trou'), sum(1 for e in evs if e['kind'] == 'sol_incoherent'), ('%s / %s / %s' % (ec.get('mediane'), ec.get('p95'), ec.get('max'))) if ec else '—', ('%s m, %s zones, %s × %s m' % (pc.get('distance_m'), pc.get('zones_20m'), pc.get('etendue_x_m'), pc.get('etendue_z_m'))) if pc else 'non mesuré',
                  ('init ' + str(r['init']) + (' ; décalage d\'origine de signe %s retenu (écarts : %s)' % (sg, r.get('anormaux')) if sg not in ('0', None) else '')), r.get('erreurs', 0)))
    for g, r in d['games'].items():
        sg = r.get('signe_retenu'); evs = (r.get('evenements') or {}).get(sg, []) if sg is not None else []
        if not evs: continue
        cl = {}
        for e in evs: cl.setdefault((round(e['x'] / 20), round(e['z'] / 20)), []).append(e)
        L += ['', '**%s** : %d zones de 20 m avec au moins une anomalie (les 10 plus fréquentes) :' % (g, len(cl)), '', '| Zone (x, z en m) | Occurrences | Hauteur logique | Écart maillage − logique | Type | Vitesse |', '|---|---|---|---|---|---|']
        for k, v in sorted(cl.items(), key=lambda kv: -len(kv[1]))[:10]:
            e = v[0]; L.append('| (%d, %d) | %d | %s | %s | %s | %s |' % (e['x'], e['z'], len(v), e['h'], e['best'] if e['best'] is not None else 'aucun maillage', e['kind'], ', '.join(sorted({x['phase'] for x in v}))))
        if r.get('captures'): L += ['', 'Captures : ' + ', '.join('`%s`' % c['fichier'] for c in r['captures'])]
    L.append('')


# ---------------------------------------------------------------- mode « nitro » : la barre de nitro de Goofy descend-elle quand on le tient ?
NITRO_JS = """() => { for (const b of document.querySelectorAll('.g-bar')) { const t = b.querySelector('.h-tt'); if (t && /nitro/i.test(t.textContent)) {
  const i = b.querySelector('.rw-bar i'); if (!i) return null; const v = parseFloat(getComputedStyle(i).getPropertyValue('--v'));
  const S = window.__rwTest, c = S && S.camera ? S.camera.position : null; return { hidden: b.hidden, v: v, x: c ? c.x : null, z: c ? c.z : null }; } } return null; }"""


def run_nitro(args):
    from playwright.sync_api import sync_playwright
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    res = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'phases': {}}
    with sync_playwright() as p:
        b = new_browser(p); ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
        page = ctx.new_page(); page.set_default_timeout(120000); col = Collector(page, [base], block_external=True)
        page.goto(base + 'games/goofy/', wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(10000)
        res['depart'] = page.evaluate(NITRO_JS)
        for name, keys, dur in (('nitro tenu (Z + Maj)', ['z', 'Shift'], args.phase), ('rien (relâché)', [], args.phase), ('Z seul', ['z'], args.phase)):
            ser = []; t0 = time.time()
            for k in keys: page.keyboard.down(k)
            while time.time() - t0 < dur:
                page.wait_for_timeout(700)
                try: ser.append(dict(page.evaluate(NITRO_JS) or {}, t=round(time.time() - t0, 1)))
                except Exception: pass
            for k in reversed(keys): page.keyboard.up(k)
            vs = [x['v'] for x in ser if x.get('v') is not None]
            dist = None
            if ser and ser[0].get('x') is not None and ser[-1].get('x') is not None:
                dist = round(((ser[-1]['x'] - ser[0]['x']) ** 2 + (ser[-1]['z'] - ser[0]['z']) ** 2) ** 0.5, 1)
            res['phases'][name] = {'duree_s': dur, 'releves': len(vs), 'debut': vs[0] if vs else None, 'fin': vs[-1] if vs else None, 'min': min(vs) if vs else None, 'max': max(vs) if vs else None, 'deplacement_m': dist, 'serie': [round(v, 3) for v in vs][::2]}
        shot(page, os.path.join(SHOTS, 'goofy-nitro.png'))
        res['erreurs'] = len(col.errors); res['plantage'] = col.crashed
        ph = res['phases']['nitro tenu (Z + Maj)']
        res['verdict'] = ('descend' if (ph['debut'] is not None and ph['fin'] is not None and ph['fin'] < ph['debut'] - 0.05) else
                          ('NE DESCEND PAS' if ph['debut'] is not None else 'barre introuvable'))
        b.close()
    stop_server(httpd)
    json.dump(res, open(os.path.join(RES, 'nitro.json'), 'w'), ensure_ascii=False, indent=1)
    print('nitro :', res['verdict'], {k: (v['debut'], v['fin'], v['deplacement_m']) for k, v in res['phases'].items()})


def nitro_section(L):
    d = load('nitro.json')
    if not d: return
    L += ['', '## 3e. Goofy : le nitro descend-il ?', '',
          'Profil neuf, partie lancée ; on lit la barre « NITRO » du HUD (variable CSS `--v`, de 0 à 1) pendant 3 phases de %d s : **Z + Maj** (nitro tenu), **rien**, **Z seul**. Le déplacement de la caméra confirme que la voiture roule.' % list(d['phases'].values())[0]['duree_s'], '',
          '| Phase | Début | Fin | Min | Max | Déplacement (m) |', '|---|---|---|---|---|---|']
    for k, v in d['phases'].items(): L.append('| %s | %s | %s | %s | %s | %s |' % (k, v['debut'], v['fin'], v['min'], v['max'], v['deplacement_m']))
    L += ['', 'Verdict : **%s**. Départ : %s.' % (d['verdict'], d.get('depart')), '']


# ---------------------------------------------------------------- mode « flights » : décollages, atterrissages, crêtes franchies à vitesse
FLIGHT_MODS = {'libre': ('/common/world/terrain.js', None), 'goofy': (['/games/goofy/world/world.js', '/games/goofy/world/world-1.js'], '/games/goofy/player/player-1.js'), 'arcade': (None, None)}
FLIGHT_INIT = r"""async ([hp, op]) => { const F = window.__rwF = { rec: [], h: null, of: null, car: null, carT: 0, sT: 0, spd: 0, stop: false, err: null };
  const imp = async (c) => { for (const q of [].concat(c)) { try { return await import(q); } catch (e) {} } return null; };
  if (hp) { const m = await imp(hp); F.h = m.surfaceAt || m.heightAt; } if (op) { const m = await imp(op); F.of = m.origin || null; }
  const S = window.__rwTest, pos = new THREE.Vector3();
  const loop = () => { if (F.stop) return;
    try { const sc = S.scene, cam = S.camera;
      if (sc && cam) {
        if (!F.car || !F.car.parent || performance.now() - F.carT > 1500) { let best = null, bd = 1e18; sc.traverse((o) => { if (o.name && /^vehicle:/.test(o.name)) { o.getWorldPosition(pos); const d = pos.distanceToSquared(cam.position); if (d < bd) { bd = d; best = o; } } }); F.car = best; F.carT = performance.now(); }
        if (F.car) { F.car.getWorldPosition(pos); const o = F.of ? F.of() : [0, 0], x = pos.x + o[0], z = pos.z + o[1], h = F.h ? F.h(x, z) : 0;
          if (performance.now() - F.sT > 250) { F.sT = performance.now();
            if (!F.sp || !F.sp.isConnected) F.sp = document.querySelector('.h-speed');
            if (F.sp) { const d = (F.sp.textContent || '').replace(/\D/g, ''); if (d) F.spd = +d; } }
          F.rec.push([Math.round(performance.now()), +x.toFixed(2), +pos.y.toFixed(2), +z.toFixed(2), +h.toFixed(2), F.spd]); } }
    } catch (e) { F.err = String(e).slice(0, 120); }
    requestAnimationFrame(loop); };
  requestAnimationFrame(loop); return true; }"""


def analyse_flights(rec, lift=0.35, crest_kmh=100):
    """rec : [t_ms, x, y, z, h_sol, vitesse_kmh] par image. Renvoie décollages, distance, essais de crête."""
    if len(rec) < 20: return None
    pts = []; dist = 0.0; prev = None
    for t, x, y, z, h, v in rec:
        if prev is not None:
            d = ((x - prev[0]) ** 2 + (z - prev[1]) ** 2) ** 0.5
            if d > 60: pts = []; prev = (x, z); continue                    # téléportation : on repart de zéro
            dist += d
        prev = (x, z); pts.append((t, x, y, z, h, v, dist))
    clear = sorted(y - h for _, _, y, _, h, _, _ in pts); c0 = clear[len(clear) // 2]
    air = [(y - h) > c0 + lift for _, _, y, _, h, _, _ in pts]
    flights = []; i = 0
    while i < len(pts):
        if air[i]:
            j = i
            while j + 1 < len(pts) and air[j + 1]: j += 1
            if j - i + 1 >= 2:
                seg = pts[i:j + 1]
                flights.append({'t_s': round((seg[0][0] - pts[0][0]) / 1000, 1), 'duree_s': round((seg[-1][0] - seg[0][0]) / 1000, 2), 'hauteur_m': round(max(y - h for _, _, y, _, h, _, _ in seg) - c0, 2),
                                'vitesse_decollage_kmh': seg[0][5], 'distance_m': round(seg[0][6])})
            i = j + 1
        else: i += 1
    # crêtes : le profil du sol passe d'une montée (> 8 %) à une descente (> 8 %) sur une fenêtre de 10 m
    trials = []; last_s = -99
    for k in range(2, len(pts) - 2):
        s0 = pts[k][6]
        if s0 - last_s < 30: continue
        a = next((m for m in range(k, -1, -1) if s0 - pts[m][6] >= 10), None); b = next((m for m in range(k, len(pts)) if pts[m][6] - s0 >= 10), None)
        if a is None or b is None: continue
        up = (pts[k][4] - pts[a][4]) / max(1e-6, s0 - pts[a][6]); down = (pts[b][4] - pts[k][4]) / max(1e-6, pts[b][6] - s0)
        v = pts[k][5]
        if up > 0.08 and down < -0.08 and v >= crest_kmh:
            last_s = s0; tk = pts[k][0]
            took = any(air[m] for m in range(k, len(pts)) if pts[m][0] - tk <= 2000)
            trials.append({'distance_m': round(s0), 'x': pts[k][1], 'z': pts[k][3], 'vitesse_kmh': v, 'pente_montee': round(up, 2), 'pente_descente': round(down, 2), 'decolle': took})
    return {'images': len(pts), 'distance_m': round(dist), 'repos_m': round(c0, 2), 'decollages': len(flights), 'par_km': round(len(flights) / (dist / 1000), 1) if dist >= 50 else None,
            'vols': flights[:30], 'essais_crete': trials, 'essais': len(trials), 'echecs': sum(1 for t in trials if not t['decolle'])}


def run_flights(args):
    from playwright.sync_api import sync_playwright
    games = args.game.split(',') if args.game else ['libre', 'goofy']
    out = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'minutes': args.minutes, 'games': {}}
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    with sync_playwright() as p:
        b = new_browser(p)
        for game in games:
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
            if game in ('goofy', 'libre'):
                ctx.add_init_script(SEED_JS % (game, game, json.dumps(json.dumps(GOOFY_SEED if game == 'goofy' else LIBRE_SEED))))
            page = ctx.new_page(); page.set_default_timeout(120000); page.on('dialog', lambda d: d.accept())
            col = Collector(page, [base], block_external=True)
            page.goto(base + PAGES[game], wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(8000)
            res = {}
            try: res['init'] = page.evaluate(FLIGHT_INIT, list(FLIGHT_MODS[game]))
            except Exception as e: res['init'] = 'ECHEC : %s' % str(e).splitlines()[0][:150]
            boost = 'Shift'
            end = time.time() + args.minutes * 60; n = 0
            while time.time() < end and not col.crashed and res.get('init') is True:
                for k in ('z', boost): page.keyboard.down(k)
                page.wait_for_timeout(5500)
                for k in (boost, 'z'): page.keyboard.up(k)
                k = 'q' if n % 2 else 'd'; page.keyboard.down('z'); page.keyboard.down(k); page.wait_for_timeout(450 + 250 * (n % 3)); page.keyboard.up(k); page.keyboard.up('z'); n += 1
            try:
                rec = page.evaluate('window.__rwF.rec'); res['erreur_page'] = page.evaluate('window.__rwF.err')
                res['analyse'] = analyse_flights(rec)
            except Exception as e: res['analyse'] = None; res['erreur'] = str(e).splitlines()[0][:150]
            res['erreurs'] = len(col.errors); res['plantage'] = col.crashed
            out['games'][game] = res
            a = res.get('analyse') or {}
            print(game, 'distance', a.get('distance_m'), 'm ; décollages', a.get('decollages'), '; par km', a.get('par_km'), '; essais de crête', a.get('essais'), 'échecs', a.get('echecs'), flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    json.dump(out, open(os.path.join(RES, 'flights.json'), 'w'), ensure_ascii=False, indent=1)


def flights_section(L):
    d = load('flights.json')
    if not d: return
    L += ['', '## 3f. Sauts et vols (essais sur collines)', '',
          'Pendant la conduite à fond (Z + turbo, virages alternés, %s min par jeu), on enregistre à chaque image la hauteur de la voiture (objet `vehicle:*` le plus proche de la caméra) au-dessus du **sol réel du jeu** (`heightAt` ou `surfaceAt`). **Décollage** = voiture à plus de 0,35 m au-dessus de sa hauteur de repos pendant 2 images au moins. **Essai de saut** = une **crête** franchie à 100 km/h ou plus (le sol passe d\'une montée de plus de 8 %% à une descente de plus de 8 %% sur 10 m) ; il **réussit** si la voiture décolle dans les 2 s, il **échoue** sinon. Vitesse lue sur le HUD. En rendu logiciel le jeu avance au ralenti : la distance parcourue est faible, d\'où le nombre d\'essais limité.' % d['minutes'], '',
          '| Jeu | Distance (m) | Décollages | Par km | Essais de crête (≥ 100 km/h) | Échecs | Hauteur max d\'un vol (m) |', '|---|---|---|---|---|---|---|']
    for g, r in d['games'].items():
        a = r.get('analyse') or {}
        if not a: L.append('| %s | mesure impossible : %s | | | | | |' % (g, r.get('init') if r.get('init') is not True else r.get('erreur', '?'))); continue
        L.append('| %s | %s | %s | %s | %s | %s | %s |' % (g, a['distance_m'], a['decollages'], a['par_km'] if a['par_km'] is not None else '—', a['essais'], a['echecs'], max([v['hauteur_m'] for v in a['vols']] or [0])))
    for g, r in d['games'].items():
        a = r.get('analyse') or {}
        if a.get('essais_crete'):
            L += ['', '**%s** : essais de crête (les 12 premiers) :' % g, '', '| Distance (m) | Position (x, z) | Vitesse (km/h) | Pente montée / descente | A décollé |', '|---|---|---|---|---|']
            for t in a['essais_crete'][:12]: L.append('| %d | (%d, %d) | %s | %s / %s | %s |' % (t['distance_m'], t['x'], t['z'], t['vitesse_kmh'], t['pente_montee'], t['pente_descente'], 'oui' if t['decolle'] else '**non**'))
    L.append('')


# ---------------------------------------------------------------- packs d'assets réellement utilisés
def packs_section(L):
    import re
    roots = [('assets/bibliotheque', 'bibliothèque'), ('assets/models', 'models')]
    packs = {}                                   # (racine, pack) -> {modèles}
    for root, label in roots:
        base = os.path.join(ROOT, root)
        if not os.path.isdir(base): continue
        for dp, _, fn in os.walk(base):
            for f in fn:
                if f.lower().endswith(('.glb', '.gltf')):
                    rel = os.path.relpath(os.path.join(dp, f), ROOT).replace(os.sep, '/')
                    parts = rel.split('/')
                    if len(parts) >= 4: packs.setdefault((root, parts[2]), set()).add(rel)
    # références dans le code : chemin complet d'un modèle, ou chemin de dossier (chargement par préfixe)
    scan = [('Libre', 'games/libre'), ('Goofy', 'games/goofy'), ('Arcade', 'games/arcade'), ('socle', 'common')]
    refs = {}                                    # (root, pack) -> {jeu -> nb de chemins}
    pat = re.compile(r"assets/(?:bibliotheque|models)/[A-Za-z0-9_\-]+(?:/[A-Za-z0-9_.\-]+)*")
    for jeu, d in scan:
        for dp, _, fn in os.walk(os.path.join(ROOT, d)):
            for f in fn:
                if not f.endswith(('.js', '.json', '.html', '.txt', '.py')): continue
                try: txt = open(os.path.join(dp, f), encoding='utf-8').read()
                except Exception: continue
                for m in set(pat.findall(txt)):
                    parts = m.split('/')
                    if len(parts) >= 3:
                        key = ('assets/' + parts[1], parts[2]); refs.setdefault(key, {}).setdefault(jeu, set()).add(m)
    util = set()
    up = os.path.join(ROOT, 'assets', 'bibliotheque', 'utilises.txt')
    if os.path.exists(up):
        for line in open(up, encoding='utf-8').read().splitlines():
            line = line.strip()
            if line and not line.startswith('#'): util.add(line)
    loaded = {}                                  # (root, pack) -> {page -> nb de fichiers .glb chargés}
    for name in PAGES:
        r = load('pages-%s.json' % name)
        for u in (r or {}).get('loaded', []):
            if u.lower().endswith('.glb') and u.startswith('assets/'):
                parts = u.split('/')
                if len(parts) >= 4: loaded.setdefault(('assets/' + parts[1], parts[2]), {}).setdefault(name, set()).add(u)
    L += ['', '## 3g. Packs d\'assets : lesquels servent vraiment ?', '',
          'Deux sources : (1) les **références écrites dans le code** (chemin de modèle ou de dossier dans `games/<jeu>/` ou `common/`) ; (2) les fichiers `.glb` **réellement chargés** pendant mes tests de pages (36 s de jeu par page : un modèle chargé plus tard n\'y figure pas). `assets/bibliotheque/utilises.txt` liste %d chemin(s) déclaré(s).' % len(util), '',
          '| Pack | Modèles | Références dans le code (Libre / Goofy / Arcade / socle) | Chargés pendant les tests (Libre / Goofy / Arcade / garage) | Verdict |', '|---|---|---|---|---|']
    for key in sorted(packs):
        root, pk = key; n = len(packs[key]); rf = refs.get(key, {}); ld = loaded.get(key, {})
        rc = ' / '.join(str(len(rf.get(j, ()))) for j in ('Libre', 'Goofy', 'Arcade', 'socle'))
        lc = ' / '.join(str(len(ld.get(pg, ()))) for pg in ('libre', 'goofy', 'arcade', 'demo'))
        in_util = sum(1 for u in util if u.startswith('%s/%s/' % (root, pk)))
        used = any(rf.get(j) for j in rf) or any(ld.values()) or in_util
        L.append('| `%s/%s` | %d | %s | %s | %s |' % (root.replace('assets/', ''), pk, n, rc, lc, 'utilisé' if used else '**inutilisé**'))
    L.append('')


# ---------------------------------------------------------------- mode « goofycheck » : étoiles du HUD, billets à l'écran, fusion des monstres
STARS_JS = r"""async () => { const { GS } = await import('/games/goofy/engine/shared.js'); const P = await import('/games/goofy/police/police.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const out = [];
  for (const heat of [0, 18, 49, 50, 99, 100, 169, 170, 400, 5000]) { Object.defineProperty(GS, 'heat', { configurable: true, enumerable: true, get() { return heat; }, set() {} }); await sleep(1100);   // valeur verrouillée : le jeu ne peut plus la changer pendant la mesure
    const hud = [...document.querySelectorAll('.rw-stars')].map((el) => { const stars = [...el.querySelectorAll('.rw-star')], on = stars.filter((x) => x.classList.contains('is-on')), polys = stars.map((x) => x.querySelector('svg polygon'));
      const csOn = on[0] && on[0].querySelector('polygon') ? getComputedStyle(on[0].querySelector('polygon')) : null, off = stars.find((x) => !x.classList.contains('is-on')), csOff = off && off.querySelector('polygon') ? getComputedStyle(off.querySelector('polygon')) : null;
      return { total: stars.length, on: on.length, points: polys[0] ? polys[0].getAttribute('points').trim().split(/\s+/).length : 0, tout_svg: polys.every(Boolean), fill_on: csOn && csOn.fill, stroke_on: csOn && csOn.stroke, fill_off: csOff && csOff.fill, stroke_off: csOff && csOff.stroke, visible: el.offsetParent !== null, label: el.getAttribute('aria-label') }; });
    out.push({ heat, etoiles_du_jeu: P.heatStars(), hud }); }
  Object.defineProperty(GS, 'heat', { configurable: true, enumerable: true, writable: true, value: 0 }); return out; }"""
BILLS_JS = r"""async () => { const { GS } = await import('/games/goofy/engine/shared.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let max = 0, calls = 0; const t0 = performance.now();
  while (performance.now() - t0 < 6000) { GS.addMoney(1000); calls++; await sleep(80); max = Math.max(max, document.querySelectorAll('.rw-bill').length); }
  await sleep(8000); return { gains_declenches: calls, billets_max_a_l_ecran: max, restants_apres_8s: document.querySelectorAll('.rw-bill').length }; }"""
MONSTERS_JS = r"""async (dur) => { const B = await import('/games/goofy/bosses/bosses.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const fns = [B.spawnBoss, B.spawnGabriel, B.spawnSpider].filter(Boolean);
  for (let i = 0; i < 16; i++) { try { fns[i % fns.length](); } catch (e) {} await sleep(250); }
  await sleep(3000);   // les monstres viennent d'apparaître au même endroit : on laisse le jeu les écarter
  const t0 = performance.now(); let minRatio = 9, minPair = null, maxN = 0, n = 0, below = 0; const ents = B.ents;
  while (performance.now() - t0 < dur) { await sleep(200); const list = ents.filter((e) => e.r); maxN = Math.max(maxN, list.filter((e) => e.kind !== 'wildani').length);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const A = list[i], C = list[j], d = Math.hypot(A.x - C.x, A.z - C.z), ratio = d / (A.r + C.r); n++; if (ratio < 0.8) below++;
      if (ratio < minRatio) { minRatio = ratio; minPair = [A.kind, C.kind, +d.toFixed(2), +(A.r + C.r).toFixed(2)]; } } }
  return { monstres_max: maxN, paires_mesurees: n, paires_sous_0_8: below, ratio_min: n ? +minRatio.toFixed(2) : null, paire_min: minPair, genres: [...new Set(ents.map((e) => e.kind))] }; }"""


def run_goofycheck(args):
    from playwright.sync_api import sync_playwright
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    res = {'date': datetime.datetime.now().isoformat(timespec='seconds')}
    with sync_playwright() as p:
        b = new_browser(p); ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
        page = ctx.new_page(); page.set_default_timeout(180000); col = Collector(page, [base], block_external=True)
        page.goto(base + 'games/goofy/', wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(10000)
        for k, js, arg in (('etoiles', STARS_JS, None), ('billets', BILLS_JS, None), ('monstres', MONSTERS_JS, args.phase * 1000)):
            try: res[k] = page.evaluate(js, arg) if arg is not None else page.evaluate(js)
            except Exception as e: res[k] = {'erreur': str(e).splitlines()[0][:200]}
            print(k, str(res[k])[:300], flush=True)
        shot(page, os.path.join(SHOTS, 'goofy-monstres.png'))
        res['erreurs'] = [e['msg'][:160] for e in col.dump()][:4]; res['plantage'] = col.crashed
        b.close()
    stop_server(httpd)
    json.dump(res, open(os.path.join(RES, 'goofycheck.json'), 'w'), ensure_ascii=False, indent=1)


def goofycheck_section(L):
    d = load('goofycheck.json')
    if not d: return
    L += ['', '## 3i. Goofy : étoiles de police, billets, fusion des monstres', '',
          'Contrôles faits depuis l\'extérieur sur la partie en cours (modules déjà chargés par le jeu, aucun fichier modifié).', '']
    et = d.get('etoiles')
    if isinstance(et, list):
        L += ['**Étoiles du HUD** (on fixe `GS.heat` et on lit les éléments `.rw-star` du HUD ; une « vraie étoile » = polygone SVG à 10 points, jaune si acquise, contour vide sinon) :', '',
              '| Niveau de recherche (`GS.heat`) | Étoiles données par le jeu | Emplacements dans le HUD | Allumées | Forme (points) | Allumée : remplissage | Éteinte : remplissage / contour |', '|---|---|---|---|---|---|---|']
        for e in et:
            h = (e.get('hud') or [{}])[0]
            L.append('| %s | %s | %s | %s | %s | %s | %s / %s |' % (e['heat'], e['etoiles_du_jeu'], h.get('total', '—'), h.get('on', '—'), ('%s%s' % (h.get('points', '—'), '' if h.get('tout_svg') else ' **(pas SVG)**')), h.get('fill_on', '—'), h.get('fill_off', '—'), h.get('stroke_off', '—')))
        mx = max(e['etoiles_du_jeu'] for e in et); tot = (et[0].get('hud') or [{}])[0].get('total')
        L += ['', 'Le jeu ne donne jamais plus de **%s étoile(s)** (seuils de `STAR_AT` dans `games/goofy/police/police.js`) pour %s emplacement(s) affiché(s) dans le HUD.' % (mx, tot), '']
    else: L += ['Étoiles : %s' % et, '']
    bl = d.get('billets')
    if isinstance(bl, dict) and 'billets_max_a_l_ecran' in bl:
        L += ['**Billets à l\'écran** : %d gains de 1 000 $ déclenchés en 6 s ; **%d billet(s) au maximum** en même temps ; %d restant(s) 4 s après la fin (nettoyage du DOM).' % (bl['gains_declenches'], bl['billets_max_a_l_ecran'], bl['restants_apres_8s']), '']
    mo = d.get('monstres')
    if isinstance(mo, dict) and 'paires_mesurees' in mo:
        L += ['**Fusion des monstres** : jusqu\'à %s monstres présents en même temps (genres : %s) ; %s mesures de distance entre paires ; **%s en dessous de 0,8 × (r1 + r2)** (le jeu les écarte à 0,9 via `separateEnts`) ; rapport minimal %s, paire %s.' % (mo['monstres_max'], ', '.join(mo['genres']), f(mo['paires_mesurees']), mo['paires_sous_0_8'], mo['ratio_min'], mo['paire_min']), '']
    if d.get('erreurs'): L += ['Erreurs : ' + '; '.join('`%s`' % e for e in d['erreurs']), '']


# ---------------------------------------------------------------- mode « zfight » : surfaces quasi confondues (risque de z-fighting), mesuré dans la scène
ZF_JS = r"""() => { const S = window.__rwTest, cam = S.camera, sc = S.scene; if (!cam || !sc) return null;
  const rc = window.__rwZ || (window.__rwZ = new THREE.Raycaster()); rc.camera = cam;
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir); dir.y = 0; const flat = dir.lengthSq() > 1e-4; if (flat) dir.normalize();
  const near = cam.near, far = cam.far, logd = !!(S.renderer && S.renderer.capabilities && S.renderer.capabilities.logarithmicDepthBuffer), out = [];
  const spots = flat ? [8, 20, 40, 80, 150, 250, 400].flatMap((d) => [[d, 0], [d, 8], [d, -8]]) : [[0, 0], [0, 12], [0, -12], [12, 0], [-12, 0]];
  const mat = (o) => { const m = [].concat(o.material)[0] || {}; return { po: !!m.polygonOffset && !!m.polygonOffsetFactor, tr: !!m.transparent, ro: o.renderOrder || 0, nom: ((o.name || (o.parent && o.parent.name) || o.type || '') + (m.color ? ' #' + m.color.getHexString() : '') + (m.vertexColors ? ' vc' : '')).slice(0, 40), v: o.geometry && o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0 }; };
  let pts = 0;
  for (const [d, lat] of spots) {
    const x = cam.position.x + (flat ? dir.x * d - dir.z * lat : d), z = cam.position.z + (flat ? dir.z * d + dir.x * lat : lat); pts++;
    rc.set(new THREE.Vector3(x, cam.position.y + 400, z), new THREE.Vector3(0, -1, 0)); rc.far = 900;
    const seen = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    const cast = () => rc.intersectObjects(sc.children, true).filter((i) => i.object.isMesh && seen(i.object) && !/^vehicle:/.test(i.object.name || ''));
    let hits, again; try { hits = cast(); rc.ray.origin.x += 0.037; rc.ray.origin.z += 0.023; again = cast(); } catch (e) { return { erreur: String(e).slice(0, 120) }; }
    for (let k = 0; k + 1 < hits.length; k++) { const a = hits[k], b = hits[k + 1], gap = a.point.y - b.point.y;
      if (gap > 0.30) continue; if (a.object === b.object && a.faceIndex === b.faceIndex) continue;
      let ok = false; for (let n = 0; n + 1 < again.length; n++) { const c = again[n], e = again[n + 1]; if (c.object === a.object && e.object === b.object && Math.abs((c.point.y - e.point.y) - gap) < 0.02) { ok = true; break; } }
      if (!ok) continue;   // vu une seule fois : arête partagée par deux triangles, pas deux surfaces
      const dist = Math.hypot(a.point.x - cam.position.x, a.point.y - cam.position.y, a.point.z - cam.position.z), res = logd ? 0.0005 * dist : dist * dist / (near * 16777216);
      out.push({ x: Math.round(a.point.x), z: Math.round(a.point.z), gap: Math.round(gap * 10000) / 10000, dist: Math.round(dist), res: Math.round(res * 10000) / 10000, A: mat(a.object), B: mat(b.object) }); } }
  return { near, far, logd, pts, paires: out }; }"""


def run_zfight(args):
    from playwright.sync_api import sync_playwright
    games = args.game.split(',') if args.game else ['libre', 'goofy']
    prev = os.path.join(RES, 'zfight.json')
    if os.path.exists(prev): os.replace(prev, os.path.join(RES, 'zfight-avant.json'))
    out = {'date': datetime.datetime.now().isoformat(timespec='seconds'), 'phase_s': args.phase, 'commit': os.popen('git -C "%s" rev-parse --short HEAD' % ROOT).read().strip(), 'games': {}}
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/' % port
    with sync_playwright() as p:
        b = new_browser(p)
        for game in games:
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT)
            if game in ('goofy', 'libre'):
                ctx.add_init_script(SEED_JS % (game, game, json.dumps(json.dumps(GOOFY_SEED if game == 'goofy' else LIBRE_SEED))))
            page = ctx.new_page(); page.set_default_timeout(120000); page.on('dialog', lambda d: d.accept()); col = Collector(page, [base], block_external=True)
            page.goto(base + PAGES[game], wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(8000)
            pairs, pts, info = [], 0, {}
            for name, keys in (('arrêt', []), ('lent', ['z']), ('normal', ['z', 'q']), ('turbo', ['z', 'Shift'])):
                end = time.time() + args.phase
                for k in keys: page.keyboard.down(k)
                while time.time() < end and not col.crashed:
                    page.wait_for_timeout(1000)
                    try: r = page.evaluate(ZF_JS)
                    except Exception: r = None
                    if r and 'paires' in r:
                        info = {k: r[k] for k in ('near', 'far', 'logd')}; pts += r['pts']
                        for q in r['paires']: q['phase'] = name; pairs.append(q)
                for k in reversed(keys): page.keyboard.up(k)
            groups = {}
            for q in pairs:
                prot = q['A']['po'] or q['B']['po'] or (q['A']['tr'] or q['B']['tr']) and q['A']['ro'] != q['B']['ro']
                risk = (not prot) and q['gap'] < max(q['res'] * 2, 0.003)
                key = (q['A']['nom'], q['A']['v'], q['B']['nom'], q['B']['v'])
                g = groups.setdefault(key, {'n': 0, 'risque': 0, 'gap_min': 9, 'dist_min': 9999, 'res': q['res'], 'protege': bool(prot), 'ex': (q['x'], q['z'])})
                g['n'] += 1; g['risque'] += 1 if risk else 0; g['gap_min'] = min(g['gap_min'], q['gap']); g['dist_min'] = min(g['dist_min'], q['dist'])
            lst = [{'A': '%s (%d sommets)' % (k[0], k[1]), 'B': '%s (%d sommets)' % (k[2], k[3]), **v} for k, v in groups.items()]
            lst.sort(key=lambda g: (-g['risque'], -g['n']))
            out['games'][game] = {'points': pts, 'paires': len(pairs), 'a_risque': sum(g['risque'] for g in lst), 'groupes': lst[:15], 'profondeur': info, 'erreurs': len(col.errors), 'plantage': col.crashed}
            print(game, 'points', pts, 'paires quasi confondues', len(pairs), 'à risque', out['games'][game]['a_risque'], info, flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    json.dump(out, open(os.path.join(RES, 'zfight.json'), 'w'), ensure_ascii=False, indent=1)


def zfight_section(L):
    d = load('zfight.json')
    if not d: return
    av = load('zfight-avant.json')
    L += ['', '## 3h. Z-fighting : surfaces quasi confondues', '',
          'Pendant la conduite (arrêt, lent, normal, turbo, %d s chacun), on lance chaque seconde 21 rayons verticaux devant la voiture (8 à 400 m, au centre et sur les bas-côtés) et on relève les **paires de surfaces à moins de 30 cm** l\'une de l\'autre. Une paire est **à risque** si aucune des deux matières n\'a de `polygonOffset` (ni de `renderOrder` distinct pour une matière transparente) et si l\'écart est inférieur au double de la **résolution du tampon de profondeur à cette distance** (24 bits : distance² / (plan proche × 2²⁴)). Une paire ne compte que si un second rayon, décalé de quelques centimètres, la retrouve (sinon c\'est une arête commune à deux triangles). C\'est un risque **calculé dans la scène**, à confirmer par une capture ; il se compare d\'une livraison à l\'autre (« avant / après »). Commit mesuré : `%s`.' % (d['phase_s'], d.get('commit', '?')), '',
          '| Jeu | Points | Paires < 30 cm | **À risque** | Plan proche / lointain, tampon log | Avant (même mesure, %s) |' % ((av or {}).get('commit', 'aucune mesure précédente')), '|---|---|---|---|---|---|']
    for g, r in d['games'].items():
        pr = r.get('profondeur') or {}; a = ((av or {}).get('games') or {}).get(g)
        L.append('| %s | %s | %s | **%s** | %s / %s, %s | %s |' % (g, f(r['points']), f(r['paires']), f(r['a_risque']), pr.get('near'), pr.get('far'), 'oui' if pr.get('logd') else 'non', ('%s paires, %s à risque' % (f(a['paires']), f(a['a_risque']))) if a else '—'))
    for g, r in d['games'].items():
        top = [x for x in r.get('groupes', []) if x['risque']][:8]
        if top:
            L += ['', '**%s** : les paires à risque les plus fréquentes :' % g, '', '| Surface A | Surface B | Occurrences (à risque) | Écart min (m) | Distance min (m) | Résolution (m) | Exemple (x, z) |', '|---|---|---|---|---|---|---|']
            for x in top: L.append('| %s | %s | %d (%d) | %s | %s | %s | (%d, %d) |' % (x['A'], x['B'], x['n'], x['risque'], x['gap_min'], x['dist_min'], x['res'], x['ex'][0], x['ex'][1]))
    L.append('')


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


def _regress(ts, ys):
    """Pente (unité/min) et R² d'une régression linéaire."""
    n = len(ts)
    if n < 4: return 0.0, 0.0
    mx, my = sum(ts) / n, sum(ys) / n
    sxx = sum((t - mx) ** 2 for t in ts)
    if sxx == 0: return 0.0, 0.0
    sxy = sum((t - mx) * (y - my) for t, y in zip(ts, ys))
    slope = sxy / sxx
    ss_tot = sum((y - my) ** 2 for y in ys)
    ss_res = sum((y - (my + slope * (t - mx))) ** 2 for t, y in zip(ts, ys))
    return slope * 60, (1 - ss_res / ss_tot) if ss_tot else 0.0


def _med(v):
    v = sorted(v); return v[len(v) // 2] if v else 0


# métrique → (libellé, unité, seuil absolu de croissance à partir duquel on parle de fuite)
SOAK_METRICS = [('heap_mb', 'Tas JavaScript', 'Mo', 5), ('rss_mb', 'Mémoire du navigateur (tous processus)', 'Mo', 100), ('rss_gpu_mb', 'dont processus GPU (SwiftShader)', 'Mo', 60),
                ('nodes', 'Nœuds DOM (détachés compris)', '', 300), ('listeners', 'Écouteurs d\'événements', '', 100),
                ('geometries', 'Géométries GPU', '', 40), ('textures', 'Textures GPU', '', 8), ('programs', 'Programmes de shader', '', 6),
                ('renderers', 'WebGLRenderer créés (même libérés)', '', 0), ('alive', 'WebGLRenderer vivants (contexte non perdu)', '', 2), ('scene_objects', 'Objets de la scène 3D', '', 300)]


def _series(rows, key):
    out = []
    for r in rows:
        if r.get('blocked'): continue
        if key in ('geometries', 'textures', 'programs', 'renderers', 'alive'): v = (r.get('gpu') or {}).get(key)
        elif key == 'scene_objects': v = (r.get('scene') or {}).get('objects')
        else: v = r.get(key)
        if v is not None: out.append((r['t'], v))
    return out


def _verdict(ser, minutes, absolute):
    """(valeur de référence, valeur finale, pente/min, R², verdict). Référence = médiane des minutes 5 à 9 (mise en route passée)."""
    if len(ser) < 8: return None, None, 0, 0, 'trop peu de relevés'
    warm = [y for t, y in ser if 300 <= t <= 540] or [y for t, y in ser[len(ser) // 4: len(ser) // 2]]
    base, end = _med(warm), _med([y for t, y in ser[-5:]])
    post = [(t, y) for t, y in ser if t >= 300] or ser
    slope, r2 = _regress([t for t, _ in post], [y for _, y in post])
    grow = end - base
    if absolute == 0:                       # renderers : toute création en plus est suspecte
        v = 'croissance' if grow > 0 and r2 >= 0.3 else ('stable' if grow <= 0 else 'à surveiller')
    elif grow > max(absolute, 0.25 * base) and slope > 0 and r2 >= 0.5: v = '**FUITE PROBABLE**'
    elif grow > max(absolute, 0.25 * base): v = 'à surveiller'
    else: v = 'stable'
    return base, end, slope, r2, v


def soak_section(L):
    L += ['', '## 3. Séances de 30 minutes (fuites mémoire, rendu, effacement)', '',
          'Une séance par jeu : 30 min de jeu piloté au clavier, un relevé toutes les 30 s (tas JavaScript **après ramasse-miettes**, nœuds DOM détachés compris, écouteurs, mémoire résidente du navigateur dont le processus GPU, ressources des `WebGLRenderer`, objets de la scène, appels de rendu, triangles). Verdict : on compare la médiane de la fin à celle des minutes 5 à 9 (mise en route passée) ; « fuite probable » = croissance supérieure à 25 % et à un seuil absolu, pente positive et droite bien ajustée (R² ≥ 0,5).', '',
          '> En rendu logiciel le jeu avance à quelques images par seconde : 30 minutes représentent donc bien moins d\'images (voir « Images dessinées ») que sur un M1 à 60 i/s. Une fuite **par image** serait sous-estimée ; une fuite **par événement** (ouverture d\'un écran, apparition d\'un monstre, nouveau morceau de monde) est bien mesurée.', '']
    games = [('libre', 'Libre'), ('goofy', 'Goofy'), ('arcade', 'Arcade')]
    data = {g: load('soak-%s.json' % g) for g, _ in games}
    if not any(data.values()):
        L.append('Non exécuté.'); return
    L += ['| Jeu | Durée réelle | Relevés / cycles | Images dessinées | Plantage | Erreurs | Chargement (prêt) | Appels p95 (médiane / max) | Triangles p95 (médiane / max) | Pire image |', '|---|---|---|---|---|---|---|---|---|---|']
    for g, name in games:
        r = data[g]
        if not r: L.append('| %s | non testé | | | | | | | | |' % name); continue
        rows = [x for x in r['rows'] if not x.get('blocked')]
        frames = sum(x.get('frames', 0) for x in rows)
        c95 = [x['calls_p95'] for x in rows if x.get('calls_p95')]; t95 = [x['tris_p95'] for x in rows if x.get('tris_p95')]
        L.append('| %s | %d min %02d s | %d / %s | %s | %s | %d | %.1f s | %s / %s | %s / %s | %s s |' % (
            name, r['duree_reelle_s'] // 60, r['duree_reelle_s'] % 60, len(r['rows']), r.get('cycles', '—'), f(frames), 'OUI' if r.get('crashed') else 'non', len(r['errors']),
            (r.get('timing') or {}).get('ready_ms', 0) / 1000, _med(c95), max(c95 or [0]), f(_med(t95)), f(max(t95 or [0])), '%.1f' % (max([x.get('ms_max', 0) for x in rows] or [0]) / 1000)))
    for g, name in games:
        r = data[g]
        if not r: continue
        rows = r['rows']; minutes = max(1, r['duree_reelle_s'] / 60)
        L += ['', '### %s' % name, '']
        if r.get('crash'): L.append('**Séance interrompue** : %s' % r['crash'])
        if r.get('crashed'): L.append('**L\'onglet a planté** pendant la séance.')
        L += ['| Mesure | Référence (min 5-9) | Fin | Pente (/min) | R² | Verdict |', '|---|---|---|---|---|---|']
        for key, label, unit, absolute in SOAK_METRICS:
            ser = _series(rows, key)
            if not ser: continue
            base, end, slope, r2, v = _verdict(ser, minutes, absolute)
            if key == 'geometries' and ('FUITE' in v or 'surveiller' in v):
                objs = [y for _, y in _series(rows, 'scene_objects')][-5:]
                od = load('orphans-%s.json' % g); ol = (od['series'][-1] if od and od.get('series') else None)
                nonshared = sum(x['count'] for x in (ol or {}).get('top', []) if '(shared)' not in x['forme']) if ol else None
                if ol and ol.get('suivies') and nonshared / ol['suivies'] > 0.15:
                    v = '**FUITE PROBABLE** (confirmée par le diagnostic « orphelins » : %d géométries non partagées sorties de la scène sur %d suivies)' % (nonshared, ol['suivies'])
                elif objs and end <= 1.1 * _med(objs):
                    v = 'plafonne (les géométries rattrapent les %d objets de la scène : three n\'envoie une géométrie au GPU qu\'à son premier affichage%s)' % (_med(objs), '' if ol else ' ; diagnostic « orphelins » non fait pour ce jeu')
            if base is None: L.append('| %s | — | — | — | — | %s |' % (label, v)); continue
            L.append('| %s | %s %s | %s %s | %+.2f | %.2f | %s |' % (label, f(base) if base >= 1000 else ('%g' % base), unit, f(end) if end >= 1000 else ('%g' % end), unit, slope, r2, v))
        sv0 = next((x.get('save') for x in rows if x.get('save')), None); sv1 = next((x.get('save') for x in reversed(rows) if x.get('save') and x.get('phase') != 'fin'), None)
        L += ['', 'Progression (sauvegarde) : début %s → fin de séance, avant l\'effacement %s ; sauvegarde de départ : %s.' % (json.dumps(sv0, ensure_ascii=False), json.dumps(sv1, ensure_ascii=False), r.get('sauvegarde_de_depart'))]
        names = {}
        for x in rows:
            for k, v in ((x.get('scene') or {}).get('names') or {}).items(): names[k] = max(names.get(k, 0), v)
        L.append('Objets nommés repérés dans la scène (maximum vu) : %s.' % (', '.join('%s ×%d' % kv for kv in sorted(names.items())) or 'aucun (objets non nommés : le train et les rampes ne sont pas identifiables par le nom)'))
        if r.get('ui'):
            L.append('Écrans exercés : ' + '; '.join('%s ×%s (boutons vus : %s ; cliqués : %s)' % (k, v.get('ouvertures'), ', '.join(v.get('boutons_vus', [])[:6]) or '—', v.get('boutons_cliques', '—')) if 'hub' not in k else '%s ×%s' % (k, v.get('ouvertures')) for k, v in r['ui'].items()) + '.')
        hub = ((load('soak-arcade-hub.json') or {}).get('extra') or {}).get('hub_par_ecran') if g == 'arcade' else None   # mesure ciblée récente (renderers vivants)
        if not hub: hub = (r.get('extra') or {}).get('hub_par_ecran')
        if hub:
            L += ['', 'Arcade : croissance du hub par écran (6 ouvertures/fermetures de chaque, mesure avant → après ; « créés » compte aussi les renderers déjà libérés, « vivants » ceux dont le contexte n\'est pas perdu) :', '', '| Écran | Nœuds DOM (détachés compris) | Nœuds attachés | Géométries | Textures | WebGLRenderer créés | WebGLRenderer vivants | Écouteurs |', '|---|---|---|---|---|---|---|---|']
            for lab, d in hub.items():
                if not d.get('ouvertures'): continue
                a, b = d['avant'], d['apres']
                cell = lambda k: '%s → %s' % (a.get(k, '?'), b.get(k, '?'))
                L.append('| %s (×%d) | %s | %s | %s | %s | %s | %s | %s |' % (lab, d['ouvertures'], cell('noeuds_cdp'), cell('noeuds_attaches'), cell('geometries'), cell('textures'), cell('renderers'), cell('alive'), cell('ecouteurs')))
        e = r.get('effacer')
        if e:
            L += ['', '« Effacer la partie » : %s. Bouton trouvé : %s ; confirmation affichée : %s ; confirmée : %s ; le jeu recharge la page lui-même : %s. Écarts de la sauvegarde avec une partie neuve après relance : %s.' % (
                'OK' if e.get('verdict') == 'efface' else '**À VÉRIFIER**', e.get('bouton_effacer'), e.get('confirmation_vue'), e.get('confirmation_cliquee'), e.get('page_rechargee_par_le_jeu'),
                ', '.join('`%s`' % k for k in e.get('ecarts_avec_partie_neuve', [])) or 'aucun')]
            if e.get('erreur'): L.append('Erreur pendant le test d\'effacement : %s' % e['erreur'])
            L.append('Contenu juste après confirmation + 10 s : `%s`' % (e.get('apres_10s') or '')[:160])
        if r['errors']:
            L += ['', 'Erreurs :'] + ['- `%s` ×%d (%s) : %s' % (x['type'], x['count'], x['phase'], x['msg'][:200]) for x in r['errors'][:8]]
        if r.get('warnings'):
            L += ['', 'Avertissements de la console : ' + '; '.join('`%s` ×%d' % (k[:110], v) for k, v in r['warnings'].items())]
        if r.get('screenshots'): L += ['', 'Captures : ' + ', '.join('`%s`' % x for x in r['screenshots'])]



def orphans_section(L):
    got = [(g, load('orphans-%s.json' % g)) for g in ('libre', 'goofy', 'arcade')]
    got = [(g, d) for g, d in got if d and d.get('series')]
    if not got: return
    L += ['', '### Diagnostic « orphelins » (`smoke.py orphans`)', '',
          'Pour distinguer une fuite d\'un simple remplissage du GPU : on suit chaque géométrie et chaque texture envoyée au GPU et on compte celles qui ne sont plus référencées par **aucune scène rendue** et n\'ont jamais été libérées (`dispose`). Les géométries marquées `shared` sont conservées volontairement par le streamer.', '']
    for g, d in got:
        ser = d['series']; last = ser[-1]
        L += ['**%s** (%d min) : géométries GPU %s → %s ; orphelines %s → **%s** (dont plus de 2 min : %s) ; textures GPU %s → %s ; orphelines %s → **%s**.' % (
            g, d['minutes'], ser[0].get('gpu_total'), last.get('gpu_total'), ser[0].get('orphelines'), last.get('orphelines'), last.get('orphelines_de_plus_2min'),
            ser[0].get('tex_gpu_total', '—'), last.get('tex_gpu_total', '—'), ser[0].get('tex_orphelines', '—'), last.get('tex_orphelines', '—')), '']
        if last.get('top'): L += ['Formes orphelines les plus nombreuses : ' + '; '.join('%s ×%d (âge max %d s)' % (x['forme'], x['count'], x['age_max_s']) for x in last['top'][:5]) + '.', '']
        if last.get('tex_top'): L += ['Textures orphelines les plus nombreuses : ' + '; '.join('%s ×%d (âge max %d s)' % (x['forme'], x['count'], x['age_max_s']) for x in last['tex_top'][:5]) + '.', '']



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
        rl = r.get('rechargement')
        if rl and (rl.get('fatal') or rl.get('erreurs_nouvelles') or rl.get('rendu') is False): note.append('**ÉCHEC AU RECHARGEMENT après une partie** : ' + ('; '.join(rl.get('erreurs_nouvelles', []))[:110] or (rl.get('fatal') or '')[:90].replace('\n', ' ')))
        elif rl: note.append('rechargement après partie : ok')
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
              '| Page | Bonne page affichée | Titre obtenu | Rendu 3D | 20 s de jeu hors ligne (appels p95, i/s) | Erreurs | Notes |', '|---|---|---|---|---|---|---|']
        for r in off['pages']:
            st = r.get('stats') or {}
            note = r.get('crash') or (r.get('fatal') or '')[:80].replace('\n', ' ') or '—'
            if not r.get('precached', True):    # voulu : chef/build_root.py exclut démos et legacy du précache
                L.append('| %s | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |' % r['page']); continue
            jg = r.get('jeu')
            jtxt = ('%s appels, %s i/s' % (jg['calls']['p95'], jg['fps'])) if jg and jg.get('hasRenderer') else '—'
            L.append('| %s | %s | %s | %s | %s | %d | %s |' % (r['page'], 'oui' if r.get('right_page') else '**NON**', (r.get('title') or '—')[:50], ('oui, %s i/s' % st.get('fps')) if st.get('hasRenderer') else ('—' if r['page'] in NO_3D else 'non'), jtxt, len(r['errors']), note))
        L += ['', 'Erreurs hors connexion :', '']
        lines = ['- **%s** `%s` ×%d : %s' % (r['page'], e['type'], e['count'], e['msg'][:200]) for r in off['pages'] if r.get('precached', True) for e in r['errors'][:8]]
        L += lines or ['Aucune.']
    else:
        L.append('Non exécuté.')
    soak_section(L)
    orphans_section(L)
    network_section(L)
    hitches_section(L)
    ground_section(L)
    nitro_section(L)
    flights_section(L)
    goofycheck_section(L)
    zfight_section(L)
    packs_section(L)
    L += ['', '## 4. Modèles 3D (`assets/models/`)', '']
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
    if notes: L += ['', '## 5. Analyse et défauts', '', notes]
    L += ['', '## Rejouer', '', '```', 'pip install playwright && playwright install chromium', 'python3 tools/smoke.py all', '```', '']
    open(os.path.join(ROOT, 'docs', 'TESTS.md'), 'w', encoding='utf-8').write('\n'.join(L))
    print('docs/TESTS.md écrit')


# ---------------------------------------------------------------- mode « lot » : le contrôle à faire à chaque lot
LOT_REF = os.path.join(RES, 'reference-lot.json')
LOT_MARGE = 1.10   # alerte au-delà de +10 % de triangles ou d'appels de rendu


def run_lot(args):
    """Rejoue les pages, puis dit OK ou ÉCHEC. Trop long d'un coup ? Lancer plusieurs fois avec --only : les résultats du même commit s'additionnent."""
    import subprocess
    if not args.verdict: run_pages(args)
    head = head_commit(); echecs = []; mesures = {}
    ref = json.load(open(LOT_REF, encoding='utf-8')) if os.path.exists(LOT_REF) else None
    for check in ('check-imports.mjs', 'check-licenses.mjs'):
        r = subprocess.run(['node', os.path.join(ROOT, 'tools', check)], cwd=ROOT, capture_output=True, text=True, errors='replace')
        if r.returncode: echecs.append('%s : %s' % (check, (r.stdout + r.stderr).strip()[-200:]))
    for name in PAGES:
        f = os.path.join(RES, 'pages-%s.json' % name)
        d = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
        if d.get('commit') != head: echecs.append('%s : pas rejouée sur %s' % (name, head)); continue
        for e in d.get('errors', [])[:3]: echecs.append('%s : erreur « %s »' % (name, e['msg'][:140]))
        if d.get('crash') or d.get('crashed'): echecs.append('%s : la page a planté %s' % (name, d.get('crash', '')[:140]))
        for k in ('fatal', 'fatal_start', 'fatal_after'):
            if d.get(k): echecs.append('%s : écran d’erreur (%s)' % (name, k))
        r = d.get('rechargement') or {}
        if r.get('fatal') or r.get('erreurs_nouvelles'): echecs.append('%s : échec au rechargement' % name)
        m = d.get('start') or d.get('idle') or {}   # à l'arrêt : stable d'un passage à l'autre, contrairement aux touches au hasard
        if (m.get('renderFrames') or 0) < 10: m = {}   # sur quelques images seulement, la mesure ne veut rien dire
        mesures[name] = {'triangles': (m.get('tris') or {}).get('p95') or 0, 'appels': (m.get('calls') or {}).get('p95') or 0}
        base = (ref or {}).get('pages', {}).get(name, {})
        for k, v in mesures[name].items():
            if base.get(k) and v > base[k] * LOT_MARGE: echecs.append('%s : %s %d → %d (+%d %%, référence %s)' % (name, k, base[k], v, round(100 * (v / base[k] - 1)), ref['commit']))
            if base.get(k) and not v: echecs.append('%s : %s non mesurable (moins de 10 images ou plus de rendu)' % (name, k))
    if ref is None: print('lot : pas de référence, seules les erreurs sont contrôlées (--update-ref pour la créer)')
    if args.update_ref:
        if len(mesures) == len(PAGES):
            json.dump({'commit': head, 'pages': mesures}, open(LOT_REF, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print('lot : référence enregistrée (%s)' % head)
        else: print('lot : référence NON enregistrée, %d page(s) manquante(s)' % (len(PAGES) - len(mesures)))
    print('\nLOT %s : %s' % (head, 'ÉCHEC (%d)' % len(echecs) if echecs else 'OK'))
    for e in echecs: print('  - ' + e)
    if echecs: sys.exit(1)


# ---------------------------------------------------------------- mode « vues » : les mêmes points de vue sur deux lots, côte à côte
VUES = {   # nom : (adresse, secondes après « Jouer », touches : vol)
    'libre-jour':  ('games/libre/?weather=clear&hour=10&at=-2,-880,0', 14, False),
    'libre-soir':  ('games/libre/?weather=clear&hour=17&at=-2,-1300,0', 14, False),
    'libre-nuit':  ('games/libre/?weather=clear&hour=23&at=-2,-1300,0', 14, False),
    'libre-vol':   ('games/libre/?weather=clear&hour=12&at=-2,-880,0', 8, True),   # la hauteur atteinte dépend des images/s
    'goofy':       ('games/goofy/', 14, False),
    'arcade':      ('games/arcade/', 14, False),
}
GRAINE_JS = 'let g=12345; Math.random=()=>((g=(g*48271)%2147483647)/2147483647);'   # même hasard d'un passage à l'autre


def capture_vues(noms, dossier):
    from playwright.sync_api import sync_playwright
    os.makedirs(dossier, exist_ok=True); httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for nom in noms:
            url, attente, vol = VUES[nom]
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(INSTRUMENT); ctx.add_init_script(GRAINE_JS)
            page = ctx.new_page(); page.set_default_timeout(90000); erreurs = []
            page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            page.goto('http://127.0.0.1:%d/%s' % (port, url), wait_until='load'); page.wait_for_timeout(5000)
            page.evaluate(START_JS); page.wait_for_timeout(attente * 1000)
            if vol:
                page.keyboard.press('e'); page.wait_for_timeout(1000); page.keyboard.down('Space'); page.wait_for_timeout(9000); page.keyboard.up('Space'); page.wait_for_timeout(3000)
            shot(page, os.path.join(dossier, nom + '.png'))
            print('%s : capturée%s' % (nom, ' · ERREUR ' + erreurs[0] if erreurs else ''), flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)


def run_vues(args):
    """vues --contre <commit> : capture les vues ici et sur <commit>, puis écrit tools/results/vues/comparaison.html.
    Trop long d'un coup ? Lancer plusieurs fois avec --only ; la page reprend toutes les captures déjà faites."""
    import shutil, subprocess, tempfile
    noms = args.only.split(',') if args.only else list(VUES)
    base = os.path.join(RES, 'vues'); ici = head_commit()
    capture_vues(noms, os.path.join(base, ici))
    if not args.contre: return
    avant = subprocess.run(['git', '-C', ROOT, 'rev-parse', '--short', args.contre], capture_output=True, text=True, check=True).stdout.strip()
    deja = {n for n in noms if os.path.exists(os.path.join(base, avant, n + '.png'))}   # un ancien lot ne change plus
    copie = os.path.join(tempfile.gettempdir(), 'rw-vues-' + avant)
    if set(noms) - deja and not os.path.isdir(copie):
        subprocess.run(['git', '-C', ROOT, 'worktree', 'add', '-q', '--detach', copie, avant], check=True)
    if set(noms) - deja:
        shutil.copy(os.path.abspath(__file__), os.path.join(copie, 'tools', 'smoke.py'))   # même script des deux côtés
        subprocess.run([sys.executable, os.path.join(copie, 'tools', 'smoke.py'), 'vues', '--only', ','.join(n for n in noms if n not in deja)], cwd=copie, check=True)
        shutil.copytree(os.path.join(copie, 'tools', 'results', 'vues', avant), os.path.join(base, avant), dirs_exist_ok=True)
    lignes = []
    for nom in VUES:
        a, b = os.path.join(base, avant, nom + '.png'), os.path.join(base, ici, nom + '.png')
        if not (os.path.exists(a) and os.path.exists(b)): continue
        ecart = ''
        try:
            from PIL import Image, ImageChops
            d = ImageChops.difference(Image.open(a).convert('RGB'), Image.open(b).convert('RGB')).convert('L')
            h = d.histogram(); ecart = ' : %.1f %% des pixels changent' % (100 * sum(h[11:]) / sum(h))
        except ImportError:
            pass
        print(nom + ecart)
        lignes.append('<h2>%s%s</h2><div><figure><img src="%s/%s.png"><figcaption>%s</figcaption></figure><figure><img src="%s/%s.png"><figcaption>%s</figcaption></figure></div>' % (nom, ecart, avant, nom, avant, ici, nom, ici))
    with open(os.path.join(base, 'comparaison.html'), 'w', encoding='utf-8') as f:
        f.write('<!doctype html><meta charset="utf-8"><title>Vues %s / %s</title><style>body{font-family:sans-serif;background:#222;color:#eee}div{display:flex;gap:8px}figure{margin:0;flex:1}img{width:100%%}</style>' % (avant, ici) + ''.join(lignes))
    print('page : tools/results/vues/comparaison.html')


# ---------------------------------------------------------------- mode « scenarios » : vieilles sauvegardes, achats, police
def _sauve(jeu, data):   # pose une vieille sauvegarde une seule fois (pas au rechargement)
    return ("if(!sessionStorage.getItem('rw-pose')){sessionStorage.setItem('rw-pose','1');"
            "localStorage.setItem('roadworld.%s', JSON.stringify({v:1,data:%s}));}" % (jeu, json.dumps(data)))


def _donnees(page, jeu):
    return page.evaluate("j => (JSON.parse(localStorage.getItem('roadworld.'+j) || '{}').data || {})", jeu)


def _jouer(page):
    page.evaluate(START_JS); page.wait_for_timeout(8000)


def _attendu(nom, obtenu, voulu):
    assert obtenu == voulu, '%s : attendu %r, obtenu %r' % (nom, voulu, obtenu)


def _recharger(page):
    page.wait_for_timeout(2000); page.reload(wait_until='load'); page.wait_for_timeout(7000)


def sc_libre_sauvegarde(page):
    _jouer(page); d = _donnees(page, 'libre'); _attendu('argent', d.get('money'), 5000); _attendu('véhicule', d.get('vehicle'), 'berline')
    return 'argent et berline repris'


def sc_libre_achat(page):
    _jouer(page); page.keyboard.press('b'); page.wait_for_timeout(2500)
    page.get_by_role('button', name='120 $').first.click(); _recharger(page); d = _donnees(page, 'libre')
    _attendu('argent après achat', d.get('money'), 4880); assert any(v > 0 for v in (d.get('upgrades') or {}).values()), 'amélioration non enregistrée'
    return 'pneus achetés (5000 → 4880), conservés au rechargement'


def sc_goofy_sauvegarde(page):
    _jouer(page); n = page.evaluate("async()=>(await import('/games/goofy/engine/shared.js')).GS.money"); _attendu('argent', n, 5000)
    return 'argent repris'


def sc_goofy_achat(page):
    _jouer(page); page.keyboard.press('k'); page.wait_for_timeout(3000)
    ligne = page.locator('li', has_text='Citadine').first
    prix = int(''.join(c for c in ligne.locator('b.rw-val').inner_text() if c.isdigit()))   # lu à l'écran : les prix changent d'un lot à l'autre
    assert 0 < prix <= 100000, 'prix illisible ou plus haut que l’argent de l’essai : %d' % prix
    ligne.click(); _recharger(page); d = _donnees(page, 'goofy').get('progress') or {}
    _attendu('argent après achat', d.get('money'), 100000 - prix); assert d.get('cars'), 'voiture achetée non enregistrée'
    return 'Citadine achetée à %d $, conservée au rechargement' % prix


def _etoiles(page):
    return page.evaluate("""() => { const e = document.querySelector('[aria-label^="Niveau de recherche"]'); return e && e.getAttribute('aria-label'); }""")


def sc_goofy_police(page):
    _jouer(page)
    page.evaluate("async()=>{const {GS}=await import('/games/goofy/engine/shared.js'); GS.heat=1000; GS.lastCrime=GS.time;}"); page.wait_for_timeout(3000)
    _attendu('étoiles au maximum', _etoiles(page), 'Niveau de recherche : 5 sur 5')
    return '5 étoiles sur 5'


def sc_arcade_sauvegarde(page):
    page.wait_for_timeout(2000); _attendu('argent', page.evaluate('() => window.__S.save.cash'), 50000)
    return 'argent repris'


def sc_arcade_achat(page):
    page.get_by_role('button', name='Garage').first.click(); page.wait_for_timeout(5000)
    page.locator('button:visible', has_text='400').first.click(); _recharger(page); d = _donnees(page, 'arcade').get('p') or {}
    _attendu('argent après achat', d.get('cash'), 49600); _attendu('niveau de la citadine', ((d.get('owned') or {}).get('compact') or {}).get('lvl'), 1)
    return 'amélioration achetée (50000 → 49600), conservée au rechargement'


def sc_arcade_police(page):
    _jouer(page); page.evaluate("() => window.__S.wanted.add(1000, 'test')"); page.wait_for_timeout(3000)
    _attendu('étoiles au maximum', _etoiles(page), 'Niveau de recherche : 6 sur 6')
    return '6 étoiles sur 6'


SCENARIOS = {   # nom : (jeu, vieille sauvegarde, essai)
    'libre-sauvegarde': ('libre', {'money': 5000, 'vehicle': 'berline'}, sc_libre_sauvegarde),
    'libre-achat': ('libre', {'money': 5000}, sc_libre_achat),
    'goofy-sauvegarde': ('goofy', {'progress': {'money': 5000}}, sc_goofy_sauvegarde),
    'goofy-achat': ('goofy', {'progress': {'money': 100000}}, sc_goofy_achat),
    'goofy-police': ('goofy', {'progress': {'money': 100}}, sc_goofy_police),
    'arcade-sauvegarde': ('arcade', {'p': {'cash': 50000}}, sc_arcade_sauvegarde),
    'arcade-achat': ('arcade', {'p': {'cash': 50000}}, sc_arcade_achat),
    'arcade-police': ('arcade', {'p': {'cash': 0}}, sc_arcade_police),
}


def run_scenarios(args):
    from playwright.sync_api import sync_playwright
    noms = args.only.split(',') if args.only else list(SCENARIOS)
    f = os.path.join(RES, 'scenarios.json'); tout = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
    hub = open(os.path.join(ROOT, 'games', 'arcade', 'hub.js'), encoding='utf-8').read()
    hub = hub.replace('const S = {', 'const S = window.__S = {', 1)   # donne au script l'état d'Arcade, sans toucher au fichier
    httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for nom in noms:
            jeu, data, essai = SCENARIOS[nom]
            ctx = b.new_context(viewport=VIEW, service_workers='block'); ctx.add_init_script(_sauve(jeu, data))
            ctx.route('**/games/arcade/hub.js*', lambda r: r.fulfill(body=hub, content_type='text/javascript'))
            page = ctx.new_page(); page.set_default_timeout(60000); erreurs = []
            page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            try:
                page.goto('http://127.0.0.1:%d/games/%s/' % (port, jeu), wait_until='load'); page.wait_for_timeout(7000)
                ok, detail = True, essai(page)
                if erreurs: ok, detail = False, 'erreur de page : ' + erreurs[0]
            except Exception as e:
                ok, detail = False, str(e).split('\n')[0][:200]
                os.makedirs(os.path.join(RES, 'screens'), exist_ok=True); shot(page, os.path.join(RES, 'screens', 'scenario-%s.png' % nom))
            tout[nom] = {'ok': ok, 'detail': detail, 'commit': head_commit()}
            json.dump(tout, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print('%-18s %s  %s' % (nom, 'OK   ' if ok else 'ÉCHEC', detail), flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    if any(not tout[n]['ok'] for n in noms): sys.exit(1)


# ---------------------------------------------------------------- mode « joueur » : un robot conduit Chaos Road et compte les vrais $/min
JOUEUR_PREP = """async () => {
  const { GS } = await import('/games/goofy/engine/shared.js'); const W = await import('/games/goofy/world/world-4.js');
  const R = await import('/games/goofy/render/render-1.js'); window.__rendu = R.renderer.render; R.renderer.render = () => {};   // pas de dessin : le jeu tourne à vitesse normale
  const J = window.__J = { GS, W, gains: {}, t0: GS.time, m0: GS.money, dist: 0, last: null };
  const add = GS.addMoney; GS.addMoney = (n, label) => { const k = String(label || 'sans nom').replace(/ · combo.*$/, ''); const g = J.gains[k] || (J.gains[k] = [0, 0]); const avant = GS.money; const r = add(n, label); g[0]++; g[1] += GS.money - avant; return r; };
}"""
JOUEUR_PAS = """(voie) => { const J = window.__J, P = J.GS.P; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const sens = fz < 0 ? -1 : 1, z = P.z + sens * 35, x = J.W.roadX(z, 0) - sens * voie;   // on vise 35 m devant, dans la voie choisie
  const dx = x - P.x, dz = z - P.z, n = Math.hypot(dx, dz) || 1;
  if (J.last) { const d = Math.hypot(P.x - J.last[0], P.z - J.last[1]); if (d < 200) J.dist += d; } J.last = [P.x, P.z];
  return { ecart: (-fz * dx + fx * dz) / n, temps: J.GS.time - J.t0, gagne: J.GS.money - J.m0, dist: J.dist, horsRoute: Math.abs(P.x - J.W.roadX(P.z, 0)), detruite: !!(J.GS.veh && J.GS.veh.destroyed) };
}"""
STYLES = {'tranquille': (3.0, False), 'fonceur': (-3.0, True)}   # (voie : + à droite, − à contresens ; turbo)


def run_joueur(args):
    """joueur [--only tranquille,fonceur] [--phase secondes de jeu] : ajoute une partie par style à tools/results/joueur.json."""
    from playwright.sync_api import sync_playwright
    f = os.path.join(RES, 'joueur.json'); tout = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else []
    httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for style in (args.only.split(',') if args.only else list(STYLES)):
            voie, turbo = STYLES[style]
            ctx = b.new_context(viewport={'width': 480, 'height': 270}, service_workers='block'); page = ctx.new_page(); page.set_default_timeout(60000)
            erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            page.goto('http://127.0.0.1:%d/games/goofy/' % port, wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(6000)
            page.evaluate(JOUEUR_PREP); page.keyboard.down('z')
            if turbo: page.keyboard.down('Shift')
            tenue, fin, limite, arret = None, None, time.time() + args.phase * 1.3 + 20, 0
            suivi, repere, coince = [], (0, 0), 0
            epaves = 0
            while time.time() < limite:
                e = page.evaluate(JOUEUR_PAS, voie); fin = e
                if e['temps'] >= args.phase: break
                if e['detruite']:   # écran « Voiture détruite » : on repart, comme un joueur
                    epaves += 1; page.wait_for_timeout(2500); page.keyboard.press('Enter'); page.wait_for_timeout(2500)
                    page.keyboard.up('z'); page.keyboard.down('z')
                    if turbo: page.keyboard.up('Shift'); page.keyboard.down('Shift')
                    repere = (e['temps'], e['dist']); continue
                if e['temps'] >= 20 * (len(suivi) + 1): suivi.append([round(e['temps']), round(e['dist']), round(e['gagne']), round(e['horsRoute'])])
                if e['temps'] - repere[0] >= 4:   # moins de 15 m en 4 s : coincé, on recule
                    if e['dist'] - repere[1] < 15:
                        coince += 1
                        if tenue: page.keyboard.up(tenue)
                        page.keyboard.up('z'); page.keyboard.down('s'); page.keyboard.down('d' if coince % 2 else 'q'); page.wait_for_timeout(1800)
                        page.keyboard.up('s'); page.keyboard.up('d' if coince % 2 else 'q'); page.keyboard.down('z'); tenue = None
                    repere = (e['temps'], e['dist'])
                touche = 'd' if e['ecart'] > 0.06 else 'q' if e['ecart'] < -0.06 else None
                if touche != tenue:
                    if tenue: page.keyboard.up(tenue)
                    if touche: page.keyboard.down(touche)
                    tenue = touche
                page.wait_for_timeout(120)
            page.evaluate("() => new Promise(r => setTimeout(r, 100))")
            etat = page.evaluate("""() => { const J = window.__J, G = J.GS, o = {}; for (const k of ['hp','maxHp','dead','over','busted','mode','heat','onFoot','paused','state']) { const v = G[k]; if (v !== undefined && typeof v !== 'object' && typeof v !== 'function') o[k] = v; }
              o.vitesse = G.veh && G.veh.state ? Math.round(G.veh.state.speed * 10) / 10 : null; o.detruite = G.veh ? !!G.veh.destroyed : null;
              o.texte = document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300); return o; }""")
            os.makedirs(SHOTS, exist_ok=True)
            page.evaluate("async () => { const R = await import('/games/goofy/render/render-1.js'); R.renderer.render = window.__rendu; }")
            page.wait_for_timeout(2500); shot(page, os.path.join(SHOTS, 'joueur-%s.png' % style))
            print('état à la fin :', json.dumps(etat, ensure_ascii=False), flush=True)
            gains = page.evaluate('() => window.__J.gains'); minutes = (fin['temps'] or 1) / 60
            partie = {'style': style, 'commit': head_commit(), 'secondes_de_jeu': round(fin['temps']), 'km': round(fin['dist'] / 1000, 2),
                      'gagne': round(fin['gagne']), 'par_minute': round(fin['gagne'] / minutes), 'fois_coince': coince, 'epaves': epaves, 'gains_bruts_par_minute': round(sum(v[1] for v in gains.values()) / minutes), 'suivi_temps_m_argent_ecart': suivi, 'sources': gains, 'erreurs': erreurs[:3]}
            tout.append(partie); json.dump(tout, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print(json.dumps(partie, ensure_ascii=False), flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)


# ---------------------------------------------------------------- mode « tout » : une commande, un verdict
def _lire(nom):
    f = os.path.join(RES, nom)
    return json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}


def run_tout(args):
    """tout : lot + scénarios + hors connexion, puis un seul verdict. --verdict : ne rejoue rien."""
    import subprocess
    head = head_commit(); moi = os.path.abspath(__file__); echecs = []
    if not args.verdict:
        for f in ('scenarios.json', 'offline.json'):
            if os.path.exists(os.path.join(RES, f)): os.remove(os.path.join(RES, f))
        for mode in ('lot', 'scenarios', 'offline'):
            print('\n=== %s ===' % mode, flush=True); subprocess.run([sys.executable, moi, mode], cwd=ROOT)
    r = subprocess.run([sys.executable, moi, 'lot', '--verdict'], cwd=ROOT, capture_output=True, text=True, errors='replace')
    if r.returncode: echecs += [l.strip()[2:] for l in r.stdout.splitlines() if l.startswith('  - ')] or ['lot : le verdict n’a pas pu être calculé']
    sc = _lire('scenarios.json')
    for nom in SCENARIOS:
        x = sc.get(nom) or {}
        if x.get('commit') != head: echecs.append('scénario %s : pas rejoué sur %s' % (nom, head))
        elif not x['ok']: echecs.append('scénario %s : %s' % (nom, x['detail']))
    off = _lire('offline.json')
    if off.get('commit') != head: echecs.append('hors connexion : pas rejoué sur %s' % head)
    else:
        for k in ('precache_missing', 'cache_missing', 'online_errors'):
            if off.get(k): echecs.append('hors connexion : %s (%d)' % (k, len(off[k])))
        for pg in off.get('pages', []):
            if pg.get('precached') and (not pg.get('right_page') or pg.get('errors') or pg.get('fatal') or pg.get('fatal_jeu')):
                echecs.append('hors connexion : %s ne marche pas' % pg['page'])
    print('\nTOUT %s : %s' % (head, 'ÉCHEC (%d)' % len(echecs) if echecs else 'OK'))
    for e in echecs: print('  - ' + e)
    if echecs: sys.exit(1)


# ---------------------------------------------------------------- mode « figures » : lancer la voiture en l'air et tenir les vraies touches
# (nom, touches, secondes tenues, texte attendu à l'écran)
FIGURES = [('saut simple', [], 0, 'Saut'), ('salto arrière', ['brake'], 0.9, 'Saut en arrière'), ('salto avant', [' ', 'accelerate'], 0.9, 'Saut en avant'),
           ('tonneau', ['right'], 0.82, 'Tonneau'), ('vrille', [' ', 'right'], 1.03, 'Vrille'), ('salto raté (à moitié)', ['brake'], 0.42, None)]
# Libre tourne deux fois moins vite que Chaos Road (common/stunts/config.js) : durées et hauteur propres à chaque jeu
DUREES_LIBRE = {'salto arrière': 1.82, 'salto avant': 1.82, 'tonneau': 1.66, 'vrille': 2.16, 'salto raté (à moitié)': 0.9}
LANCER = {'goofy': (14, 10, 1800), 'libre': (26, 13, 2500)}   # hauteur ajoutée (m), vitesse vers le haut, élan (ms)
TOUCHES = {'goofy': {'accelerate': 'z', 'brake': 's', 'right': 'd'}, 'libre': {'accelerate': 'ArrowUp', 'brake': 'ArrowDown', 'right': 'ArrowRight'}}
OBSERVE_JS = """() => { window.__txt = []; new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) { const t = (n.textContent || '').trim(); if (t) window.__txt.push(t.slice(0, 90)); }
  if (m.type === 'characterData') window.__txt.push(String(m.target.data).slice(0, 90)); } }).observe(document.body, { childList: true, subtree: true, characterData: true }); }"""


def run_figures(args):
    """figures [--only goofy,libre] : saut, salto, tonneau, vrille et réception ratée. Libre est essayé avec les flèches."""
    from playwright.sync_api import sync_playwright
    f = os.path.join(RES, 'figures.json'); tout = _lire('figures.json')
    lib = open(os.path.join(ROOT, 'games', 'libre', 'game.js'), encoding='utf-8').read()
    lib = lib.replace('traffic.update(dt, car.vehicle,', 'window.__veh = car.vehicle; window.__ctx = ctx; traffic.update(dt, car.vehicle,', 1)
    httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for jeu in (args.only.split(',') if args.only else ['goofy', 'libre']):
            ctx = b.new_context(viewport={'width': 480, 'height': 270}, service_workers='block')
            ctx.route('**/games/libre/game.js*', lambda r: r.fulfill(body=lib, content_type='text/javascript'))
            page = ctx.new_page(); page.set_default_timeout(60000); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            page.goto('http://127.0.0.1:%d/games/%s/' % (port, jeu), wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(8000)
            if jeu == 'goofy':
                page.evaluate("async () => { const {GS} = await import('/games/goofy/engine/shared.js'); const R = await import('/games/goofy/render/render-1.js'); window.__veh = GS.veh; window.__GS = GS; R.renderer.render = () => {}; }")
            else:
                page.evaluate("() => { window.__ctx.renderer.render = () => {}; }")
            page.evaluate(OBSERVE_JS); resultats = []
            argent = (lambda: page.evaluate('() => window.__GS.money')) if jeu == 'goofy' else (
                lambda: page.evaluate("() => ((JSON.parse(localStorage.getItem('roadworld.libre') || '{}').data) || {}).money || 0"))
            etat = "() => { const s = window.__veh.state; return {sol: s.onGround, v: s.speed, detruite: !!window.__veh.destroyed}; }"
            for nom, touches, duree, attendu in FIGURES:
                codes = [TOUCHES[jeu].get(t, t) for t in touches]
                if jeu == 'libre': duree = DUREES_LIBRE.get(nom, duree)
                haut, vy, elan = LANCER[jeu]
                avant = argent()
                if page.evaluate(etat)['detruite']: page.keyboard.press('Enter'); page.wait_for_timeout(3000)
                page.keyboard.down(TOUCHES[jeu]['accelerate']); page.wait_for_timeout(elan); page.keyboard.up(TOUCHES[jeu]['accelerate'])
                page.evaluate("([h, vy]) => { window.__txt = []; const s = window.__veh.state; s.y += h; s.vy = vy; s.onGround = false; }", [haut, vy])
                t0 = time.time(); page.wait_for_timeout(120)
                for c in codes: page.keyboard.down(c)
                page.wait_for_timeout(int(duree * 1000))
                for c in reversed(codes): page.keyboard.up(c)
                while time.time() - t0 < 8 and not page.evaluate(etat)['sol']: page.wait_for_timeout(100)
                vol = time.time() - t0; page.wait_for_timeout(2500)
                textes = list(dict.fromkeys(page.evaluate('() => window.__txt')))
                vu = [t for t in textes if any(m in t for m in ('Saut', 'Tonneau', 'Vrille', 'Deux roues', 'Réception', 'Raté', 'Parfait', 'Figure', 'x2', '×'))][:6]
                page.wait_for_timeout(2500); paye = argent() - avant   # le temps que le jeu enregistre
                ok = None if attendu is None else (paye > 0 and (attendu == 'Saut' or any(attendu in t for t in textes)))   # un saut simple : payé suffit
                if ok is False: vu = vu + ['(tous les textes) ' + ' | '.join(textes)[:300]]
                resultats.append({'essai': nom, 'ok': ok, 'vol_s': round(vol, 1), 'paye': round(paye), 'annonces': vu, 'detruite': page.evaluate(etat)['detruite']})
                print(jeu, json.dumps(resultats[-1], ensure_ascii=False), flush=True)
            tout[jeu] = {'commit': head_commit(), 'essais': resultats, 'erreurs': erreurs[:3]}
            json.dump(tout, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            if erreurs: print(jeu, 'erreurs', erreurs[:3])
            ctx.close()
        b.close()
    stop_server(httpd)


# ---------------------------------------------------------------- mode « endurance » : le robot conduit longtemps, on guette les fuites et les blocages
ENDURANCE_PREP = {
  'goofy': """async () => { const {GS} = await import('/games/goofy/engine/shared.js'); const W = await import('/games/goofy/world/world-4.js'); const R = await import('/games/goofy/render/render-1.js');
    window.__E = { r: R.renderer, pos: () => GS.P, route: z => W.roadX(z, 0), temps: () => GS.time, epave: () => !!(GS.veh && GS.veh.destroyed) }; }""",
  'libre': """async () => { const W = await import('/common/world/roads.js'); const v = window.__veh;
    window.__E = { r: window.__ctx.renderer, pos: () => v.state, route: z => W.roadX(0, z), temps: () => performance.now() / 1000, epave: () => false }; }""",
}
ENDURANCE_RENDU = """() => { const E = window.__E, dessine = E.r.render.bind(E.r); let dernier = 0; E.images = 0; E.dist = 0; E.avant = null;
  E.r.render = (s, c) => { const t = performance.now(); if (t - dernier > 5000) { dernier = t; E.scene = s; dessine(s, c); } E.images++; }; }"""   # un dessin toutes les 5 s : la carte graphique travaille encore
ENDURANCE_PAS = """() => { const E = window.__E, P = E.pos(); const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); const sens = fz < 0 ? -1 : 1, z = P.z + sens * 35, x = E.route(z) - sens * 3;
  const dx = x - P.x, dz = z - P.z, n = Math.hypot(dx, dz) || 1; if (E.avant) { const d = Math.hypot(P.x - E.avant[0], P.z - E.avant[1]); if (d < 200) E.dist += d; } E.avant = [P.x, P.z];
  return { ecart: (-fz * dx + fx * dz) / n, dist: E.dist, images: E.images, epave: E.epave() }; }"""
ENDURANCE_RELEVE = """() => { const E = window.__E, i = E.r.info; let objets = 0; if (E.scene) E.scene.traverse(() => objets++);
  return { geometries: i.memory.geometries, textures: i.memory.textures, programmes: (i.programs || []).length, objets }; }"""
SEUILS = {'memoire_mo': (1.25, 20), 'noeuds': (1.3, 200), 'ecouteurs': (1.3, 50), 'geometries': (1.3, 50), 'textures': (1.3, 20), 'objets': (1.3, 300)}   # (rapport, hausse minimale)


def juger_endurance(releves):
    """Compare le début (après la mise en route) et la fin. Renvoie (lignes d'alerte, conclusion possible ?)."""
    utiles = releves[max(1, len(releves) // 5):]
    if len(utiles) < 6: return [], False
    n = len(utiles) // 3; med = lambda l: sorted(l)[len(l) // 2]; alertes = []
    for k, (rapport, mini) in SEUILS.items():
        a, b = med([r[k] for r in utiles[:n]]), med([r[k] for r in utiles[-n:]])
        if a and b > a * rapport and b - a > mini: alertes.append('%s : %d → %d' % (k, a, b))
    return alertes, releves[-1]['t_s'] >= 600


def run_endurance(args):
    """endurance [--only goofy,libre] [--minutes N] [--interval s] : relevés dans tools/results/endurance-<jeu>.json."""
    from playwright.sync_api import sync_playwright
    lib = open(os.path.join(ROOT, 'games', 'libre', 'game.js'), encoding='utf-8').read()
    lib = lib.replace('traffic.update(dt, car.vehicle,', 'window.__veh = car.vehicle; window.__ctx = ctx; traffic.update(dt, car.vehicle,', 1)
    httpd, port = start_server(); echec = False
    with sync_playwright() as p:
        b = new_browser(p)
        for jeu in (args.only.split(',') if args.only else ['goofy', 'libre']):
            ctx = b.new_context(viewport={'width': 480, 'height': 270}, service_workers='block')
            ctx.route('**/games/libre/game.js*', lambda r: r.fulfill(body=lib, content_type='text/javascript'))
            page = ctx.new_page(); page.set_default_timeout(90000); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            cdp = ctx.new_cdp_session(page); cdp.send('Performance.enable')
            page.goto('http://127.0.0.1:%d/games/%s/' % (port, jeu), wait_until='load'); page.wait_for_timeout(6000); page.evaluate(START_JS); page.wait_for_timeout(8000)
            page.evaluate(ENDURANCE_PREP[jeu]); page.evaluate(ENDURANCE_RENDU); page.keyboard.down('z')
            releves, tenue, repere, epaves, coince, bloque, images = [], None, (0.0, 0.0), 0, 0, 0, 0
            t0 = time.time(); fin = t0 + args.minutes * 60
            while time.time() < fin:
                e = page.evaluate(ENDURANCE_PAS); t = time.time() - t0
                touche = 'd' if e['ecart'] > 0.06 else 'q' if e['ecart'] < -0.06 else None
                if touche != tenue:
                    if tenue: page.keyboard.up(tenue)
                    if touche: page.keyboard.down(touche)
                    tenue = touche
                if e['epave']:
                    epaves += 1; page.wait_for_timeout(2500); page.keyboard.press('Enter'); page.wait_for_timeout(2500); page.keyboard.up('z'); page.keyboard.down('z'); repere = (t, e['dist'])
                elif t - repere[0] >= 5:
                    if e['dist'] - repere[1] < 15:   # immobile : on ferme un éventuel écran puis on recule
                        coince += 1; page.keyboard.press('Enter'); page.keyboard.up('z'); page.keyboard.down('s'); page.wait_for_timeout(1500); page.keyboard.up('s'); page.keyboard.down('z')
                    repere = (t, e['dist'])
                if t >= args.interval * (len(releves) + 1):
                    if e['images'] == images: bloque += 1   # plus une seule image depuis le relevé précédent : jeu figé
                    images = e['images']
                    cdp.send('HeapProfiler.collectGarbage'); m = {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
                    r = page.evaluate(ENDURANCE_RELEVE)
                    r.update({'t_s': round(t), 'km': round(e['dist'] / 1000, 1), 'memoire_mo': round(m.get('JSHeapUsedSize', 0) / 1048576, 1), 'noeuds': int(m.get('Nodes', 0)), 'ecouteurs': int(m.get('JSEventListeners', 0))})
                    releves.append(r); alertes, assez = juger_endurance(releves)
                    json.dump({'jeu': jeu, 'commit': head_commit(), 'epaves': epaves, 'fois_coince': coince, 'fois_fige': bloque, 'erreurs': erreurs[:5], 'assez_long': assez, 'alertes': alertes, 'releves': releves},
                              open(os.path.join(RES, 'endurance-%s.json' % jeu), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                    print('%s %4ds %5.1f km · mémoire %s Mo · géométries %d · textures %d · objets %d' % (jeu, r['t_s'], r['km'], r['memoire_mo'], r['geometries'], r['textures'], r['objets']), flush=True)
                page.wait_for_timeout(120)
            alertes, assez = juger_endurance(releves)
            mauvais = bool(alertes or erreurs or bloque)
            echec = echec or mauvais
            print('ENDURANCE %s : %s · %d épave(s), %d fois coincé, %d fois figé, %d erreur(s)%s' % (jeu, ('ALERTE' if assez or erreurs or bloque else 'ALERTE À CONFIRMER (partie de moins de 10 min)') if mauvais else 'rien à signaler' if assez else 'trop court pour conclure', epaves, coince, bloque, len(erreurs), ''.join('\n  - ' + a for a in alertes + erreurs[:3])), flush=True)
            ctx.close()
        b.close()
    stop_server(httpd)
    if echec: sys.exit(1)


# ---------------------------------------------------------------- mode « rampes » : tremplins et plaques de vitesse de Libre, pris en conduisant
RAMPES_CHERCHE = """async () => { const R = await import('/common/world/roads.js'); const out = [], vus = new Set();
  for (let cz = -8; cz > -300 && out.length < 3; cz--) for (let cx = -12; cx <= 12 && out.length < 3; cx++) for (const r of R.roadFeatures(cx, cz, 128).ramps) {
    if (Math.abs(Math.cos(r.yaw)) < 0.7 || vus.has(r.x + ',' + r.z)) continue;   // routes nord-sud seulement
    vus.add(r.x + ',' + r.z); let i = 0, best = 1e9; for (let k = -40; k <= 40; k++) { const d = Math.abs(R.roadX(k, r.z) - r.x); if (d < best) { best = d; i = k; } }
    out.push({ x: r.x, z: r.z, i, rise: Math.round(r.rise * 10) / 10 }); }
  return out; }"""
RAMPES_PAS = """([i, voie]) => { const v = window.__veh, P = v.state, R = window.__R; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); const z = P.z - 22, x = R.roadX(i, z) + voie;   // on roule vers −Z
  const dx = x - P.x, dz = z - P.z, n = Math.hypot(dx, dz) || 1; return { ecart: (-fz * dx + fx * dz) / n, x: P.x - R.roadX(i, P.z), z: P.z, v: Math.abs(P.speed), sol: P.onGround, y: P.y, boost: window.__car.st.boost || 0, air: window.__car.st.airTime || 0, roulis: P.roll || 0, gy: P.y, detruite: !!v.destroyed }; }"""
# (décalage latéral, turbo, vitesse visée en m/s, départ en m avant le milieu). La plaque est 45 à 54 m avant : « lent » part après elle.
ALLURES = {'normal': (0.0, False, None, 130), 'turbo': (0.0, True, None, 130), 'lent': (0.0, False, 9.0, 43), 'bord': (3.3, False, 9.0, 130)}


def run_rampes(args):
    """rampes : sur 2 rampes de Libre, une fois à fond sur la plaque, une fois au turbo, une fois lentement à côté."""
    from playwright.sync_api import sync_playwright
    lib = open(os.path.join(ROOT, 'games', 'libre', 'game.js'), encoding='utf-8').read()
    lib = lib.replace('traffic.update(dt, car.vehicle,', 'window.__car = car; window.__veh = car.vehicle; window.__ctx = ctx; traffic.update(dt, car.vehicle,', 1)
    httpd, port = start_server(); base = 'http://127.0.0.1:%d/games/libre/?weather=clear&hour=12' % port; essais = []
    with sync_playwright() as p:
        b = new_browser(p); rampes = None
        ctx = b.new_context(viewport={'width': 640, 'height': 360}, service_workers='block')
        ctx.route('**/games/libre/game.js*', lambda r: r.fulfill(body=lib, content_type='text/javascript'))
        page = ctx.new_page(); page.set_default_timeout(60000); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
        page.goto(base, wait_until='load'); page.wait_for_timeout(3000); rampes = page.evaluate(RAMPES_CHERCHE)[:2]
        print('rampes trouvées :', rampes, flush=True)
        argent = lambda: page.evaluate("() => ((JSON.parse(localStorage.getItem('roadworld.libre') || '{}').data) || {}).money || 0")
        for n, r in enumerate(rampes):
            for allure in (args.only.split(',') if args.only else list(ALLURES)):
                voie, turbo, vise, depart = ALLURES[allure]
                ctx.close()   # navigateur neuf : une panne ou des dégâts passent sinon d’un essai à l’autre par la sauvegarde
                ctx = b.new_context(viewport={'width': 640, 'height': 360}, service_workers='block'); ctx.route('**/games/libre/game.js*', lambda r: r.fulfill(body=lib, content_type='text/javascript'))
                page = ctx.new_page(); page.set_default_timeout(60000); page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
                page.goto(base + '&at=%.1f,%.1f,0' % (r['x'] + voie, r['z'] + depart), wait_until='load'); page.wait_for_timeout(3000); page.evaluate(START_JS); page.wait_for_timeout(2500)
                page.evaluate("async () => { window.__R = await import('/common/world/roads.js'); window.__rendu = window.__ctx.renderer.render.bind(window.__ctx.renderer); window.__ctx.renderer.render = () => {}; }")
                avant = argent(); tenue, gaz = None, False
                if turbo: page.keyboard.down('Shift')
                t0 = time.time(); vmax = vavant = boost = 0; air = 0; debut_air = None; vol = 0; haut = 0; arret = None; coince = False; fin = None; y0 = None; photo = False
                while time.time() - t0 < 30:
                    e = page.evaluate(RAMPES_PAS, [r['i'], voie]); fin = e; d = e['z'] - r['z']   # d > 0 : avant la rampe
                    vmax = max(vmax, e['v']); boost = max(boost, e['boost'])
                    if 22 < d < 34: vavant = max(vavant, e['v'])
                    vol = max(vol, e['air'])   # temps en l’air compté par le jeu
                    if not e['sol']: haut = max(haut, e['y'] - (y0 if y0 is not None else e['y']))
                    elif d > 24: y0 = e['y']
                    veut = True if vise is None else e['v'] < vise
                    if veut != gaz: (page.keyboard.down if veut else page.keyboard.up)('ArrowUp'); gaz = veut
                    touche = None if not e['sol'] else 'ArrowRight' if e['ecart'] > 0.06 else 'ArrowLeft' if e['ecart'] < -0.06 else None   # en l'air, ← → feraient des tonneaux
                    if touche != tenue:
                        if tenue: page.keyboard.up(tenue)
                        if touche: page.keyboard.down(touche)
                        tenue = touche
                    if d < -60: break
                    if e['v'] < 0.6 and d < 40: arret = arret or time.time()
                    else: arret = None
                    if arret and time.time() - arret > 4: coince = True; break
                    page.wait_for_timeout(40)
                for k in ('ArrowUp', 'ArrowLeft', 'ArrowRight', 'Shift'): page.keyboard.up(k)
                recul = None
                if coince:   # un joueur coincé essaie la marche arrière, puis repart
                    z0 = page.evaluate(RAMPES_PAS, [r['i'], voie])['z']; page.keyboard.down('ArrowDown'); page.wait_for_timeout(4000); page.keyboard.up('ArrowDown')
                    recul = round(abs(page.evaluate(RAMPES_PAS, [r['i'], voie])['z'] - z0), 1)
                page.evaluate('() => { window.__ctx.renderer.render = window.__rendu; }'); page.wait_for_timeout(4000); os.makedirs(SHOTS, exist_ok=True); shot(page, os.path.join(SHOTS, 'rampe-%d-%s.png' % (n, allure)))   # après le passage seulement
                es = {'rampe': n, 'montee_m': r['rise'], 'allure': allure, 'vitesse_avant_kmh': round(vavant * 3.6), 'plaque': boost > 0, 'vol_s': round(vol, 1), 'hauteur_m': round(haut, 1),
                      'passee': (fin['z'] - r['z']) < -30, 'coince': coince, 'recul_m': recul, 'ecart_lateral_m': round(fin['x'], 1), 'roulis_fin_deg': round(fin['roulis'] * 57.3), 'paye': round(argent() - avant), 'detruite': fin['detruite'], 'pv': page.evaluate('() => Math.round(window.__veh.hp)'), 'en_panne': page.evaluate('() => !!window.__veh.broken')}
                essais.append(es); print(json.dumps(es, ensure_ascii=False), flush=True)
                json.dump({'commit': head_commit(), 'essais': essais, 'erreurs': erreurs[:3]}, open(os.path.join(RES, 'rampes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        b.close()
    stop_server(httpd)
    envols = [e for e in essais if e['allure'] == 'lent' and e['hauteur_m'] > 8]   # à 35 km/h on ne doit pas s'envoler
    if envols: print('ALERTE : envol à petite vitesse : ' + ', '.join('rampe %d, %s m' % (e['rampe'], e['hauteur_m']) for e in envols))
    if erreurs: print('erreurs', erreurs[:3])
    if envols or erreurs: sys.exit(1)


# ---------------------------------------------------------------- mode « chocs » : foncer dans les obstacles de Libre et guetter les anomalies
CHOCS_JS = """([graine, maxObst]) => { const v = window.__veh, W = v.world, s = v.state, G = (x, z, y) => W.groundAt(x, z, y);
  const P = (x, z, y, r) => window.__W.push(x, z, y, r); let g = graine; const rnd = () => ((g = (g * 48271) % 2147483647) / 2147483647);
  const cx0 = s.x, cz0 = s.z, cibles = [];
  for (let k = 0; k < 60000 && cibles.length < maxObst; k++) {   // obstacles solides à hauteur de voiture, assez espacés
    const x = cx0 + (rnd() - 0.5) * 500, z = cz0 + (rnd() - 0.5) * 500, b = window.__W.groundAt(x, z, -1e9);
    if (!P(x, z, b + 0.6, 0.3).hit || cibles.some(c => Math.hypot(c.x - x, c.z - z) < 25)) continue;
    const haut = !P(x, z, b + 2.5, 0.3).hit ? 'bas' : !P(x, z, b + 7, 0.3).hit ? 'moyen' : 'grand'; cibles.push({ x, z, b, haut }); }
  const essais = [];
  for (const c of cibles) for (const kmh of [40, 90, 160]) {
    const a = rnd() * 6.283, fx = Math.cos(a), fz = Math.sin(a), x0 = c.x - fx * 18, z0 = c.z - fz * 18, y0 = window.__W.groundAt(x0, z0, -1e9);
    if (P(x0, z0, y0 + 0.6, 1.4).hit || Math.abs(y0 - c.b) > 3) continue;   // départ libre et à peu près à plat
    v.reset({ x: x0, y: y0, z: z0, yaw: Math.atan2(-fx, -fz) }); s.vx = fx * kmh / 3.6; s.vz = fz * kmh / 3.6; s.speed = kmh / 3.6;
    let envol = 0, roulis = 0, tangage = 0, dedans = 0, loin = 0, sol = y0, fini = false;
    const pas = (ctl) => { v.step(1 / 60, ctl); const gy = G(s.x, s.z); if (s.y < gy - 0.25) { s.y = gy; if (s.vy < 0) s.vy = 0; }   // même filet de sécurité que le jeu
      envol = Math.max(envol, s.y - window.__W.groundAt(s.x, s.z, -1e9)); roulis = Math.max(roulis, Math.abs(s.roll || 0)); tangage = Math.max(tangage, Math.abs(s.pitch || 0)); };
    for (let i = 0; i < 180; i++) { pas({ throttle: 1, steer: 0, brake: 0, handbrake: false, nitro: false, jump: false });
      loin = Math.max(loin, (s.x - c.x) * fx + (s.z - c.z) * fz); if (P(c.x, c.z, s.y + 0.6, 0.1).hit && Math.hypot(s.x - c.x, s.z - c.z) < 0.6) dedans++; }
    const ax = s.x, az = s.z; let bouge = 0;
    for (let i = 0; i < 150; i++) { pas({ throttle: -1, steer: 0.5, brake: 0, handbrake: false, nitro: false, jump: false }); bouge = Math.max(bouge, Math.hypot(s.x - ax, s.z - az)); }
    essais.push({ haut: c.haut, kmh, x: Math.round(c.x), z: Math.round(c.z), depart: [Math.round(x0 * 10) / 10, Math.round(z0 * 10) / 10], cap: Math.round(Math.atan2(-fx, -fz) * 100) / 100,
      envol: Math.round(envol * 10) / 10, roulis: Math.round(roulis * 57.3), tangage: Math.round(tangage * 57.3), dedans, traverse: dedans > 3, coince: bouge < 2 });
  }
  return { obstacles: cibles.length, essais }; }"""
CHOCS_LIEUX = {'départ': (0, -880), 'ville': (4200, -7000), 'collines': (-2000, -9880)}


def run_chocs(args):
    """chocs [--only départ,ville,collines] : lance la voiture dans les obstacles de Libre à 40, 90 et 160 km/h."""
    from playwright.sync_api import sync_playwright
    lib = open(os.path.join(ROOT, 'games', 'libre', 'game.js'), encoding='utf-8').read()
    lib = lib.replace('traffic.update(dt, car.vehicle,', 'window.__veh = car.vehicle; window.__W = world; window.__ctx = ctx; traffic.update(dt, car.vehicle,', 1)
    f = os.path.join(RES, 'chocs.json'); tout = _lire('chocs.json')
    httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for lieu in (args.only.split(',') if args.only else list(CHOCS_LIEUX)):
            x, z = CHOCS_LIEUX[lieu]
            ctx = b.new_context(viewport={'width': 480, 'height': 270}, service_workers='block'); ctx.route('**/games/libre/game.js*', lambda r: r.fulfill(body=lib, content_type='text/javascript'))
            page = ctx.new_page(); page.set_default_timeout(180000); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            page.goto('http://127.0.0.1:%d/games/libre/?weather=clear&hour=12&at=%d,%d,0' % (port, x, z), wait_until='load'); page.wait_for_timeout(5000); page.evaluate(START_JS); page.wait_for_timeout(15000)
            page.evaluate('() => { window.__ctx.renderer.render = () => {}; }')
            r = page.evaluate(CHOCS_JS, [12345, 40]); r['erreurs'] = erreurs[:3]; r['commit'] = head_commit(); tout[lieu] = r
            json.dump(tout, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            E = r['essais']; n = lambda t: sum(1 for e in E if t(e))
            print('%-9s %d obstacles, %d chocs : envol>4 m %d · traversée %d · couché (>60°) %d · coincé %d · erreurs %d' % (lieu, r['obstacles'], len(E), n(lambda e: e['envol'] > 4), n(lambda e: e['traverse']), n(lambda e: e['roulis'] > 60 or e['tangage'] > 60), n(lambda e: e['coince']), len(erreurs)), flush=True)
            if lieu == 'collines': print('    (ici, un envol à 160 km/h peut venir du relief seul : vérifier sans obstacle avant de signaler)')
            for e in sorted([e for e in E if e['envol'] > 4 or e['traverse'] or e['coince']], key=lambda e: -e['envol'])[:5]: print('   ', json.dumps(e, ensure_ascii=False))
            ctx.close()
        b.close()
    stop_server(httpd)


# ---------------------------------------------------------------- mode « joueur-arcade » : les vrais $/min d'Arcade
ARCADE_PREP = """() => { const S = window.__S; S.ctx.renderer.render = () => {}; const J = window.__A = { gains: {}, total: 0, temps: 0, dernier: S.run.time, fins: 0, mode: S.mode };
  const e = S.econ.earn; S.econ.earn = function (n, at, o) { const l = (new Error().stack.split('\\n')[2] || '').match(/arcade\\/([a-z/-]+)\\.js/); const k = l ? l[1] : 'autre';
    const avant = S.save.cash; const r = e.apply(this, arguments); const d = S.save.cash - avant; const g = J.gains[k] || (J.gains[k] = [0, 0]); g[0]++; g[1] += d; J.total += d; return r; }; }"""
ARCADE_PAS = """(chasse) => { const S = window.__S, J = window.__A, v = S.player.vehicle; const t = S.run.time; if (t > J.dernier) J.temps += t - J.dernier; J.dernier = t;
  if (S.mode !== J.mode) { if (J.mode === 'play') J.fins++; J.mode = S.mode; }
  if (S.mode !== 'play' || !v) return { mode: S.mode, temps: J.temps };
  const s = v.state; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); let ecart = 0;
  if (chasse) { let best = 1e9, c = null; for (const o of S.vehicles) { const q = o && (o.state || o); if (o === v || o.destroyed || !q || q.x === undefined) continue; const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < best && d > 1) { best = d; c = q; } }
    if (c) { const dx = c.x - s.x, dz = c.z - s.z, n = Math.hypot(dx, dz); ecart = (-fz * dx + fx * dz) / n; if ((fx * dx + fz * dz) < 0) ecart = ecart >= 0 ? 1 : -1; } }
  else ecart = Math.sin(t / 3) * 0.2;
  return { mode: S.mode, temps: J.temps, x: s.x, z: s.z, ecart }; }"""


def run_joueur_arcade(args):
    """joueur-arcade [--only chasseur,promeneur] [--phase s] : ajoute une partie par style à tools/results/joueur-arcade.json."""
    from playwright.sync_api import sync_playwright
    hub = open(os.path.join(ROOT, 'games', 'arcade', 'hub.js'), encoding='utf-8').read().replace('const S = {', 'const S = window.__S = {', 1)
    f = os.path.join(RES, 'joueur-arcade.json'); tout = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else []
    httpd, port = start_server()
    with sync_playwright() as p:
        b = new_browser(p)
        for style in (args.only.split(',') if args.only else ['chasseur', 'promeneur']):
            ctx = b.new_context(viewport={'width': 480, 'height': 270}, service_workers='block'); ctx.route('**/games/arcade/hub.js*', lambda r: r.fulfill(body=hub, content_type='text/javascript'))
            page = ctx.new_page(); page.set_default_timeout(60000); erreurs = []; page.on('pageerror', lambda e: erreurs.append(str(e)[:150]))
            page.goto('http://127.0.0.1:%d/games/arcade/' % port, wait_until='load'); page.wait_for_timeout(8000); page.evaluate(START_JS); page.wait_for_timeout(6000)
            page.evaluate(ARCADE_PREP); page.keyboard.down('z')
            tenue, repere, coince, fin, limite = None, (0, 0, 0), 0, None, time.time() + args.phase * 1.4 + 20
            while time.time() < limite:
                e = page.evaluate(ARCADE_PAS, style == 'chasseur'); fin = e
                if e['temps'] >= args.phase: break
                if e['mode'] != 'play':   # arrêté ou détruit : on relance, comme un joueur
                    page.keyboard.up('z'); page.wait_for_timeout(2500); page.keyboard.press('Enter'); page.wait_for_timeout(1500); page.evaluate(START_JS); page.wait_for_timeout(2500); page.keyboard.down('z'); continue
                if e['temps'] - repere[0] >= 2.5:
                    if (e['x'] - repere[1]) ** 2 + (e['z'] - repere[2]) ** 2 < 9:
                        coince += 1
                        if tenue: page.keyboard.up(tenue); tenue = None
                        page.keyboard.up('z'); page.keyboard.down('s'); page.keyboard.down('d' if coince % 2 else 'q'); page.wait_for_timeout(1100); page.keyboard.up('s'); page.keyboard.up('d' if coince % 2 else 'q'); page.keyboard.down('z')
                    repere = (e['temps'], e['x'], e['z'])
                touche = 'd' if e['ecart'] > 0.12 else 'q' if e['ecart'] < -0.12 else None
                if touche != tenue:
                    if tenue: page.keyboard.up(tenue)
                    if touche: page.keyboard.down(touche)
                    tenue = touche
                page.wait_for_timeout(100)
            J = page.evaluate('() => window.__A'); minutes = (J['temps'] or 1) / 60
            partie = {'style': style, 'commit': head_commit(), 'secondes_de_jeu': round(J['temps']), 'gagne': round(J['total']), 'par_minute': round(J['total'] / minutes), 'parties_finies': J['fins'], 'fois_coince': coince, 'sources': J['gains'], 'erreurs': erreurs[:3]}
            tout.append(partie); json.dump(tout, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print(json.dumps(partie, ensure_ascii=False), flush=True); ctx.close()
        b.close()
    stop_server(httpd)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['pages', 'offline', 'models', 'report', 'soak', 'orphans', 'network', 'hitches', 'ground', 'nitro', 'flights', 'goofycheck', 'zfight', 'lot', 'vues', 'scenarios', 'joueur', 'tout', 'figures', 'endurance', 'rampes', 'chocs', 'joueur-arcade', 'profil', 'all'])
    ap.add_argument('--contre', help='vues : commit auquel comparer')
    ap.add_argument('--verdict', action='store_true', help='lot : ne rejoue rien, donne seulement le verdict')
    ap.add_argument('--update-ref', action='store_true', help='lot : enregistre les mesures comme nouvelle référence')
    ap.add_argument('--game', help='soak/orphans : libre, goofy ou arcade ; hitches : liste séparée par des virgules')
    ap.add_argument('--phase', type=int, default=75, help='hitches : secondes par vitesse (défaut 75)')
    ap.add_argument('--minutes', type=float, default=30, help='soak : durée de la séance (défaut 30)')
    ap.add_argument('--interval', type=int, default=30, help='soak : secondes entre deux relevés (défaut 30)')
    ap.add_argument('--only', help='liste de pages séparées par des virgules (%s)' % ','.join(PAGES))
    ap.add_argument('--wait', type=float, default=6, help='secondes d\'attente après le chargement (défaut 6)')
    ap.add_argument('--click', action='store_true', help='clique sur le canvas avant les touches (verrouille le pointeur ; plante Chromium sans écran)')
    ap.add_argument('--keys', type=float, default=30, help='secondes de touches simulées (défaut 30)')
    a = ap.parse_args(); os.makedirs(RES, exist_ok=True)
    if a.mode in ('soak', 'orphans') and not a.game: ap.error('%s demande --game libre|goofy|arcade' % a.mode)
    profil = [sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common', 'render', 'profil-auto.py')]   # agent 9 : régressions de triangles
    if a.mode == 'profil': sys.exit(subprocess.call(profil))
    for m in (['pages', 'offline', 'models', 'report'] if a.mode == 'all' else [a.mode]):
        {'pages': run_pages, 'offline': run_offline, 'models': run_models, 'report': run_report, 'soak': run_soak, 'orphans': run_orphans, 'network': run_network, 'hitches': run_hitches, 'ground': run_ground, 'nitro': run_nitro, 'flights': run_flights, 'goofycheck': run_goofycheck, 'zfight': run_zfight, 'lot': run_lot, 'vues': run_vues, 'scenarios': run_scenarios, 'joueur': run_joueur, 'tout': run_tout, 'figures': run_figures, 'endurance': run_endurance, 'rampes': run_rampes, 'chocs': run_chocs, 'joueur-arcade': run_joueur_arcade}[m](a)


if __name__ == '__main__':
    main()
