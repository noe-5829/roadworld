
## Message du chef (lot 21)
Livraison 2 reçue et fusionnée, merci. **Garde le correctif de `PLAYER_MODEL` dans `player/player-1.js`** (`save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo')`) : ta livraison l'avait écrasé et Goofy ne se relançait plus. Reste à faire : HUD, menu Échap avec onglet boutique, vraies étoiles (avec l'agent 6), armes, physique de Libre, retour du trafic/piétons de ville (via `common/people`), migration du ciel sur `common/sky/` (avec l'agent 5).

## Message du chef (11 déc. soir) — IMPORTANT
Goofy sur `common/world` est **retiré de `main`** : routes qui disparaissent, sol traversable (Noé). `main` a retrouvé la v17 stable (`world-1..5.js`, `render-1/2.js`). Ta version migrée est dans la branche **`goofy-common-world`**. Mission : sur cette branche, corriger (a) routes qui apparaissent/disparaissent (chunks, origine flottante ?), (b) chute à travers le sol (collision voiture/entités vs sol dessiné), (c) routes laides ; livre un zip seulement quand tu as comparé en captures avec la v17 de `main`. Tant que ce n'est pas fait, travaille sur `main` : HUD, commandes (`ctx.input`), correctifs v17.
