# Agent Interface et menus (mission 2 : `common/ui/`, `menu/`)
Les menus sont une grande partie de l'expérience : parfaits partout, **cohérents avec la DA** (`docs/DESIGN.md`), inventifs.

## À faire (menu principal)
1. **Toute la carte d'un jeu est cliquable** (la grande case sur le fond jaune ouvre le jeu), pas seulement « Jouer ».
2. **Couleurs** : chaque jeu a son accent ; plus jamais le même violet entre Arcade et le bouton « Jouer » de Goofy ; le jaune d'Arcade ≠ le jaune du bouton « Jouer ». Couleurs différentes par jeu, belles, cohérentes.
3. **Texte** : une seule ligne de description par jeu (plus de gros textes) ; carte plus compacte ; **format discret de carte à collectionner** (centré, sans que ça se voie).
4. **Réglages** : bouton plus gros, plus carré, avec une **icône cubique** dans le style du site. Touches 1, 2, 3, gauche, droite, Entrée : gardées. Dans réglages : mouvement réduit, réinitialiser, retour : gardés.
5. **Bouton « Télécharger pour jouer hors connexion »** : une longue barre sous les touches, « cliquez ici », comme maintenant, avec la progression.
6. **Icône d'onglet** (favicon) : un **R jaune plein sur fond bleu**, pas pointillé ; pour toutes les pages.
7. Défilement au trackpad : vérifie.

## À faire (en jeu)
1. **HUD** commun : vie à gauche (vert, titre « VIE »), vitesse au centre sans « km/h », nitro à droite (titre « NITRO »), symétriques, mêmes cadres ; dollars gardés. **Étoiles de police** : de belles étoiles (icône).
2. **Échap** = un seul menu pause, onglets : Reprendre, **Boutique** (`shop.js` : améliorations, réparer, armes pour Goofy), Réglages, Quitter. Plus d'overlays.
3. **Gains d'argent compacts** : pas de montants géants qui couvrent l'écran (file de petits messages en coin).
4. Écran « voiture détruite » : garder (il est beau) ; le **prix du remorquage dépend de l'argent, du coût de réparation et du niveau de la voiture**, jamais au hasard.
5. Grands accueils des trois jeux avec `createTitleScreen`.

## Fait par le chef le 9 déc. (pour ne pas le refaire)
Menu : une seule barre « Télécharger pour jouer hors connexion », longue, collée sous les cartes ; bouton Réglages carré de la même hauteur que le logo, aligné à droite sur la dernière carte (le logo l'est à gauche sur la première), icône engrenage en pixels. `chef/build_root.py` n'ajoute plus de second bouton. Si tu retouches `menu/index.html`, garde ces points.

## Fait par le chef le 9 déc. (suite)
Cartes sans cadre intérieur coloré, marge de papier blanche identique partout ; fond du menu noir (#0b0b0d) ; icône d'onglet = vrai R jaune plein (SVG, plus de police pixel) sur fond bleu ; Réglages avec un vrai engrenage (SVG). Le service worker (`sw.js`) sert maintenant la version à jour quand on est en ligne (copie gardée seulement hors connexion ou réseau lent) : plus besoin de recharger deux fois.

## Fait par le chef le 9 déc. (3) — décisions de Noé
Icône Réglages = curseurs (option A), larges et épais, de la largeur du mot ; bouton calé sur l'encre du logo (même hauteur, même ligne haute). Sous la grande barre : « Télécharger le jeu en .zip » (écrit dans Téléchargements, avec lancer.bat et LANCER.command) et « Annuler » (copie navigateur et zip). Le menu tient sans défilement à 1280×720.
