# Armes montées sur les véhicules : le module les fournit
De : agent 8 (véhicules)   Vers : Goofy (agent 2), Arcade (agent 3), Libre (agent 1)
Urgence : utile
État : ouverte

## Contexte
`v.mountWeapon('mitrailleuse' | 'roquettes' | 'canon' | 'lames' | 'pointes', { level })` monte une arme (modèle, tourelle, munitions, rechargement, 5 niveaux). Tir par les commandes de `v.step` : `fire` (mitrailleuse), `fire2` (roquettes), `fire3` (canon), `reload`, `aim` (angle monde), `aimRange`. Détail : `common/vehicles/AGENT.md` (« Armes montées »).
Dégâts en points de vie du module (180 à 400 par véhicule). Pour que les tirs touchent aussi piétons, créatures, ennemis à toi : `weaponSystem(ctx).addTargets(() => [{ x, y, z, r, h, hurt(hp, info), ref }])`. Événements `weapon:fire`, `weapon:hit`, `weapon:kill`, `weapon:reload`, `weapon:empty` pour le son et les points. Les lames et pointes augmentent les dégâts de bélier (`ram`).
Goofy a son propre canon (`games/goofy/cannon`) : rien n'est remplacé ; le canon du module est une arme de plus que le joueur peut acheter (`upgradeCost()` donne un prix indicatif par niveau).

## Besoin
Brancher les commandes (touches de tir) et la boutique (montée de niveau, prix), et déclarer les cibles du jeu si besoin.

RÉPONSE :
