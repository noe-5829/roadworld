# Consignes agent 7

**Rôle :** créatures (`common/creatures/`, `games/goofy/animals/`, `bosses/`, `gabriel/`, `economy/wildlife.js`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-7.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné (lot 81) : ta consolidation (pattes alternées, niveaux de détail, contournement, troupeaux). Libre : les animaux ne se tuent pas, Noé aime ça, n'y touche pas.

## Tes tâches, dans l'ordre (la première non faite)
1. **Gros herbivores** : la voiture les tue **et** prend des dégâts (décision de Noé).
2. **Démo des créatures** : elle plante sur `lib_trex` ; dans `buildGallery`, filtre les monstres `.glb` (`.filter((c) => !c.glb)`).
3. **Araignée géante et un monstre par biome** : vérifie qu'ils apparaissent vraiment et qu'on peut les tuer.
4. Contournement des grandes étendues d'eau (plus de 50 m).

Liste finie : écris-le dans ton message et propose trois grosses tâches. Zip : `agent-7_(description)_AAAA-MM-JJ_HHhMM.zip`.
