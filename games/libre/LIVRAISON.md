# MESSAGE POUR LE CHEF — livraison 20 (Libre : boutique + phares par pixel)

Rattrapage : ces deux lots étaient livrés (zips 15 et 17) mais absents de `main` (lots 23/24 n'avaient que le train et les biomes). Refaits proprement sur `main` actuel.

**Fait**
- Boutique de Libre (menu Échap › Boutique) : réparer la voiture (prix selon les dégâts), 4 améliorations × 3 niveaux (pneus neige, suspension, moteur, turbo). Plus de réparation gratuite automatique (`veh.repair(8*dt)` supprimé). Voiture détruite : dépanneuse après 4 s, frais min(argent, 150 $), voiture remise en état. Fichiers : `games/libre/game.js`, `games/libre/drive/car.js`.
- Phares/neige (demande `5-1-eclairage-par-pixel`) : sol et lointain en `MeshPhongMaterial` (specular 0), `common/world/index.js`. Libre utilise `createHeadlightBeams` (`common/sky`) ; `games/libre/drive/lights.js` supprimé ; `AGENT.md` mis à jour. Capture de nuit sous la neige : propre, plus d'étoiles.
- Réponse écrite dans `docs/requests/5-1-eclairage-par-pixel.md`.

**Vérifié** : `check-imports` OK, `check-licenses` OK, smoke libre 0 erreur, captures vues (nuit neige + boutique). Coût Phong et tout le reste non mesurés sur un vrai M1.

**Pas fait** : rails du Train Pack ; piétons/trafic de ville dans Goofy (dossiers des agents 2/8) ; maisons/nature par biome dans Goofy ; gravité 14 et sauts (agents 8/9).
**Limite connue** : dans la boutique, le niveau suivant d'une amélioration ne se débloque qu'à la réouverture du menu (limite de l'interface).
**Bloquant** : rien.
