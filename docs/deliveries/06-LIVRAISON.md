# Mission 6 · Goofy — livraison

Contenu du zip : `games/goofy/`, `legacy/` (v17 d'origine, intacte), ce fichier. Les deux demandes sont dans `docs/requests/` du dépôt (copies à la fin).

## Fait
- **Modules ES** : les 31 fichiers du premier jet (flammes et 18 œufs conservés) sont des modules ES, chargés dans l'ordre de la v17. Rien de hors-ligne n'a été ajouté : aucun CDN, polices et Three.js viennent du dépôt.
- **Noyau** : `boot()` + `game.js` ; boucle, rendu, pause, résolution et sauvegarde sont ceux du noyau. Les écouteurs, minuteries et `localStorage` du jeu sont retirés (sauf l'import v17, voir plus bas).
- **Sauvegarde** : `ctx.save`, clé `progress` (argent, achats, compteurs, œufs) et `gabriel`. Reprise unique de l'ancienne progression v17 (`save/v17-import.js`).
- **Interface** : HUD thème Goofy, pause, réglages, billets, toasts, écran de fin = `common/ui`. Accueil et boutique refaits aux couleurs, polices et boutons du menu (plus de polices ni de CSS à part).
- **Esprit Goofy** : Léviathan dès le départ (`config.js`), étoiles de police désactivables par une constante (`POLICE_STARS`), touche **G** = un truc goofy au hasard : screamer (visuel, sans son, coupé si « moins d'animations »), canard géant, soirée des cônes, gros chat, stonks (+10 000 $), mode disco, fausse erreur, « tout en même temps ».
- **Page de triche** `cheats.html` : argent jusqu'à 1 000 000 $, vitesse maximale (jusqu'à 1500 km/h), indestructible, nitro infini, plus de police, trucs goofy au départ. Elle n'écrit que dans la sauvegarde de Goofy. Accès : carré discret en bas à droite de l'écran d'accueil.
- **Demandes** : réglages → `docs/requests/6-2-bouton-discret.md` (agent 2) ; import v17 → `docs/requests/6-chef-import-sauvegarde-v17.md` (chef).
- **Son** : tout retiré. **Déformation de carrosserie** : désactivée. **Fumée** : plus de fumée sur le capot.
- **Vue intérieure** : tableau de bord plus bas, pare-brise dégagé (pavillon reculé), écran bleu et compteur supprimés (un seul compteur d'argent, celui du HUD), volant plus petit.
- **Sapin** : un seul, accroché au rétroviseur, se balance dans les virages ; plus d'effets autour.
- **Flammes de capot** : objet fixé à la voiture (langues de feu en fusion additive, plus grandes et vives), allumées à moins de 40 % de vie, brasier sur épave ; plus basses en vue intérieure ; aucune sphère.
- Testé dans un navigateur sans interface : chargement, démarrage, conduite, vues, flammes, tricheur, touche G — aucune erreur console. Pas de test sur appareil réel ni de mesure de performance.

## Pas fait
- **`common/sky` (ciel, météo)** : le ciel, le brouillard et le cycle jour/nuit sont encore ceux de la v17 (`render/11-sky.js`). Les remplacer change l'ambiance de chaque biome ; à faire avec Noé devant l'écran.
- **`common/render` (chargement par zones)** : les chunks de la v17 sont conservés.
- **Commandes du noyau** : les touches sont lues au clavier brut, donc non modifiables (le menu Commandes du noyau ne les liste pas). La liste est dans le panneau du HUD et sur l'accueil.
- **Bouton dans les réglages** : impossible sans toucher `common/ui` (demande faite).
- **Étape 2** (véhicules, déformation réaliste, personnages, effets) : en attente de la mission 4.
- `START_MONEY` dans `config.js` n'est pas encore branché.

## À savoir
- `tools/check-imports.mjs` : 2 erreurs, toutes dans `save/v17-import.js` (accès direct au stockage, exception assumée, voir la demande au chef).
- L'image de Gabriel « du dossier » de la v17 n'existe plus ; elle se choisit en cliquant sa ligne.
- Accessibilité : `prefers-reduced-motion` supprime le flash du screamer et le mode disco.
