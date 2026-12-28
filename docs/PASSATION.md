# Passation et livraisons

La mission de chaque agent est dans `docs/CONSIGNES/agent-N.md`. (Les numéros de partie sont conservés : les consignes citent la « partie 4 ».)

## 0. Prompt de boucle
« Clone ou mets à jour le dépôt `noe-5829/roadworld` (main). Lis `docs/CONSIGNES/LIRE-EN-PREMIER.md` puis `docs/CONSIGNES/agent-N.md` (N = ton numéro) au début de chaque session ET après chaque tâche. Fais la première tâche non terminée, livre le zip, puis enchaîne. »

## 3. Un agent « patine dans la soupe » : passation
**Dans la discussion de l'agent bloqué**, coller :
```
Tu patines. Arrête-toi et prépare la passation, tout de suite :
1. Zippe tout ton espace de travail en un seul fichier `passation-agent-N.zip` : ton dépôt (sans node_modules), tes fichiers non commités, tes captures, tes notes. Fais-le même si c'est sale.
2. Écris `PASSATION.md` à la racine du zip : (a) ta mission, (b) ce qui est fait et marche, (c) ce qui est cassé ou à moitié fait (fichiers + lignes), (d) la prochaine action exacte, (e) les pièges déjà rencontrés, (f) les commandes utiles.
3. Rends le zip. Ne fais rien d'autre.
```
**Ensuite**, Noé ouvre une **nouvelle discussion**, joint `passation-agent-N.zip` et colle :
```
Tu reprends le rôle de l'agent N de Road World. Dézippe passation-agent-N.zip, lis PASSATION.md, puis reclone main, lis AGENTS.md, docs/CONSIGNES/LIRE-EN-PREMIER.md puis docs/CONSIGNES/agent-N.md. Travaille depuis la dernière version de main (ne remplace pas de fichiers par des copies anciennes). Enchaîne les tâches sans t'arrêter après une commande. Livre le zip (voir LIRE-EN-PREMIER.md, « Le zip »).
```

## 4. Le zip
La seule règle est « Le zip » dans `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Le zip de passation (partie 3) est le seul qui contienne tout l'espace de travail.
