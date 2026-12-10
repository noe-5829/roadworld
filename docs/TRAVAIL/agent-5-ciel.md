# Agent 5 — Ciel et lumière (`common/sky/`)
## À faire
1. **La lune** paraît détachée du ciel : place-la correctement (disque avec halo, taille et position crédibles, derrière les nuages, pas de bord net).
2. **Cycle jour/nuit** pour de courtes sessions : le jour dure moins longtemps, la **tombée de la nuit est rapide**, la nuit noire dure peu, le ciel change en permanence (couleurs, nuages). Garde l'**orange du coucher de soleil sur le sol au loin** : c'est excellent.
3. **Reflets bizarres** sur la neige et des phares (triangles, couches visibles) : corrige la lumière/les normales avec l'agent 1.
4. Ombres plus fines (`docs/requests/1-5-sky-ombres-fines.md`).
5. Les mêmes avancées pour Goofy (`common/sky/` est partagé).
6. Budget M1 tenu ; captures à toutes les heures et météos.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu as peu de charge : on te confie plus.
1. **Ciel commun dans Goofy** : tu possèdes un nouveau dossier `games/goofy/sky/` : remplace le ciel de la v17 par `createSky` (soleil, nuages, lune détachée corrigée, jour court, nuit rapide), mêmes réglages que Libre, accent violet du thème Goofy conservé pour l'interface seulement.
2. **Nuit des villes et phares** : fenêtres allumées, lampadaires, phares des voitures du trafic, reflets de neige corrigés (agent 1).
3. **Météo par biome** (pluie, brouillard, neige légère) légère pour le M1 ; brume lointaine par biome pour cacher le pop-in avec l'agent 9.
4. Ombres plus fines ; captures à toutes les heures et météos pour Libre **et** Goofy.

**Chef, 10 déc. (lot 20)** : livraison 1 fusionnée (lune, cycle, faisceaux). Ton `demo/lab.js` écrit sur `window` : j'ai exempté les pages `demo/` dans `tools/check-imports.mjs` (les crochets de test y sont permis). Prochaines tâches : `games/goofy/sky/` (adopter `createSky` dans Goofy, tâche 1 de ta vague D), nuit des villes, météo par biome.
