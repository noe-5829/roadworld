# Livraison — Agent 1 : neige « à bandes » (étape 7, partie sol)

## MESSAGE POUR LE CHEF
- Fait : le sol de neige/toundra montrait des bandes ondulées (« couches visibles ») : c'était le grain de la texture de détail (`assets/textures/world-detail.png`, shader dans `common/world/index.js`) qui se lisait en moiré sur les surfaces claires. Le grain est maintenant presque coupé sur les surfaces claires et peu colorées (neige, toundra) ; herbe, sable, bitume et béton gardent le leur. Vérifié en vue de jeu (toundra, route 0,860) : avant/après.
- Écarté après essai : ce ne sont ni les ombres, ni les cellules lointaines.
- Pas fait : les reflets des phares (agent 5, `common/sky/`) : je n'ai rien vu d'anormal au sol, à revoir de nuit avec lui.
- Pas mesuré sur un vrai M1 (une multiplication de plus dans le shader du sol).
