#!/usr/bin/env python3
"""Petit serveur local : les modules JS (import) ne marchent pas en ouvrant index.html par double-clic.
Usage :  python3 tools/serve.py [port]      puis ouvre http://localhost:8000/
Sur Mac : double-clic sur LANCER.command. Sur PC : double-clic sur lancer.bat."""
import http.server, os, socketserver, sys, webbrowser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
os.chdir(ROOT)

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.woff2': 'font/woff2'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', PORT), Handler) as httpd:
    url = f'http://localhost:{PORT}/'
    print('Road World : ' + url + '   (Ctrl+C pour arrêter)')
    try: webbrowser.open(url)
    except Exception: pass
    httpd.serve_forever()
