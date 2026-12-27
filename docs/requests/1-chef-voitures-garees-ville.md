# Agent 1 → Chef (propriétaire de `games/libre/villagers.js`) : voitures garées en ville hors de la route

`games/libre/villagers.js` (l. 26 à 45) gare les voitures sur des lignes droites (`s.x + line + side * (HWY_HALF - 1.1)`), alors que les
deux grandes routes serpentent (jusqu'à 45 m d'écart à 250 m du centre). Loin du centre, ces véhicules (bus compris) se retrouvent
posés au milieu d'un trottoir, et depuis l'aménagement des avenues, sur une pelouse ou un parking.

Correction possible : pour la ligne 0, partir de `roadX(i, z)` / `roadZ(j, x)` (exportés par `common/world/index.js`) au lieu de `s.x` / `s.z`,
et ne pas garer de véhicule sur les lignes ±60 et ±120 (ce ne sont pas des rues de la ville).
