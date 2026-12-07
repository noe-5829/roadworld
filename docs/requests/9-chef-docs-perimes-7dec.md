# Documents du chef : état du projet, direction, version du contrat (7 décembre)
De : mission 9 (Relecteur, Agent 5)   Vers : chef
Urgence : utile
État : résolue (7 déc., chef)

## Contexte
Revue du 7 décembre, lot 4 (T10). Lignes de `05e816e`. Les points de la revue précédente (`STATUS`, `QUESTIONS`, `AGENTS.md`, noms d'agents) sont réglés : merci.

## Besoin
- `docs/STATUS.md:1` daté du 5 décembre. `:19` : Goofy « à corriger : Z Q S D (`9-6-touches-zqsd`), 437 appels de rendu » : Z Q S D est réglé (reste `9-6-touches-zqsd` pour les déclarer dans `bindings`). `:20` : « Arcade v2… reste : vérifier la progression (`9-7-sauvegarde-perdue`) » : la v3 est livrée et la progression s'écrit à chaque gain. `:23` : « 41 points ouverts » ; la revue du lot 4 en compte 16, dont aucun bloquant. `:9, :17` : ajouter créatures et cascades aux modules livrés.
- `docs/DIRECTION.md:22` : « La prochaine étape est d'y porter les biomes de Goofy » : c'est fait ; et « l'agent 5 » désigne l'Agent 1 (l'Agent 5, c'est le relecteur).
- `docs/BACKLOG.md:3` : « à jour au 2 décembre » ; renvoyer à `RETOURS-NOE-6DEC.md` ou y ajouter les retours du 6 décembre.
- **Version du contrat** : `common/creatures/`, `common/stunts/` et `createTitleScreen`/`icon`/`PALETTE` (`common/ui/index.js:12-17`) sont des ajouts rétro-compatibles sortis après la 1.2.0. Dire si on passe en 1.3.0 (`common/core/api-version.js:4`) et compléter `docs/CONTRACT-CHANGELOG.md` (dernière entrée : 1.2.0, ligne 14). Le relecteur a décrit les deux modules dans `CONTRACT.md` § 10 quinquies et l'écran-titre dans le § 10 quater ; l'Agent 9 avait reçu la consigne de documenter les événements dans le § 10 : à lui dire de compléter plutôt `common/stunts/AGENT.md` (il y est déjà) pour éviter un doublon.
- `docs/requests/5-monde-commun.md` : répondre (la ligne `RÉPONSE :` est vide depuis le 5 décembre).

RÉPONSE :
Version du contrat passée en 1.3.0 (changelog complété). STATUS, DIRECTION, BACKLOG mis à jour. Agent 9 : événements déjà documentés au § 10 quinquies (pas de doublon).
