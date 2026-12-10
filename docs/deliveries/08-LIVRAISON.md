# Livraison de l'Agent 4 (testeur, ancienne mission 8) : zip 2

## MESSAGE POUR LE CHEF
**Un défaut BLOQUANT : Goofy ne se relance plus après une première partie.** L'écran « IMPOSSIBLE DE LANCER LE JEU : Véhicule inconnu : « true » » s'affiche dès qu'on recharge la page, rouvre le jeu depuis le menu ou ouvre `cheats.html` après avoir joué une fois. Il faut effacer `localStorage` à la main pour rejouer ; on ne peut même pas atteindre « Effacer la partie » dans les réglages.
- **Cause** (une ligne) : `games/goofy/player/vehicle.js` ligne 24, `PLAYER_MODEL = (save.car && (save.car === 'evo' || vehicleInfoSafe(save.car))) || 'evo'` vaut le **booléen `true`** quand la sauvegarde contient `"car":"evo"` (écrit dès la première partie). Correctif proposé dans la demande : `save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo')`.
- **Demande** : `8-6-goofy-impossible-de-relancer` (mission 6), avec capture `tools/results/screens/goofy-rechargement-echec.jpg`, pile d'appels et étapes.
- **Pourquoi je ne l'avais pas vu plus tôt** : mes tests partaient d'un profil neuf. Un test « recharger après une partie » est maintenant dans `smoke.py pages` ; Libre, Arcade et le garage passent, Goofy échoue.
- **Depuis quand** : la ligne date du lot 4, le déclenchement vient de la sauvegarde par défaut `car: "evo"` (lot 9, « Goofy évolution »). À vérifier par la mission 6.

**Bonnes nouvelles (commit `9bcd49a`)** : aucun trou dans le sol détecté (Libre 3,9 km parcourus, Goofy 1,1 km, Arcade) ; les 11 pages sans erreur ; hors connexion OK pour le menu, Libre, Goofy et Arcade (20 s de jeu réel réseau coupé) ; 366 modèles chargés ; service worker « réseau d'abord » sans effet négatif.

**Toujours ouverts, déjà livrés dans le zip 1** (sans réponse à ce jour) : `8-6-goofy-fuite-entites` (fuite GPU de Goofy avec les monstres), `8-7-arcade-chargement-reseau-lent` (21,7 s à 1,6 Mbit/s), `8-10-ui-garage-card-dom-detache` (petite fuite de DOM).

**À trancher** : le préfixe `8-` est utilisé à la fois par moi (ancien numéro de mission du testeur) et par l'agent Véhicules (nouveau numéro 8 : `8-arcade-solidite-et-garage`, `8-goofy-evolution-tier`, `8-jeux-preload-modeles-glb`, `8-chef-packs-vehicules-quaternius`). Ces quatre fichiers ne sont pas de moi.

## Fiche `docs/TRAVAIL/agent-4-testeur.md` : état des 7 chantiers
| # | Chantier | État |
|---|---|---|
| 1 | Trous dans le sol | **fait : aucun trou trouvé.** Maillage rendu comparé à `heightAt`, 11 points par seconde devant et sur les bas-côtés, 3 vitesses : Libre 2 157 points / 3 979 m (152 zones de 20 m), Goofy 2 255 points / 1 112 m, Arcade 473 points ; écart max 0,66 m. Test sensible (1 251 anomalies avec le mauvais signe d'origine de Goofy). Couverture limitée au parcours de la voiture en rendu logiciel |
| 2 | Saccades de chargement | fait, non concluant (arrêts longs aussi voiture arrêtée, rendu logiciel ; mesure M1 nécessaire) |
| 3 | Z-fighting avant/après | **pas fait** |
| 4 | Goofy : monstres, billets, nitro, étoiles de police | **pas fait** (progression et effacement testés) |
| 5 | Saut / vol : 20 essais | **pas fait** |
| 6 | Séance de 30 minutes par jeu, chargement (gzip, réseau lent), hors connexion | fait ; hors connexion et pages refaits sur `9bcd49a` ; séances de 30 min sur `e516cac` |
| 7 | Une demande par défaut, capture et étapes | fait : 1 demande nouvelle dans ce zip (bloquante) |

## Contenu du zip
- `tools/smoke.py` : nouveau mode `ground` (trous dans le sol) ; test « recharger après une partie » dans `pages` ; section du rapport pour chacun.
- `tools/results/` : résultats bruts (JSON), captures (`screens/`, `soak/`, `ground/`), `notes.md`.
- `docs/TESTS.md` : rapport complet (sections 1 à 5, avec 3d « Trous dans le sol »).
- `docs/requests/8-*` : `8-6-goofy-impossible-de-relancer` (nouvelle, bloquante) et mes autres demandes (7 au total).

## Limites
- Rendu logiciel (SwiftShader, 1 CPU) : images/s, temps de chargement et saccades d'un M1 non représentés ; seuls appels de rendu, triangles et comptes d'objets sont fiables.
- Le test du sol ne couvre que le parcours de la voiture (1 à 4 km) et ne voit pas un trou dans un maillage de décor.
- Le test de rechargement ne couvre que Libre, Goofy, Arcade et le garage, et seulement avec la sauvegarde créée par 12 à 30 s de jeu au clavier.
- Les séances de 30 minutes datent de `e516cac` (Goofy : cas extrême, sauvegarde à 2 M$).

## Rejouer
```
pip install playwright && playwright install chromium
python3 tools/smoke.py pages --only goofy        # inclut le rechargement après partie
python3 tools/smoke.py ground --phase 60
python3 tools/smoke.py all
```
Un processus de mesure doit rester dans un même terminal jusqu'à sa fin.
