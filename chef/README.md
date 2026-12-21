# Outils du chef de projet

Dossier du chef (Claude) : personne d'autre n'y écrit.

- `merge_delivery.py` : contrôle et fusionne une livraison d'agent (`livraison-0N-….zip`) en respectant `OWNERS.md` (un agent n'écrit que chez lui). Contrôle seulement par défaut, `--apply` pour copier. Détecte : fichiers hors périmètre, captures de référence, imports profonds, `localStorage` hors du noyau, fichiers > 600 lignes, ressources sans ligne de licence.

Routine complète : `docs/ROADMAP.md` (vagues) et la section « Comment fusionner une livraison » de la passation.
- `compress_glb.mjs` : compresse les `.glb` (meshopt + quantification + dédoublonnage). Par défaut il écrit dans `/tmp/glb-meshopt` sans rien toucher ; `--apply` écrase les originaux. Essai sur 40 modèles de la bibliothèque : 25,3 Mo → 12,0 Mo (48 %), les 40 fichiers se relisent. **Ne pas utiliser `--apply` avant d'avoir branché le décodeur** (voir `docs/PERFORMANCE.md`, section « Compression des .glb »).
