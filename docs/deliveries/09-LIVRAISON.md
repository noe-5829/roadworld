# Livraison — Agent 5 (relecteur) : revue de cohérence du 6 décembre 2026

Version examinée : `main`, commit `2f12862` (fusion de la PR #19). Je n'ai écrit que dans `docs/`. Pour appliquer : copier `docs/` de ce zip sur celui du dépôt.

## Fait
- **Revue complète** : `docs/REVUE.md` (réécrit). Chaque point a son fichier et sa ligne, et sa demande. Résultat : 41 points ouverts (2 bloquants), 6 clos depuis le 5 décembre.
- **Règles vérifiées** : aucun son, aucun CDN, aucune triche hors Goofy, une sauvegarde par jeu, licence MIT : conformes (sauf les écarts de sauvegarde de Goofy et d'Arcade). **Z Q S D + flèches : non respecté dans Goofy.** Licences : pas à jour (table, polices de `legacy/`).
- **`common/world/`** : l'API existe et correspond à la proposition ; elle n'était documentée que dans une demande sans réponse. Ajoutée au contrat (`CONTRACT.md` § 10 ter). Quatre écarts restent chez l'Agent 1 (N2, N3, C12).
- **Cohérence `CONTRACT.md` / `ARCHITECTURE.md` / `DIRECTION.md`** : 9 points examinés (tableau dans `REVUE.md`). Corrigés directement : `CONTRACT.md` (§ 8 `surface`, § 10 ter, deux notes), `ARCHITECTURE.md` (monde commun, chargement en 10 s, créatures et cascades prévues), `ROADMAP.md` (noms d'agents, jalon J5), `DESIGN.md` (Goofy passe de l'orange au violet).
- **Demandes** : 7 nouvelles, 34 anciennes mises à jour (numéros de ligne à jour, état corrigé, `9-6-reprise-v17` redéfinie, `9-5-manifest` close).

## Pas fait / limites
- **Aucun navigateur lancé.** Hors connexion vérifié par le contenu de `precache.json` (reconstruit : identique), pas réseau coupé. Console sans erreur, M5, M7, M8 : non revus à l'écran. Goofy n'a pas changé depuis le 5 décembre, donc ses constats d'alors valent.
- Fluidité sur MacBook M1 non évaluée. Qualités `standard` et `light` du monde non vues.
- Pas modifié : `DIRECTION.md`, `STATUS.md`, `QUESTIONS.md`, `BACKLOG.md`, `COLLAB.md`, `CONTRACT-CHANGELOG.md`, `PERFORMANCE.md`, `AGENTS-NOMS.md`, `OWNERS.md` : ils sont à d'autres (demandes écrites).

## Demandes envoyées (nouvelles)
`9-5-monde-manifest`, `9-5-monde-doc` (Agent 1) · `9-3-budget-chargement` (mission 3) · `9-chef-contrat-monde`, `9-chef-docs-perimes-6dec`, `9-chef-licences-6dec`, `9-chef-owners-noms` (chef).

## Nom des fichiers de demande
Les demandes s'appellent `9-*` (ancien numéro de la mission du relecteur), comme l'écrit `docs/AGENTS-NOMS.md:3` : les fichiers gardent les anciens numéros. `5-*` désigne la mission 5, c'est-à-dire l'Agent 1 (monde commun + Libre) : ce préfixe aurait fait croire à des demandes venant de Libre. Si tu préfères `5-*`, c'est un simple renommage.
