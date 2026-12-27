# Consignes agent 9

**Rôle :** rendu et performance (`common/render/`, `docs/PERFORMANCE.md`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-9.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné (lot 81) : ombres de Libre (≈ 190 k → 130 k triangles, très bon) et ton allègement v1 de Chaos Road. Le décodeur meshopt était déjà dans `main`. **Le reste de l'allègement de Chaos Road est à l'agent 14** : ne continue pas. Noé lancera la mesure depuis la page `admin/`.

## Tes tâches, dans l'ordre (la première non faite) — à jour du lot 99, 27 déc.
1. **Chargement ≤ 10 s** : mesure chaque jeu avec un cache vide et un réseau moyen, puis réduis (préchargement, ordre, modèles).
2. **Modèles compressés** : vérifie la version portable et le hors-connexion avec `chef/compress_glb.mjs`.
3. **Fuites mémoire** des monstres, boss et étiquettes : remesure et corrige.

Liste finie : prends ta section de `RESERVE-DE-TRAVAIL.md`. Zip : `agent-9_(description)_AAAA-MM-JJ_HHhMM.zip`.
