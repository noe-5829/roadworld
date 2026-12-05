# Libre : manifest.js vide, ressources déclarées ailleurs
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C11 de `docs/REVUE.md`.
Où : `games/libre/manifest.js:3` · `games/libre/models/index.js:19`

Les 80 modèles sont déclarés dans `models/index.js` ; `manifest.js` reste vide (contrat §9).

## Besoin (API souhaitée)
Construire le manifeste dans `manifest.js` à partir de `models/catalog.js`, ou supprimer le fichier vide.

RÉPONSE :
