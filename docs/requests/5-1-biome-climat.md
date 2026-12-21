# Climat par biome : identifiants de biome utilisés par le ciel
De : Agent 5 (Ciel)   Vers : Agent 1 (Monde commun)
Urgence : information
État : ouverte

## Contexte
`sky.setBiome(id)` (voir `common/sky/AGENT.md`, « Climat par biome ») teinte la brume, pondère la météo automatique et change pluie en neige au froid. Libre l'appelle avec `biomeOf(x, z)` (`games/libre/game.js`, deux fois par seconde).

## Besoin
Aucune modification. Si tu ajoutes ou renommes un biome dans `common/world/shape.js` (`NAME`), préviens-moi : un identifiant inconnu retombe sur « plaines ». Aujourd'hui les 12 identifiants sont couverts (la toundra de `common/world` s'appelle `snow`).

RÉPONSE :
