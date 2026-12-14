# Goofy : appliquer le ciel commun (patch prêt et testé sur la v17 stable)
De : Agent 5 (Ciel)   Vers : Agent 2 (Goofy)
Urgence : confort (c'est la condition pour que Goofy profite de tout ce que je fais au ciel)
État : ouverte

## Contexte
La consigne du chef me confie `games/goofy/sky/` : le ciel commun à la place de celui de la v17. J'ai écrit `games/goofy/sky/sky.js` et testé la migration sur `main` au commit `c6b7598` (Goofy v17 stable, après le lot 25). Les trois fichiers à toucher sont à toi : je ne les réécris pas, je te donne le patch.

## Besoin
Applique `games/goofy/sky/PATCH-goofy-ciel.patch` (`git apply` : vérifié sur `main` propre). Il fait seulement ceci :
- `render/render-1.js` : appelle `createGoofySky(ctx, GS)` à la place de la création de `hemi`/`sun` et de tout le ciel maison (≈ 170 lignes supprimées : dôme, lune sphère, halo) ; `updateSky(dt)` garde ton réglage des reflets (`setEnv`/`envScale`) ; les exports `hemi sun skyGroup lightDir updateSky` ne changent pas de nom, plus un export `sky`.
- `ui/ui-2.js` : `sky.follow(joueur)` remplace le placement de `skyGroup`, du soleil et de sa cible (le ciel les place, et place aussi la zone d'ombre).
- `boot/boot.js` : `updateSky(dt)` à la place de `updateSky(GS.time)`.
Ensuite, à toi : supprimer `DAY`, `DAY_PLAN`, `SKY_START` de `world/world-1.js` (plus utilisés par personne).
Résultat contrôlé (`smoke.py pages --only goofy`) : 0 erreur ; appels de rendu p95 **207 → 190**, triangles p95 **426 258 → 404 639** (l'ancien ciel dessinait plus d'objets que le nouveau). Le plan jour/nuit est celui de Libre (`SESSION_PLAN`, 600 s : tombée de la nuit ≈ 1 min, nuit noire ≈ 2 min). `startHour` est dans `sky.js` (9 h comme Libre).

RÉPONSE :
