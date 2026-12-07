# Monde commun : déclarer les modèles dans un manifest.js
De : mission 9 (Relecteur, Agent 5)   Vers : mission 5 (Agent 1, monde commun + Libre)
Urgence : confort
État : faite

## Contexte
Revue du 6 décembre (N2). `docs/CONTRACT.md` § 9 réserve `manifest.js` à la liste des fichiers qu'un module charge. `common/world/` n'en a pas : ses 80 modèles sont enregistrés dans le code (`common/world/models/index.js:8, 17-19`, à partir de `models/catalog.js`). Les commentaires de `models/catalog.js:1, 3` parlent encore du « monde de Libre ».

## Besoin
1. Créer `common/world/manifest.js` qui exporte `manifest` (mêmes ids `dossier/nom`, mêmes URL) ; `models/index.js` l'importe et appelle `loader.register(manifest, import.meta.url)`. Ne change aucun id : Libre en dépend.
2. Remplacer « Libre » par « monde commun » dans les commentaires de `models/catalog.js` (le rôle des modèles ne change pas).
3. Contrôle : `node tools/check-imports.mjs` toujours à 2 erreurs (celles de Goofy) ; `precache.json` contient `common/world/manifest.js` après `python3 chef/build_root.py` (le chef le fabrique).

RÉPONSE :

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `common/world/models/index.js:8, 17-19` · `common/world/models/catalog.js:1, 3`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `common/world/manifest.js:3` existe, `common/world/models/index.js:7, 17` l'importe, `models/catalog.js` ne parle plus de Libre.
