# Mission 2 — Interface, polices, couleurs, icône (`common/ui/`, `menu/`, `assets/fonts/`, `assets/ui/`)

**État : livré (v1).** Détail du fait / pas fait : `LIVRAISON.md` (dans le zip de livraison). La mission d'origine est reprise en bas de ce fichier.

## Utiliser l'interface dans un jeu (30 secondes)
Dans `games/<id>/index.html` (une seule feuille à lier : `base.css` charge les autres) :
```html
<body data-theme="arcade">                     <!-- arcade | libre | goofy : choisit les couleurs de l'interface -->
<link rel="preload" href="../../assets/fonts/Silkscreen-Regular.woff2" as="font" type="font/woff2" crossorigin>   <!-- évite le clignotement de police -->
<link rel="stylesheet" href="../../common/ui/base.css">
```
Dans le jeu (`ctx.ui` existe déjà, créé par le noyau) :
```js
ctx.ui.hud.mount('arcade');                       // 'arcade' | 'libre' | 'goofy' | 'minimal'
ctx.ui.hud.set('score', 3969);                    // n'écrit dans le DOM que si la valeur change : on peut l'appeler à chaque pas
ctx.ui.hud.set('wanted', 4);
ctx.ui.hud.set('action', { icon: 'siren', onPress: () => … });
ctx.ui.banknote({ x: e.clientX, y: e.clientY }, 250);   // billets ; pense aussi à ctx.ui.hud.set('cash', nouveauTotal)
```
Si la page ne pose pas `data-theme`, `hud.mount` et `pause.open` le déduisent de `ctx.game.id` quand c'est `arcade`, `libre` ou `goofy`. L'écran de chargement s'affiche avant que le jeu soit connu : mets `data-theme` dans le HTML pour qu'il ait les couleurs du jeu.

