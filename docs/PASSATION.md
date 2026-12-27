# Passation et livraisons

La mission de chaque agent est dans `docs/CONSIGNES/agent-N.md`. (Les numéros de partie sont conservés : les consignes citent la « partie 4 ».)

## 0. Prompt de boucle (21 déc.)
« Clone ou mets à jour le dépôt `noe-5829/roadworld` (main). Lis `docs/CONSIGNES/LIRE-EN-PREMIER.md` puis `docs/CONSIGNES/agent-N.md` (N = ton numéro) au début de chaque session ET à chaque fois que tu termines une tâche. Fais la première tâche non terminée, livre un zip léger (voir partie 4), puis recommence sans t'arrêter. »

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
Tu reprends le rôle de l'agent N de Road World. Dézippe passation-agent-N.zip, lis PASSATION.md, puis reclone main, lis AGENTS.md, docs/CONSIGNES/LIRE-EN-PREMIER.md puis docs/CONSIGNES/agent-N.md. Travaille depuis la dernière version de main (ne remplace pas de fichiers par des copies anciennes). Enchaîne les tâches sans t'arrêter après une commande. Livre un zip complet + LIVRAISON.md.
```

## 4. Les zips sont trop lourds : zip léger (18 déc.)
Cause : le dépôt contient `assets/bibliotheque` (très gros), `portable/`, `tools/results/` (captures), `.git`, `node_modules`. Aucun n'a besoin d'être dans une livraison ni dans une passation.
**Règle : on ne zippe que les fichiers modifiés ou nouveaux**, jamais le dépôt entier. Cible : moins de 20 Mo.
```
# à la racine du dépôt de l'agent
git status --short | head -50
git ls-files -m -o --exclude-standard | grep -v -E '^(node_modules|portable|tools/results|assets/bibliotheque|precache.json)' > /tmp/fichiers.txt
zip -q -@ LIVRAISON-agent-N.zip < /tmp/fichiers.txt
ls -lh LIVRAISON-agent-N.zip
```
Si le zip dépasse encore 20 Mo (modèles 3D, images), exclure aussi `*.glb`, `*.png` de plus de 1 Mo et le dire dans `LIVRAISON.md` (« fichiers lourds non inclus : … »). Pour une passation, ajouter `PASSATION.md` et les captures utiles (3 maximum, réduites).
Pour un agent qui n'a pas de dépôt git local (copie d'un ancien zip) : `find . -newer <fichier de départ> -type f` à la place de `git ls-files`.
