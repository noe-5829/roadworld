# Agent 1 — Monde commun + Libre (`common/world/`, `games/libre/`)
Objectif : Libre, le plus beau jeu possible. Chaque avancée utile à Goofy va dans `common/world/`.

## À faire (par priorité)
1. **On traverse le sol et des endroits de la carte** : corrige (collision au sol, chargement des morceaux, hauteur calculée avant d'afficher). Priorité absolue.
2. **Chargement par saccades** : le monde doit apparaître en douceur, sans à-coups ni tremblements. Tremblements d'objets superposés (z-fighting) : corrige (décalage de profondeur, plans proches/lointains, une seule couche à la fois).
3. **Chargement ≤ 10 s** : écran jouable d'abord, modèles de la zone de départ, le reste en arrière-plan après « Jouer ».
4. **Biomes** : travail énorme. Biomes **de la vraie vie** (forêt, taïga, désert, savane, plaine, montagne, neige, marécage, plage, ville…), inspirés de la variété de Minecraft sans ses biomes bizarres. Transitions douces.
5. **Maisons typiques par biome** comme dans la v17 (`legacy/src/`) : reprends leur style ; les maisons actuelles sont moches.
6. **Traces de freinage / drift** : refaites, belles (fines, fondues, qui suivent le sol).
7. **Reflets bizarres** sur la neige (triangles/couches visibles) et phares : corrige avec l'agent 5.
8. **Commandes** : bouton **voler**, touche **A** = avancer sans arrêt, **Tab** = boost comme dans Goofy.
9. **Échap → Boutique** (avec l'agent interface, `common/ui/shop.js`) : améliorations (aéroglisseur : roues qui se tournent pour aller sur l'eau ; grosses roues sur la neige ; sauter plus haut…), **réparer la voiture soi-même** (la voiture se casse, c'est le joueur qui paie la réparation), payé avec l'argent gagné.
10. **Animaux** : on peut les tuer (avec l'agent 7). **Voitures du trafic** : choc = dégâts pour les deux ; si on la détruit : explosion, pas d'argent.
11. **Carte** : supprimée (ne sert à rien, ralentit).
12. **Nuits** : le jour dure moins longtemps, la tombée de la nuit est plus rapide, la nuit noire dure peu ; le ciel change tout le temps (avec l'agent 5).
13. **Sauts** : sauter plus facilement des collines ; certains sauts ne marchent pas, comprends pourquoi (avec l'agent 9). Pas de montants d'argent qui couvrent l'écran (compact, avec l'agent interface).
14. Route : certaines routes ne sont toujours pas finies (raccords).
15. Reste de la liste de beauté : voitures garées, miroir, relief, fumée (fait) ; ombres fines (agent 5).

## Ajout 9 déc. (Noé) — Libre = voyage libre
Noé veut **son mode vol dans Libre** (bouton de vol, déjà demandé). Libre doit être **à peu près le même jeu que Goofy, mais sans police ni monstres** : voyage libre, avec **voiture améliorable** (boutique Échap, mêmes valeurs vitesse/puissance/vie/nitro). Collines : sauts plus faciles (voir correctif de l'agent 9 pour l'agent 8).

## Retours 9 déc. (Noé, après test de Libre)
- Très content : drifts beaux, coucher de soleil beau, chargement rapide, jeu bien plus beau.
- **Mode vol** : toujours pas là → priorité. **Changement de vue** impossible : à rétablir.
- **Routes** : continuité encore cassée (la route s'arrête, raccords), **panneaux à des endroits aléatoires**, **voies ferrées qui s'arrêtent**. **Train** horrible : refaire avec de vrais assets ; il s'arrête, repart dans l'autre sens et change de couleur → corriger.
- Voiture totalement cassée : on ne peut plus rien faire → réparation/remorquage possible.
- Le monde apparaît devant la caméra (pop-in) : gênant mais passable ; lisser.
- Libre sert de **terrain d'expérimentation des assets** (arbres, etc.) ; Goofy reste le jeu principal.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Ton dossier s'agrandit : tu possèdes aussi `games/goofy/world/` (voir `OWNERS.md`). **Utilise les packs Quaternius** (nature, fermes, village médiéval, train) dès qu'ils sont triés dans `assets/models/` : aucun arbre ni maison codé à la main.
1. **Goofy : adopte `common/world/`** (la carte de Goofy est la plus belle : le monde commun en part). Règle en premier **« on passe à travers le sol dans la ville »**, puis les villes, maisons par biome, montagnes, palmiers droits, dunes. Libre et Goofy doivent partager carte, routes et bâtiments.
2. Libre : vol et changement de vue (déjà A/Tab/E livrés : vérifie le bouton de vol), routes continues (raccords), panneaux bien placés, voies ferrées complètes, **train refait avec le Train Pack** (décor seulement, ne change ni de sens ni de couleur).
3. Biomes réels (forêt, taïga, désert, savane, plaine, montagne, neige, marécage, plage) avec les packs nature ; fermes et animaux de ferme en plaine (en accord avec l'agent 7).
4. Libre : boutique Échap (aéroglisseur, roues neige, réparation par le joueur) avec l'agent 6 ; réparation/remorquage si voiture cassée.
5. Chargement ≤ 10 s en réseau lent (12 s mesurés) : écran jouable d'abord.

## Message du chef — 10 déc. (lot 19)
Carrefours : livraison 13 fusionnée (relief plat au croisement, routes posées sur le relief dessiné, lignes qui s'arrêtent). Demande à l'agent 2 de vérifier les villes de Goofy. Suite de ta liste Vague D inchangée (adoption de `common/world/` dans Goofy d'abord).

**Chef, 10 déc. (lot 20)** : trafic fusionné (épave immobile 25 s). À faire en priorité sur ce lot : (1) **éclairage par pixel** du terrain (`docs/requests/5-1-eclairage-par-pixel.md`, deux lignes dans `common/world/index.js` : c'est la cause des « étoiles » des phares sur la neige) ; (2) brancher le faisceau partagé `createHeadlightBeams` (`common/sky/beams.js`, `docs/requests/5-1-phares-faisceaux.md`) à la place des cônes de `lights.js` ; (3) la voiture ne se répare plus toute seule (8 PV/s) quand la boutique de l'agent 6 est prête.
