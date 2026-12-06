# Licences : table à compléter, polices de legacy/
De : mission 9 (Relecteur, Agent 5)   Vers : chef (propriétaire de assets/licenses/)
Urgence : utile
État : traitée

## Contexte
Revue du 6 décembre (T6), à la suite de `9-chef-licences.md` (traitée ; la version de City Kit Roads, `three-LICENSE.txt` et « 173 sur 329 » sont corrigés). `node tools/check-licenses.mjs` reste à 1 échec (`assets/ui/LISEZ-MOI.md`, `9-1-licences-lisez-moi.md`).

## Besoin
1. `assets/licenses/SOURCES-ET-LICENCES.md:10-12` : « Utilisée dans » dit Libre seul. Arcade charge aussi routes, maisons et nature (`games/arcade/world/assets.js:5-15`), et `common/world/` les sert à Libre et, bientôt, à Goofy. `:8, :9` (« pas encore utilisé ») sont exacts : `common/vehicles` construit ses véhicules en code (`common/vehicles/manifest.js:1`).
2. `legacy/src/fonts/` contient `anton.woff` et `fira400.woff`, `fira500.woff`, `fira600.woff`, `fira700.woff` : ni ligne dans la table, ni fichier de licence dans `assets/licenses/`. À vérifier (à ma connaissance Anton et Fira Sans sont sous SIL OFL, à confirmer à la source) ; sinon ne pas publier ces fichiers.
3. `vendor/three/GLTFLoader.js:1` n'a pas d'en-tête de licence ; la ligne de la table renvoie déjà à `three-LICENSE.txt` : ajouter l'en-tête MIT en tête de fichier si tu juges que la mention doit voyager avec le fichier.

RÉPONSE : traitée : « Utilisée dans » complété, Anton et Fira Sans (OFL 1.1) ajoutés à la table avec leur fichier de licence. GLTFLoader : la mention MIT voyage via `three-LICENSE.txt` (pas d'en-tête ajouté).
