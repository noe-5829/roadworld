# Agent 9 — Cascades et optimisation (`common/stunts/`, `common/render/`, `docs/PERFORMANCE.md`)
## À faire
1. **Sauter plus facilement des collines** ; certains sauts ne marchent pas : trouve pourquoi et corrige.
2. **Vol / adhérence cohérents** : quand on descend une pente rapidement on décolle (réaliste) ; parfois collé au sol, parfois envolé sans raison : une seule loi de physique (en accord avec l'agent 1 pour Libre et l'agent 2 pour Goofy).
3. **Affichage de l'argent des sauts** : petit, en coin, jamais plein écran (avec l'agent interface).
4. Optimisation M1 : instanciation, fusion, niveaux de détail, chargement par morceaux sans saccades, résolution adaptative, batterie ; mesures avec `tools/smoke.py`.
5. Aide au placement de rampes.
