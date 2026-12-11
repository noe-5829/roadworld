# Régénère la liste <link rel="modulepreload"> de index.html. Usage : python3 games/goofy/make-preload.py .  (depuis la racine du dépôt)
# Génère les <link rel="modulepreload"> de games/goofy/index.html : tous les modules JS que la page charge, découverts en suivant les imports.
import re, os, sys
ROOT = sys.argv[1]                      # racine du dépôt
PAGE = os.path.join(ROOT, 'games/goofy/index.html')
seen, order = set(), []
def crawl(path):
    path = os.path.normpath(path)
    if path in seen or not os.path.exists(path): return
    seen.add(path); order.append(path)
    t = open(path, encoding='utf-8').read()
    base = os.path.dirname(path)
    for m in re.finditer(r"(?:import|export)\s*(?:[^'\"]*?from\s*)?['\"](\.[^'\"]+)['\"]|import\(\s*['\"](\.[^'\"]+)['\"]\s*\)", t):
        crawl(os.path.join(base, m.group(1) or m.group(2)))
html = open(PAGE, encoding='utf-8').read()
for m in re.finditer(r"(?:import\s*\{[^}]*\}\s*from|import\()\s*['\"](\.[^'\"]+)['\"]", html):
    crawl(os.path.join(os.path.dirname(PAGE), m.group(1)))
crawl(os.path.join(ROOT, 'games/goofy/game.js'))
links = []
for p in order:
    rel = os.path.relpath(p, os.path.dirname(PAGE)).replace(os.sep, '/')
    links.append('<link rel="modulepreload" href="%s">' % (rel if rel.startswith('.') else './' + rel))
block = '<!-- modulepreload : généré (voir AGENT.md) ; garde cette liste à jour quand tu ajoutes ou renommes un module -->\n' + '\n'.join(links) + '\n'
html = re.sub(r"<!-- modulepreload :.*?-->\n(?:<link rel=\"modulepreload\"[^\n]*\n)+", '', html, flags=re.S)
html = html.replace('<link rel="stylesheet" href="../../common/ui/base.css">', block + '<link rel="stylesheet" href="../../common/ui/base.css">', 1)
open(PAGE, 'w', encoding='utf-8').write(html)
print(len(order), 'modules préchargés ;', sum(1 for p in order if '/games/goofy/' in p.replace(os.sep, '/')), 'dans games/goofy')
