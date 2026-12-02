# Mission 2 — MENUS ET IDENTITÉ (interface, polices, couleurs, icône)

**Tu es l'agent 2 sur 7.** Tu possèdes : `common/ui/`, `menu/` (dont `menu/icon/`), `assets/fonts/`, `assets/ui/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/DESIGN.md` (**ta bible**), `docs/CONTRACT.md` §5, `docs/COLLAB.md`.

## But
Donner à Road World une identité visuelle forte, **au plus près de la direction artistique de la référence** (captures dans `docs/reference/smashy/`) : polices pixel, aplats saturés, gros boutons à contour noir, HUD, fiches de garage, billets animés. Noé : « je veux extrêmement copier le style le plus possible dans la limite de la légalité ». **Copie la DA, jamais les fichiers.** Pas de verre dépoli, pas de dégradé néon, pas de lettres espacées en capitales.

## Livrables
1. **Polices** : choisis la police pixel libre (OFL) la plus proche des captures parmi *Silkscreen*, *Pixelify Sans*, *Press Start 2P* (télécharge-la, WOFF2 + fichier de licence, `assets/fonts/`) ; ajoute *Fredoka* pour le texte long ; `common/ui/fonts.css`. Mets à jour `--rw-font-pixel` / `--rw-font-text`.
2. **Jetons** (`tokens.css`) : affine les couleurs en **échantillonnant les captures** (jaune de titre, rouge du bouton, aplats de rareté, vert du chrono, lampes bleu/rouge) ; thèmes `[data-theme="arcade|libre|goofy"]` (ne changent que des variables).
3. **Composants** (`components.css` + JS léger) : bouton (principal/secondaire/danger/carré d'action), carte/cadre à contour noir et ombre pleine, barre (stat/vie), étiquette, `<kbd>` de touche, interrupteur, curseur, liste/onglets. Animations **par paliers** (`steps()`), jamais de flou.
4. **HUD** `ui.hud` avec les mises en page `arcade` (référence : mini-carte haut-gauche, score, 2 emplacements, rangée de lampes de recherche en haut au centre, chrono vert haut-droite, gros bouton carré rouge bas-droite), `libre` (minimal, discret, mode photo = tout masqué), `goofy` (panneau d'aide à gauche masquable, compteurs, argent — voir les entrées v17), `minimal`. `ui.hud.set(clé, valeur)` pour : `score cash timer wanted health speed ammo slots minimap action`. N'écris dans le DOM que si la valeur change.
5. **Menu pause** (Reprendre · Réglages · Commandes · Quitter), **réglages** (qualité, plafond d'images, volume, touches personnalisables via `ctx.input`, export/import de sauvegarde, réinitialiser), **écran des commandes** (lit `ctx.input.describe()`), **écran de chargement** (titre + barre), `ui.toast`, `ui.modal`, `ui.gameOver`.
6. **Billets animés** `ui.banknote(from, montant)` : billet **original** en SVG/CSS (rebond, rotation sur l'axe Y, envol vers le compteur) ; compteur d'argent qui défile chiffre par chiffre.
7. **Composant « fiche »** (ajout rétro-compatible au contrat : `ui.card.show({ items:[{name, rarity, stats:{engine, armor, health}, canvas}], onSelect })`) : colonnes pleine hauteur à l'aplat de la couleur de rareté, nom en gros, rareté, 3 barres de stats, modèle 3D qui tourne (canvas fourni par le jeu). Servira au garage d'Arcade. Fais aussi le **garage complet** décrit dans `DESIGN.md` §3 (capture 07) : carrousel, compteurs de raretés, bloc UPGRADE, **palette de 13 × 8 couleurs pour repeindre**, boutons carrés gris à contour blanc : composant `ui.garage.show({...})`, ajout rétro-compatible, documenté dans ton `AGENT.md`.
8. **Menu principal** `menu/index.html` (+ `menu/menu.css`, `menu/menu.js`) : **sélecteur des trois jeux** (Libre, Goofy, Arcade), trois grandes tuiles à l'identité propre (couleurs et ambiance de chaque jeu), même grille et mêmes boutons, lien vers les réglages. Liens vers `games/libre/`, `games/goofy/`, `games/arcade/` (et, tant que Goofy n'est pas migré, `legacy/route-infinie-v17.html`). **Ne modifie pas `index.html` à la racine** : le chef copiera `menu/index.html` (en corrigeant les chemins) quand tout est prêt.
9. **Icône** (`menu/icon/`) : **nouveau SVG propre** (le SVG actuel est moche), dans l'esprit de la vignette de référence (fond uni vif, véhicule en blocs vu 3/4, petit personnage à casquette, gros contour noir, ombre plate, sigle RW en pixel) mais **entièrement original** ; PNG 16/32/180/192/512/1024 ; favicon ; `make_icon.py` pour le `.icns` Mac (reprendre l'idée de `inputs/legacy-v17/tools/make_icon.py`). Logo « Road World » en pixel (pour le menu).
10. **Mise en route** : `common/ui/base.css` complet (plein écran, canvas, mise à l'échelle `clamp`), `README` de l'interface dans `common/ui/AGENT.md`.

## Dépend de
`core` (`ctx.input.describe()`, `ctx.settings`, `ctx.save`, `ctx.perf`) — utilise le stub v0 en attendant.

## Entrées fournies (`inputs/`)
`kenney_ui-pack.zip` (CC0, base à **restyler** : ne livre pas tel quel), `repo/docs/reference/smashy/` (captures — **étude seulement**, ne les copie jamais dans `assets/`), `bibliotheque_assets_arcade_threejs.html` (palette, polices), `legacy-v17/` (`style.css`, `index.html`, `80-display.js`, `81-menu.js`, `63-gabriel.js`, `icon/`, `tools/make_icon.py`).

## Pièges
- Tu **ne touches pas** à la boucle ni au rendu 3D ; tu fournis du DOM/CSS. Pas de `localStorage` direct.
- HUD et menus doivent rester **lisibles à 1280×720 comme à 2560×1440** (`clamp`, unités relatives).
- Animations CSS sur `transform`/`opacity` seulement (économie de batterie).

## Fini quand
`menu/index.html` s'ouvre (via `tools/serve.py`), les trois tuiles fonctionnent, `games/_template` montre pause/réglages/chargement avec le nouveau style, les HUD `arcade`/`libre`/`goofy` s'affichent avec des valeurs de test, l'icône est livrée ; `AGENT.md` et `LIVRAISON.md` à jour.
