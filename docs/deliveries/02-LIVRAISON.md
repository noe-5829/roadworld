## MESSAGE POUR LE CHEF
- **Fait** : menu principal (carte entière cliquable, fond bleu nuit, une ligne par jeu, cartes compactes, bouton Réglages cubique, barre hors connexion, favicon R jaune sur bleu, défilement corrigé, Arcade en sarcelle) ; HUD (VIE, NITRO, vitesse sans unité, étoiles en icônes, rangée symétrique dans Goofy) ; menu pause unique à onglets (Boutique, Réglages), « Reprendre » en action ; boutique en contenu réutilisable ; gains compacts en coin.
- **Vérifié** : les trois jeux et le menu chargent sans erreur console (navigateur, copies de travail) ; captures avant/après ; pause sur téléphone ; molette du menu.
- **Bloqué / à décider** : rien de bloquant côté interface. Les accueils, la boutique réelle, l'écran de remorquage et la suppression des overlays dépendent des missions 5, 6 et 7 (demandes `docs/requests/11-*.md`).
- **Assets** : aucun asset nouveau. Icône cube et étoile : dessinées en code (`icons.js`, SVG dans `menu/index.html`).
- **Chef** : régénérer `index.html` racine depuis `menu/make_racine.py` ; régénérer les PNG d'icônes (`menu/icon/make_icon.py`) — voir `docs/requests/11-chef-menu.md`.

## Ce qui change dans `common/ui/`
- `pause.js` : menu pause unique à onglets ; « Reprendre » ferme ; Boutique et Réglages sont les onglets à contenu ; « Quitter » en bas ; contenu défilant dans le cadre.
- `shop.js` : `buildShopNode(o)` (contenu) et `createShop(ctx).show(o)` (fenêtre).
- `hud.js` / `hud.css` : titres VIE et NITRO ; vitesse sans « km/h » ; étoiles en icônes (`.h-lamp`) ; Goofy : `g-mid` pour la vitesse au centre ; réparation de la mise à jour de la vie (barre trouvée par classe).
- `money.js` : `gainLine()` — file compacte de montants en coin ; remplace le montant flottant de 2,4 unités.
- `screens.css`, `tokens.css` (`--rw-tile-arcade`), `AGENT.md` (documentation).

## Ce qui change dans `menu/`
- `index.html`, `index-racine.html` : bouton Réglages cubique, descriptions d'une ligne, barre hors connexion, script `offline.js`.
- `menu.css` : fond bleu nuit, cartes compactes, cadre intérieur, défilement (`html`, `body`) rétabli.
- `menu.js` : clic sur la carte.
- `icon/favicon.svg` : R jaune plein sur fond bleu.

## Vérifications (captures dans `captures-passe-menus/`)
- Menu : clic sur l'image d'une carte ouvre le jeu ; molette : défilement de 513 px sur téléphone (0 avant) ; pas d'erreur console.
- HUD Goofy et Arcade : titres, unités, étoiles, symétrie (Goofy).
- Pause : onglets sur une ligne ; Boutique ; Réglages défilant dans le cadre ; téléphone (390 px) sans débordement horizontal.
- Gains : quatre montants au plus en coin.
- Jeux : Libre, Goofy, Arcade chargés, aucune erreur console.

## Non fait (et pourquoi)
- **Accueils des trois jeux** : fichiers des missions 5, 6, 7 → demandes `11-*.md`.
- **Boutique réelle** (`ctx.getShop`) : les jeux doivent la fournir.
- **Écran de remorquage** (prix) : logique de jeu (Goofy) → `11-goofy-interface.md`.
- **Suppression des overlays** « Nouvelle partie » et panneau d'aide de Goofy : jeu → `11-goofy-interface.md`.
- **Icônes PNG / ICO** : à régénérer par le chef.
- **HUD d'Arcade** : pas de nitro, donc pas de rangée symétrique.
- **Libre** : carte supprimée (décision du 8 déc.) : à faire dans le jeu → `11-libre-interface.md`.

## Points à trancher (Noé)
- Accueil de Libre : oui ou non.
- Goofy : aperçu de voiture à droite de l'accueil, ou à déplacer.
- Remorquage : formule exacte (argent, coût de réparation, niveau) — à proposer par Goofy.
