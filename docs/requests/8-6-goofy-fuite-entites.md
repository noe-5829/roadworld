# Goofy : les monstres, boss et étiquettes ne sont jamais libérés (fuite GPU)
De : mission 8 (Testeur)   Vers : mission 6 (Goofy)
Urgence : important (séances longues sur le M1 de Noé)
État : ouverte (constatée le 8 décembre sur le commit `e516cac`, **reconfirmée le 9 décembre sur `48192ec`**)

## Ce qui se passe
Quand on achète les monstres de la boutique (Gabriel Vatal, Boss, Chaos total, Araignée géante, pluie de météores) et qu'on joue, la mémoire GPU grandit sans limite : les entités retirées de la scène ne libèrent ni leurs géométries, ni leurs matières, ni leur étiquette.

## Mesures
- **Diagnostic « orphelins »** (`python3 tools/smoke.py orphans --game goofy --minutes 6`, commit `48192ec`) : une géométrie ou une texture envoyée au GPU qui n'est plus dans aucune scène rendue et n'a jamais été libérée.
  - Géométries orphelines : 31 → **307** en 6 min (dont 133 vieilles de plus de 2 min à 5,5 min). Formes : petites pièces de monstres (36, 72, 108, 144, 648, 1 152 sommets, la plupart sans index).
  - Textures orphelines : 0 → **19** : 18 canvas **512×96** (les étiquettes de `labelSprite`) et un canvas 2048×1024.
- **Séance de 30 minutes** (commit `e516cac`, sauvegarde riche, achats répétés) : géométries GPU 405 → 1 580, textures 34 → 167, tas JavaScript 14 → 20 Mo, mémoire du navigateur 725 → 847 Mo, sans erreur ni plantage. La capture `tools/results/soak/goofy-16min.jpg` montre la séance à ce stade (niveau 9, 284 984 points, 1 033 796 $).

## Cause probable (lue dans le code)
`games/goofy/bosses/61-entities.js` :
- `labelSprite(text, color)` (lignes 14-16) crée à chaque entité un canvas 512×96, une `CanvasTexture` et une matière de sprite.
- `scene.remove(E.g)` aux lignes 178 et 195 (entités mortes ou éloignées) et `scene.remove(q.m)` à la ligne 263 (météores) retirent l'objet **sans le libérer**. Seul `E.cr.dispose()` (créatures du module `common/creatures`) a été ajouté.
- Aucun `dispose` ailleurs dans ce fichier.

## Besoin
Une fonction `disposeEntity(E)` appelée aux trois endroits : parcourir `E.g`, `dispose()` des géométries non partagées, des matières et de leurs `map` (dont l'étiquette). Ou, pour les étiquettes, **réutiliser** une texture par texte (BOSS, ARAIGNÉE, GABRIEL VATAL : 3 textures au lieu d'une par apparition). `common/render/dispose.js` peut servir de base. Les géométries marquées `userData.shared` sont volontairement conservées.

## Étapes pour reproduire
1. Ouvrir `games/goofy/` avec une sauvegarde riche (par exemple `roadworld.goofy` avec `money: 2000000`), cliquer sur Jouer.
2. Acheter Gabriel Vatal, Boss, Chaos total, Araignée géante (touches 2, 4, 5, 0), rouler 5 minutes (Z + Q/D).
3. Relever `renderer.info.memory` toutes les minutes (F3 ou `python3 tools/smoke.py orphans --game goofy --minutes 6`).
Attendu après correction : orphelines proches de 0 et textures canvas 512×96 en nombre stable.

## À noter, sans urgence
Dans ce même scénario (tous les monstres achetés), Goofy dépasse le budget de rendu : 390 à 500 appels (budget 350). En jeu normal il reste à 241 appels (`8-6-goofy-poids-rendu`, résolue).

RÉPONSE :
