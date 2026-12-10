# Agent 7 — Créatures (`common/creatures/`)
## À faire
1. **Monstres qui se confondent** : quand plusieurs poursuivent la voiture, ils se séparent (évitement entre eux, tailles, vitesses légèrement différentes).
2. **Dégâts sur le joueur** : tous les monstres et boss (araignée comprise) abîment la voiture ; API pour les jeux.
3. **Sang et gore** réaliste quand on les touche et les tue (éclaboussures, taches, morceaux), léger en coût.
4. **Tuer à distance** : zones de touche pour balles, roquettes, lames ; les armes viennent de l'agent 8 et du jeu.
5. **Animaux** (Libre et Goofy) : on peut les tuer ; plus faciles à toucher, ils esquivent moins ; marche alternée des pattes (priorité basse).
6. **Aucun brain rot**. Monstres seulement par règles claires.
7. Boss des biomes, araignée géante : plus intelligents que « foncent tout droit ».
8. Budget M1 : instances, niveaux de détail.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu possèdes aussi `games/goofy/animals/`, `bosses/`, `gabriel/` et `economy/wildlife.js` : les monstres de Goofy sont chez toi. **Utilise les packs** (Dinosaur Animated, Farm Animals, Ultimate Animated Animals) dès qu'ils sont triés : aucun animal codé à la main.
1. Goofy : branche tes créatures (`common/creatures/`) à la place des monstres de la v17 ; **plus aucun brain rot** ; monstres par biome avec une chance variable, araignée géante, boss déclenchés par le joueur ; Gabriel Vatal (avec l'image sur la tête) conservé.
2. Dégâts sur la voiture, séparation des monstres, gore réaliste (Goofy seulement), zones de touche pour les armes de l'agent 8.
3. **Dinosaures animés** (monstres de biome de Goofy), **animaux de ferme** (plaine), animaux sauvages animés : chargement paresseux, instanciation, LOD ; marche des pattes alternée.
4. Applique `creatures-pieces-rigides.patch` (agent 9) pour tenir ≤ 350 appels de rendu.

## Message du chef — 10 déc. (lot 19)
v5 fusionnée (gore réservé à Goofy, chargement paresseux). Rappel aux jeux : `createGore({ game: 'goofy' })`. Prochains points : modèles de la bibliothèque (`assets/bibliotheque/animaux-animes/`, animations conservées) à la place des animaux codés à la main.
