# Banc de chargement : temps jusqu'au bouton « Jouer », requêtes et octets, avec réseau bridé (3G rapide : 1,6 Mbit/s, 562 ms ; 4G lente : 1,6 Mbit/s, 150 ms).
# Serveur local qui compresse comme un hébergement réel (HTTP/1.1, 6 connexions par hôte). Pour HTTP/2 : pip install hypercorn, un certificat de test,
#   ROOT=<racine> python3 -m hypercorn --certfile c.pem --keyfile k.pem --bind 127.0.0.1:8443 serveur-h2:app   puis   H2PORT=8443 python3 banc-chargement.py …
# usage : python3 banc-chargement.py <racine du dépôt> <url ex. games/goofy/> <profil: fast3g|slow4g|none> <sw: allow|block> [secondes]
# (nécessite Playwright ; script de développement, hors précache)
import sys, time, json, gzip, threading, http.server, socketserver, os, mimetypes
from playwright.sync_api import sync_playwright
ROOT, URL, PROFILE, SW = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]; SECS = float(sys.argv[5]) if len(sys.argv) > 5 else 40
TEXT = ('.js', '.css', '.html', '.json', '.svg', '.mjs', '.webmanifest', '.txt', '.md')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.translate_path(self.path.split('?')[0])
        if os.path.isdir(p): p = os.path.join(p, 'index.html')
        if not os.path.exists(p): self.send_error(404); return
        data = open(p, 'rb').read(); ct = mimetypes.guess_type(p)[0] or 'application/octet-stream'
        enc = 'gzip' in self.headers.get('Accept-Encoding', '') and p.endswith(TEXT)
        if enc: data = gzip.compress(data, 6)
        self.send_response(200); self.send_header('Content-Type', ct); self.send_header('Content-Length', str(len(data))); self.send_header('Cache-Control', 'no-cache')
        if enc: self.send_header('Content-Encoding', 'gzip')
        self.end_headers(); self.wfile.write(data)
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
H2 = os.environ.get('H2PORT')
if H2: port = int(H2); BASE = f'https://127.0.0.1:{port}/'
else:
    srv = S(('127.0.0.1', 0), H); port = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{port}/'
PROF = {'fast3g': (1.6e6 / 8, 750e3 / 8, 562.5), 'slow4g': (1.6e6 / 8, 750e3 / 8, 150), 'none': None}[PROFILE]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, service_workers=SW, ignore_https_errors=True); page = ctx.new_page(); cdp = ctx.new_cdp_session(page)
    cdp.send('Network.enable'); cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
    if PROF: cdp.send('Network.emulateNetworkConditions', {'offline': False, 'downloadThroughput': PROF[0], 'uploadThroughput': PROF[1], 'latency': PROF[2]})
    reqs = {}; t0 = [None]
    def onreq(e): reqs[e['requestId']] = {'url': e['request']['url'].split('127.0.0.1:%d' % port)[-1], 't': e['timestamp'], 'type': e.get('type'), 'bytes': 0, 'done': None}; t0[0] = t0[0] or e['timestamp']
    def onfin(e):
        r = reqs.get(e['requestId']); 
        if r: r['bytes'] = e.get('encodedDataLength', 0); r['done'] = e['timestamp']
    cdp.on('Network.requestWillBeSent', onreq); cdp.on('Network.loadingFinished', onfin)
    start = time.time(); page.goto(BASE + URL, wait_until='commit')
    marks = {}; end = start + SECS; clicked = None; n0 = b0 = 0
    while time.time() < end:
        t = time.time() - start
        st = page.evaluate("""() => ({ rs: document.readyState, play: [...document.querySelectorAll('button,a,[role=button]')].some(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && /^\\s*(jouer|commencer|démarrer|lancer|conduire)/i.test(e.textContent || ''); }) })""") if True else {}
        if st['rs'] in ('interactive', 'complete') and 'dcl' not in marks: marks['dcl'] = round(t, 1)
        if st['rs'] == 'complete' and 'load' not in marks: marks['load'] = round(t, 1)
        if st['play'] and 'jouer' not in marks:
            marks['jouer'] = round(t, 1); marks['octets_jusqu_a_jouer'] = sum(r['bytes'] for r in reqs.values() if r['done']); marks['requetes_jusqu_a_jouer'] = len(reqs); n0 = len(reqs); b0 = marks['octets_jusqu_a_jouer']
            page.evaluate("(() => { for (const e of document.querySelectorAll('button,a,[role=button]')) { if (/^\\s*(jouer|commencer|démarrer|lancer|conduire)/i.test(e.textContent || '')) { e.click(); return 1; } } })()"); clicked = t
        time.sleep(0.25)
    if clicked is not None:
        marks['apres_clic_requetes'] = len(reqs) - n0; marks['apres_clic_octets_Ko'] = round((sum(r['bytes'] for r in reqs.values() if r['done']) - b0) / 1024)
        late = [r for r in reqs.values() if r['t'] - t0[0] > clicked]; marks['derniere_requete_s'] = round(max([r['done'] - t0[0] for r in late if r['done']] or [0]), 1)
    fin = [r for r in reqs.values() if r['done']]; tot = sum(r['bytes'] for r in fin)
    by = {}
    for r in fin:
        k = r['url'].split('?')[0].rsplit('.', 1)[-1] if '.' in r['url'].split('?')[0].rsplit('/', 1)[-1] else 'autre'; by.setdefault(k, [0, 0]); by[k][0] += 1; by[k][1] += r['bytes']
    print(json.dumps({'profil': PROFILE, 'sw': SW, 'url': URL, 'marques_s': marks, 'requetes_total': len(reqs), 'octets_total_Ko': round(tot / 1024), 'par_type': {k: [v[0], round(v[1] / 1024)] for k, v in sorted(by.items(), key=lambda x: -x[1][1])[:8]}}, ensure_ascii=False))
    big = sorted(fin, key=lambda r: -r['bytes'])[:6]; print('plus gros :', [(r['url'][-48:], round(r['bytes'] / 1024)) for r in big])
    b.close()
