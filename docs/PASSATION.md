# Passation et relance des agents (17 déc., consigne de Noé)

Chaque agent a un fichier `docs/TRAVAIL/agent-N.md` avec sa mission. Ce fichier donne (1) le prompt de relance, (2) la première tâche **concrète** de chacun, (3) la procédure quand un agent « patine » : il zippe son espace et passe la main à un nouvel agent dans une nouvelle discussion.

## 1. Prompt de relance (à coller à un agent qui travaille normalement)
```
Reclone main. Lis AGENTS.md, puis ton fichier docs/TRAVAIL/agent-N.md (la dernière section en bas est ta mission actuelle), puis docs/PASSATION.md (ta première tâche).
Commence tout de suite par la première tâche. Quand une commande finit, lis le résultat et enchaîne ; ne rends pas la main après une commande. Livre un zip complet + LIVRAISON.md (« MESSAGE POUR LE CHEF » en tête) quand ta première tâche marche, puis continue avec la suivante.
Utilise les assets de la bibliothèque avant de coder à la main. Vérifie avec le smoke et de vraies captures. Si tu es bloqué, écris la raison exacte en tête de LIVRAISON.md.
```

## 2. Première tâche concrète de chaque agent
| Agent | Rôle | Première tâche (puis la suite de son fichier) |
|---|---|---|
| 1 | Monde, assets, routes | Largeur des routes et marquages (Libre et Chaos Road), PNJ de village avec `common/creatures`, puis panneaux de signalisation et LOD des véhicules |
| 2 | Chaos Road (cœur) | Menu triche « tout débloquer » (données dans `docs/requests/12-boutique-garage-donnees.md`), puis raretés des voitures et flèches = sauts |
| 3 | Arcade | Camions qui roulent et servent de rampes, puis police avec escalade (SWAT, BRI, armée, extraterrestres), puis refaire la police 5 étoiles de Chaos Road sur la v17 (`docs/requests/police-goofy-agent3-v7-monde-commun.js.txt`) |
| 4 | Testeur | Rejouer toutes les pages sur `main` (smoke + hors connexion), vérifier les points « À valider » de `docs/NOE/QUESTIONS.md`, écrire les bugs dans `docs/requests/t-*` |
| 5 | Libre + ciel | Menu triche de Libre (météo, se balader), caméra libre et clic droit, réparation payante de la voiture |
| 6 | UI, menus | Raretés (couleurs, tri commun → légendaire), menus du garage plus clairs, page de triche « tout débloquer » |
| 7 | Créatures | PNJ communs Libre/Chaos Road, puis étape B2 (dinosaures, animaux de ferme animés) |
| 8 | Véhicules, physique | Gravité de Libre à 14, boost de l'hélicoptère, vol plus rapide que la route, retirer `crest`, puis armes et LOD des véhicules |
| 9 | Rendu, perf | Allègement de Chaos Road (≤ 150 k triangles, ≤ 100 appels), puis Libre, puis outil de compression des `.glb` |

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
Tu reprends le rôle de l'agent N de Road World. Dézippe passation-agent-N.zip, lis PASSATION.md, puis reclone main, lis AGENTS.md et docs/TRAVAIL/agent-N.md. Travaille depuis la dernière version de main (ne remplace pas de fichiers par des copies anciennes). Enchaîne les tâches sans t'arrêter après une commande. Livre un zip complet + LIVRAISON.md.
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

## 0. Prompt de boucle (21 déc.)
« Clone ou mets à jour le dépôt `noe-5829/roadworld` (main). Lis `docs/CONSIGNES/LIRE-EN-PREMIER.md` puis `docs/CONSIGNES/agent-N.md` (N = ton numéro) au début de chaque session ET à chaque fois que tu termines une tâche. Fais la première tâche non terminée, livre un zip léger (voir partie 4), puis recommence sans t'arrêter. »
