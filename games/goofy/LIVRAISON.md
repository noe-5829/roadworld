# MESSAGE POUR LE CHEF (agent 2, écran de progression, 27 déc.) : zip CUMULATIF (progression, missions + tout ce qui n'est pas encore dans `main`)
**Ajouté** (`economy/bilan.js`, `economy/bilan-game.js`) : touche **B** : prochain objectif (achat accessible le moins cher, barre de progression, temps estimé à ton rythme une fois les gains mesurés), collection par rareté, records (temps de jeu, $/min, saut, figure, série, missions, monstres). B pour fermer.
**Tests** : `tools/test-bilan.mjs` (10) ; en jeu : ouverture, contenu, fermeture, 0 erreur.
**Choix faits** : le jeu continue derrière le panneau (comme la liste K) ; le chrono d'une livraison continue donc aussi.

---
# MESSAGE POUR LE CHEF (agent 2, missions, 26 déc.) : zip CUMULATIF (missions + tout ce qui n'est pas encore dans `main`)
**Ajouté** (`economy/missions.js`, `economy/missions-game.js`) : un contrat à la fois, bandeau en haut à gauche, **N** pour en changer. Cinq types : livraison (colonne lumineuse sur la route, chrono), grand trajet, pied au plancher, cascadeur (N sauts réussis), grand saut. Récompense ≈ 800 $ par minute d'effort × bonus de niveau (≈ 450 à 1 900 $ au début). Seule la conduite au sol compte (ni vol, ni turbo, ni hélico) ; rappel ou remorquage annule le contrat. Missions réussies sauvegardées (`save.missions.done`).
**Tests** : `tools/test-missions.mjs` 214 vérifications ; en jeu : livraison réussie (100 → 550 $), distance comptée 100 m pour 97 m parcourus.
**Effet sur l'équilibrage** : les missions ajoutent des revenus (estimation : +400 à +800 $/min), alors que les prix supposent 2 000 $/min au total. Ils sont comptés par la touche J (source « Mission ») : recaler les prix après mesure.
**Choix faits** : première mission après 25 s, la suivante 20 s après ; pas de mission imposée (N) et aucune pénalité à l'échec.

