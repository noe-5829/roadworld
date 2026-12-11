# Serveur statique ASGI (gzip) pour mesurer en HTTP/2 avec hypercorn : voir banc-chargement.py. ROOT=<racine du dépôt>.
import os, gzip, mimetypes
ROOT = os.environ.get('ROOT', '/tmp/rw3'); TEXT = ('.js', '.css', '.html', '.json', '.svg', '.mjs', '.webmanifest', '.txt')
async def app(scope, receive, send):
    if scope['type'] != 'http': return
    path = scope['path'].split('?')[0]; p = os.path.normpath(os.path.join(ROOT, path.lstrip('/')))
    if os.path.isdir(p): p = os.path.join(p, 'index.html')
    if not p.startswith(ROOT) or not os.path.isfile(p):
        await send({'type': 'http.response.start', 'status': 404, 'headers': []}); await send({'type': 'http.response.body', 'body': b''}); return
    data = open(p, 'rb').read(); hdr = {k.decode(): v.decode() for k, v in scope['headers']}; enc = 'gzip' in hdr.get('accept-encoding', '') and p.endswith(TEXT)
    if enc: data = gzip.compress(data, 6)
    h = [(b'content-type', (mimetypes.guess_type(p)[0] or 'application/octet-stream').encode()), (b'content-length', str(len(data)).encode()), (b'cache-control', b'no-cache')]
    if enc: h.append((b'content-encoding', b'gzip'))
    await send({'type': 'http.response.start', 'status': 200, 'headers': h}); await send({'type': 'http.response.body', 'body': data})
