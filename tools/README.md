# Outils de Road World

**Une commande pour tout vérifier** : `python3 chef/verifier.py` (fabrique les fichiers générés, contrôle l'architecture, les licences, la documentation, les tests de Chaos Road, des routes et des créatures, cherche des secrets). `--navigateur` ajoute les pages dans Chromium, en ligne et hors connexion. `--controle` ne modifie rien : c'est ce que GitHub lance.

Exécutables avec **Node ≥ 18** ou **Python 3**, rien à installer, sauf `smoke.py` (Playwright).

| Outil | Commande | Rôle |
|---|---|---|
| `serve.py` | `python3 tools/serve.py [port] [--no-browser]` | Serveur local (les modules JS exigent un serveur). Écoute seulement sur cette machine ; si le port est pris, prend le suivant ; n'affiche que les erreurs (fichier introuvable…). Double-clic : `LANCER.command` (Mac), `lancer.bat` (PC). |
| `check-imports.mjs` | `node tools/check-imports.mjs` | Vérifie l'architecture (voir ci-dessous). Code de sortie 1 s'il y a des erreurs. |
| `check-docs.mjs` | `node tools/check-docs.mjs` | Vérifie que les fichiers cités par les pages de référence existent (la liste des pages est en tête de l'outil) et que le contrat décrit les exports et événements de `common/`. |
| `test-interface.py` | `python3 tools/test-interface.py` | Menus, réglages et garage dans Chromium (Playwright). |
| `check-licenses.mjs` | `node tools/check-licenses.mjs` | Vérifie que chaque fichier de `assets/` est inscrit dans `assets/licenses/SOURCES-ET-LICENCES.md`. |
| `assets-usage.mjs` | `node tools/assets-usage.mjs` | Compte les modèles de `assets/bibliotheque/` que le code utilise. |
| `smoke.py` | `python3 tools/smoke.py pages --only libre` | Ouvre les pages dans Chromium (rendu logiciel) : erreurs, captures, poids ; demande `pip install playwright` puis `playwright install chromium`. |

## check-imports
- Un dossier n'importe un autre dossier de `common/` que par son **`index.js`** (jamais un fichier interne d'un autre module).
- Personne n'importe un dossier de jeu (`games/*`) ni `menu/`.
- Pas de `localStorage` / `sessionStorage` / `indexedDB` hors de `common/core/` (passer par `ctx.save` et `ctx.settings`).
- Pas d'écriture sur `window.*` : **`THREE` est la seule globale**.
- Fichiers de plus de **600 lignes** : avertissement (ne fait pas échouer).
- Les commentaires sont ignorés ; `vendor/` et `node_modules/` ne sont pas analysés.

## check-licenses
Un fichier est « couvert » si son chemin, son nom, son nom sans extension ou l'un de ses dossiers parents apparaît dans une ligne du tableau. Les `README`, `.gitkeep` et le dossier des licences sont ignorés. Ajoute **une ligne par ressource** (nom, auteur, licence, URL, « Utilisée dans » avec le chemin).

## Rappel
Noé ne demande pas de campagne de tests : ces outils servent à garder le dépôt propre, pas à remplacer le test en ligne.
