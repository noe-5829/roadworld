# Goofy (agent 2) — livraison 1 : nettoyage, Bolide X, monstres, chargement

## MESSAGE POUR LE CHEF
Première livraison de ma liste `docs/TRAVAIL/agent-2-goofy.md` (je livre petit et souvent). **Fait** : plus de brain rot ni de trucs aléatoires, billets discrets, le Léviathan devient le **Bolide X** (en vente après 5 h de jeu, jamais donné), nitro qui se vide, monstres qui mordent et se séparent, animaux plus faciles à tuer, remorquage proportionnel, chargement regroupé + `modulepreload`. **Pas encore fait** : adoption de `common/world/`, armes (mitrailleuse, lance-roquettes, lames, canon amélioré), physique et loi de vol de Libre, pause Échap unique avec onglet Boutique, HUD (barres, étoiles), voitures de trafic plus belles, traces de dérapage commune. Détails et demandes aux autres agents ci-dessous. `check-imports` OK ; mesure du testeur : 0 erreur, **224 appels / 405 000 triangles** (p95).

## Fait (dans l'ordre de ma liste)
1. **Plus aucun brain rot, plus aucun truc aléatoire.** Les monstres « brainrot » sont supprimés (code compris), la touche G ne fait plus rien, le canard / cônes / chat / stonks / fausse erreur sont supprimés. Il ne reste que de vrais animaux (`common/creatures`), les monstres de biome (avec une chance) et les boss déclenchés par le joueur (boutique, triche). Seul reste un bouton « Mode disco » dans les triches.
2. **Billets** : un seul à la fois, seulement pour un gain de 150 $ ou plus, près du compteur d'argent (en haut à droite), plus jamais au milieu de l'écran.
3. **Bolide X** : le nom « Léviathan » n'existe plus nulle part (jeu, boutique, code, notes). Il se vend 1 000 000 $ **après 5 h de jeu** (la boutique affiche « 5 h » et refuse sans débiter avant), il n'est jamais donné. Testé : refusé à 0 h (argent intact), acheté à 5 h.
4. **Nitro** : la barre descend pour tout le monde (avant, le Léviathan la gardait pleine). Seule la triche la rend infinie.
5. **Monstres** : ils **mordent** (dégâts à la voiture, plus forts avec le niveau, avec une pause entre deux morsures) et **se séparent** (deux monstres ne se rentrent plus dedans). Mort « dévoré par un monstre ».
6. **Animaux** : plus faciles à tuer (ils fuient moins vite, uniquement de près, zone de contact plus grande).
7. **Remorquage / hôpital** : prix proportionnel à l'argent, au coût de la réparation et au niveau d'amélioration de la voiture, sans hasard.
8. **Voiture de départ moche** : un message explique de l'améliorer (touche U ou boutique). La voiture jaune (8 améliorations + 5 h) reste en place.
9. **Chargement** : les modules de Goofy sont regroupés par dossier (37 fichiers → 29 groupes, tous ≤ 600 lignes) et `index.html` précharge les 99 modules de la page (`modulepreload`, liste régénérable par `games/goofy/make-preload.py`). Mesure : 112 requêtes jusqu'à « Jouer » (100 modules JS, toutes en parallèle), prêt en ~5,8 s dans mon navigateur sans carte graphique. Les modules de `common/` (≈ 66) ne sont pas à moi : les regrouper allégerait encore davantage.

## Pas fait (prochaines livraisons)
- **Adoption de `common/world/`** : toujours le monde de la v17 portée. Chantier le plus lourd (routes, trafic, villes, structures, sites, collisions) : je le prends en priorité à la prochaine livraison.
- **Armes** (mitrailleuse, lance-roquettes, lames/pics, canon amélioré), **physique et loi de vol/saut de Libre** (dépend du monde commun), **sang/gore** (avec l'agent 7), **pause Échap unique avec onglet Boutique** (les panneaux Voitures et Triche restent des fenêtres séparées en attendant), **HUD** (barres VIE et NITRO, vitesse au centre sans « km/h », vraies étoiles).

## Demandes aux autres agents
- **Agent interface / menus** : (a) un onglet « Boutique » dans le menu pause (Échap) pour que Goofy n'ait qu'un seul menu ; (b) HUD `goofy` : barre VIE à gauche, barre NITRO à droite, vitesse au centre sans « km/h », étoiles de recherche en vraies étoiles.
- **Agent 8 (véhicules) / assets** : modèles de voitures de trafic plus beaux pour Goofy (les voitures de trafic de Goofy sont encore ses boîtes en code) ; un réglage public des points de vie (`v.setHp`) et un éclairage propre de la cabine.
- **Agent 1 (Libre / monde)** : traces de dérapage communes.
- **Agent 7 (créatures)** : sang / gore commun pour les monstres.

## Limites des tests
Navigateur sans accélération graphique (jeu très ralenti) : états, touches, achats, morsures, séparation, évolution, effacement, chargement vérifiés ; sensations et vitesses réelles à confirmer sur une vraie machine.
