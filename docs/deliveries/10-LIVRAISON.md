# Livraison — noyau et interface (agent 6 : `common/core/`, `common/ui/`, `menu/`)

Base : `main` de `noe-5829/roadworld`, téléchargée le 6 décembre 2026 (archive GitHub de la branche `main`).
Contenu du zip : `common/core/`, `common/ui/`, `menu/` (version corrigée) et ce fichier. Rien d'autre n'a été modifié.

## Corrections demandées (dans l'ordre)

1. **`createSettings` non exporté** : `common/core/index.js` exporte maintenant `createSettings` (et `createSave`, pour les pages annexes). Le menu sauvegarde ses réglages. Vérifié : « Images / s max » à 30 est bien écrit dans `roadworld.settings.v1`.

2. **« Effacer la partie » efface tout** : `common/core/save.js`, `clear()` supprime la sauvegarde, sa copie de secours, les anciennes clés reprises (`legacySave`) et pose un marqueur `roadworld.<jeu>.legacy` qu'il ne supprime jamais. La reprise des anciennes clés se fait désormais **clé par clé** (une clé n'est reprise que si la sauvegarde ne la contient pas déjà), **une seule fois**, et plus du tout après un effacement. Vérifié : avec l'ancienne version, une clé `money` = 5555 revient après « Effacer » ; avec la correction, elle ne revient pas.

3. **`audio.beep` absent** : ajouté en version muette (`beep()` renvoie `false`, sans erreur), comme le reste de l'audio.

4. **Ligature « fi » de Pixelify Sans** : `font-variant-ligatures: none` sur `html`, `body` et tous leurs descendants (`common/ui/base.css`). Le `font` abrégé des éléments remettait les ligatures à « normal » : la règle est donc en `!important` et couvre aussi ces éléments. Vérifié : « La Route Infinie » s'affiche correctement dans la tuile Goofy (captures avant/après).

5. **Demandes `docs/requests/9-1-*` et `9-2-*`** (voir tableau ci-dessous).

6. **Thème Goofy : orange → violet** : `common/ui/tokens.css`, `[data-theme="goofy"]` : accent `#a777ff`, accent foncé `#7c4fd6`. Contraste du texte sombre sur l'accent : environ 6:1. Les trois jeux gardent une couleur différente : Libre vert, Arcade jaune, Goofy violet. Attention : l'Arcade utilise déjà un violet (`#7a5ac7`) sur sa tuile et son garage ; le violet de Goofy est plus clair et plus rose, mais la différence reste à juger par Noé.

7. **Composant pour les deux panneaux de Goofy** : `common/ui/panels.js`, exporté par `common/ui/index.js` (`createPanelCycle`, `PANEL_STATES`). États : `both → first → second → none → both`. `cycle.next()` fait tourner l'état ; un panneau est un élément HTML (attribut `hidden`) ou un objet `{show, hide}`. Le composant ne lit aucune touche : Goofy (mission 6) déclare sa touche H et appelle `next()`. Vérifié : les quatre états s'affichent comme prévu (captures).

## Demandes `docs/requests/`

| Demande | État |
|---|---|
| 9-1-agent-gltfloader (`common/core/AGENT.md`) | Fait : la documentation dit que `GLTFLoader` est présent. |
| 9-1-audio-beep | Fait (point 3). |
| 9-1-createsettings | Fait (point 1). La demande 2-1 peut être marquée faite. |
| 9-1-effacer-partie | Fait (point 2). Voir la limite Goofy ci-dessous. |
| 9-1-export-createsave | Fait pour `common/core/` : `createSave` est exporté. **Non fait** : la détection dans `tools/check-imports.mjs` (pas mon dossier). |
| 9-1-licences-lisez-moi | **Non fait** : c'est `tools/check-licenses.mjs` et `assets/` (pas mes dossiers). |
| 9-1-polices-erreur | Fait : les écrans d'erreur du noyau utilisent `RW Pixel` / `RW Text` avec repli système. Vérifié (capture). |
| 9-2-doublons-reglages | Fait : `common/ui/settings.js` n'a plus de table de libellés ni de touches en double. Les libellés et les touches viennent de `ctx.input.describe()` ; la réassignation est enregistrée une seule fois par le noyau (`onRebind`) ; « Touches par défaut » appelle `ctx.input.resetBindings()`. Vérifié : un seul appel de `rebind`, aucun appel de `settings.set` par l'interface. |
| 9-2-ligature-fi | Fait (point 4). |
| 9-2-textes-perimes | Fait : `Fredoka` retiré du jeton `--rw-font-text`, mentions de volumes retirées de la documentation, commentaire de `menu.js` et texte de `jeux.json` mis à jour. |

## Documentation mise à jour (mes dossiers seulement)

`common/core/AGENT.md`, `common/ui/AGENT.md`, `menu/AGENT.md`, `menu/jeux.json`, `menu/menu.js`.

## Vérifications faites

- Lecture des conventions (`AGENTS.md`, `OWNERS.md`, `docs/REVUE.md`, `docs/AGENTS-NOMS.md`) et du code avant modification.
- Navigateur réel (Chromium via Playwright, rendu logiciel), page servie en local.
- Menu : aucune requête externe, aucune erreur console. Réglages : sauvegarde confirmée.
- Effacement : avant/après sur la copie d'origine et sur la version corrigée (voir point 2).
- Commandes : libellés du noyau affichés, réassignation enregistrée une fois, pas de doublon.
- Libre, Goofy et Arcade se chargent sans erreur (rendu logiciel, donc sans fluidité réelle).
- `node tools/check-imports.mjs` : deux erreurs, toutes dans `games/goofy/save/v17-import.js` (mission 6, déjà présentes avant ma livraison).
- `node tools/check-licenses.mjs` : échec sur `assets/ui/LISEZ-MOI.md` (déjà présent avant ma livraison).

Non vérifié : fluidité sur MacBook M1 et PC portables, manette, tactile, jeu complet sur un vrai GPU. Je n'ai pas fait de campagne de tests de jeu, conformément à `AGENTS.md`.

## Points à traiter par d'autres agents ou par le chef (avant mise en ligne)

- **Hors connexion, chef (bloquant)** : `common/ui/index.js` importe désormais `panels.js`, qui n'est pas encore dans `precache.json`. Un premier lancement hors connexion, sans visite préalable en ligne, échouerait. Il faut relancer `chef/build_root.py` avant de publier. Je n'ai pas touché à `precache.json` (fichier du chef).
- **Goofy, effacement (mission 6)** : `ctx.save.clear()` ne peut supprimer l'ancienne progression que si le jeu la déclare. Goofy lit encore `route-infinie-v17` et `gabriel-img` lui-même (`games/goofy/save/v17-import.js`) et ne déclare pas `legacySave`. Pour bénéficier de la correction, il faut déclarer `legacySave: [{ key: 'route-infinie-v17', into: 'progress' }, { key: 'gabriel-img', into: 'gabriel', raw: true }]` dans `games/goofy/game.js` et retirer la lecture directe. C'est aussi la correction du point M2 de la revue.
- **Goofy, touche H (mission 6)** : brancher `createPanelCycle` sur la touche H.
- **Documentation (relecteur)** : `docs/DESIGN.md` dit encore « Goofy orange #ff9a3c » ; `docs/requests/` n'a pas été modifié (hors de mon périmètre). Les réponses ci-dessus valent pour les demandes.
- **Menu (pré-existant, non modifié)** : une petite forme rouge tronquée apparaît en bas à gauche de l'écran Réglages du menu. Elle existait déjà dans la version d'origine.
