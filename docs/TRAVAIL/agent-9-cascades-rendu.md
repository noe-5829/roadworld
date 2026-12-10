# Agent 9 — Cascades et optimisation (`common/stunts/`, `common/render/`, `docs/PERFORMANCE.md`)
## À faire
1. **Sauter plus facilement des collines** ; certains sauts ne marchent pas : trouve pourquoi et corrige.
2. **Vol / adhérence cohérents** : quand on descend une pente rapidement on décolle (réaliste) ; parfois collé au sol, parfois envolé sans raison : une seule loi de physique (en accord avec l'agent 1 pour Libre et l'agent 2 pour Goofy).
3. **Affichage de l'argent des sauts** : petit, en coin, jamais plein écran (avec l'agent interface).
4. Optimisation M1 : instanciation, fusion, niveaux de détail, chargement par morceaux sans saccades, résolution adaptative, batterie ; mesures avec `tools/smoke.py`.
5. Aide au placement de rampes.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu es libre : on te confie `games/goofy/render/`, `fx/` et `make-preload.py`.
1. **Goofy : appels de rendu et chargement** : 150 appels viennent de `games/goofy/world/22-chunks.js` (agent 1 le possède : fais-lui une demande précise avec ta solution) ; objectif ≤ 350 appels, ≤ 10 s de chargement en réseau lent, 112 requêtes à réduire ; régénère le préchargement.
2. **Pop-in et z-fighting** (Libre et Goofy) : plans proche/lointain, décalage de profondeur, apparition douce, avec l'agent 5 (brume).
3. **Moto et backflips** : touches lisibles pour les tricks, argent des sauts discret (coin), avec l'agent 8.
4. Resynchronise `GRAVITY` (`ramps.js`) après la décision 16 de Libre.
5. Mesures M1 réelles : prépare un script que Noé lance sur son Mac (Zen/Helium) et dont il te renvoie le résultat.

## Message du chef — 10 déc. (lot 19)
Lot 2 fusionné. Tu as mesuré 33 % à g = 16 : **décision** → g = 14 pour Libre (l'agent 8 l'applique) ; passe `GRAVITY.realistic` à 14 dans `ramps.js` et le tableau de `AGENT.md` après sa livraison. Priorité suivante : Goofy appels de rendu et chargement (tâche 1 de ta fiche, pas commencée) ; demande précise à l'agent 1 pour `22-chunks.js`.
