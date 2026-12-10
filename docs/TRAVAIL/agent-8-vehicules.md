# Agent 8 — Véhicules (`common/vehicles/`)
**Livre petit et souvent** : dès qu'une chose marche, zip avec `MESSAGE POUR LE CHEF` en haut. Economise tes forces : une étape = un zip, pas un gros paquet.

## À faire (dans cet ordre)
0. **Loi de vol + gravité (décision du 9 déc.)** : applique `common/stunts/demo/patches/loi-de-vol-physics.patch` (`git apply`) et mets `realistic.gravity = 16` (arcade 30 et goofy 32 inchangés). Dis à l'agent 9 la valeur finale pour `ramps.js`. Cela règle « collé au sol en pente », « sauts plus faciles » et « on traverse le sol » (vérifier).
1. **Voitures du trafic moches** : choisis les plus jolis modèles déjà dans `assets/models/vehicles*/` ; retire les laids ; liste ce qui manque et dis au chef quels packs demander (CC0).
2. **Trois looks de la voiture de Goofy** : verte moche → rouge → jaune ; puis **Bolide X** (voiture finale).
3. **Armes montées sur la voiture** : mitrailleuse, lance-roquettes, lames et pointes, canon : modèles, points de fixation, tir, rechargement, amélioration par niveaux.
4. **Collisions** : choc voiture/voiture = dégâts pour les deux ; destruction = explosion ; casse de la voiture du joueur (réparation par le joueur).
5. Pas de freinage en l'air, rotation en l'air, rotor.
6. Tout le reste de `docs/requests/4-*` et `9-4-manifeste-modeles.md`.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
Tu possèdes aussi `games/goofy/cannon/`, `traffic/`, `people/`, `foot/`. **Utilise le Realistic Car Pack et le Public Transport Pack** dès qu'ils sont triés : aucun véhicule codé à la main.
1. Le point 0 ci-dessus (loi de vol + gravité 16) d'abord.
2. **Armes de Goofy** : tu les fais vivre dans `games/goofy/cannon/` : mitrailleuse, lance-roquettes, lames/pointes, canon amélioré, plusieurs montables, équipables/déséquipables (l'interface vient de l'agent 6), tir à distance avec visée ; le personnage à pied (`foot/`) a un seul fusil dont les dégâts s'améliorent (`assets/models/weapons/fusil-assaut.glb`).
3. **Trafic de Goofy** (`traffic/`) : remplace les voitures moches par les modèles du Realistic Car Pack et du Public Transport Pack ; plus de variété (pas la même voiture que le joueur).
4. Moto et backflips : avec l'agent 9 (cascades).

## Message du chef — 10 déc. (lot 19)
**Gravité : décision modifiée par la mesure de l'agent 9.** À 16, seulement 33 % des trajets décollent à 108 km/h (banc réel) ; Noé veut des sauts plus faciles : **passe à `realistic.gravity = 14`** (≈ 47 %, rampes plus longues) en appliquant `loi-de-vol-physics.patch` (toujours non appliqué sur `main`, il s'applique sans conflit). Dis-le à l'agent 9 pour `ramps.js`. Ensuite : les armes montées (ton « zip suivant »), puis `createFarProxy` dans le trafic. Ta livraison 08-B (collisions voiture-voiture, explosions en chaîne, réparation par pièces) est fusionnée.

**Aussi (chef, 10 déc.)** : (a) préréglage `physics: 'explore'` demandé par l'agent 1 (`docs/requests/5-chef-vitesse-voiture.md`) ; (b) bus, bus scolaire, ambulance, taxi : `assets/bibliotheque/transports/` (réponse dans `8-chef-packs-vehicules-quaternius.md`).
