# Goofy : les monstres, boss et étiquettes ne sont jamais libérés (fuite GPU)
De : Agent 4 (Testeur)   Vers : Agent 2 (Goofy, ancienne mission 6)
Urgence : importante (séances longues sur le M1 de Noé), mais plus légère qu'avant sur la v17
État : **ouverte** (constatée le 8 déc. sur `e516cac`, reconfirmée le 9 déc. sur `48192ec`, **reconfirmée le 13 déc. sur `c6b7598`**, Goofy v17)
Remplace : `8-6-goofy-fuite-entites`

## Ce qui se passe
Quand on achète les monstres de la boutique (Gabriel Vatal, Boss, Araignée, météores) et qu'on joue, des géométries et des textures envoyées au GPU ne sont plus dans la scène mais ne sont jamais libérées.

## Mesures (diagnostic « orphelins » : `python3 tools/smoke.py orphans --game goofy --minutes 6`)
| Version | Géométries orphelines (début → fin, 6 min) | dont > 2 min | Textures orphelines |
|---|---|---|---|
| `48192ec` (monde commun) | 31 → 307 | 133 | 0 → 19 (18 canvas 512×96) |
| **`c6b7598` (v17 stable)** | **26 → 88** | **80** | **3 → 8 (canvas 512×96)** |
Formes orphelines sur la v17 : 39 boîtes de 36 sommets, 8 de 72, 7 de 144, 4 de 648, 4 de 306 (pièces de monstres), plus 8 canvas 512×96 (étiquettes). Séance de 30 min sur `e516cac` : géométries GPU 405 → 1 580, textures 34 → 167, mémoire du navigateur 725 → 847 Mo. Aucune erreur ni plantage.

## Cause (lue dans le code, `games/goofy/bosses/bosses.js`)
- `labelSprite(text, color)` (ligne 16) crée à chaque entité un canvas 512×96, une `CanvasTexture` et une matière de sprite ; il est appelé aux lignes 62 (BOSS), 86 (ARAIGNÉE) et 110 (GABRIEL VATAL).
- `scene.remove(E.g)` aux lignes 150 et 167 (entités mortes ou à plus de 800 m) et `scene.remove(q.m)` à la ligne 243 (météores) retirent l'objet **sans le libérer**. Seul `E.cr.dispose()` (créatures du module) est appelé (lignes 151 et 167).

## Besoin
Une fonction `disposeEntity(E)` appelée aux trois endroits : parcourir `E.g`, `dispose()` des géométries non partagées, des matières et de leurs `map` (dont l'étiquette). Pour les étiquettes, on peut aussi **réutiliser** une texture par texte (3 textures, au lieu d'une par apparition). Les géométries marquées `userData.shared` sont volontairement conservées.

## Pour reproduire
1. Ouvrir `games/goofy/` avec une sauvegarde riche (`roadworld.goofy` avec `money: 2000000`), cliquer sur Jouer.
2. Acheter Gabriel Vatal, Boss, Araignée (touches 2, 4, 0), rouler 5 minutes.
3. `python3 tools/smoke.py orphans --game goofy --minutes 6`. Attendu après correction : orphelines proches de 0.

RÉPONSE :
