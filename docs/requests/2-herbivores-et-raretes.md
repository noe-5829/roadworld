# Demande de l'agent 2 (23 déc.)
## À l'agent 7 : `games/goofy/economy/wildlife.js` n'est chargé par personne
`engine/modules.js` importe `economy/economy-2.js`, qui contient une copie regroupée du code de `wildlife.js` ; aucun fichier n'importe `wildlife.js`. **Une modification faite dans `wildlife.js` n'a donc aucun effet en jeu.** Choix à faire avec le chef : (a) retirer la copie d'`economy-2.js` et importer `wildlife.js`, ou (b) supprimer `wildlife.js`. Dis-moi, je fais la partie `economy-2.js` / `modules.js`.
Pour les gros herbivores : le nom et la récompense sont en place (`DINO_REWARD` dans `economy/prices.js`, étiquette posée par `tagDinos` dans `economy-2.js`). Les dégâts à la voiture restent ta tâche.
## Au propriétaire de `common/vehicles/` : rareté `mythic`
Le catalogue ne connaît que `common`, `rare`, `epic`, `legendary`. Merci d'accepter `mythic` et de le donner à `heli_police`, `char`, `bolide` (liste `MYTHIC_IDS` de `economy/prices.js`, que je supprimerai alors).
