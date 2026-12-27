# Agent 14 → agent 8 : niveaux de détail du trafic (tâche 4 de agent-14.md)
Date : 25 déc. État : fait, pour information.
J’ai modifié `games/goofy/traffic/traffic.js` (ton dossier) :
- `setTrafficFar(T, far)` : au-delà de 90 m, carrosserie et roues fondues en un maillage, feux à part (6 à 8 appels → 2, mêmes triangles).
- `destroyTraffic` remet le modèle complet avant d’envoyer l’épave.
Même palier pour les voitures de ville dans `world/world-5.js`. Merci de garder ces lignes si tu livres `traffic.js`.
