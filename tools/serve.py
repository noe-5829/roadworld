#!/usr/bin/env python3
"""Petit serveur local : les modules JS (import) ne marchent pas en ouvrant index.html par double-clic.

Usage :  python3 tools/serve.py [port] [--no-browser]      puis ouvre http://localhost:8000/
Sur Mac : double-clic sur LANCER.command. Sur PC : double-clic sur lancer.bat.

- Écoute seulement sur cette machine (127.0.0.1) : personne d'autre sur le réseau ne voit le jeu.
- Si le port est déjà pris, essaie les suivants (8001, 8002…) et affiche l'adresse à ouvrir.
- Plusieurs fichiers à la fois (le navigateur en demande beaucoup pour les modèles 3D) ; aucun cache (tu vois tes changements).
- N'affiche que les problèmes (fichier introuvable…), pas chaque requête. Ctrl+C pour arrêter.
"""
import http.server
import os
import sys
import webbrowser

if sys.version_info < (3, 7):
    sys.exit('Road World demande Python 3.7 ou plus récent (tu as ' + sys.version.split()[0] + '). Télécharge-le sur https://www.python.org/downloads/')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_TRIES = 11   # essaie le port demandé puis les 10 suivants


class Handler(http.server.SimpleHTTPRequestHandler):
    # Types explicites : sous Windows, Python lit le registre, et un .js déclaré « text/plain » casse les modules ES.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
        '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
        '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
        '.woff2': 'font/woff2', '.woff': 'font/woff', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
        '.wasm': 'application/wasm', '.ico': 'image/x-icon',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, format, *args):
        # Silence pour les requêtes réussies ; on signale seulement les erreurs (surtout les fichiers introuvables).
        try:
            code = int(args[1])
        except (IndexError, ValueError):
            return
        if code >= 400:
            print('  %d  %s' % (code, self.path))

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            pass   # le navigateur a annulé la requête (rechargement de page) : normal


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    open_browser = '--no-browser' not in sys.argv[1:]
    try:
        port = int(args[0]) if args else 8000
    except ValueError:
        sys.exit('Port invalide : « ' + args[0] + ' ». Exemple : python3 tools/serve.py 8000')

    os.chdir(ROOT)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    httpd = None
    for p in range(port, port + MAX_TRIES):
        try:
            httpd = http.server.ThreadingHTTPServer(('127.0.0.1', p), Handler)
            port = p
            break
        except OSError:
            continue
    if httpd is None:
        sys.exit('Aucun port libre entre %d et %d. Ferme l\'autre serveur ou choisis un port : python3 tools/serve.py 9000' % (port, port + MAX_TRIES - 1))

    url = 'http://localhost:%d/' % port
    print('Road World : ' + url + '   (Ctrl+C pour arrêter)')
    if open_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nServeur arrêté.')
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
