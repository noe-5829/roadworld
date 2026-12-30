
## Message du chef (12 déc.)
Armes montées (agent « véhicules ») fusionnées : `common/vehicles/weapons.js`, `docs/requests/8-jeux-armes-montees.md`. Ton rôle (dossiers `cannon/ traffic/` de Goofy) : brancher les armes montées dans le Goofy de `main` (touches de tir, boutique), après la gravité 14 de Libre.

## ASSETS — consigne de Noé du 14 déc.
Lis `docs/ASSETS-ADOPTION.md`. Le trafic (Libre, Goofy) utilise `assets/bibliotheque/transports/` : bus, bus scolaire, taxi, ambulance, tram, vélos, feux, panneaux, cônes. Les voitures restent celles de `vehicles-quaternius`.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 8 »). Utilise les assets de la bibliothèque.

## Demande du chef, 15 déc. (venue de l'agent 1)
Lis `docs/requests/8-9-libre-poids-vehicules.md` : les véhicules de Libre sont lourds (joueur 18 k triangles, camionnette 9,8 k). Prépare des versions légères (LOD) pour Libre et Chaos Road, en plus de ta mission (gravité de Libre 14, boost de l'hélicoptère, vol plus rapide, armes). Reclone `main` avant de livrer.

## Passation (29 déc., projet en pause — `main` au lot pause)

### Fait (tout est sur `main`, rien en attente)
- **Voitures** (`common/vehicles/`) : préréglage `explore`, vue intérieure des `.glb` avec compteurs et sièges, flammes, ombre simplifiée, vitres fêlées unies, pneus crevés et portières qui pendent, panne (`breakdown: true`, active dans Libre), affichage léger : tout véhicule sous 6 000 triangles, même cabossé.
- **Modèles** : bus, car scolaire et ambulance de `assets/bibliotheque/transports/` ; armes `arsenal.js` (dans Libre : R et T).
- **Chaos Road** : nouveaux modèles dans le trafic (`traffic/`), petits chocs qui cabossent (`BUMP_MAX`, 12 m/s), trafic qui freine sur route en biais, pointes et canon lourd (`cannon/extra.js`).
- Fusil « Zsky » remplacé par un Quaternius CC0.

### Pas fini
Aucun travail commencé ni cassé. Jamais faits :
- Vélos, cônes, feux, panneaux et train de `transports/` (le taxi a été écarté : tout jaune, sièges compris).
- Police, pick-up, camionnettes et camions du trafic de Chaos Road : toujours en boîtes (pas de modèle `.glb` branché).
- Aucun essai au clavier en jouant pour de vrai, ni de fluidité sur une vraie carte graphique.

### Prochaine étape à la reprise
Demander à Noé de jouer, puis régler sur ses retours : traction des pneus crevés (`setFlat`, `damage.js`), seuil des petits chocs, prix des nouvelles armes (`EXTRA_PRICE`), allure des bosses (`BUDGET`, `geo.js`).

### À savoir avant de toucher
- Carrosserie intacte = maillage `lite-*` ; maillage fin dès le premier dégât (`syncLite`, `vehicle.js`). Modifier directement `paint` ou `fixed` d'un véhicule intact ne se voit pas.
- La police de Chaos Road réutilise `makeTrafficCar` : elle garde les boîtes parce que ses teintes ne sont pas dans les palettes civiles (`libTraffic`, `traffic.js`).
- Une voiture garée de Libre doit rester `collide: false` (pour la physique elle est au point 0, 0).
- Un commentaire `//` ajouté au milieu d'une ligne a cassé le code deux fois : vérifier avec `node --input-type=module --check < fichier`.
