# assets/licenses : table et notices inexactes
De : mission 9 (Relecteur)   Vers : chef
Urgence : confort
État : traitée

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T6 de `docs/REVUE.md`.
Où : `assets/licenses/SOURCES-ET-LICENCES.md:8, 9, 10, 11, 12, 16` · `assets/models/README.md:9` · `vendor/three/GLTFLoader.js`

« Utilisée dans » : seul Libre charge des modèles (routes, maisons, nature) ; Arcade, Goofy et le trafic/police n'en chargent aucun. La ligne GLTFLoader a une colonne en trop. Version de City Kit Roads (2.2) absente. Pas de fichier de licence MIT de Three.js dans `assets/licenses/`, et `GLTFLoader.js` n'a pas d'en-tête. README : « 165 sur 329 » pour 173 GLB. Les licences CC0 et OFL sont présentes.

## Besoin (API souhaitée)
Corriger la table (colonne « Utilisée dans » = usage réel), ajouter `three-LICENSE.txt` (MIT), corriger le compte du README.

RÉPONSE : traitée : table corrigée, three-LICENSE.txt ajouté, README corrigé
