# Exporter createSave et vérifier les scripts des pages HTML
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C9 de `docs/REVUE.md`.
Où : `common/core/save.js:18` · `games/goofy/cheats.html:64` · `tools/check-imports.mjs`

`createSave` n'est pas exporté par `index.js`, et `check-imports` ne lit pas les scripts écrits dans les pages HTML : l'écart passe inaperçu.

## Besoin (API souhaitée)
Exporter `createSave` et faire analyser les `<script type="module">` en ligne.

RÉPONSE : `createSave` exporté par l'agent Noyau (6 déc.) ; `tools/check-imports.mjs` analyse maintenant les `<script type="module">` en ligne des pages HTML (chef, 6 déc.).

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `common/core/index.js:7` exporte `createSave`, et `tools/check-imports.mjs` lit maintenant les pages HTML. Reste l'import de `cheats.html` : voir `9-6-import-interne.md`.
