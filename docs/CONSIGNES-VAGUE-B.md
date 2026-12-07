# Consignes — vague B (7 déc.)
Chaque agent : lis `AGENTS.md`, puis `AGENT.md` de ton dossier. Reste dans ton dossier (`OWNERS.md`). Livre un zip + `LIVRAISON.md`. Demandes aux autres : fichier dans `docs/requests/`.

## Agent 1 — Monde commun + Libre
Train = décor seulement (ni conduire ni monter, pas de gares). `world.surface()` renvoie `'road'` sur route. Libre : branche `common/creatures` (animaux seulement, pas de monstres), `common/stunts` (cascades → argent), et la boutique d'améliorations (pneus neige, suspension, moteur, boost) payée par distance + longueur de saut.

## Agent 2 — Goofy
Adopte `common/world/`, `common/creatures/` (animaux + un monstre par biome, araignée géante, chance aléatoire au passage d'un biome, difficulté = plus de monstres) et `common/stunts/`. Léviathan à acheter 1 000 000 $. Pas de reprise de sauvegarde v17.

## Agent 3 — Arcade
Continue la copie fidèle (sans assets/noms de l'original). Peut utiliser `common/stunts/` pour les rampes. Garde l'accent jaune.

## Agent 4 — Testeur
Rejoue `tools/smoke.py` sur tout le site (hors connexion aussi), teste chaque jeu avec captures, signale en `docs/requests/8-*`.

## Agent 5 — Relecteur
Mets à jour `docs/REVUE.md` après ce lot : points bloquants, imports, licences, textes périmés.

## Agent 6 — Noyau et interface
Garde tokens/titre cohérents (Libre vert, Goofy violet, Arcade jaune). Aide Goofy/Libre à brancher l'écran titre commun.

## Agent 7 — Créatures
Fourni. Ajuste selon retours d'intégration (Libre : animaux seuls ; Goofy : tout).

## Agent 8 — Véhicules
Pas de freinage en l'air, rotation en l'air pour les cascades, rotor. Voir `12→4`.

## Agent 9 — Cascades
Documente les événements de `stunts` dans `docs/CONTRACT.md` §10 et ajoute `stunts.css` au précache si besoin.
