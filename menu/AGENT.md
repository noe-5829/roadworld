# Mission 2 — `menu/` : menu principal, icône, logo, vitrine

Ce dossier fait partie de la mission 2 : l'API de l'interface est décrite dans `../common/ui/AGENT.md`.

## Contenu
| Fichier | Rôle |
|---|---|
| `index.html`, `menu.css`, `menu.js` | **Menu principal** : trois tuiles (Libre, Chaos Road, Arcade) de même grille, chacune avec ses couleurs (`data-theme`), en haut « Jouer hors connexion », « Télécharger le zip » et « Réglages » (logique des deux premiers : `../offline.js`), touches 1/2/3, ←/→, Entrée. Tient sans défilement à 1280×720 ; une colonne sous 960 px. |
| `jeux.json` | **Adresses des jeux**, relatives à la racine du dépôt. Une `"note"` ajoute une étiquette sur la tuile. Sans ce fichier (ouverture sans serveur), les liens écrits dans la page restent. |
| `make_racine.py` → `index-racine.html` | La même page avec les chemins corrigés pour la **racine** du dépôt. Le chef lance `python3 menu/make_racine.py` puis copie `menu/index-racine.html` vers `index.html`. `menu.css`, `menu.js`, `jeux.json` et `icon/` restent dans `menu/`. |
| `vitrine.html` + `vitrine.js` | **Banc d'essai visuel** : HUD arcade/libre/goofy/minimal avec valeurs de test, billets, pause, réglages, commandes, chargement, toast, modale, fin de partie, fiches, garage (faux contexte, aucun jeu, aucune 3D). Boutons en bas ; `?d=garage` ouvre directement un élément. |
| `icon/` | `icon.svg` (icône), PNG 16/32/180/192/512/1024, `icon-mac-1024.png`, `favicon.svg`/`.ico`, `RoadWorld.icns` (Mac), `logo.svg` (logo pixel « Road World »), `tile-*.svg` (vignettes du menu). |
| `icon/make_art.py` | Dessine **tout** en SVG avec des boîtes isométriques (original) : icône, logo, vignettes. `python3 menu/icon/make_art.py` |
| `icon/make_icon.py` | SVG → PNG (cairosvg, sinon rsvg-convert, sinon Playwright), `favicon.ico`, `RoadWorld.icns` (écrit à la main : pas besoin de `iconutil`). |

## Pièges
- `menu.js` charge `jeux.json` avec `import.meta.url` : les adresses restent justes que la page soit à la racine ou dans `menu/`.
- Les réglages du menu utilisent `core.createSettings` (exporté par `common/core/index.js`) : mêmes réglages sauvegardés que dans les jeux. Repli en mémoire seulement si le noyau ne se charge pas.
- L'icône `.icns` a des coins arrondis et une marge « à la macOS » ; les PNG et le SVG sont en pleine page (fond turquoise uni).
- Rien de tout ça n'utilise les captures de référence ni le Kenney UI Pack.
