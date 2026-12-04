# Reprise d'une ancienne clé de sauvegarde (progression de la v17 de Goofy)
De : mission 6 (Goofy)   Vers : chef
Urgence : bloquante pour ne pas effacer la progression de Noé (argent, achats, compteurs, œufs de Pâques)
État : faite (le chef, 4 décembre)

## Contexte
La v17 sauvegardait dans `localStorage['route-infinie-v17']` (et l'image de Gabriel dans `'gabriel-img'`). Goofy utilise maintenant `ctx.save` (« roadworld.goofy »). Un jeu n'a pas le droit de lire `localStorage`, et `createSave` ne sait pas reprendre une ancienne clé.

## Besoin
Une option du noyau, par exemple `defineGame({ legacySave: [{ key: 'route-infinie-v17', into: 'progress' }, { key: 'gabriel-img', into: 'gabriel', raw: true }] })` : au premier lancement, si `ctx.save` est vide, le noyau copie ces clés (JSON ou texte brut) dans `ctx.save`, une seule fois.

## En attendant
`games/goofy/save/v17-import.js` fait cette copie lui-même (lecture seule, une fois). C'est la seule infraction de Goofy à `check-imports` (2 erreurs « accès direct au stockage »). Le fichier disparaîtra dès que l'option existe.


RÉPONSE : fait dans le noyau : `defineGame({ legacySave: [{ key, into, raw? }] })` (voir CONTRACT.md). Goofy peut supprimer `save/v17-import.js` et déclarer `legacySave: [{ key: "route-infinie-v17", into: "progress" }, { key: "gabriel-img", into: "gabriel", raw: true }]`.
