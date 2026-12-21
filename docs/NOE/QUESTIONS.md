# Questions du chef et choses à valider par Noé (14 déc. soir)

Le chef met ce fichier à jour à chaque lot. Noé peut demander « ressors-moi tous les fichiers » : demandes brutes `docs/NOE/DEMANDES-BRUT.md`, à-faire `docs/NOE/DEMANDES-A-FAIRE.md`, et ce fichier.

## Questions ouvertes
1. **« Les vies »** dans ton dernier message sur Chaos Road (« les vies là j'ai un peu du mal à charger ») : tu voulais dire les **villes**, ou les **vies** (barre de vie) ?
2. **Libre, vitesse** : tu veux « Tab pour aller plus vite et la voiture un peu moins vite à la base ». Actuellement la vitesse est ×3 (que tu avais trouvée bien). On baisse la vitesse de base (par exemple ×2) et Tab redonne ×3 ?
3. **Clic droit pour tourner la vue** dans Libre : on le teste en vrai, tu valides l'essai ?
4. **Hors connexion** : les 22 Mo d'animaux de bibliothèque sont dans le précache (le site hors connexion pèse 51 Mo). On les enlève du hors connexion pour alléger, ou on garde ?
5. **Étoiles de police** invisibles à 0 dans Chaos Road : on les laisse comme ça ?
6. **Chaos Road sur le monde commun** : migration plus tard, quand c'est aussi propre que la v17. D'accord ?
7. **Code d'un tiers copiant Smashy Road 2** : tu veux toujours le télécharger ? Il faudra d'abord vérifier sa licence.
8. **Mesure M1** : peux-tu lancer `common/render/demo/mesure-m1.html` sur ton Mac et coller le JSON ici ?
9. **Train de Libre** : navette automatique sans conduire, ou train à conduire ? Rails de ville en ville ou boucle ?

## À valider (tu testes en ligne, tu dis ok ou pas)
- Nom **Chaos Road** à la place de Goofy (fait, lot 46).
- Menu pause sans boutons qui se chevauchent (lot 50) : Chaos Road et Libre.
- Triche argent jusqu'à 10 M, bouton « 3 M » (lot 49) : l'argent reste-t-il après rechargement ?
- Villages de Libre avec les modèles de la bibliothèque (lot 46) : plus beaux ? pas trop lourd sur M1 ?
- Décollage dans les descentes raides en Chaos Road (loi de vol de l'agent 9, lot 45).
- Bandeau d'aide de Libre sur plusieurs lignes (lot 48).
- Étiquette de largage d'Arcade entière à l'écran (lot 52).
- « Arcade » reste le nom (pas le nom de l'autre jeu).

## Résolues
- Sauvegarde par jeu sans compte : oui. Licence : MIT. Polices : Silkscreen et Pixelify Sans.
- Direction : Libre et Chaos Road partagent le monde (`common/world/`), Arcade à part (voir `docs/DIRECTION.md`).
- Police de Chaos Road : étoiles ET police à tuer. Monstres : araignée géante + un par biome. Chargement ≤ 10 s.
- Étoiles : vraies étoiles à 5 branches (Chaos Road 0–5, Arcade 0–6, Libre aucune).
- Le chef avance seul, sans s'arrêter ; les questions vont dans le chat **et** dans ce fichier.

## À valider, ajouts du lot 53
- Sol de Chaos Road : herbe, neige, sable, roche, terre avec du détail (fondu entre 30 et 130 m). Plus beau ? Dis-moi ce qui ne va pas.
- Libre : fermes, granges, silos, moulin et maisons de bord de route en assets de bibliothèque ; pins enneigés et arbres morts réels. Libre monte à 206 k triangles au smoke : ça saccade sur ton M1 ?

## Question ajoutée le 15 déc.
- **Arcade, le camion qui n'explose pas** : tu parles du camion citerne, ou d'un autre camion haut (benne, camion militaire, bus) ? Le chef a renforcé l'explosion de la citerne (lot 56) sans pouvoir la tester en jeu : dis-moi si elle explose bien maintenant.

## Demande de l'agent 9 à Noé (10 minutes, seulement toi peux le faire)
Le rendu n'est mesurable que sur ton Mac (le test du chef n'a pas de carte graphique). Mode d'emploi dans `docs/PERFORMANCE.md` : ouvre `common/render/demo/mesure-m1.html` dans Zen/Helium, ne touche à rien environ 3 minutes, colle le résultat dans la conversation ; idem avec `zfight.html`. Sans ces chiffres, l'agent 9 ne règle pas le palier de qualité de Libre. Dis simplement « non » si tu ne veux pas le faire.

## Question ajoutée le 16 déc. (agent 6)
- L'ancienne page autonome de Chaos Road (clé `route-infinie-v17`, dossier `legacy/`) n'est pas effacée par « Effacer la partie ». On la laisse (données d'une autre page) ou on l'efface aussi ?

## Réponses de Noé (21 déc., dictée)
- « Les vies » : en fait « les villes » (elles chargent mal) → à régler par le monde commun (agent 1 / agent 5).
- **Libre, vitesse** : Tab = boost. Vitesse de base plus basse et dosable comme une vraie pédale : appui court = lent, appui long = accélère progressivement ; avec Tab, ça accélère fort.
- Clic droit pour retourner la vue : on laisse tomber.
- Poids hors-ligne : on s'en fiche ; ce qui est totalement inutile n'est pas mis.
- Étoiles de police visibles à zéro : on laisse comme ça.
- Chaos Road sur le monde commun : oui, mais à réfléchir (pas maintenant).
- Mesure M1 : impossible pour lui ; il veut **une seule commande** à lancer sur son Mac. Et le jeu doit tourner sur n'importe quel PC acceptable (Windows 11 de bureautique).
- Train de Libre : navette automatique sans conducteur, boucle ou rail de ville, on ne monte pas dedans, avec le joli train existant.
- Validés : cheats jusqu'à 10 M, villages de Libre, bandeau d'aide Libre sur plusieurs lignes, Arcade garde son nom, sauvegarde sans compte, étiquettes de langage.
- **Route Infinie v17 : à supprimer entièrement** (fait : dossier `legacy/` supprimé au lot 74).
- Dossier `docs/deliveries` : inutile, à supprimer si rien n'en dépend.
- Camion citerne d'Arcade : vérifier qu'il explose (corrigé au lot 56, à tester par lui).
