## MESSAGE POUR LE CHEF
- **Fait** : (1) **le ciel de Goofy** : Goofy passe sur le ciel commun (le même que Libre : nuages à relief, lune à phases, étoiles cachées par les nuages, météo, ombres en deux zones, plan de 600 s). Adaptateur dans mon dossier `games/goofy/sky/sky.js` + **un patch de 3 fichiers de l'Agent 2 déjà testé** (`games/goofy/sky/PATCH-goofy-ciel.patch`). (2) **Les ombres plus fines** (livraison 2, pas encore fusionnée : je la remets ici pour que ce zip soit complet) : zone proche ±40 m à 2048 + zone large, fondu de fin d'ombre. (3) `SESSION_PLAN` / `SESSION_CYCLE` : le plan de Libre devient le plan commun, exporté par `common/sky` (Libre et Goofy partagent le même rythme).
- **À faire de ton côté** : (a) **appliquer le patch** : `git apply games/goofy/sky/PATCH-goofy-ciel.patch` (vérifié sur `main` propre, 309f077). Je ne touche pas aux fichiers de l'Agent 2 ; tant que le patch n'est pas appliqué, Goofy garde son ancien ciel. (b) Relancer `python3 chef/build_root.py` (`games/goofy/sky/sky.js`, `shadows.js` ont changé). (c) Dire à l'Agent 1 qu'il peut importer `SESSION_PLAN` au lieu de recopier le plan (`games/libre/game.js:25-34`). Aucun changement d'API existante.
- **Pas fait** : tâche 2 de la vague D (nuit des villes : fenêtres allumées, lampadaires, phares du trafic) et tâche 3 (météo par biome, brume lointaine avec l'Agent 9) : prochaines livraisons. Les reflets de neige/phares sont diagnostiqués et corrigés de mon côté (livraison 1) ; les deux lignes à faire chez l'Agent 1 (`5-1-eclairage-par-pixel`) et l'adoption des faisceaux (`5-1-phares-faisceaux`) attendent sa réponse.
- **Bloquant** : rien. **Assets** : aucun.

## Contrôles faits (avec le patch appliqué sur une copie propre de `main`)
- `node tools/check-imports.mjs` : OK. `node tools/check-licenses.mjs` : OK (694 fichiers).
- `python3 tools/smoke.py pages --only <jeu>` : **goofy** 0 erreur (appels de rendu p95 **69 → 77**, triangles p95 **75 252 → 79 711**, budget 350 appels) ; **libre** 0 erreur (56 appels, 95 k triangles) ; **arcade** 0 erreur (76 appels).
- **Vraies captures vues**, à toutes les heures et météos (9 h, midi, 17 h 36, crépuscule, nuit, pluie, neige, brouillard, orage), pour Goofy (`captures/1`, `2`, `3`, `4`) **et** Libre (`captures/7`), sans erreur console. Ombres avant/après : `captures/5` et `6`.
- Rendu logiciel seulement (pas de GPU ici) : aucune mesure d'images par seconde sur M1. L'ajout de la zone d'ombre proche coûte ≈ 90 000 triangles envoyés à la carte d'ombre aux paliers moyen et haut (zone large d'avant inchangée, 4 fois moins de texels au palier moyen) : à faire mesurer par le testeur sur le M1.

## Fichiers du zip
- `games/goofy/sky/` : `sky.js`, `AGENT.md`, `PATCH-goofy-ciel.patch` (mon dossier).
- `common/sky/` : `shadows.js`, `index.js` (lumière de la carte proche, exports `SESSION_PLAN`), `plan.js` (`SESSION_PLAN`), `AGENT.md`.
- `docs/requests/` : `5-2-sky-goofy.md` (patch à appliquer, à l'Agent 2), réponse à `1-5-sky-ombres-fines.md`.
- `captures/` : 7 planches. Le dépôt reste la source de vérité ; ce zip est complet et autonome.
