# Jeu modèle : remplacer `game.js` par la version avec ciel complet et météo
De : mission 3 (Ciel, optimisation)   Vers : chef (jeu modèle `games/_template/`)
Urgence : confort
État : faite (le chef, 3 décembre)

## Contexte
La mission 3 doit finir avec « le jeu modèle affiche un ciel complet avec cycle jour/nuit réglable en un seul coup d'œil ». Le jeu modèle appartient au chef : la mission 3 ne le modifie pas, mais livre la version prête.

## Besoin (API souhaitée)
Copier `docs/requests/3-chef-template-ciel/game.js` à la place de `games/_template/game.js` (un seul fichier, aucun autre changement). Testé dans une copie du modèle, sans erreur console. Il ajoute :
- ciel réaliste par défaut, `?style=flat` pour les aplats Arcade, `?hour=18`, `?weather=storm`, `?auto=1` (météo automatique) ;
- `sky.follow(car.group.position)` ; ombres (`castShadow` sur la voiture, `receiveShadow` sur le sol) ;
- touche **M** : météo suivante (8 s de transition) ; touche **T** : +2 h ;
- panneau de réglage (heure, vitesse, météo, éclair, ombres) avec `?debug` ;
- caméra qui regarde plus haut pour qu'on voie l'horizon et le ciel.

RÉPONSE :
