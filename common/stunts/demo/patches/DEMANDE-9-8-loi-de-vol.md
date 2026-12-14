> **État (11 déc.) : appliquée dans `physics.js` au lot 45.** Reste : retirer `crest: 0.3` du préréglage `goofy` (sans effet), la gravité de Libre (14 décidé, `physics.js` a 24) et le seuil des dégâts d'atterrissage. Le texte ci-dessous est l'historique de la demande.

# Demande 9 → 8 (copie 1 et 2) : une seule loi de décollage et d'adhérence dans `physics.js`

**Pourquoi** (fiche Agent 9, tâches 1 et 2 ; demandes de Noé « sauter plus facilement des collines », « parfois collé au sol, parfois envolé sans raison »). `common/vehicles/physics.js` est à l'Agent 8, donc je ne le modifie pas : le correctif est prêt et testé.

**Diagnostic** (détails et chiffres : `common/stunts/AGENT.md`, § « Loi de vol et d'adhérence »)
- Décollage seulement si `vy > 2` ET si la trajectoire balistique dépasse le sol de 0,08 m **en un pas** : comme `vy` est recalé sur le sol à chaque pas, l'écart ne s'accumule jamais (≈ 10 g nécessaires). **Sur le vrai terrain, 0 décollage à toute vitesse.**
- Rampes douces ou lentes (`pente × vitesse < 2`) : pas de décollage. Petites bosses : sautillements.
- `landed = −vy` en absolu : un atterrissage doux sur une descente compte comme un choc.

**Mise à jour du 11 déc.** : `physics.js` a changé depuis ma première version (`P.crest`, `flyTurn`) : le correctif a été **refait sur le fichier actuel** (`git apply` testé sur `main`, 20 lignes ajoutées, 6 retirées, uniquement `vertical()` + une fonction `groundVy`) ; il **remplace** la branche de décollage d'origine et la loi `P.crest`, qui compare la trajectoire au sol en un seul pas (marge 0,3 m) et **ne fait décoller aucune voiture sur le terrain réel** (0 trajet sur 30 à 90, 144 et 198 km/h dans le banc, préréglage `goofy` compris ; avec ma loi : 1, 9 et 27 sur 30).

**Correctif** : `common/stunts/demo/patches/loi-de-vol-physics.patch`. Carrosserie balistique, roues sur le sol, écart toléré `travel` (défaut 0,12 m, réglable par préréglage : `P.travel`) qui s'accumule ; vitesse verticale du sol sur ±0,4 m ; choc d'atterrissage relatif au sol.
**Vérifié** : rampes = mêmes distances qu'avant dans le vrai moteur (Goofy 47 / 137 / 99 m, combo ×1,75 ; Libre 60 m ; Arcade 144 m), le jeu Libre charge sans erreur. Banc : `node common/stunts/demo/patches/banc/banc.mjs reel` (compare l'ancienne et la nouvelle loi sur 30 trajets du monde réel).

**Décisions qui vous reviennent** (je ne les prends pas)
1. **Gravité** : avec g = 24 une colline ne décolle guère qu'au-dessus de 140 km/h ; avec g = 14 la moitié des trajets décolle déjà à 108 km/h (tableau dans `AGENT.md`). Baisser g allonge aussi toutes les rampes (portée ∝ 1/g).
2. **`travel`** par jeu : 0,12 m par défaut ; plus petit = décolle un peu plus facilement (effet modeste : 20 à 40 %).
3. **Dégâts** : avec la loi corrigée on retombe plus souvent ; à 198 km/h 36 % des atterrissages dépassent 8 m/s (seuil actuel des dégâts, `vehicle.js`). Le seuil ou le coefficient `0,8` sont à régler.
4. Limites connues : une voiture posée avec `place()` à grande vitesse sur une pente démarre avec `vy = 0` et fait un court saut (sans effet en conduite normale) ; le véhicule « hélicoptère » et le vol de Goofy ne sont pas concernés.