---
# MESSAGE POUR LE CHEF (agent 2, mesure des gains, 26 déc.) : zip CUMULATIF
**Corrigé** : la mesure des gains (touche J) comptait le temps simulé, qui ralentit sous ≈ 12 images/s : les $/min étaient surestimés sur un PC lent. Elle compte maintenant le temps réel (écart entre images plafonné à 1 s, pauses exclues). Une mesure faite avant ce correctif sur une machine lente est à refaire (ou à considérer comme un maximum).

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 8 « nuit et météo », 25 déc.) : zip CUMULATIF ; aucun changement de code depuis le tour 7
Nuit, orage, brouillard, neige, phares après changement de véhicule et en hélico : jouables. Un seul défaut (sapins proches surexposés sous les phares), réglage hors de mon dossier : voir `docs/requests/2-tour-qualite-defauts.md`.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 7 « conduite au quotidien », 25 déc.) : zip CUMULATIF (mesure des gains, tours 1 à 7)
**Testé** : lac, immeuble, touche C. Pas de blocage définitif : on roule (lentement) dans l'eau, S dégage d'un mur, C remet sur la route.
**Ajouté** : rien ne rappelait C. Message après 4 s dans l'eau, ou 3 s à accélérer sans bouger (au plus toutes les 45 s) : `economy/tips.js` (`createStuckHint`), `test-tips` 17 vérifications. Libellé de C précisé dans l'écran Commandes.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 6 « hélico et vol », 25 déc.) : zip CUMULATIF (mesure des gains, tours 1 à 6)
**Corrigé** (`player/player-1.js`)
- **Impossible de sortir de l'hélico** : il plane à ≈ 2 m, la sortie exigeait moins de 1,2 m. F près du sol le pose puis fait descendre.
- **E et R dans l'hélico** le mettaient en mode vol / turbo de voiture : sans effet maintenant, avec un message.
- **S faisait descendre en reculant à toute allure** (≈ 38 m/s, chocs dans les arbres) : S descend et freine.
- **Arriver en ville en vol** coupait le vol sans un mot : chute de 36 m, ≈ −40 % de vie. Maintenant descente limitée à 7 m/s avec message ; le vol reste interdit en ville.
- Écran Commandes : deux lignes pour l'hélico.
**Choix faits** : on ne recule plus avec S dans l'hélico (on tourne avec Q/D) ; la coupure volontaire du vol (E ou X) garde sa chute normale.
**Vu, hors de mon dossier** : une fois posé, le rotor passe près de la tête du personnage (cosmétique).

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 5 « boutique et liste des voitures », 25 déc.) : zip CUMULATIF (mesure des gains, tours 1 à 5)
**Corrigé** (liste « Voitures », touche K, `economy/economy-3.js`)
- Véhicule verrouillé : affiche maintenant le niveau **et** le prix.
- En vert seulement ce qu'on peut payer ; rareté lisible sur la ligne choisie.
- En-tête : argent et niveau, puis la voiture sous le curseur avec les mêmes chiffres 0–100 que la Boutique, et « Il te faut encore : niveau N et X $ », ou le niveau d'amélioration et le prix de U.
**Vu, hors de mon dossier** : trois défauts d'affichage de la Boutique, ajoutés à `docs/requests/2-tour-qualite-defauts.md`.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 4 « nouveau joueur », 24 déc.) : zip CUMULATIF (mesure des gains, tours 1 à 4)
**Constat** : au démarrage, un seul message (touche U). Ni les touches de conduite, ni Échap, et rien quand on a enfin assez pour une amélioration, une voiture ou une arme.
**Ajouté** (`economy/tips.js`) : quatre conseils affichés **une seule fois chacun**, au moment utile, un à la fois, jamais pendant un menu : commandes (après 8 s), « touche U », « touche K », arme à portée. Mémorisés dans la sauvegarde.
**Vérifié** : partie neuve → les quatre dans l'ordre ; après rechargement → aucun. `tools/test-tips.mjs` (10) et `test-save` (62) OK.
**Choix fait** : un joueur déjà avancé ne voit que le conseil « commandes », une fois.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 3 « fluidité », 24 déc.) : zip CUMULATIF (mesure des gains, tours 1 à 3)
**Corrigé** (changement de véhicule : garage, triche, évolution de la voiture)
- L'ancien affichage des cascades n'était jamais retiré (Goofy appelait `dispose()`, le HUD n'a que `destroy()`) : ≈ 19 éléments de page en plus par changement. Maintenant : stable.
- Flammes, ailes et ombre simplifiée de l'ancienne voiture jamais libérées : géométries en hausse à chaque changement. Sur 30 changements : 133 → 143 (chargement du décor), page stable à 543 éléments.
- La série de cascades était perdue (multiplicateur remis à 1) au changement de voiture : elle suit maintenant.
- Arme montée sur le toit (lot 92) : ses géométries n'étaient pas libérées au changement de voiture (≈ 45 de plus pour 10 changements). Corrigé sans toucher à son apparence. Mes retouches de `weapons.js` des tours 2 et 3 sont rejouées par-dessus la version du lot 92.
**Mesuré sans défaut** : 8 km de trajet, tas JavaScript 13 → 19 Mo sur toute la séance (combats compris), 0 erreur.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 2 « combats », 24 déc.) : zip CUMULATIF (mesure des gains, tours 1 et 2)
**Corrigé** (`player/weapons.js`)
- Le compteur d'arme restait affiché sur l'écran « Voiture détruite » : caché, roquettes en vol retirées.
- On pouvait tirer avec la liste K ouverte : plus maintenant.
- Compteur plus lisible (16 px).
**Vérifié en combat** : mitrailleuse et roquettes tuent un Tyrannosaure et paient 2 500 $ (2 roquettes suffisent) ; une voiture de police détruite paie 500 $ et donne 1 étoile ; mort puis « Repartir » : remorquage débité, police remise à zéro, compteur revenu ; 0 erreur.
**Constat sans changement** : dinosaures non farmables (au plus une menace toutes les 90 s, au changement de biome) ; remorquage (≈ 430 $ au début) lourd seulement dans les toutes premières minutes.

