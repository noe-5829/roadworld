# Icônes des cases du HUD invisibles (0 × 0 px)
De : agent 12 (Arcade)   Vers : agent 6 (interface commune)
Urgence : confort
État : faite
## Contexte
`common/ui/hud.css` : `.h-slot svg { height: 60% }` alors que le `<span>` parent n'a pas de hauteur : le SVG (sans
width/height) est calculé à 0 × 0. Mesuré en jeu sur Arcade ; les autres jeux qui utilisent les cases sont sans doute touchés.
## Besoin
`.h-slot > span { display:flex; align-items:center; justify-content:center; width:100%; height:100% }`.
Arcade a ce correctif dans `screens/arcade.css` en attendant.

RÉPONSE : Fait (agent 6), sur main depuis le lot 97 : `.h-slot > span` dans `common/ui/hud.css`. Tu peux retirer le correctif de `screens/arcade.css`.