## API (contrat §5 + ajouts rétro-compatibles)
### `ui.hud`
`mount(layout)` · `set(clé, valeur)` · `unmount()` · ajouts : `photo(on?)` (masque tout le HUD ; sans argument = bascule) · `panel(on?)` (panneau d'aide de Goofy ; la touche **H** le bascule aussi) · `layout` (lecture).
Les valeurs données avant `mount` sont gardées et appliquées au montage.

| clé | valeur | effet |
|---|---|---|
| `score` | nombre | gros chiffres blancs à contour noir (arcade) |
| `cash` | nombre | compteur d'argent vert qui **défile chiffre par chiffre** (cible des billets) |
| `timer` | secondes (nombre) ou texte ; `null` le masque | chrono vert « 231 s » |
| `wanted` | 0–6 | lampes de recherche bleu/rouge allumées (rien d'affiché à 0) |
| `health` | 0–1 | barre (discrète à 1, rouge sous 0,3) ; `null` la masque |
| `speed` | km/h | « 87 km/h » ; `null` le masque |
| `ammo` | nombre ou `{mag,total}` | « 12 / 96 » |
| `slots` | `[{icon|label, count, cooldown 0–1}]` | cases carrées d'objets sous la mini-carte |
| `minimap` | `canvas` · `fn(ctx2d, 96, 96)` (appelée ≈ 8 fois/s) · `null` | cadre noir épais |
| `action` | `{icon, onPress, label}` ou `null` | gros bouton carré rouge (clic/touche tactile) |
| *ajouts* `nitro` 0–1 · `hint` texte · `biome {name, mode, tint}` · `counters {animals, cars, people, police}` · `help [{keys:['Z'], label}]` | Goofy (panneau gauche : biome, compteurs, aide) ; `hint` partout (bandeau noir bas-centre) |

Mises en page : **arcade** = tout (mini-carte, score + argent, 2 cases, lampes, chrono, bouton rouge, santé/vitesse/munitions en bas à gauche) · **libre** = discret (argent, chrono, santé si < 1, vitesse, mini-carte réduite ; lampes ignorées) · **goofy** = panneau gauche masquable (H) + argent en haut à droite + lampes + barres bas-centre (score masqué) · **minimal** = argent, chrono, vitesse.

### Écrans
- `ui.pause.open()/close()` (appelés par le noyau : `ctx.pause()` / `ctx.resume()`) : Reprendre · Réglages · Commandes · Quitter (avec confirmation).
- Ajouts : `ui.settings.open(onClose?)`, `ui.controls.open()`.
- **Réglages** : qualité (`ctx.perf.setQuality` + `settings.quality`), **plafond d'images** (`settings.fpsCap` : 30 / 60 / 0 = libre — **le noyau doit l'appliquer**, voir la demande), résolution (`resolutionScale`), compteur d'images (`showFps`), mouvement réduit (`reducedMotion`, classe `rw-reduced` sur `<html>`), export / import / effacement de la partie (`ctx.save.clear()` : supprime aussi les anciennes clés `legacySave`), réinitialisation (`ctx.settings.reset()`). Pas de réglage de volume : l'audio est désactivé pour l'instant.
- **Commandes** : lit `ctx.input.describe()` (libellés et touches déjà formatés par le noyau : c'est la seule table de libellés) et, à défaut, `ctx.input.bindings()`. « Changer » capte la prochaine touche et appelle `ctx.input.rebind(action, [touche])` ; le noyau l'écrit dans `settings.keybinds[jeu][action]` (callback `onRebind`), l'interface n'écrit pas deux fois. « Touches par défaut » appelle `ctx.input.resetBindings()`. Signale si la touche sert déjà ailleurs.
- **Deux panneaux qui se partagent une touche** (`panels.js`) : `createPanelCycle({ first, second })` → `next()` fait tourner les états `both → first → second → none` (touche H de Goofy). Exporté par `common/ui/index.js`.
- **Écran-titre commun** (`title.js`) : `createTitleScreen({ logo, tagline, buttons, footer })` → logo Silkscreen, phrase, boutons (`kind` : `primary` par défaut, `secondary`, `danger`, `good`), pied de page. `size: 'large'` pour un accueil plein écran (logo et boutons plus grands). Retourne `{ el, buttons, show(), hide(), remove() }`. Le bouton principal est une face sombre à liseré d'accent (`--rw-accent`, 1,1 × `--u`) : lisible sur les trois fonds (jaune, vert/bleu, rose). Couleur d'accent et fond = thème (`data-theme`). Exporté par `common/ui/index.js`. Clics : les enfants directs de `#rw-ui` captent la souris.

**Brancher l'écran-titre dans un jeu** (vague B, issue #33) :
```js
import { createTitleScreen } from '../../common/ui/index.js';

const title = createTitleScreen({
  logo: 'Goofy',                                   // texte, ou un nœud SVG
  tagline: 'On fait n’importe quoi. Léviathan à gagner.',
  buttons: [
    { label: 'Jouer', kind: 'primary', onPress: () => { title.hide(); startGame(); } },
    { label: 'Réglages', kind: 'secondary', onPress: () => ctx.ui.settings.open(() => title.show()) },
    { label: 'Commandes', kind: 'secondary', onPress: () => ctx.ui.controls.open() },
  ],
  footer: 'Record 0 $',
});
// au démarrage : title.show() ; quand la partie commence : title.hide() ; à la fin : title.show()
```
`mount: false` ne l'ajoute pas à l'interface (à faire soi-même). Dans la page du jeu, `data-theme` doit être posé dans le HTML pour que l'écran ait déjà ses couleurs.
- **Pictogrammes** : `icon('lock')` (cadenas) ajouté à `icons.js`.
- **Boutique** (`shop.js`, `ui.shop`) : `ui.shop.show({ title, cash, items:[{id,name,price,icon?,note?,owned?,locked?}], onBuy(item)→bool, onClose? })`. Chaque ligne : pictogramme, nom, note, prix (vert si abordable, rouge sinon), état (Possédé / Verrouillé / Acheter). `onBuy` renvoie `true` si l'achat est fait : l'article passe « Possédé » et l'argent baisse.
- **Message d'erreur** : `ui.modal({ tone:'bad', title, body, actions })` — titre rouge clair avec pictogramme et liseré rouge en haut. Pour une notification brève : `ui.toast(texte, { kind:'bad' | 'good' })`.
- **Cartes d'écran** (pause, modale, fin de partie) : contour noir 3 px et ombre pleine, plus un liseré clair extérieur pour qu'elles se détachent du fond sombre.
- **Toasts** : texte en Pixelify Sans (phrases lisibles), plus en capitales Silkscreen.
- `ui.loading.show(titre)` · `progress(0–1)` (barre en 20 paliers) · `hide()`.
- `ui.toast(texte, { kind:'info'|'good'|'bad', duration })` — 4 au plus à l'écran.
- `ui.modal({ title, body (texte ou nœud), actions:[{label, kind:'primary'|'secondary'|'danger'|'good', onPress}], dismissable })` → `{ close }`.
- `ui.gameOver({ title, rows:[{label,value}], actions })` (non fermable avec Échap).

### Argent
`ui.banknote(fromPx:{x,y}, montant)` : 1 à 6 billets (selon le montant) rebondissent, tournent sur l'axe Y puis s'envolent vers `[data-hud-cash]` (le compteur du HUD ; en haut au centre à défaut) ; « +montant » monte au point de départ ; le compteur « rebondit » à l'arrivée. Billet dessiné en SVG (original). Mouvement réduit → aucune animation de billet (le compteur se met à jour d'un coup). Au plus 40 billets simultanés.

### `ui.card.show({...})` — fiches (colonnes pleine hauteur)
```js
ui.card.show({ items: [{ name: '4X4', rarity: 'epic', stats: { engine: .5, armor: .8, health: .7 }, canvas }], index: 0,
  onSelect: (item, i) => …, onBack: () => … });          // clic, ←/→ (ou Q/D), Entrée ; Échap = onBack
```
`rarity` : `common | rare | epic | legendary` (aplats de `tokens.css`). `stats` de 0 à 1 (ou 0–100). `canvas` : le canvas du jeu (modèle 3D qui tourne) — l'interface ne fait que l'afficher. Renvoie `{ select(i), update(items), close() }`.

### `ui.garage.show({...})` — garage complet (capture 07)
```js
ui.garage.show({
  items: [{ id, name, rarity, stats:{engine,armor,health}, color:'#2e6b4f', thumb:<canvas|img|dataURL>, locked:false, price, upgrade:{ level:2, max:5, price:1200 } }],
  index: 0, stage: monCanvas,              // canvas central (le jeu y dessine le véhicule élu qui tourne)
  cash: 800, counts: undefined,            // counts = { common, rare, epic, legendary } pour forcer les compteurs ; sinon calculés (items non verrouillés)
  palette: undefined,                      // tableau de 104 couleurs (13 × 8) ; par défaut PALETTE
  onSelect(item, i), onPaint(item, hex, indice), onUpgrade(item), onPlay(item), onBack(),
});
```
Le fond prend la couleur de rareté de l'élu ; le carrousel vertical montre l'élu au centre et deux voisins de chaque côté (`thumb` ou un pictogramme coloré à défaut) ; molette, ↑/↓ (ou Z/S), Entrée = jouer, Échap = retour. `onUpgrade` sert aussi à **débloquer** un véhicule verrouillé (`locked:true`, prix = `price`). Après un achat/une peinture, rappelle `garage.update(items, { cash })`. Renvoie `{ select(i), update(items, extra), close(), current }`.

### Fabrique
`createUI(ctx)` (dans `index.js`) · exports utiles : `icon(nom)` (chaîne SVG), `iconNames`, `PALETTE`.

## Composants CSS (`components.css`, tout en `--u`)
`.rw-btn` (+ `--secondary`, `--dark`, `--danger`, `--good`, `--small`, `--block`, `--square` = carré d'action rouge, `--gray` = carré gris à contour blanc du garage) · `.rw-card` (+ `--paper`, `--accent`), `.rw-title`, `.rw-sub` · `.rw-bar` (`--v` 0–1, `--c` couleur, `.is-low`, `--ticks`) · `.rw-tag` (+ `--common|rare|epic|legendary|good|bad`) · `kbd` · `input.rw-switch` · `input.rw-range` · `.rw-list`/`.rw-row` · `.rw-tabs`/`.rw-tab` · `.rw-num` (chiffres blancs à contour noir) · `.rw-pop` (apparition par paliers).
**Règles** : angles droits, contour noir 3–4 px, ombre pleine décalée, jamais de flou ni de dégradé ; animations en `steps()` sur `transform`/`opacity` seulement.

## Échelle et jetons
`--u` = 1 % de la largeur d'un écran 16/9 (12,8 px à 1280×720, 25,6 px à 2560×1440, borné 7–30 px). **Toute taille d'interface s'écrit `calc(var(--u) * N)`.** Couleurs relevées sur les captures : jaune de titre `#fad24c`, rouge du bouton `#bc4a4b`, vert du chrono `#62c55b`, lampes `#3b57c0` / `#e24b4b`, aplats de rareté `#cbb166` (légendaire) et `#7657c6` (épique), fond de garage `#7a5ac7`, panneau `#352f48`, gris des boutons `#666666`. Thèmes `[data-theme="arcade|libre|goofy"]` : `--rw-accent`, `--rw-accent-deep`, `--rw-surface`, `--rw-surface-2`, `--rw-menu-bg` (rien d'autre).

## Polices
**Silkscreen** (`--rw-font-pixel`, police « RW Pixel ») : titres, chiffres, boutons, noms — la plus proche des captures ; elle n'a que des capitales (les minuscules s'affichent en capitales, c'est le dessin de la police). **Pixelify Sans Medium** (`--rw-font-text`, « RW Text ») : textes longs. Les deux sont en OFL, WOFF2, dans `assets/fonts/` avec leur licence. *Fredoka* n'a pas pu être téléchargée (pas de réseau) : demande `docs/requests/2-chef-police-fredoka.md`.

## Pictogrammes
`icons.js` : 21 icônes en pixels dessinées pour le projet (`heart engine shield play back car cart bolt flame jump exit siren note gear key star fire camera check cross pin`), rendues en SVG `currentColor`. `icon('heart')` → chaîne SVG (à poser avec `innerHTML` : jamais avec du texte venant du joueur).

## Consommation attendue (à vérifier à vue avec F3)
- Aucun appel de rendu 3D, aucune boucle `requestAnimationFrame`. Mesuré : 54 éléments DOM pour le HUD arcade complet, 82 pour Goofy, 30 pour Libre, 23 pour minimal.
- Animations permanentes : seulement les lampes de recherche (≤ 6 petits carrés, `transform`, `steps`) quand `wanted > 0`. Le reste ne s'anime que sur action.
- Seul minuteur : la mini-carte en fonction (`setInterval` 125 ms, arrêté si l'onglet est caché ou le jeu en pause).
- Poids : JS ≈ 55 Ko, CSS ≈ 36 Ko, polices ≈ 25 Ko (WOFF2) — non minifiés.

## Pièges
- **Touches** : le noyau bloque Tab, Espace et les flèches (`preventDefault`) pour le jeu. `#rw-ui` arrête la propagation de ces touches avant `window` pour que les menus restent utilisables au clavier ; Échap/P passent toujours (la pause se referme).
- `#rw-ui` (z-index 20) contient tout ; écrans 50, garage/fiches 55, toasts 60, chargement 90 ; HUD, billets et toasts ne captent jamais la souris.
- Ne pas écrire de `localStorage` ici : tout passe par `ctx.settings` / `ctx.save`.
- `ui.hud.set('minimap', fn)` : passe toujours **la même fonction** (une nouvelle à chaque appel relancerait le minuteur).
- Les captures de référence ne sont jamais copiées ; les couleurs ont été échantillonnées, les dessins sont originaux.

## Reste à faire / idées
Manette et tactile (le bouton d'action accepte déjà le toucher) · son des boutons (priorité la plus basse) · langues autres que le français · Fredoka si Noé la préfère à Pixelify Sans.

## Mission d'origine (texte inchangé)

**Tu es l'agent 2 sur 7.** Tu possèdes : `common/ui/`, `menu/` (dont `menu/icon/`), `assets/fonts/`, `assets/ui/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/DESIGN.md` (**ta bible**), `docs/CONTRACT.md` §5, `docs/ARCHITECTURE.md`.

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
`kenney_ui-pack.zip` (CC0, base à **restyler** : ne livre pas tel quel), `references/` (captures — **étude seulement**, ne les copie jamais dans `assets/`), `bibliotheque_assets_arcade_threejs.html` (palette, polices), `legacy-v17/` (`style.css`, `index.html`, `80-display.js`, `81-menu.js`, `63-gabriel.js`, `icon/`, `tools/make_icon.py`).

## Pièges
- Tu **ne touches pas** à la boucle ni au rendu 3D ; tu fournis du DOM/CSS. Pas de `localStorage` direct.
- HUD et menus doivent rester **lisibles à 1280×720 comme à 2560×1440** (`clamp`, unités relatives).
- Animations CSS sur `transform`/`opacity` seulement (économie de batterie).

## Fini quand
`menu/index.html` s'ouvre (via `tools/serve.py`), les trois tuiles fonctionnent, `games/_template` montre pause/réglages/chargement avec le nouveau style, les HUD `arcade`/`libre`/`goofy` s'affichent avec des valeurs de test, l'icône est livrée ; `AGENT.md` et `LIVRAISON.md` à jour.

## Passe « menus et HUD » (issue docs/TRAVAIL/agent-interface-menus.md)
- **Menu pause** (`pause.js`) : un seul écran à onglets. « Reprendre » est une action (ferme la pause) ; les onglets à contenu sont **Boutique** et **Réglages** (les commandes s'ouvrent depuis les réglages) ; « Quitter » en bas (confirmation). `ctx.getShop()` (fourni par le jeu) renvoie `{ title, cash, items, onBuy }` pour l'onglet Boutique. Pas d'overlay séparé.
- **Boutique** (`shop.js`) : `buildShopNode(o)` (contenu, utilisé par la pause) et `ui.shop.show(o)` (fenêtre). `onBuy(item)` renvoie `true` si l'achat est fait.
- **HUD** (`hud.js`) : titres « VIE » et « NITRO » ; vitesse sans « km/h » ; étoiles de police en icônes (`icon('star')`) ; Goofy : rangée basse symétrique (vie à gauche, vitesse au centre, nitro à droite).
- **Gains** (`money.js`) : les montants s'empilent en petites lignes dans le coin haut droite (4 au plus, ~1,8 s) ; les billets volent toujours vers le compteur.
- **Menu principal** (`menu/`) : toute la carte ouvre le jeu ; fond bleu nuit ; une ligne de description ; cadre intérieur de la couleur du jeu ; bouton Réglages carré avec icône cubique ; défilement molette corrigé (`touch-action` et `overscroll-behavior` de `base.css` surchargés pour le menu uniquement).

## Menu Échap : onglets Reprendre · Boutique · Commandes · Réglages (+ Quitter)
- `ctx.getShop()` (fourni par le jeu) → `{ title, cash, items:[{id,name,price,icon?,note?,owned?,locked?}], onBuy(item)→bool, refresh?()→{cash,items} }`. Avec `refresh`, la boutique relit l'argent et les articles après chaque achat (prix réel payé, réparation partielle, déblocages).
- `ctx.getCommands()` (optionnel) → `[{ keys:['Z','↑'], label:'Avancer' }, …]` : liste fixe pour les jeux qui lisent le clavier brut (Goofy). Sans elle, l'onglet Commandes montre les touches modifiables de `ctx.input`.
- Réglages ouverts hors pause (`ui.settings.open(onClose)`) : la barre d'onglets est **masquée**, pas détruite (bug corrigé : elle disparaissait ensuite de la vraie pause).
- Menu ouvert : les notifications passent en bas de l'écran (`:has`) pour ne pas couvrir les onglets.

## Étoiles de police (`stars.js`)
`createStars({ max: 5 | 6, level, searching })` → `{ el, set(level, searching?), max }`. Vraies étoiles à 5 branches (SVG) : jaunes pleines si acquises, contour clair vide sinon ; elles clignotent quand la police cherche (`set(3, true)`). Goofy 0–5, Arcade 0–6, Libre aucune. Le HUD l'utilise : `ui.hud.set('wanted', n)` ou `ui.hud.set('wanted', { level, searching })`. Démo : vitrine → « Étoiles ». Plus aucun carré bleu/rouge.

## Boutique « garage » (`garage-shop.js`) : véhicules, améliorations, équipements
Sous-onglets **Véhicules · Équipements · Articles** dans l'onglet Boutique du menu Échap (ou `ui.shop.show({ garage })` en fenêtre). Les valeurs (vitesse, puissance, vie, nitro) = véhicule + équipements équipés. Au survol ou au focus d'une action, le panneau affiche « avant → après » (barre verte si ça monte, rouge si ça baisse). Démo : vitrine → « Boutique garage ».
`ctx.getShop()` renvoie `{ title, cash, items?, onBuy?, garage }` avec :
```js
garage = {
  cash, vehicleId,
  vehicles:  [{ id, name, price, owned, level, maxLevel, upgradePrice, stats:{speed,power,life,nitro}, statsNext? }],
  equipment: [{ id, name, icon?, price, owned, equipped, effect:{speed?,power?,life?,nitro?}, note? }],
  onBuyVehicle(v), onSelectVehicle(v), onUpgrade(v), onBuyEquip(e), onEquip(e, on)   // → true si fait
  refresh?() // → { cash, vehicleId, vehicles, equipment } : relit l'état du jeu après chaque action
}
```
Les valeurs vont de 0 à 100. Les équipements ajoutent leurs `effect` (négatifs permis). `items` reste la liste d'achats simples (onglet « Articles »).
