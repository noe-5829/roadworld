# Mission 6 — GOOFY (migration de Route Infinie)

**Tu es l'agent 6 sur 7.** Tu possèdes : `games/goofy/` et `legacy/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/LEGACY-V17.md` (**ta bible**), `docs/BACKLOG.md` (section Goofy), `docs/CONTRACT.md`, `docs/ARCHITECTURE.md`.

## But
**Faire passer Route Infinie v17 (un seul fichier, 30 scripts en une portée) à une architecture propre en modules**, en gardant **exactement son âme** : on peut faire n'importe quoi (images sur Gabriel Vatal, boss, explosions partout, météores, Chaos total, canon, Léviathan, police rigolote). Noé : « un truc goofy… qui reste dans l'âme, l'essence du jeu de base, Route Infinie ». Aucune régression de gameplay.

## Méthode (« étrangler » l'ancien code)
**Phase A — portage mécanique** (à faire en premier, tout seul, sans attendre les autres) : découpe `src/js/*.js` en modules ES de `games/goofy/` (un dossier par système : `world/`, `player/`, `economy/` + `shop/`, `police/`, `foot/`, `cannon/`, `bosses/`, `gabriel/`, `ui/`…), remplace les globales par des imports/exports explicites, remplace la boucle/entrées/sauvegarde/performances par `ctx` du noyau (stub v0 → version finale). Le jeu doit tourner à l'identique.
**Phase B — remplacement progressif** par les modules communs quand ils sont livrés : ciel → `common/sky`, chargement par zones → `common/render`, véhicules/dégâts/personnages/effets → `common/vehicles|people|fx`, HUD/menus → `common/ui` (thème `goofy`). Chaque remplacement est fait derrière une petite couche d'adaptation, **sans changer le comportement**.

## Livrables
1. `games/goofy/index.html`, `game.js` (`defineGame`, `id: 'goofy'`), `manifest.js`, systèmes en modules, `AGENT.md`. Sauvegarde : migre la sauvegarde v17 (`route-infinie-v17` → `roadworld.goofy`, `saveMigrations`) pour **ne pas perdre la progression de Noé**.
2. **Toutes les mécaniques de `docs/LEGACY-V17.md`** : argent, boutique 1–9 (Réparer, Gabriel Vatal, météores, Boss, Chaos total, Blindage, Moteur renforcé, Canon, Léviathan), vie/mort/réparation, à pied (F/C), police (étoiles, 3 types, agents), compteurs, panneau d'aide masquable, G pour l'image de Gabriel, biomes (+ ville), jour/nuit, touches (Z A E D Q S Espace Tab ← → V G, A+Z+E ou H).
3. **Corrections demandées** : **supprimer la fumée qui arrive au milieu de l'écran** → flammes sur le capot (via `common/vehicles`/`fx` dès que dispo) ; **déformation réaliste** de la voiture (via mission 4) ; **plus aucune pause** au changement de vue (via mission 3) ; vue intérieure : **un seul sapin, centré**.
4. **Easter eggs qui rapportent de l'argent** (idée en attente de Noé) : ≥ 15 cachés, indices discrets, récompenses en $ (et un compteur « trouvés »).
5. `legacy/` : déplace-y (copie) `src/` et `route-infinie-v17.html` (le fichier v17 actuel de la racine, fourni dans `inputs/`) **sans les modifier**, avec un `README` qui explique à quoi ça sert (archive de référence).
6. `AGENT.md` à jour : plan du portage, état de chaque système (porté / remplacé par le commun), dette connue ; `LIVRAISON.md`.
7. **Idées futures** : train (voie ferrée + navette) — pas maintenant.

## Dépend de
`core`, `ui`, `sky`, `render`, `vehicles`, `people`, `fx` — **stubs v0** pour démarrer, versions finales ensuite. Ne bloque pas : la Phase A ne dépend de personne.

## Entrées fournies (`inputs/`)
`legacy-v17/` : **tout `src/`** (JS, CSS, index.html, `build.py`, icônes, polices, `lib/three.min.js`), `route-infinie-v17.html` (build final), `README-v17.md`.

## Pièges
- Variables globales de la v17 (`P`, `R`, `keys`, `money`, `onFoot`, `gameOver`…) : fais-en un **état explicite** passé aux systèmes ; ne dépends d'aucune globale.
- Origine flottante (`ox/oz`) : respecte-la (ou passe à `ctx.origin`).
- Reprends les **pièges connus** de `docs/LEGACY-V17.md` (couleurs linéaires, glow `k=1`, etc.).
- Aucune écriture hors de `games/goofy/` et `legacy/`.

## Fini quand
`games/goofy/index.html` démarre, **toutes** les mécaniques listées marchent comme en v17, la sauvegarde de Noé est reprise, les corrections (fumée, déformation, pause de vue, sapin) sont faites ; `legacy/` rangé.
