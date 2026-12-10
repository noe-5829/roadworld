
## Message du chef (lot 21)
Livraison 2 reçue et fusionnée, merci. **Garde le correctif de `PLAYER_MODEL` dans `player/player-1.js`** (`save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo')`) : ta livraison l'avait écrasé et Goofy ne se relançait plus. Reste à faire : HUD, menu Échap avec onglet boutique, vraies étoiles (avec l'agent 6), armes, physique de Libre, retour du trafic/piétons de ville (via `common/people`), migration du ciel sur `common/sky/` (avec l'agent 5).
