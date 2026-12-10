# Agent 4 — Testeur (`tools/`, `docs/TESTS.md`)
## À faire
1. **Cherche les trous dans le sol** : script qui roule à travers les trois jeux (Libre, Goofy) à des vitesses différentes et détecte une voiture sous le terrain ; liste les coordonnées.
2. **Saccades de chargement** : mesure les images lentes pendant la conduite (pics > 50 ms), par jeu.
3. **Tremblements (z-fighting)** : captures avant/après sur routes, neige, eau.
4. **Goofy** : monstres qui se confondent (distance entre monstres < taille), billets sur la route (nombre à l'écran), nitro qui ne descend pas, étoiles de police affichées.
5. **Saut/vol** : 20 essais de saut sur collines, compte les échecs.
6. **Séance de 30 min** par jeu : fuites mémoire, appels de rendu, chargement (gzip, réseau lent), hors connexion.
7. Chaque défaut = une demande dans `docs/requests/8-N-*.md` avec capture et étapes. Rapport dans `docs/TESTS.md`. Livre souvent.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu testes déjà : ajoute, quand les livraisons arrivent (une capture par défaut, une demande `docs/requests/8-N-*.md` par défaut) :
1. **Goofy** : sol traversé en ville après l'adoption de `common/world/` (agent 1) ; appels de rendu ≤ 350 après le travail de l'agent 9 ; nitro ; étoiles (vraies étoiles, pas de carrés).
2. **Libre** : gravité 16 après l'agent 8 (vols par km, atterrissages) ; nuits (cycle de 10 min) ; pop-in.
3. **Arcade v5** : 30 min de jeu, fuites mémoire, accueil 800×450.
4. Dis-moi lesquels des packs triés sont réellement utilisés dans chaque jeu (liste des `.glb` chargés) : les packs doivent servir avant que les agents codent leurs propres modèles.

## Message du chef — 10 déc. (lot 19)
Zip 2 fusionné : merci pour le bug bloquant (corrigé). **Préfixe de tes demandes : `t-`** (plus `8-`, déjà pris par l'agent Véhicules) ; renomme tes anciennes si tu y touches. Prochain contrôle : relancer le test « recharger après une partie » sur les trois jeux après chaque livraison, et la gravité de Libre après l'agent 8.
