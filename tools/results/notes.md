### Commits testés
- Pages, hors connexion, modèles, trous dans le sol, rechargement après partie : commit `9bcd49a` (10 décembre, précache `c1a7391b75ec`, 650 fichiers).
- Séances de 30 minutes (Libre, Goofy, Arcade) : commit `e516cac` (8 décembre). Vérifications ciblées de la fuite de Goofy, du hub d'Arcade, du réseau et des saccades : `48192ec`.

### Défaut BLOQUANT trouvé cette fois
**Goofy ne se relance plus après une première partie** : « IMPOSSIBLE DE LANCER LE JEU : Véhicule inconnu : « true » ». Cause : `games/goofy/player/vehicle.js` ligne 24, `PLAYER_MODEL = (save.car && (save.car === 'evo' || …)) || 'evo'` vaut le booléen `true` quand `save.car === 'evo'` (valeur écrite dès la première partie). Demande `8-6-goofy-impossible-de-relancer` (mission 6). Aucun de mes tests précédents ne le voyait : ils partaient d'un profil neuf. Le test de **rechargement après partie** (`smoke.py pages`) l'attrape désormais ; Libre, Arcade et le garage passent.

### Ce qui va bien
- Aucune erreur (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) ni plantage pendant les trois séances de 30 minutes.
- **Libre : pas de fuite démontrée.** Tas JavaScript stable (≈ 10 Mo), nœuds DOM stables, mémoire du navigateur +70 Mo. Les géométries GPU montent de 64 à ≈ 190 parce que three n'envoie une géométrie au GPU qu'à son premier affichage : le compteur rejoint le nombre d'objets de la scène (≈ 190). Le diagnostic « orphelins » ne trouve que quelques géométries (la plupart marquées `shared`, donc conservées volontairement), en nombre stable.
- **Effacer la partie** : fonctionne dans les trois jeux (la sauvegarde redevient identique à une partie neuve, y compris la voiture).
- **Boutique B de Libre** : les achats passent ; **créatures** présentes dans la scène de Libre. Le **train** n'est pas identifiable (ses objets ne sont pas nommés).
- **Gzip** : divise par 2,5 à 3 les octets transférés de Libre et Goofy (1,8 → 0,7 Mo, 1,6 → 0,5 Mo).

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| **Goofy ne se relance pas après une première partie** (booléen `true` pris pour un identifiant de voiture) | `8-6-goofy-impossible-de-relancer` | mission 6 | **ouverte, BLOQUANT** |
| Goofy : les entités (monstres, boss, météores) retirées de la scène ne libèrent ni géométries, ni matières, ni étiquettes : 307 géométries et 19 textures orphelines en 6 min ; 405 → 1 580 géométries en 30 min | `8-6-goofy-fuite-entites` | mission 6 | **ouverte**, importante, confirmée le 9 déc. |
| Arcade (via `ui.garage` / `ui.card` de `common/ui/`) : +234 nœuds DOM et +130 écouteurs par ouverture du garage, +328 nœuds par ouverture de « personnage » | `8-10-ui-garage-card-dom-detache` | mission 10 (copie 7) | **ouverte**, mineure |
| Arcade : 21,7 s pour être prêt à 1,6 Mbit/s (60 bâtiments chargés avant le hub), budget 10 s | `8-7-arcade-chargement-reseau-lent` | mission 7 | **ouverte**, confort |
| Goofy : Q et D ne tournaient pas | `8-6-goofy-touches-qd` | mission 6 | résolue |
| Goofy : 401 à 437 appels de rendu | `8-6-goofy-poids-rendu` | mission 6 | résolue pour le jeu normal (241 appels) |
| Précache sans les dossiers `tools/` et `missions/` | `8-chef-precache-dossiers-exclus` | chef | résolue |
| Arcade : bas du hub coupé à 800×450 | `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte, mineure ; **pas revérifiée** depuis le 7 déc. |

**Rectification** : j'avais écrit que le garage d'Arcade « créait 2 renderers par ouverture sans les libérer ». C'est faux : ils sont créés mais libérés (`stage.js`, `release()`), et le nombre de renderers **vivants** reste à 1. Seuls le DOM détaché et les écouteurs fuient.

### Trous dans le sol (chantier 1) : aucun trou trouvé
Maillage rendu comparé à la hauteur logique du terrain (`heightAt`), 11 points par seconde devant et sur les bas-côtés, trois vitesses (90 s chacune) : **Libre 2 157 points sur 3 979 m parcourus (152 zones de 20 m), Goofy 2 255 points sur 1 112 m (57 zones), Arcade 473 points** : 0 trou, 0 sol incohérent ; écart maximal 0,66 m (Libre) et 0,05 m (Goofy). Le test est sensible : avec le mauvais signe du décalage d'origine de Goofy il signale 1 251 anomalies, écart jusqu'à 17 m. **Limite** : seul le parcours de la voiture en rendu logiciel est couvert (1 à 4 km) ; l'absence de trou n'est pas prouvée ailleurs, et le test ne voit pas un trou dans un maillage de décor (arbres, bâtiments).

### Saccades (chantier 2) : non concluant
En rendu logiciel, les arrêts longs (jusqu'à 8,8 s) apparaissent **aussi voiture arrêtée** (Libre 6 en 45 s, Arcade 8, Goofy 4) : on ne peut pas les attribuer à la conduite ; ils viennent très probablement du rendu logiciel sur un seul processeur. Le critère de la fiche (images > 50 ms) n'est pas évaluable ici. À mesurer sur le MacBook M1 (F3).

### Pas encore fait (fiche du testeur)
Essais de saut, z-fighting avant/après, anomalies de Goofy (monstres qui fusionnent, billets, nitro, étoiles de police).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu, les triangles et les comptes d'objets sont indépendants du GPU.
- La séance de Goofy utilise une sauvegarde riche (2 M$) et rachète toute la boutique à chaque cycle : c'est un cas extrême, pas une partie typique.
- Les 30 minutes représentent peu d'images en rendu logiciel (quelques images/s) : une fuite **par image** serait sous-estimée, une fuite par événement (ouverture d'un écran, apparition d'un monstre) est bien mesurée.
- Le comptage des géométries d'Arcade de la séance de 30 minutes additionne des renderers déjà libérés (corrigé depuis dans le script, séance non refaite) : ne pas s'y fier pour Arcade.
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu.
