# Road World — lis ceci en premier (toute IA, tout humain)

Road World est un projet de jeux de conduite 3D **jouables dans un navigateur PC** (GitHub Pages, sans installation), open source et gratuit. Public : Noé (propriétaire), ses amis, puis tout le monde. Cible technique : MacBook Air M1 **et** PC portables à carte graphique intégrée, 60 images/s, batterie raisonnable.

Dépôt : `noe-5829/roadworld` · Site : https://noe-5829.github.io/roadworld/

## Les trois jeux
| Dossier | Jeu | En une phrase |
|---|---|---|
| `games/libre/` | **Libre** | Monde ouvert réaliste et beau (esprit GTA / Minecraft). Pas de police, pas d'agents. On se balade, on saute, on cherche des easter eggs. |
| `games/goofy/` | **Goofy** | La « Route Infinie » actuelle (v17, voir `docs/DESIGN.md`) : n'importe quoi permis, boss, explosions, Gabriel Vatal, police rigolote, canon. Elle garde son âme. |
| `games/arcade/` | **Arcade** | Inspiré à l'extrême de *Smashy Road: Wanted 2* (niveaux de recherche, missions, véhicules à débloquer, billets, easter eggs, sauts). Identité visuelle : voir `docs/DESIGN.md`. |

Un menu principal (`index.html` à la racine, dossier `menu/`) permet de choisir. Chaque jeu est **une page à part** (`games/<id>/index.html`) : aucun état partagé entre jeux, rechargement propre.

## Le socle commun (`common/`)
`core` (boucle, entrées, sauvegarde, réglages, chargement, performances) · `ui` (menus, HUD, polices, couleurs) · `sky` (ciel, soleil, jour/nuit) · `render` (chargement par zones, optimisation invisible) · `world` (monde commun Libre/Goofy) · `vehicles` `people` `fx` (voitures, dégâts, personnages, effets). Ce sont les **mêmes** modules pour les trois jeux.

## Règles d'or
1. **Tu travailles uniquement dans les dossiers qui t'appartiennent** (`OWNERS.md`). Jamais dans ceux des autres. Besoin d'une modification ailleurs → un fichier dans `docs/requests/` (voir `docs/ARCHITECTURE.md`).
2. **Le contrat fait loi** (`docs/CONTRACT.md`) : noms, signatures, événements. On n'importe un autre dossier que par son `index.js`. Tu veux changer le contrat → demande, ne change pas.
3. **Ce qui se voit suit `docs/DESIGN.md`** : jetons de couleurs `common/ui/tokens.css`, polices, formes. Pas d'effet « verre dépoli », pas de dégradé néon, pas de lettres espacées en capitales.
4. **Performance invisible** (`docs/PERFORMANCE.md`) : c'est une exigence de première classe, pas une finition.
5. **Pas de campagne de tests** (consigne de Noé). Tu relis ton code, tu t'assures que la page se charge sans erreur dans la console, c'est tout. Noé teste en ligne.
6. **Ressources : seulement libres** (CC0 de préférence). Rien du jeu Smashy Road (ni modèles, ni sons, ni textures, ni logo, ni noms, ni code). Chaque ressource ajoutée est inscrite dans `assets/licenses/SOURCES-ET-LICENCES.md`.
7. **Code propre et durable** : modules ES, un fichier = une responsabilité, ~600 lignes maximum, commentaires en français, identifiants en anglais, pas de globales (sauf `THREE`).
8. **Langue** : l'interface du jeu et la documentation sont en français.

## Comment lancer
Les modules JS exigent un serveur : `python3 tools/serve.py` (ou double-clic sur `LANCER.command` sur Mac, `lancer.bat` sur PC), puis http://localhost:8000/. En ligne, GitHub Pages sert directement le dépôt (aucune étape de fabrication).

