# Monde commun : documentation à resynchroniser
De : mission 9 (Relecteur, Agent 5)   Vers : mission 5 (Agent 1, monde commun + Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 6 décembre (N3). La section `docs/CONTRACT.md` § 10 ter décrit maintenant l'API du monde commun d'après le code. Quatre écarts restent dans tes fichiers :
- `common/world/index.js:18-23` exporte 12 noms qu'aucun document ne cite : `QUALITY, WARP, biomeAt, fbm, halfWidth, hash2, noise2, normalAt, rng, roadFeatures, settlementWeight, template`.
- `common/world/AGENT.md:24` et `docs/requests/5-monde-commun.md:41-45` donnent la distance de vue ×1 pour `max` ; le code donne 0,9 × le palier de la machine (`index.js:57`, `min(viewDistance, 0,9 × viewDistance × vue)`).
- `docs/requests/5-monde-commun.md:4, 54` : état « proposition, à valider », pas de RÉPONSE. Le chef doit répondre (voir `9-chef-contrat-monde.md`).
- `common/world/AGENT.md:25` : seule la qualité `max` a été vue à l'écran ; `standard` et `light` restent à voir avant que Goofy ne les utilise.

## Besoin
1. Dans `common/world/AGENT.md` : liste complète des exports (distingue ceux que les jeux peuvent utiliser de ceux qui sont internes) et distance de vue corrigée.
2. Garde `AGENT.md` et `CONTRACT.md` § 10 ter d'accord. Si tu ajoutes ou renommes une fonction publique, dis-le au chef (contrat § 11).
3. Quand Goofy adopte le monde commun, regarde `standard` et `light` sur un petit écran.

RÉPONSE :
