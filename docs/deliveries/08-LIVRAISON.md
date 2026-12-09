# Livraison de l'Agent 4 (testeur, ancienne mission 8) : zip 1

## MESSAGE POUR LE CHEF
**Trois défauts à traiter, dans cet ordre :**
1. **Goofy fuit de la mémoire GPU quand on joue avec les monstres de la boutique** (boss, Gabriel Vatal, araignée, météores). Les entités retirées de la scène ne libèrent ni géométries ni étiquettes : 307 géométries et 19 textures orphelines en 6 minutes ; sur 30 minutes les géométries passent de 405 à 1 580 et la mémoire du navigateur de 725 à 847 Mo. Cause lue dans `games/goofy/bosses/61-entities.js` (lignes 14-16, 178, 195, 263). Demande `8-6-goofy-fuite-entites` (mission 6). Confirmé sur le dernier `main` testé (`48192ec`). Cas extrême (sauvegarde à 2 M$ qui rachète tout), mais un joueur qui achète les monstres le provoque.
2. **Arcade met plus de 10 s à être prêt sur un réseau lent** (21,7 s à 1,6 Mbit/s, même avec gzip) : 60 bâtiments `.glb` (2,9 Mo) sont chargés avant le hub. Demande `8-7-arcade-chargement-reseau-lent` (mission 7). Sur un réseau correct : 4 s, aucun problème.
3. **Petite fuite de DOM dans `ui.garage` / `ui.card`** : +234 nœuds par ouverture du garage, +328 par « personnage » (le DOM visible ne grandit pas). Demande `8-10-ui-garage-card-dom-detache` (mission 10, copie 7). Mineur.

**Bonnes nouvelles :** Libre ne fuit pas (30 minutes, boutique B, journal, garage, créatures présentes) ; « Effacer la partie » fonctionne dans les trois jeux (la voiture revient aussi à celle de départ) ; aucune erreur ni plantage en 3 × 30 minutes ; Goofy a une vraie progression (2 M$ → 1,29 M$, 20 000 → 569 088 points, étape 2 → 8) ; le gzip divise par 2,5 à 3 les octets de Libre et Goofy.

**Ce que je n'ai pas pu faire** (voir le tableau ci-dessous) : trous dans le sol, sauts, z-fighting, anomalies de Goofy ; saccades non concluantes en rendu logiciel. **Noé : une mesure sur le MacBook M1 (F3) est nécessaire pour trancher les saccades.**

**Rectification d'une erreur de ma part :** j'avais annoncé que le garage d'Arcade « créait 2 renderers par ouverture sans les libérer ». C'est faux : ils sont libérés (`stage.js`), le nombre de renderers vivants reste à 1.

## Fiche `docs/TRAVAIL/agent-4-testeur.md` : état des 7 chantiers
| # | Chantier | État |
|---|---|---|
| 1 | Trous dans le sol | **pas fait** (piste : la voiture s'appelle `vehicle:<modèle>` dans la scène et `heightAt` de `common/world/terrain.js` est importable depuis la page ; non vérifiée) |
| 2 | Saccades de chargement | **fait, non concluant** : les arrêts longs apparaissent aussi voiture arrêtée (Libre 6 en 45 s jusqu'à 8,8 s ; Arcade 8 ; Goofy 4) → rendu logiciel, pas la conduite ; critère « > 50 ms » non évaluable ici |
| 3 | Z-fighting avant/après | **pas fait** |
| 4 | Goofy : monstres, billets, nitro, étoiles de police | **pas fait** (seule la progression et l'effacement sont testés) |
| 5 | Saut / vol : 20 essais | **pas fait** |
| 6 | Séance de 30 minutes par jeu : fuites, appels de rendu, chargement (gzip, réseau lent), hors connexion | **fait** (hors connexion : à refaire, voir ci-dessous) |
| 7 | Une demande par défaut, avec capture et étapes | **fait** pour les défauts trouvés ; les captures montrent le contexte (Goofy niveau 9 en séance) mais pas les fuites elles-mêmes, qui se lisent dans les chiffres |

## Commits testés
- Séances de 30 minutes : `e516cac`. Vérifications ciblées (Goofy orphelins, hub d'Arcade, réseau, saccades) : `48192ec`.
- **Hors connexion et pages à refaire sur le dernier `main`** : le service worker est passé à « réseau d'abord » (`5128ea8`, `28aaa7d`) après mes mesures.

## Contenu du zip
- `tools/smoke.py` : nouveaux modes `soak` (séance longue), `orphans` (géométries/textures sorties de la scène), `network` (gzip, réseau lent), `hitches` (saccades) ; `report` génère toutes les sections.
- `tools/results/` : résultats bruts (JSON), captures (`screens/`, `soak/`), `notes.md`.
- `docs/TESTS.md` : rapport complet (sections 1 à 5).
- `docs/requests/8-*` : 3 demandes nouvelles ; `8-6-goofy-touches-qd`, `8-6-goofy-poids-rendu` et `8-chef-precache-dossiers-exclus` passées en « résolue » (à clore par leurs destinataires) ; `8-7-arcade-hub-petite-fenetre` non revérifiée.

## Limites
- Rendu logiciel (SwiftShader, 1 CPU) : images/s et temps de chargement d'un M1 non représentés ; seuls appels de rendu, triangles et comptes d'objets sont fiables.
- Les 30 minutes représentent peu d'images en rendu logiciel : une fuite par image serait sous-estimée.
- La séance de Goofy est un cas extrême (sauvegarde riche, boutique rachetée à chaque cycle).
- Le comptage des géométries de la séance d'Arcade additionne des renderers libérés (corrigé dans le script, séance non refaite).
- Le train n'est pas identifiable (objets non nommés) ; aucune mesure n'a pu confirmer sa présence.

## Rejouer
```
pip install playwright && playwright install chromium
python3 tools/smoke.py all                          # pages, hors connexion, modèles, rapport (~15 min)
python3 tools/smoke.py soak --game goofy --minutes 30
python3 tools/smoke.py orphans --game goofy --minutes 6
python3 tools/smoke.py network
python3 tools/smoke.py hitches --phase 45
python3 tools/smoke.py report
```
Un processus de mesure doit rester dans un même terminal jusqu'à sa fin.
