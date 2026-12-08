# Livraison — mission 1 (Socle) : partage des textures du chargeur (demande 10-socle-chargeur-textures)

## Ce qui est livré
- `common/core/loader.js` : **partage des images par URL**. Un seul patch, installé une fois par page, sur `THREE.ImageLoader` et `THREE.ImageBitmapLoader` (utilisés par GLTFLoader et TextureLoader). Une requête par image ; les appels suivants attendent la même réponse. Les images terminées restent en mémoire (une image 512 px ≈ 1 Mo décodé, deux URL en jeu). Un échec n'est pas gardé : il est retenté.
- Le changement est purement additif : 24 lignes ajoutées dans `loader.js`, aucune supprimée. Il n'est pas modifié ailleurs.

## Ce qui existait déjà (vérifié sur `main`, pas réécrit)
- **Crochet `register(ctx)`** : `common/core/boot.js` l'appelle avant le chargement des `assets` (ordre `register` → `assets` → `init` → `start`).
- **Type `audio`** : `loader.js`, `case 'audio'` (décodé en `AudioBuffer`).
- **Texture non sRGB** : option `data` des textures.
- **Préchauffage** : `warm(objet, caméra, options)` et `warmMany(...)` réels (`loader.js`).
- **`load(ids, onProgress)`** : 4 ressources à la fois (`CONCURRENCY = 4`), toutes tentées, puis une seule erreur listant chaque échec.
- **`shared(clé, fabrique)`**, `radialGradient`, `dispose`, `disposeAll`, `disposeObject`, `stats`, `animations`, `json`, `has`.

Donc la demande `1-chef-chargeur.md` était déjà traitée, sauf la déduplication des images, ajoutée ici.

## Mesures (Arcade et Libre, gzip, réseau bridé, dernier octet réseau)
Base : même `main`, loader d'origine. Après : même `main`, loader corrigé.

| Jeu | Réseau | Avant | Après | Requêtes `colormap.png` | Poids compressé | `.glb` (avant / après) |
|---|---|---|---|---|---|---|
| Libre | Rapide (1,6 Mb/s) | 14.7 s | 13.1 s | 40 → 2 | 1708 → 1301 Ko | 69 / 80 |
| Arcade | Rapide (1,6 Mb/s) | 13.7 s | 10.6 s | 41 → 2 | 1546 → 1092 Ko | 70 / 70 |
| Libre | Lent (750 kb/s) | 29.4 s | 25.5 s | 40 → 2 | 1708 → 1301 Ko | 69 / 80 |
| Arcade | Lent (750 kb/s) | 27.5 s | 21.3 s | 41 → 2 | 1546 → 1092 Ko | 70 / 70 |

Lecture :
- **Requêtes `colormap.png` : 40–41 → 2** (le nombre d'images distinctes).
- **Arcade passe sous 11 s en rapide** (10,6 s), **Libre et Arcade gagnent 4 à 6 s en lent**.
- **Objectif ≤ 10 s non atteint sur le réseau lent** : Libre 25,5 s, Arcade 21,3 s. Le reste vient des `.glb` chargés **avant** « Jouer » (environ 70 modèles, 566 Ko compressés), que le chargeur ne décide pas seul.
- Le nombre de `.glb` de Libre varie d'une exécution à l'autre (69 à 80) : le jeu charge certains modèles selon le temps. Le total dépend donc de l'exécution.

## Rendu inchangé
Captures du garage d'Arcade (modèles 3D texturés) avant et après : **pixels identiques** (`garage-comparatif.png`). Aucune erreur console dans les deux cas.

## Contrôles
- `node --check` sur `loader.js` : OK.
- `tools/check-imports.mjs` : OK.

## Non fait (missions 5 et 7, et chef)
- **Libre et Arcade doivent charger le monde par zone après « Jouer »**, pas tous les `.glb` avant. C'est la seule façon d'atteindre ≤ 10 s sur le réseau lent. Ce n'est pas dans le chargeur : c'est dans les jeux.
- Le préchargement **par priorité** (accueil → véhicule → monde autour du joueur) est proposé, mais pas implémenté : les jeux doivent l'appeler avec `schedule(fn, priorité)`.

## Remarque sur la mission
`common/core/` appartient à la mission 1 selon `OWNERS.md`. Cette modification est faite à la demande de Noé, sur la demande de la mission 2 ; elle est limitée à `loader.js`.