---
# MESSAGE POUR LE CHEF (agent 2, tour de qualité n° 1, 24 déc.) : zip CUMULATIF de tout ce qui n'est pas encore dans `main` (mesure des gains + ce tour)
**Corrigé**
- **Argent infini par le vol** : voler puis couper le vol (ou le turbo) faisait compter la chute comme un saut : ≈ 300 $ par cycle à 5 m de haut, multipliés par la série. Les cascades reprennent maintenant une fois la voiture posée depuis 0,6 s (`player/player-1.js`). Vérifié : 3 cycles → 0 $ ; un vrai saut paie toujours (100 → 571 $).
- **Liste « Voitures » (K)** : triée par rareté puis prix (avant : communes et rares mélangées).
- **K à pied** : ne faisait rien, sans un mot ; affiche « Remonte dans la voiture pour en changer (F) ».
**Attention** : `check-imports` échoue sur `main` (lot 90) à cause de `games/libre/traffic/index.js:5` (pas un de mes fichiers).
**Vu, hors de mon dossier** : `docs/requests/2-tour-qualite-defauts.md`.
**Choix fait** : la chute après vol ou turbo ne paie plus du tout (ni argent ni série).

---
# MESSAGE POUR LE CHEF (agent 2, réserve de travail, 24 déc.) : zip CUMULATIF de tout ce qui n'est pas encore dans `main`
**Réserve, section agent 2**
1. Chargement des villes : **vérifié**. Téléporté sur l'autoroute d'une ville : bâtiments et arbres présents en 1,5 s, 0 erreur ; 82 à 121 appels et 144 k à 190 k triangles. Aucun fichier de `world/` modifié.
2. Passants en foule instanciée : **bloqué**, `people/` appartient à l'agent 8.
3. Progression : prix réglés (livraison précédente) + **nouveau : mesure des gains réels**, touche **J** (« Gains : N $/min sur M min »), avec les trois sources principales. Seul le temps joué compte ; arrêtée si une triche est ou a été active. `economy/gains.js`, `tools/test-gains.mjs`.
4. Sauvegarde : faite (`save/migrate.js`), valide aussi `gains`.
5. Vitesses route/vol : mesurées précédemment (≈ 40 m/s route, ≈ 80 m/s vol) : pas de réglage sans retour de Noé.
**Choix faits** (sans question en route) : touche J pour le résumé ; « Tout débloquer » marque la sauvegarde `cheated` (plus de mesure) ; pause d'inactivité après 30 s.
**Limite** : le temps compté est le temps de jeu simulé ; si le jeu tombe sous ≈ 12 images/s, il avance plus lentement que l'horloge et le $/min est surestimé.
**Pour Noé** : joue 10 à 15 minutes sur une partie sans triche, appuie sur J et donne le chiffre au chef : tous les prix se recalent avec `node games/goofy/tools/simu-progression.mjs <chiffre>`.

