# Outils du chef de projet

Dossier du chef (Claude) : personne d'autre n'y écrit.

- `merge_delivery.py` : contrôle et fusionne une livraison d'agent (`livraison-0N-….zip`) en respectant `OWNERS.md` (un agent n'écrit que chez lui). Contrôle seulement par défaut, `--apply` pour copier. Détecte : fichiers hors périmètre, captures de référence, imports profonds, `localStorage` hors du noyau, fichiers > 600 lignes, ressources sans ligne de licence.

Routine complète : `docs/STATUS.md` (vagues) et la section « Comment fusionner une livraison » de la passation.
- `compress_glb.mjs` : compression **sans perte** des `.glb` (meshopt, géométrie et animation seulement). N'écrit que dans `/tmp/glb-meshopt` sauf avec `--apply`. Voir `docs/PERFORMANCE.md` avant de l'utiliser.
