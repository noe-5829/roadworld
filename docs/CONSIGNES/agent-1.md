# Consignes agent 1

**Rôle :** monde commun (`common/world/`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-1.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné : largeur réglable (`?routeW=`), passages piétons, cônes, glissières. Décisions : on garde 5,2 m de demi-largeur ; pas de ponts ni de viaducs pour l'instant.

## Tes tâches, dans l'ordre (la première non faite) — à jour du lot 99, 27 déc.
1. **Libre ≤ 150 000 triangles** avec les champs, villages et monuments : mesure (`common/render/profil-auto.py`), puis allège ce qui coûte le plus sans changer l'aspect.
2. **Apparition du monde** : en roulant puis en volant vite au-dessus des villes, note chaque surgissement (captures) et corrige les plus visibles.
3. **Terrain près des villages** : plus aucune falaise ni trou au bord d'une route. Écris un contrôle sans navigateur qui parcourt les routes et signale les pentes aberrantes.
4. **Carte de Libre** : fournis une fonction rapide « couleur du sol en (x, z) » à l'agent 13 si `biomeAt` + `heightAt` sont trop lents au premier affichage.

Liste finie : prends ta section de `RESERVE-DE-TRAVAIL.md`. Zip : `agent-1_(description)_AAAA-MM-JJ_HHhMM.zip`.