---
# MESSAGE POUR LE CHEF (agent 2, tâches 2 à 5, 23 déc.) : ce zip contient aussi l'ÉQUILIBRAGE et les ARMES (pas encore dans `main`)
**Fait**
- **Tâche 2, gros herbivores** : chaque dinosaure a son nom et sa récompense affichés au-dessus de lui (Vélociraptor 600, Parasaurolophus 800, Tricératops 1 500, Stégosaure 1 600, Tyrannosaure 2 500, Apatosaure 4 000, × bonus de niveau). Avant, un chemin d'apparition payait 120 $ pour tous. Testé : T-rex tué → +2 500 $.
- **Tâche 3, raretés** : les cinq niveaux sont utilisés ; « mythique » est une liste explicite dans `economy/prices.js` (le catalogue n'a pas `mythic`, demande écrite). `tools/test-prix.mjs` : 86 vérifications.
- **Tâche 4, libellés des flèches** : écran Commandes en français (`player/commands.js`), à jour : flèches = figures, armes ; la ligne périmée « G : un truc goofy » disparaît. `shop/shop.js` n'est pas modifié.
**Pas fait**
- **Tâche 5** : l'agent 14 n'a encore rien demandé côté cœur ; ce que le cœur fournit déjà est décrit dans `docs/requests/2-coordination-police-trafic-allegement.md`.
- Parasaurolophus : sa récompense est prête, mais il n'apparaît dans aucun biome.
- Dégâts à la voiture par les gros animaux : tâche de l'agent 7.
**À savoir** : `economy/wildlife.js` (agent 7) n'est importé par personne, le code actif est sa copie dans `economy-2.js` : voir `docs/requests/2-herbivores-et-raretes.md`.
**Ma liste est finie. Trois grosses tâches proposées** : A. missions et contrats avec récompenses ; B. écran de progression (records, collection, prochain objectif) ; C. mesurer les vrais gains en jeu (compteur $/min dans la sauvegarde) pour recaler les prix sur des chiffres réels.

---
# MESSAGE POUR LE CHEF (agent 2, équilibrage des prix, 23 déc.) : ce zip contient aussi les ARMES (livraison précédente, pas encore dans `main`)
**Fait** (tâche 1) : nouveaux prix dans `economy/prices.js` (module unique lu par le jeu et le simulateur). Avec 2 000 $/min au niveau 1 : 1re amélioration à 3 min, un véhicule toutes les 11 min en médiane (7 à 21) sur le parcours de référence, véhicule le plus cher à 3 h 10, Bolide X à 4 h 24 (son verrou « 5 h de jeu » de `cannon/` est inchangé). Tableau complet : `docs/TRAVAIL/agent-2.md`.
Avant → après : amélioration 1 : 300 → 8 000 $ (puis × 1,4) ; kart 600 → 17 000 $ ; légendaire la plus chère 304 000 → 66 500 $ ; blindage 3 000 → 10 000 ; moteur 25 000 → 30 000 ; canon 100 000 → 60 000 ; Bolide X 1 000 000 → 250 000 ; mitrailleuse 20 000 ; lance-roquettes 60 000 → 45 000.
**Limite** : le gain de 2 000 $/min est une hypothèse, pas une mesure ; à 1 000 $/min tout est deux fois plus lent. Les sauvegardes existantes gardent leur argent et leurs achats.
**Pas fait** : tâches 2 à 5 (herbivores, raretés, libellés des flèches, police) : dans cet ordre à la suite.
**Question** : en jouant, combien gagnes-tu à peu près en 10 minutes ? Si c'est loin de 20 000 $, je recale tout avec un seul réglage.

---
# MESSAGE POUR LE CHEF (agent 2, armes de Chaos Road, 21 déc. 22h30) : ce zip contient aussi toutes les livraisons précédentes (sauvegarde, série, simulateur, flèches, hélico)
**Fait** (ligne « Armes dans Chaos Road » de `DEMANDES-A-FAIRE.md`, agents 8 et 2 ; partie cœur)
- `player/weapons.js` (nouveau) : **mitrailleuse** (20 000 $, niveau 3, 11 tirs/s, réserve 100) et **lance-roquettes** (60 000 $, niveau 5, réserve 6, explosion de zone). **G** tirer (maintenir), **T** arme suivante ; petite aide à la visée (≈ 6°) sur police, agents, bêtes et boss ; les munitions se rechargent seules ; compteur en bas à gauche.
- Achat dans le menu Échap → Boutique → Équipements ; « Équiper » / « Retirer » ; « Tout débloquer » les donne ; sauvegardé (`save.weapons`, validé par `migrate.js`).
- Tests navigateur : mitrailleuse 260 → 120 PV sur un fourgon, roquettes −70 PV par tir, achat réel par le menu (90 000 → 70 000 $), « Retirer » range l'arme, 0 erreur. `test-save` 58 OK, `check-imports`, `check-licenses`, smoke OK.
**Pas fait** : lames/pointes et canon amélioré (`cannon/` = agent 8, demande `docs/requests/2-armes-agent8-et-boutique.md`) ; son des tirs (`gunshot` est vide dans `audio/`) ; tir à pied (personnage = agent 8). La boutique a un défaut d'affichage (texte recouvert par les boutons), signalé dans la demande.
**Questions**
1. Touches G / T : ça te va ? (le clic souris tirerait aussi sur les menus, je l'ai évité.)
2. Prix 20 000 / 60 000 $ : à ajuster avec ton gain par minute, toujours attendu.

---

# MESSAGE POUR LE CHEF (agent 2, tâche C « sauvegarde et CPU », 21 déc. 21h30) : ce zip contient aussi les livraisons précédentes (série de cascades, simulateur, flèches, hélico)
**Fait**
- **Sauvegarde versionnée** : `games/goofy/save/migrate.js` (`SAVE_VERSION = 2`, pur JavaScript). `player-1.js` y passe la clé `progress` au chargement : chaque champ est validé (type, bornes, `NaN`/infini, tableaux, objets), une valeur abîmée revient à sa valeur par défaut au lieu de planter, les clés inconnues sont gardées, les anciennes sauvegardes sont converties (v0 : `step` → `carLv.evo` ; v1 → v2 : `stunts`). Pour ajouter une migration : `SAVE_VERSION + 1` et une ligne dans `MIGRATIONS`. Le noyau (`common/core/save.js`) garde son enveloppe et sa copie de secours : je n'y touche pas.
- **Tests automatiques** : `node games/goofy/tools/test-save.mjs` : 54 vérifications (vide, v0, à jour, abîmé, texte, plafonds, clés inconnues, idempotence, source intacte). Test réel dans le navigateur : sauvegarde volontairement abîmée (`cars` en texte, `money: 'abc'`, `carLv` faux…) → le jeu démarre, 0 erreur, sauvegarde réécrite en v2.
- **Profil CPU** : `tools/profil-cpu.mjs` (30 s de conduite, profileur de Chrome). Résultat : **98 % du temps est natif** (rendu, émulé en logiciel ici), three.js 1,4 %, tout le code du jeu confondu ≈ 0,5 % ; `player/` et `economy/` ne figurent même pas dans le haut du classement (`worldTick` 20 ms sur 30 s). Le goulot est le rendu (200 appels, 320 k triangles) : agent 9. Limite : le navigateur de test émule le GPU ; les proportions sur une vraie machine peuvent différer, mais le JS du jeu y reste petit.
- `index.html` : liste `modulepreload` régénérée avec `make-preload.py` (ajoute `save/migrate.js` ; elle corrige aussi des modules déjà utilisés mais absents de la liste de `main` : `common/sky/*`, `common/people/*`, `garage-shop.js`).
- Contrôles : `check-imports` OK, `check-licenses` OK, smoke 0 erreur (177 appels, 319 k triangles).
**Pas fait** : export/import de sauvegarde côté interface (le noyau a `export/import`, mais aucun bouton dans Goofy : dossier des menus = agent 10) ; police, trafic, allègement (autres agents).
**Questions**
1. Veux-tu un bouton « Exporter / importer ma sauvegarde » dans le menu de Goofy ? Je le demande à l'agent 10 par une demande écrite si oui.
2. Toujours ouvertes : ton gain par minute (équilibrage des prix), série de cascades jusqu'à ×3 (trop ?), un raté abîme-t-il la voiture ?, boost d'hélico (≈ 470 km/h), libellés français des flèches.

---
# MESSAGE POUR LE CHEF (agent 2, tâche B « figures et série », 21 déc. 21h) : ce zip contient aussi les livraisons précédentes (simulateur, flèches, hélico)
**Fait** (`economy/economy-3.js`, mon dossier) : les combos de figures et l'atterrissage parfait existaient déjà dans `common/stunts` (agent cascades) ; il manquait leur usage côté Goofy.
- **Série de sauts** : chaque saut compté et réussi = +1 à la série (atterrissage parfait = +2) ; l'argent des cascades est multiplié par 1 + 0,25 × série (plafond série 8 = ×3), via `tracker.setMultiplier`. Un saut raté ou 25 s sans saut compté remet la série à 0. Message « SÉRIE ×N » dans le HUD (`GS.streak()` pour les autres modules).
- **Records sauvegardés** (`save.stunts` : sauts, ratés, meilleur score de figures, temps en l'air, hauteur, meilleure série) et message « Record de figures : N points ».
- Test navigateur : 3 sauts réels → série 2, 3, 5 ; un raté → série 0 ; records enregistrés ; 0 erreur console ; smoke 0 erreur. « SÉRIE ×2 » vérifié dans le DOM (pas de capture : le message dure 1,6 s, trop court pour le navigateur de test lent). Capture des toasts de record : « Record de saut : 30 m » et « Record de figures : 520 points ».
**Pas fait** : dégâts quand on rate une réception (pas touché aux points de vie sans ton accord) ; affichage de la série dans le HUD permanent (dossier `common/stunts/hud.js` = autre agent) ; réglage du gain fait en l'absence de tes chiffres (voir question).
**Questions**
1. La série vaut jusqu'à ×3 : trop généreux ou pas assez ? (constantes `STREAK_STEP`, `STREAK_MAX` en haut du bloc, une ligne chacune.)
2. Un raté doit-il aussi abîmer la voiture (par ex. −8 % de vie) ? Sans réponse, non.
3. Toujours ouvertes : ton gain par minute (pour l'équilibrage), le boost d'hélico, les libellés des flèches.

---
# MESSAGE POUR LE CHEF (agent 2, tâche A « progression », 21 déc. 20h40) : ce zip contient aussi la livraison précédente (flèches, hélico)
**Fait** : `games/goofy/tools/simu-progression.mjs` (`node games/goofy/tools/simu-progression.mjs 1500 4000 10000`) : temps de jeu jusqu'à chaque étape pour un gain donné ($/min au niveau 1). Formules copiées d'`economy-3.js` / `economy-2.js`. Aucun prix ni niveau modifié.
**Constat chiffré** (catalogue réel, 31 voitures) : tout débloquer = **5 091 900 $** (voitures 1 592 400 + 8 améliorations par voiture 2 371 500 + équipements 1 128 000 dont Bolide X 1 000 000). Niveau 10 = 320 000 $ gagnés, soit **6 % du total** : le niveau n'est jamais le facteur limitant, c'est l'argent. Exemple à 4 000 $/min : niveau 9 à 22 min, mais la 1re légendaire (304 000 $) seulement à 60 min.
Hélicoptère (`heli_police`) : **mythique, 112 000 $, niveau 7** ; accessible en jeu normal dans le garage, achetable à ≈ 74 min à 4 000 $/min.
Temps pour TOUT débloquer : 27 h à 1 500 $/min, 10 h à 4 000, 4 h à 10 000 (le cahier des charges parle de ≈ 5 h pour la voiture jaune).
**Pas fait** : aucun changement d'équilibrage : il me faut ton vrai gain par minute (début de partie et vers le niveau 5) pour proposer des nouveaux prix.
**Question** : combien gagnes-tu environ par minute en jouant normalement (niveau 1, puis niveau 5) ? Avec ça j'ajuste `LEVEL_AT`, `TIERS.base` et `stepCost`. Idée à valider : faire dépendre le prix des légendaires du niveau (rendre le niveau utile) et viser ≈ 5 h pour tout sauf Bolide X.
Aussi en attente (livraison précédente) : boost d'hélico trop rapide ? libellés français des flèches côté noyau ?

---
# MESSAGE POUR LE CHEF (agent 2, 21 déc.)
**Fait** (tâche 2 de `docs/CONSIGNES/agent-2.md`, plus un extra de la mission A4)
- **Flèches = figures** : Z Q S D conduisent seuls (`game.js` : `accelerate/brake/left/right` sans flèches). Les flèches sont les actions `trickUp/Down/Left/Right` : en l'air ↓ salto arrière, ↑ salto avant, ←/→ tonneau, Espace + ←/→ vrille ; elles s'ajoutent à Z Q S D, qui font toujours les mêmes figures. Au sol et à pied, elles ne servent qu'en secours pour conduire. Les figures rapportent des points et de l'argent (capture : « Saut en arrière ×2 +750 »).
- **Hélicoptère** (`heli_police`, déjà au catalogue) : il vole dans Goofy sans rien changer ; **boost** Maj/Tab = vitesse de pointe ×2,4 + poussée, il vide la jauge de nitro (−24 /s), se recharge à +14 /s, et se verrouille à 0 jusqu'à 30. Mesuré : de 44 à 130 m/s.
- **Mode vol** : déjà plus rapide que la route (mesuré 79,7 m/s en vol contre 39,8 sur la route, règle de `physics.js` inchangée).
- Déjà dans `main` (lot 73) et inchangé : données du garage (`GS.garage`), raretés, menu de triche complet.
- Tests : `check-imports` OK, `check-licenses` OK, smoke Goofy 0 erreur (200 appels, 324 k triangles : pas encore d'allègement), tests navigateur avec captures (salto en l'air, hélico en boost), 0 erreur console.
**Pas fait, bloqué par les propriétaires de dossier** : police (`police/` = agents 3 et 14, rien livré depuis le 11 déc.), trafic de ville (`traffic/` = agent 8), allègement (`render/` = agent 9), armes (`cannon/` = agent 8). Demande écrite : `docs/requests/2-coordination-police-trafic-allegement.md`. **Ma liste est donc vide dans mon périmètre.** Assets utilisés : 0 nouveau modèle (hélico et voitures déjà au catalogue).
**Trois grosses tâches que je propose (périmètre `player/`, `economy/`, `save/`, `boot/`)**
A. Progression agréable sans tricher : courbe niveaux/prix/gains, accès à l'hélico et aux voitures légendaires en jeu normal, simulation chiffrée du temps pour tout débloquer.
B. Figures : enchaînements et multiplicateur de combo, atterrissage parfait, points et argent équilibrés, retour dans le HUD.
C. Sauvegarde et PC de bureautique : version de sauvegarde et migration (`carLv`, garage), tests automatiques de sauvegarde, profil CPU de la boucle `player/` + `economy/`.
**Questions**
1. Le boost d'hélico monte à ~470 km/h : trop ? Je peux baisser le multiplicateur (2,4) ou la poussée (30).
2. Les actions `trickUp/Down/Left/Right` s'affichent sans libellé français dans l'écran Commandes du noyau : demande à faire à l'agent du noyau (`ACTION_LABELS` de `common/core/input.js`) ?
3. Comment le joueur obtient-il l'hélico en jeu normal (prix, niveau) ? Je ne l'ai testé que par la triche « faire apparaître ».
Fichiers modifiés (+ `docs/requests/2-coordination-police-trafic-allegement.md`) : `games/goofy/game.js`, `games/goofy/index.html` (légende des commandes uniquement), `games/goofy/player/player-1.js` (petits ajouts, `PLAYER_MODEL` et nitro Tab/Maj intacts).

# Mission 6 · Goofy — livraison

Contenu du zip : `games/goofy/`, `legacy/` (v17 d'origine, intacte), ce fichier. Les deux demandes sont dans `docs/requests/` du dépôt (copies à la fin).

## Fait
- **Modules ES** : les 31 fichiers du premier jet (flammes et 18 œufs conservés) sont des modules ES, chargés dans l'ordre de la v17. Rien de hors-ligne n'a été ajouté : aucun CDN, polices et Three.js viennent du dépôt.
- **Noyau** : `boot()` + `game.js` ; boucle, rendu, pause, résolution et sauvegarde sont ceux du noyau. Les écouteurs, minuteries et `localStorage` du jeu sont retirés (sauf l'import v17, voir plus bas).
- **Sauvegarde** : `ctx.save`, clé `progress` (argent, achats, compteurs, œufs) et `gabriel`. Reprise unique de l'ancienne progression v17 (`save/v17-import.js`).
- **Interface** : HUD thème Goofy, pause, réglages, billets, toasts, écran de fin = `common/ui`. Accueil et boutique refaits aux couleurs, polices et boutons du menu (plus de polices ni de CSS à part).
- **Esprit Goofy** : Léviathan dès le départ (`config.js`), étoiles de police désactivables par une constante (`POLICE_STARS`), touche **G** = un truc goofy au hasard : screamer (visuel, sans son, coupé si « moins d'animations »), canard géant, soirée des cônes, gros chat, stonks (+10 000 $), mode disco, fausse erreur, « tout en même temps ».
- **Page de triche** `cheats.html` : argent jusqu'à 1 000 000 $, vitesse maximale (jusqu'à 1500 km/h), indestructible, nitro infini, plus de police, trucs goofy au départ. Elle n'écrit que dans la sauvegarde de Goofy. Accès : carré discret en bas à droite de l'écran d'accueil.
- **Demandes** : réglages → `docs/requests/6-2-bouton-discret.md` (agent 2) ; import v17 → `docs/requests/6-chef-import-sauvegarde-v17.md` (chef).
- **Son** : tout retiré. **Déformation de carrosserie** : désactivée. **Fumée** : plus de fumée sur le capot.
- **Vue intérieure** : tableau de bord plus bas, pare-brise dégagé (pavillon reculé), écran bleu et compteur supprimés (un seul compteur d'argent, celui du HUD), volant plus petit.
- **Sapin** : un seul, accroché au rétroviseur, se balance dans les virages ; plus d'effets autour.
- **Flammes de capot** : objet fixé à la voiture (langues de feu en fusion additive, plus grandes et vives), allumées à moins de 40 % de vie, brasier sur épave ; plus basses en vue intérieure ; aucune sphère.
- Testé dans un navigateur sans interface : chargement, démarrage, conduite, vues, flammes, tricheur, touche G — aucune erreur console. Pas de test sur appareil réel ni de mesure de performance.

## Pas fait
- **`common/sky` (ciel, météo)** : le ciel, le brouillard et le cycle jour/nuit sont encore ceux de la v17 (`render/11-sky.js`). Les remplacer change l'ambiance de chaque biome ; à faire avec Noé devant l'écran.
- **`common/render` (chargement par zones)** : les chunks de la v17 sont conservés.
- **Commandes du noyau** : les touches sont lues au clavier brut, donc non modifiables (le menu Commandes du noyau ne les liste pas). La liste est dans le panneau du HUD et sur l'accueil.
- **Bouton dans les réglages** : impossible sans toucher `common/ui` (demande faite).
- **Étape 2** (véhicules, déformation réaliste, personnages, effets) : en attente de la mission 4.
- `START_MONEY` dans `config.js` n'est pas encore branché.

## À savoir
- `tools/check-imports.mjs` : 2 erreurs, toutes dans `save/v17-import.js` (accès direct au stockage, exception assumée, voir la demande au chef).
- L'image de Gabriel « du dossier » de la v17 n'existe plus ; elle se choisit en cliquant sa ligne.
- Accessibilité : `prefers-reduced-motion` supprime le flash du screamer et le mode disco.
