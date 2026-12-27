# Mission 2 — `menu/` : menu principal, icône, logo, vitrine

Ce dossier fait partie de la mission 2 : l'API de l'interface est décrite dans `../common/ui/AGENT.md`.

## Contenu
| Fichier | Rôle |
|---|---|
| `index.html`, `menu.css`, `menu.js` | **Menu principal** : trois tuiles (Libre, Chaos Road, Arcade) de même grille, chacune avec ses couleurs (`data-theme`), en haut « Jouer hors connexion », « Télécharger le zip » et « Réglages » (logique des deux premiers : `../offline.js`), clavier et manette. Tient sans défilement de 1280×620 à 2560×1440 ; trois tuiles côte à côte jusqu’à 620 px de large, une colonne en dessous ; règles à part pour une fenêtre de moins de 480 px de haut. |
| `nav.js` | Clavier (flèches ou ZQSD, Entrée, Échap, 1/2/3) et manette. Ne fait rien quand un écran est ouvert par-dessus (la manette y est à `common/ui/padnav.js`). |
| `reglages.js` | Lit les réglages communs dès l'ouverture et les relit au retour d'un jeu. |
| `transition.js` | Écran à la couleur du jeu dès le clic sur « Jouer » ; retiré au retour. |
| `credits.js`, `make_credits.py` → `credits-data.js` | Crédits, ouverts depuis les réglages. **Relancer `python3 menu/make_credits.py`** quand une ligne s'ajoute à `assets/licenses/SOURCES-ET-LICENCES.md`. |
| `icon/make_decor.py` → `icon/decor/*.png` | Décor du fond (route, arbres, grange, voitures), rendu à plat depuis des modèles 3D (Playwright + Pillow). |
| `jeux.json` | **Adresses des jeux**, relatives à la racine du dépôt. Une `"note"` ajoute une étiquette sur la tuile. Sans ce fichier (ouverture sans serveur), les liens écrits dans la page restent. |
| `make_racine.py` → `index-racine.html` | La même page avec les chemins corrigés pour la **racine** du dépôt. Le chef lance `python3 menu/make_racine.py` puis copie `menu/index-racine.html` vers `index.html`. `menu.css`, `menu.js`, `jeux.json` et `icon/` restent dans `menu/`. |
| `vitrine.html` + `vitrine.js` | **Banc d'essai visuel** : HUD arcade/libre/goofy/minimal avec valeurs de test, billets, pause, réglages, commandes, chargement, toast, modale, fin de partie, fiches, garage (faux contexte, aucun jeu, aucune 3D). Boutons en bas ; `?d=garage` ouvre directement un élément. |
| `icon/` | `icon.svg` (icône), PNG 16/32/180/192/512/1024, `icon-mac-1024.png`, `favicon.svg`/`.ico`, `RoadWorld.icns` (Mac), `logo.svg` (logo pixel « Road World »), `tile-*.svg` (vignettes du menu). |
| `icon/make_art.py` | Dessine **tout** en SVG avec des boîtes isométriques (original) : icône, logo, vignettes. `python3 menu/icon/make_art.py` |
| `icon/make_icon.py` | SVG → PNG (cairosvg, sinon rsvg-convert, sinon Playwright), `favicon.ico`, `RoadWorld.icns` (écrit à la main : pas besoin de `iconutil`). |

## Pièges
- La version zip « double-clic » ne sert pas de `.json` à la page du menu : les données du menu vont dans un module `.js`.
- Les règles des réglages visent `.m-pause-tabs[hidden]` : si `common/ui/pause.js` change la façon de masquer les onglets, la liste est de nouveau coupée.
- Images de cartes : tout ce qui n'est pas un `.svg` passe en `object-fit: cover` avec 10 px de débord.
- `menu.js` charge `jeux.json` avec `import.meta.url` : les adresses restent justes que la page soit à la racine ou dans `menu/`.
- Les réglages du menu utilisent `core.createSettings` (exporté par `common/core/index.js`) : mêmes réglages sauvegardés que dans les jeux. Repli en mémoire seulement si le noyau ne se charge pas.
- L'icône `.icns` a des coins arrondis et une marge « à la macOS » ; les PNG et le SVG sont en pleine page (fond turquoise uni).
- Rien de tout ça n'utilise les captures de référence ni le Kenney UI Pack.
