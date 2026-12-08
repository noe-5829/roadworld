# Agent 4 — Testeur (`tools/`, `docs/TESTS.md`)
## À faire
1. **Cherche les trous dans le sol** : script qui roule à travers les trois jeux (Libre, Goofy) à des vitesses différentes et détecte une voiture sous le terrain ; liste les coordonnées.
2. **Saccades de chargement** : mesure les images lentes pendant la conduite (pics > 50 ms), par jeu.
3. **Tremblements (z-fighting)** : captures avant/après sur routes, neige, eau.
4. **Goofy** : monstres qui se confondent (distance entre monstres < taille), billets sur la route (nombre à l'écran), nitro qui ne descend pas, étoiles de police affichées.
5. **Saut/vol** : 20 essais de saut sur collines, compte les échecs.
6. **Séance de 30 min** par jeu : fuites mémoire, appels de rendu, chargement (gzip, réseau lent), hors connexion.
7. Chaque défaut = une demande dans `docs/requests/8-N-*.md` avec capture et étapes. Rapport dans `docs/TESTS.md`. Livre souvent.
