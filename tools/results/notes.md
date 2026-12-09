### Commits testés
- Séances de 30 minutes (Libre, Goofy, Arcade) : commit `e516cac` (8 décembre).
- Vérifications ciblées sur le dernier `main` de l'époque, commit `48192ec` (9 décembre) : fuite de Goofy (diagnostic « orphelins »), hub d'Arcade, chargement réseau, saccades.
- Hors connexion et pages : commits `e516cac` et antérieurs ; **à refaire** : le service worker est passé à « réseau d'abord » depuis (`28aaa7d`).

### Ce qui va bien
- Aucune erreur (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) ni plantage pendant les trois séances de 30 minutes.
- **Libre : pas de fuite démontrée.** Tas JavaScript stable (≈ 10 Mo), nœuds DOM stables, mémoire du navigateur +70 Mo. Les géométries GPU montent de 64 à ≈ 190 parce que three n'envoie une géométrie au GPU qu'à son premier affichage : le compteur rejoint le nombre d'objets de la scène (≈ 190). Le diagnostic « orphelins » ne trouve que quelques géométries (la plupart marquées `shared`, donc conservées volontairement), en nombre stable.
- **Effacer la partie** : fonctionne dans les trois jeux (la sauvegarde redevient identique à une partie neuve, y compris la voiture).
- **Boutique B de Libre** : les achats passent ; **créatures** présentes dans la scène de Libre. Le **train** n'est pas identifiable (ses objets ne sont pas nommés).
- **Gzip** : divise par 2,5 à 3 les octets transférés de Libre et Goofy (1,8 → 0,7 Mo, 1,6 → 0,5 Mo).

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Goofy : les entités (monstres, boss, météores) retirées de la scène ne libèrent ni géométries, ni matières, ni étiquettes : 307 géométries et 19 textures orphelines en 6 min ; 405 → 1 580 géométries en 30 min | `8-6-goofy-fuite-entites` | mission 6 | **ouverte**, importante, confirmée le 9 déc. |
| Arcade (via `ui.garage` / `ui.card` de `common/ui/`) : +234 nœuds DOM et +130 écouteurs par ouverture du garage, +328 nœuds par ouverture de « personnage » | `8-10-ui-garage-card-dom-detache` | mission 10 (copie 7) | **ouverte**, mineure |
| Arcade : 21,7 s pour être prêt à 1,6 Mbit/s (60 bâtiments chargés avant le hub), budget 10 s | `8-7-arcade-chargement-reseau-lent` | mission 7 | **ouverte**, confort |
| Goofy : Q et D ne tournaient pas | `8-6-goofy-touches-qd` | mission 6 | résolue |
| Goofy : 401 à 437 appels de rendu | `8-6-goofy-poids-rendu` | mission 6 | résolue pour le jeu normal (241 appels) |
| Précache sans les dossiers `tools/` et `missions/` | `8-chef-precache-dossiers-exclus` | chef | résolue |
| Arcade : bas du hub coupé à 800×450 | `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte, mineure ; **pas revérifiée** depuis le 7 déc. |

**Rectification** : j'avais écrit que le garage d'Arcade « créait 2 renderers par ouverture sans les libérer ». C'est faux : ils sont créés mais libérés (`stage.js`, `release()`), et le nombre de renderers **vivants** reste à 1. Seuls le DOM détaché et les écouteurs fuient.

### Saccades (chantier 2) : non concluant
En rendu logiciel, les arrêts longs (jusqu'à 8,8 s) apparaissent **aussi voiture arrêtée** (Libre 6 en 45 s, Arcade 8, Goofy 4) : on ne peut pas les attribuer à la conduite ; ils viennent très probablement du rendu logiciel sur un seul processeur. Le critère de la fiche (images > 50 ms) n'est pas évaluable ici. À mesurer sur le MacBook M1 (F3).

### Pas encore fait (fiche du testeur)
Trous dans le sol, essais de saut, z-fighting avant/après, anomalies de Goofy (monstres qui fusionnent, billets, nitro, étoiles de police).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu, les triangles et les comptes d'objets sont indépendants du GPU.
- La séance de Goofy utilise une sauvegarde riche (2 M$) et rachète toute la boutique à chaque cycle : c'est un cas extrême, pas une partie typique.
- Les 30 minutes représentent peu d'images en rendu logiciel (quelques images/s) : une fuite **par image** serait sous-estimée, une fuite par événement (ouverture d'un écran, apparition d'un monstre) est bien mesurée.
- Le comptage des géométries d'Arcade de la séance de 30 minutes additionne des renderers déjà libérés (corrigé depuis dans le script, séance non refaite) : ne pas s'y fier pour Arcade.
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu.
