# LIVRAISON — mission 2 : Menus et identité

Dossiers livrés : `common/ui/`, `menu/`, `assets/fonts/`, `assets/ui/`.
Deux ajouts hors de mes dossiers, uniquement à fusionner (rien d'existant n'est modifié) : trois fichiers `docs/requests/2-*.md` et **trois lignes ajoutées en fin de tableau** dans `assets/licenses/SOURCES-ET-LICENCES.md` (le fichier est livré en entier ; reprendre seulement ces lignes).
Mode d'emploi de l'interface pour les autres missions : `common/ui/AGENT.md`. Le menu : `menu/AGENT.md`.

## Fait
1. **Polices** : *Silkscreen* (pixel épais, la plus proche des captures) pour titres, chiffres, boutons, noms ; *Pixelify Sans Medium* pour le texte long. WOFF2 + licences OFL dans `assets/fonts/`, `fonts.css`, `--rw-font-pixel` / `--rw-font-text`.
2. **Jetons** : couleurs **échantillonnées sur les captures** (jaune de titre `#fad24c`, rouge du bouton `#bc4a4b`, vert du chrono `#62c55b`, lampes `#3b57c0` / `#e24b4b`, rareté légendaire `#cbb166` et épique `#7657c6`, fond de garage `#7a5ac7`, panneau `#352f48`, gris `#666666`), échelle `--u` (1 % de la largeur 16/9, borné), contour et ombre pleine, thèmes `arcade | libre | goofy` (variables seulement).
3. **Composants** : boutons (principal, secondaire, sombre, danger, bon, carré d'action rouge, carré gris du garage), cartes, barres, étiquettes, `<kbd>`, interrupteur, curseur, liste, onglets. Tout en `steps()`, aucun flou.
4. **HUD** `arcade` (mini-carte, score + argent, 2 cases, 6 lampes de recherche bleu/rouge, chrono vert, gros bouton rouge), `libre` (discret), `goofy` (panneau d'aide à gauche masquable avec **H**, compteurs, biome), `minimal`, plus `photo()`. Clés : `score cash timer wanted health speed ammo slots minimap action` + `nitro hint biome counters help`. Écriture DOM seulement si la valeur change.
5. **Écrans** : pause (Reprendre · Réglages · Commandes · Quitter avec confirmation), **réglages** (qualité, plafond d'images, résolution, compteur d'images, mouvement réduit, 3 volumes, export / import / effacement de la partie, réinitialisation), **commandes** avec **touches personnalisables** (lit `ctx.input.describe()`, repli sur `bindings()`, écrit `settings.keybinds`), chargement (barre en 20 paliers), `ui.toast`, `ui.modal`, `ui.gameOver`. Clavier complet (Tab, Espace et flèches fonctionnent malgré le blocage du noyau).
6. **Argent** : compteur à chiffres qui défilent ; `ui.banknote(from, montant)` avec billet SVG original (rebond, rotation sur Y, envol vers le compteur, « +montant », rebond du compteur).
7. **Fiches** `ui.card.show` (colonnes pleine hauteur à l'aplat de rareté, 3 barres de stats, canvas fourni par le jeu) et **garage complet** `ui.garage.show` (carrousel vertical, compteurs de raretés, bloc d'amélioration avec caddie, **palette 13 × 8**, boutons carrés gris à contour blanc, clavier/molette).
8. **Menu principal** `menu/index.html` : trois tuiles de même grille aux couleurs propres (Libre bleu ciel, Goofy rose, Arcade violet), logo pixel, réglages, touches 1/2/3 et flèches. Tient sans défilement de 1280×720 à 2560×1440. `menu/jeux.json` donne les adresses (Goofy → `legacy/route-infinie-v17.html` avec l'étiquette « version d'origine » tant qu'il n'est pas migré). `menu/index-racine.html` = la même page prête pour la racine.
9. **Icône** : nouveau SVG **original** en blocs isométriques (fond turquoise uni, voiture orange 3/4, petit personnage à casquette, gros contour noir, ombre plate, sigle RW en pixel), PNG 16/32/180/192/512/1024, favicon (`.svg` + `.ico`), `RoadWorld.icns` (coins arrondis macOS), `logo.svg`, 3 vignettes. Générés par `menu/icon/make_art.py` et `make_icon.py` (le `.icns` s'écrit sans `iconutil`).
10. **`base.css`** complet (plein écran, canvas, échelle, mouvement réduit) et **vitrine** `menu/vitrine.html` pour voir chaque brique avec des valeurs de test.

## Pas fait / limites
- **Fredoka** : pas de réseau, non téléchargée. Le texte long utilise Pixelify Sans (OFL, déjà livrée) — demande `2-chef-police-fredoka.md`. Silkscreen n'a que des capitales : je ne l'emploie que pour titres, chiffres, boutons et noms.
- **Kenney UI Pack** non utilisé (tout est dessiné en CSS/SVG/code). `assets/ui/` ne contient qu'un mot d'explication.
- **Plafond d'images** : l'interface écrit `settings.fpsCap`, mais le noyau ne l'applique pas encore ; `ctx.input.describe()` et l'export de `createSettings` manquent au noyau (le menu garde alors ses réglages en mémoire) — demande `2-1-core-reglages-et-commandes.md`.
- Pas de manette, pas de son des boutons, français seulement. Le bouton d'action du HUD accepte déjà le toucher.
- Vérifié seulement dans **Chromium** (rendu logiciel). Firefox/Zen et Safari n'étaient pas installés ici ; je n'ai utilisé que des fonctions standard de ces navigateurs, mais à surveiller aux premiers essais de Noé.

## Demandes ouvertes (dans `docs/requests/`)
- `2-chef-integration-ui.md` : menu à la racine (`python3 menu/make_racine.py` puis copier `menu/index-racine.html` vers `index.html`), `data-theme` + `base.css` dans les pages des jeux, lignes de licences.
- `2-1-core-reglages-et-commandes.md` : `createSettings` exporté, `fpsCap`, `ctx.input.describe()`.
- `2-chef-police-fredoka.md` : Fredoka, et choix de style à faire avec Noé.

## Consommation attendue
Aucun rendu 3D ni boucle `requestAnimationFrame` côté interface. Mesuré : le HUD arcade complet compte 54 éléments DOM (Goofy 82, Libre 30, minimal 23) ; seules les lampes de recherche s'animent en continu (≤ 6 carrés, `transform` + `steps`, seulement quand `wanted > 0`). Seul minuteur : la mini-carte en fonction (125 ms, arrêtée en pause ou onglet caché). JS ≈ 55 Ko, CSS ≈ 36 Ko, polices ≈ 25 Ko (non minifiés).

## Vérifications faites
Chromium à 1280×720, 1920×1080 et 2560×1440 : menu, vitrine (HUD ×4, billets, pause, réglages, commandes, chargement, toast, modale, fin de partie, fiches, garage) et `games/_template` (pause, réglages, commandes, changement de touche enregistré, Échap) se chargent et se manipulent **sans erreur dans la console**. Aucun fichier de plus de 600 lignes ; aucune ressource des captures ; aucun `localStorage` direct.

## À valider par Noé
Silkscreen contre Press Start 2P (autre police pixel possible) ; Pixelify Sans contre Fredoka pour le texte ; couleurs des trois tuiles ; l'icône (voiture orange + personnage) ; le logo.
