# Libre : manifest.js vide, ressources déclarées ailleurs
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C11 de `docs/REVUE.md`.
Où : `games/libre/manifest.js:3` · `games/libre/models/index.js:19`

Les 80 modèles sont déclarés dans `models/index.js` ; `manifest.js` reste vide (contrat §9).

## Besoin (API souhaitée)
Construire le manifeste dans `manifest.js` à partir de `models/catalog.js`, ou supprimer le fichier vide.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Résolue : Libre ne charge plus de ressources lui-même (le monde est dans `common/world/`) ; `games/libre/manifest.js:3` vide est conforme à `ARCHITECTURE.md` (« vide s'il n'y en a pas »). Le même défaut existe dans le monde commun : voir `9-5-monde-manifest.md`.
