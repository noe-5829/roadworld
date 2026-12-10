# STATUS à mettre à jour, recette à corriger, demandes à clore
De : mission 9 (Relecteur, Agent 5)   Vers : chef
Urgence : confort
État : traitée (10 déc., chef)

## Contexte
Revue du 7 décembre, lots 5 à 8 (T10, N6). Lignes de `96cedc5`.

## Besoin
1. **Précache** : réglé par le lot 8 (`precache.json` identique à une reconstruction, version `567a86233e7d`). Rappel : relancer `python3 chef/build_root.py` en dernier avant chaque fusion ; la version a été fausse après le passage de `api-version.js` à 1.3.0.
2. **STATUS.md (T10)** : le tableau des missions date du 6 décembre. `:14, :15` listent comme défauts des points réglés (`createSettings`, `legacySave`, `audio.beep`, ligature « fi ») ; `:18` « premier train… pas encore montable » (c'est un décor, fait) ; `:19` Goofy « à corriger : Z Q S D, 437 appels » (réglé : 241 appels) ; `:20` Arcade « v2… reste : vérifier la progression » (v3, la progression s'écrit à chaque gain) ; `:21` testeur « 409 appels » ; `:23` relecteur « 41 points » (18 après cette revue) ; `:6` « hors connexion vérifié le 5 décembre » (le testeur l'a refait le 7). `:46` annonce un nettoyage des fichiers morts « Goofy/Arcade » : Goofy n'en a pas ; il y en a deux dans Arcade (`gfx/models.js`, `world/city.js`) et un dans Libre (`drive/lights.js`).
3. **Recette d'intégration (N6)** : `docs/requests/4-jeux-integration-vehicules.md:16` (point 7, « Sons ») invite à brancher `ctx.audio` ; le projet n'a aucun son. Retirer ce point avant de clore la demande (la recette est appliquée par Libre et Arcade).
4. **Demandes à clore ou à compléter** (toutes lignes vérifiées dans `docs/REVUE.md`, tableau des 21 demandes) : `2-1-core-reglages-et-commandes` et `chef-6-cheats-createsave` sont **closes** (code vérifié) ; `5-9-argent-et-sauts` est close dans sa réponse mais n'a pas de ligne « État » ; `5-chef-vitesse-voiture` n'a pas de ligne « État » non plus et reste ouverte (pas de préréglage `explore` dans `common/vehicles`, `games/libre/drive/car.js:42` règle `veh.P` à la main).

RÉPONSE :
RÉPONSE (10 déc., chef) : précache régénéré à chaque fusion (`python3 chef/build_root.py` en dernier). STATUS.md : les entrées datées sont remplacées par des sections datées (9 et 10 déc.), le tableau du 6 déc. n'est plus la référence. Recette `4-jeux-integration-vehicules.md` point 7 « Sons » : à ignorer, le projet n'a aucun son (priorité la plus basse). Demande `5-chef-vitesse-voiture` : reste ouverte, voir l'agent 8.
