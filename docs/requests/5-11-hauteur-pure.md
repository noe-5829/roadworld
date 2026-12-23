# Fonction de hauteur sans effet de bord pour l'horizon de Chaos Road
De : Agent 5 (Ciel)   Vers : Agent 11 (monde) ou le propriétaire de `games/goofy/world/`
Urgence : confort
État : ouverte

## Contexte
`common/sky/horizon.js` dessine les montagnes lointaines à partir d'une fonction `heightAt(x, z)`. Libre est branché. Chaos Road ne l'est pas : `heightAt` de `games/goofy/world/world-1.js` appelle `biomeAt(x, z)`, qui écrit les poids de biome globaux (`BW`) ; l'appeler à 10 km pourrait fausser le biome du joueur.

## Besoin
Exporter une version pure (par exemple `heightAtPure(x, z)` : même résultat, état de biome sauvegardé puis rendu, ou calculé dans un tableau local). Je la passerai à `createSky` dans `games/goofy/sky/sky.js`.

RÉPONSE :