## Où trouver quoi
`docs/ARCHITECTURE.md` (arborescence et décisions) · `docs/CONTRACT.md` (API) · `docs/DESIGN.md` (direction artistique) · `docs/PERFORMANCE.md` · `docs/ARCHITECTURE.md` (travail à plusieurs) · `docs/ASSETS-ADOPTION.md` · `docs/DESIGN.md` (l'ancien jeu et ce qu'on en reprend) · `docs/NOE/DEMANDES-A-FAIRE.md` (tout ce que Noé a demandé) · `OWNERS.md` · et le fichier `AGENT.md` de **ton** dossier : c'est ta mission.

## Le chef
Le « chef de projet » (Claude, session principale) coordonne, fusionne et arbitre. Les agents exécutent leur mission, livrent leur dossier, et signalent les blocages dans `docs/requests/`.

## Hors connexion (condition principale de Noé)
Road World doit rester jouable sans réseau. Un jeu ne charge **que des fichiers du dépôt** : jamais de CDN, de police, d'image ou de son distant. Ne touche pas à `sw.js`, `offline.js`, `precache.json` : le chef les fabrique (`chef/build_root.py`).

## Touches classiques (décision de Noé, 4 décembre)
Se déplacer et conduire avec **Z Q S D** (clavier français) **et** les flèches, dans tous les jeux, à pied comme en voiture. Pas de commandes exotiques pour les actions de base. Le noyau mémorise les réassignations ; déclare tes actions dans `bindings`.

## Livraisons (zips) — suppression automatique après 72 h
Le gestionnaire local « Noé Project Manager » supprime chaque zip reçu **72 heures après sa réception**. Un zip est donc complet et autonome (dossier entier + `LIVRAISON.md`, `## MESSAGE POUR LE CHEF` en tête) ; ce qui doit durer est dans le dépôt, jamais seulement dans un ancien zip. Reclone `main` avant chaque étape.

## Assets d'abord (décision de Noé, 9 déc.)
Noé a téléchargé des packs de modèles 3D (Quaternius, CC0) : **ils doivent être utilisés avant que tu codes toi-même un modèle** (arbre, maison, animal, voiture, train, arme…). Avant de fabriquer quoi que ce soit : (1) ouvre `assets/bibliotheque/README.md` (packs triés de Noé) et `assets/models/README.md` + `assets/models/galerie.html` ; (2) regarde `docs/ASSETS-ADOPTION.md`, section « Packs d'assets : qui les utilise » ; (3) si le modèle existe, utilise-le (chargeur commun `common/core/loader.js`) ; (4) seulement s'il n'y a vraiment rien, demande-le au chef dans `MESSAGE POUR LE CHEF` **avant** de le coder. Exception : Arcade reste en blocs voxel faits en code (décision de Noé : copie indépendante).


## Adoption des assets (14 déc.)
Voir `docs/ASSETS-ADOPTION.md` : qui utilise quel dossier, contraintes de rendu, et la ligne obligatoire « assets utilisés : N » dans chaque `LIVRAISON.md`. Mesure : `node tools/assets-usage.mjs`.

## Nom de Goofy : « Chaos Road » (décision de Noé, 14 déc.)
Le jeu s'appelle **Chaos Road** à l'écran (menus, titres, aides, page de triche). Le dossier `games/goofy/`, l'identifiant `gameId: 'goofy'`, les thèmes CSS et les noms de code ne changent pas. Dans tes textes visibles par le joueur, écris « Chaos Road ».

## Ne t'arrête pas après une commande (consigne de Noé, 16 déc.)
Une commande lancée (smoke, build, check) n'est **pas** la fin du travail : lis son résultat, corrige, relance, puis passe à la tâche suivante de ta liste. Tu ne rends la main qu'avec un zip complet et un `LIVRAISON.md`, ou si tu es réellement bloqué (écris alors la raison précise en tête de `LIVRAISON.md`). Si une commande est longue, lance-la en arrière-plan et avance sur autre chose pendant qu'elle tourne.
