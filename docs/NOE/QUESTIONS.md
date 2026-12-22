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

## Questions consolidées du 22 déc. (chef + agents) — `admin/questions.json` en est la version interactive

01. **[Monde] Largeur des routes** : Agent 1 : aujourd'hui demi-largeur 5,2 m. Une route plus étroite fait 3,7 m (2 voies serrées). Essai possible en ajoutant ?routeW=3.7 à l'adresse de Libre. Options : Garder 5,2 m / Passer à 3,7 m / Entre les deux (4,5 m).
02. **[Monde] Forêts plus légères** : Agent 1 : le poids de Libre vient des forêts (27 000 à 30 000 triangles par cellule). Pistes : moins d'arbres, ou arbres lointains simplifiés (la forêt change un peu d'aspect). Options : Arbres lointains simplifiés / Moins d'arbres / Les deux / Ne touche pas.
03. **[Monde] Ponts et tunnels** : De vrais ponts obligent à modifier `heightAt` (physique du terrain), ce qui touche Chaos Road et le trafic. En attendant, l'agent 1 peut faire des viaducs seulement visuels sur les digues. Options : Viaducs visuels d'abord / Vrais ponts maintenant / Plus tard / Jamais.
04. **[Monde] Montagnes lointaines dans Libre** : Agent 5 : un anneau de montagnes en basse définition à l'horizon (coût environ 2 % d'un cœur). Fini mais pas encore livré. Options : Oui / Non.
05. **[Monde] Brume plus pâle partout** : Agent 5 a corrigé la fausse mer en altitude : la brume lointaine colle au ciel, donc le décor lointain est plus pâle (Libre et Chaos Road). Ça te plaît ? Et une brume plus courte dans Libre (agent 9) ? Options : Garder pâle, brume actuelle / Garder pâle, brume plus courte dans Libre / Revenir en arrière.
06. **[Libre] Vitesse de base de Libre** : Tu veux Tab = boost et une pédale dosable. De combien baisser la vitesse de base ? Options : Un peu (−20 %) / Beaucoup (−40 %) / Comme Chaos Road.
07. **[Libre] Voiture cassée** : Éjecté de la voiture cassée : ensuite, comment ça se passe ? Options : Réparer sur place / Remorquage payant / Autre (écris-le).
08. **[Libre] Ombres de Libre (agent 9)** : Le terrain ne projette plus d'ombres, et l'ombre de la voiture est faite de deux boîtes invisibles : Libre passe de 241 000 à 151 000 triangles, image quasi identique. Tu acceptes ça sur ton M1 ? Options : Oui / Non, je veux les vraies ombres.
09. **[Chaos Road] Argent par minute** : Agent 2 : pour équilibrer les prix, combien tu gagnes par minute en jouant normalement, au niveau 1 puis au niveau 5 ?
10. **[Chaos Road] Série de cascades ×3** : Agent 2 : enchaîner les cascades multiplie les gains jusqu'à ×3. Trop, pas assez ? Et un raté doit-il abîmer la voiture ? Options : ×3 c'est bien / Plus (×5) / Moins (×2) / Un raté abîme la voiture.
11. **[Chaos Road] Boost de l'hélicoptère** : Agent 2 : environ 470 km/h. Trop rapide ? Options : Trop rapide / Bien / Pas assez.
12. **[Chaos Road] Bouton Exporter / Importer ma sauvegarde** : Agent 2 : le noyau sait le faire. On l'ajoute au menu Réglages de Chaos Road (travail pour l'agent 10) ? Options : Oui / Non.
13. **[Chaos Road] Couleur « mythique » du garage** : Agent 6 : #d6537a (rose-rouge) pour la rareté mythique, Chaos Road a déjà #ff4d6d. Garder ? Options : Garder / Plus violet / Plus doré.
14. **[Créatures] Gros herbivores et la voiture** : Agent 7 : quand la voiture rencontre un gros herbivore (parasaurolophus, tricératops…), elle le tue, prend des dégâts, ou ne le voit pas (passe à travers) ? Options : Elle le tue (récompense) / Elle prend des dégâts / Les deux / Passe à travers.
15. **[Arcade] Camion qui n'explose pas** : Tu parles du camion citerne (corrigé au lot 56, non testé), ou d'un autre camion (benne, militaire, bus) ? Options : Le citerne / Un autre (écris lequel).
16. **[Accueil] Boutons de téléchargement** : En haut de l'accueil : « Jouer en ligne » et « Télécharger le zip », très différents l'un de l'autre. D'accord ? Options : Oui / Autre idée.
17. **[Organisation] Cinquième agent supplémentaire** : J'ai créé l'agent 15 (rangement des docs et assets). Un autre rôle voulu (ciel/horizon dédié, par exemple) ?
18. **[Organisation] Code d'un tiers copiant Smashy Road 2** : Tu veux toujours qu'on le télécharge ? Licence à vérifier d'abord. Options : Oui, vérifie la licence / Non, laisse tomber.
19. **[Tests] Séances longues et sauts (agent 4)** : Impossible de faire 30 minutes d'affilée chez l'agent 4. Tu les lances sur ta machine (python3 tools/smoke.py soak puis flights) ou il se contente de séances de 4 minutes ? Options : Séances de 4 minutes / Je les lance moi-même.
20. **[Tests] Mesures de ton Mac** : Une seule commande à lancer sur ton Mac, ou la page admin (onglet « Test de cette machine ») ? Aucune donnée personnelle dans les deux. Options : Page admin / Une commande.

### Décisions prises par le chef (pas besoin de réponse)
- Agent 7 : on fusionne seulement le zip `consolidation-lot78` ; les quatre précédents sont ignorés.
- Agent 1 : seul son zip le plus récent (12h50) compte ; les trois autres sont inclus dedans.
- Agent 5 : un nouveau zip complet est attendu (avec l'anneau de montagnes) ; il remplace celui de 07h03.
- Agent 2 doit répondre à la demande de l'agent 6 (`docs/requests/6-raretes-champ-rarity-agents-2-et-3.md`) pour débloquer ses menus du garage.
- Agent 4 : « agent N » dans le prompt = agent 4 ; Noé doit remplacer N par le numéro.

## Réponses de Noé du 22 déc. (soir)
- Routes (largeur) : au chef → on garde 5,2 m. Forêts : des arbres lointains plus légers. Ponts : se concentrer d'abord sur ses priorités. Montagnes lointaines dans Libre : oui. Brume : il testera. Vitesse de base de Libre : « comme dans Chaos Road » (il a d'abord dit −20 %). Voiture cassée : remorquage payant. Ombres de Libre, argent par minute, couleur mythique, séances de test : au chef. Série de cascades ×3 : parfait. Boost d'hélico : pas de réponse. Export/import de sauvegarde : oui. Gros herbivores : la voiture les tue et prend des dégâts. Camion : la citerne d'Arcade. Accueil : un agent dédié. Mesures : la page admin ouverte par un lien. Code tiers copiant Smashy Road : pas de réponse, on ne le télécharge pas.
