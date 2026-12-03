# Goofy (mission 6) : état du portage

Propriétaire : `games/goofy/` et `legacy/`. Mission d'origine : `/MISSION.md`.

## Où en est-on
**Phase A, étape 1 faite** : Route Infinie v17 tourne depuis `games/goofy/index.html` (serveur local ou GitHub Pages), sans CDN ni fabrication. Les 30 scripts de la v17 sont rangés **par système** (dossiers ci-dessous) et chargés par `main.js` dans l'ordre de `manifest.js`.
**Pas encore fait** : conversion en vrais modules ES (imports/exports, état explicite à la place des globales), passage sur `ctx` du noyau, Phase B (modules communs). Voir « Dette connue ».

## Plan des dossiers (état de chaque système)
| Dossier | Contenu (fichiers v17) | État |
|---|---|---|
| `world/` | 00 noyau-monde, 20 shader, 21 modèles, 22 chunks, 23 structures, 24 sites, 65 ville | porté (même portée) |
| `render/` | 10 rendu, 11 ciel | porté ; à remplacer par `common/sky` + `common/render` |
| `player/` | 30 état, 40 voiture, 42 dégâts, 64 survie, 70 simulation | porté ; dégâts à remplacer par `common/vehicles` |
| `tools/` `audio/` `people/` `traffic/` `animals/` | 31, 41, 43, 50, 52 | porté |
| `fx/` | 51 particules | porté ; à remplacer par `common/fx` |
| `economy/` | 60 argent+sauvegarde, 62 boutique, **69 easter eggs (nouveau)** | porté |
| `bosses/` `gabriel/` `police/` `foot/` `cannon/` | 61, 63, 66, 67, 68 | porté |
| `ui/` | 80 affichage/caméra, 81 accueil, `style.css` | porté ; à remplacer par `common/ui` (thème `goofy`) |
| `boot/` | 90 démarrage et boucle | porté ; à remplacer par `defineGame` |

## Corrections demandées
- **Fumée vers l'écran** : supprimée. Capot abîmé ou voiture à moins de 40 % de vie, et éclats de gros choc : **flammes sur le capot** (`hoodFlame` dans `player/42-damage.js`), à la vitesse de la voiture et à durée très courte, donc rien ne passe devant la caméra. La colonne de fumée de l'**épave** reste (la vue intérieure est coupée dans une épave).
- **Un seul sapin, centré** : la v17 n'en a déjà qu'un (`player/40-player-car.js`, x = −0,4 = axe du conducteur). Rien changé ; à vérifier à l'œil par Noé.
- **Pause au changement de vue** : la v17 préchauffe déjà les matériaux (`ui/81-menu.js`, `warmup`). Non retouché, non mesuré.
- **Déformation réaliste** : non faite (dépend de la mission 4, `common/vehicles`).

## Easter eggs (`economy/69-easter-eggs.js`)
18 gemmes dorées, 9 vers l'avant et 9 vers l'arrière de la route 0, à 18–64 m du bord, de 500 m à ~11 km. Récompense de 200 $ (premier) à 2 750 $ (dernier), doublée avec le Léviathan. Aucun indice à l'écran : on les voit de loin (220 m) en tournant. Compteur « trouvés » (étoile dorée) dans le panneau gauche. Sauvegardés dans `save.eggs`.

## Sauvegarde
Clé `route-infinie-v17` **conservée** (localStorage direct) : la progression de Noé est reprise telle quelle, sans migration. Le champ `eggs` s'y ajoute.

## Dette connue
1. Une seule portée partagée (`new Function` dans `main.js`) : pas encore de modules ES ni d'état explicite.
2. Accès direct à `localStorage` (contre la règle du contrat) : à passer sur `ctx.save` + `saveMigrations` (`route-infinie-v17` → `roadworld.goofy`).
3. Boucle, entrées, pause et résolution propres à la v17 : pas de `ctx`.
4. Fichiers > 600 lignes (`23-structures`, `65-city`…) : à découper.
5. Image de Gabriel : plus d'image intégrée au build ; touche G ou glisser-déposer seulement.
6. Non testé : rendu visuel des flammes, gameplay complet (seulement : page chargée sans erreur, partie lancée, œuf ramassé).
