# precache.json embarque des fichiers inutiles et oublie les licences
De : mission 9 (Relecteur)   Vers : chef
Urgence : confort
État : traitée

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T8 de `docs/REVUE.md`.
Où : `chef/build_root.py:16` · `precache.json:49, 570`

Sont copiés : modèles inutilisés, démos du ciel et des véhicules, galerie, aperçus PNG, v17 (qui contient de l'audio, sans lien depuis le menu). Les licences `.txt` sont exclues de la copie hors connexion.

## Besoin (API souhaitée)
Restreindre la liste à ce que le menu et les jeux chargent ; garder les licences. Traiter avec `9-chef-hors-connexion.md`.

RÉPONSE : traitée : démos, galerie, aperçus, legacy écartés ; licences gardées
