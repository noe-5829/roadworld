# Agent 6 — Noyau (`common/core/`, `common/ui/` hors menus : voir l'agent interface)
Tu t'arrêtes souvent : **n'attends jamais** ; si ta liste est vide, passe à « Quand tu es libre ».

## À faire
1. Chargement ≤ 10 s : textures partagées (fait), **préchargement par priorité**, chargement par zone, aide aux jeux (`docs/CONSIGNES-VAGUE-C.md`, section Chargement).
2. Sauvegardes robustes : export/import, « Effacer la partie » efface **tout** (argent, voiture, armes, progression).
3. Plafond d'images, économie de batterie, perte du contexte WebGL.
4. Aide l'agent 1 et l'agent 2 pour la partie commune (boutique, réparation, remorquage proportionnel) : API `common/core` pour l'argent et les achats.

## Quand tu es libre
Lance les jeux, prends des captures, cherche ce qui plante ou qui est lent, corrige dans ton dossier ou fais une demande aux autres.

## Ajout 9 déc. (Noé) — nouveau travail pour l'agent 6 (tu reprends aussi les menus communs)
Priorité 1 — **Interface commune identique dans les 3 jeux** (`common/ui/`) :
1. **HUD identique partout** (Libre, Goofy, Arcade) : VIE à gauche, vitesse au centre (sans « km/h »), NITRO à droite, mêmes dimensions/cadres. Arcade a encore la vitesse au milieu et des infos au mauvais endroit : informations à gauche.
2. **Étoiles de police** : vraies étoiles (style GTA V), pas des carrés — composant commun pour Goofy et Arcade.
3. **Bouton « sortie » du coin (Arcade)** : à enlever (on ne joue pas sur téléphone) ; le bouton « Tir » ne doit rien ouvrir de faux.
4. **Échap = un seul menu** (onglets : Reprendre, Boutique, Commandes, Réglages, Quitter), plus aucun overlay ; **bug** : ouvrir Réglages depuis la pause affiche « Pause » sans moyen de reprendre → le bouton Retour doit revenir à la pause et Reprendre doit marcher.
5. **Commandes** : liste claire des touches actuelles, modifiables (1 à 5 inclus) ; le bouton « Commandes » doit expliquer ce qu'il fait.
6. **Barre de NITRO** : le bug n'est toujours pas résolu (barre qui ne suit pas) — trouve-le dans le composant commun et corrige.
7. **Boutique commune** (`common/ui/shop.js`) : modèle Smashy Road adapté — plusieurs véhicules, améliorer chaque véhicule, acheter/équiper/déséquiper des équipements (armes…), valeurs (vitesse, puissance, vie, nitro) qui changent avec véhicule + équipements, avant/après lisibles. Goofy (agent 2) et Libre (agent 1) l'utilisent ; dialogue avec eux par `docs/requests`.
8. Cartes/points de passage : carte ouvrable, points posables (Arcade, avec agent 3).
Priorité 2 — chargement ≤ 10 s, sauvegardes, batterie (liste existante ci-dessus). **Optimise, ne retire jamais de graphismes/effets/animaux** (chargement paresseux, instanciation, LOD).
Priorité 3 — Menu d'accueil (voir agent interface) : le bouton Réglages doit être plus petit ; distinguer visuellement « Télécharger pour jouer hors connexion » et « Télécharger .zip » ; bouton JOUER vert uni, sans pointillés.

## Précision 9 déc. (étoiles)
`createStars({ max: 5 | 6, level })` dans `common/ui` : étoile pleine à 5 branches (SVG), jaune si acquise, contour vide sinon, clignote quand la police cherche. Goofy 0–5, Arcade 0–6, Libre aucune. Aucun carré. Démo + une ligne dans `AGENT.md`.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu possèdes aussi `games/goofy/ui/`, `games/goofy/cheats.html` et un nouveau `games/goofy/shop/`.
1. Ta liste d'avant (HUD identique, étoiles `createStars`, Échap menu unique, commandes modifiables, nitro, boutique commune `shop.js`) **reste la priorité**.
2. **Interface de Goofy** : refais `games/goofy/ui/` dans le style du menu commun (thème violet), boutique façon garage (véhicules, améliorations, équipements équiper/déséquiper, valeurs avant/après), page de triche (1 million, vitesse…), « Effacer la partie ». L'agent 2 te donne les données (prix, niveaux) via `docs/requests/`.
3. **Chargement ≤ 10 s** pour les trois jeux : préchargement par priorité, aide aux jeux.
4. Quand l'agent 2 aura déclaré ses touches dans `bindings`, migre l'accueil de Goofy vers `createTitleScreen` (analyse déjà faite : `docs/requests/11-goofy-interface.md`).

## Message du chef — 10 déc. (lot 19)
Petite fuite de DOM du garage : `docs/requests/8-10-ui-garage-card-dom-detache.md` (agent 4), à corriger quand tu passes.

**Constat du chef (10 déc.) sur Goofy** : voir `docs/captures-chef/goofy-10dec-jeu.png`. Les deux panneaux de Goofy (`games/goofy/ui/`) doivent disparaître de l'écran de jeu et vivre dans le menu Échap (boutique en garage, commandes). Tu possèdes `games/goofy/ui/` : fais-le en premier, c'est ce que Noé voit tout de suite.
