# État du projet — 4 décembre 2026

Tenu à jour par le chef. Dernière mise à jour : après la livraison 3, le premier jet de Goofy et les retours de Noé du 3 décembre.

## En ligne
Depuis le 4 décembre, `main` = le **menu Road World** avec les trois jeux (Libre, Goofy, Arcade) ; la v17 est dans `legacy/route-infinie-v17.html` et dans l'historique. Le bouton « jouer hors connexion » a été vérifié avec un navigateur sans réseau (tout se charge) ; en local on peut le tester avec `?sw` dans l'adresse.

## Modèles 3D
Les packs Kenney (Car Kit, Roads, Suburban, Nature) et Quaternius (voitures, converties en GLB) sont dans `assets/models/`. **Galerie pour les parcourir : `assets/models/galerie.html`** (en local via LANCER). Les jeux ne les utilisent pas encore : les agents 4, 5, 6, 7 doivent remplacer leurs blocs en code.

## Missions
| # | Mission | État |
|---|---|---|
| 1 | Socle (noyau) | Livrée et fusionnée (version révisée du 3 décembre). Son désactivé par le chef. |
| 2 | Menus et identité | Livrée et fusionnée. Le chef a fait ses tâches restantes (volumes retirés, vignette d'Arcade, nouvelle icône, entrée discrète des réglages). |
| 3 | Ciel, météo, rendu | Livrée et fusionnée. Noé : « ciel très réussi ». |
| 4 | Véhicules, dégâts, personnages, effets | Livrée et fusionnée (28 véhicules, dégâts nets, flammes, feux arrière, vue intérieure avec plafond, personnages, foule). **Pas encore branchée dans les jeux** : à faire par les agents 5, 6, 7. Le chef a corrigé un bug de shader des flammes. |
| 5 | Libre | **Version GLB fusionnée (4 déc. soir)** : villes et villages en modèles Kenney, voitures et trafic du module 4, vue intérieure, allègement automatique. Testé par le chef dans un navigateur sans erreur ; reste : routes hors ville encore en code, pas de train, centre-ville sans gratte-ciel. |
| 6 | Goofy | Premier jet fusionné (v17 portée). **Un deuxième agent travaille sur la version sérieuse** (modules, interface, triche, vue intérieure). |
| 7 | Arcade | **En cours** (un agent). |

## Règles du projet (décisions de Noé)
- **Aucun son** pour l'instant, dans aucun jeu.
- **Jouable hors connexion** : seulement des fichiers du dépôt, aucun CDN. Bouton « Télécharger pour jouer hors connexion » dans le menu.
- Une **sauvegarde par jeu**, dans le navigateur, avec export/import de fichier ; pas de compte.
- **Triche seulement dans Goofy** (page cachée, bouton discret dans les réglages).
- Licence **MIT**. PC uniquement. Un push par version ; `main` ne change que sur ordre de Noé.

## Liste des choses à faire (dans l'ordre de Noé)
1. Livraison mission 4 → fusion. Puis 5, 6 (sérieuse), 7.
2. Goofy phase B : vrais véhicules de la mission 4, déformation réaliste, vue intérieure (sapin au rétroviseur, un seul compteur d'argent), page de triche, design de l'interface.
3. Libre jouable (monde infini, jour/nuit, easter eggs) ; Arcade jouable (recherche 0–6, missions, garage).
4. Mise en ligne : fusion de `next` dans `main`, test de GitHub Pages, test du bouton hors connexion en https.
5. Optimisation sur MacBook M1 (Zen / Helium) : mesures réelles par Noé.
6. Plus tard : son (priorité la plus basse), train, passerelles entre jeux.
Les idées des amis vont dans `IDEES-AMIS.md`, le détail des demandes dans `BACKLOG.md`.

## Pour les agents
Lire `AGENTS.md`, puis le `AGENT.md` de ton dossier ; ne pas sortir de ton dossier (`OWNERS.md`) ; demander par `docs/requests/`.
