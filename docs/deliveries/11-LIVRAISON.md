# Livraison — agent 7 · Créatures : règles du 9 déc. (gore Goofy, légèreté)

## MESSAGE POUR LE CHEF
- **Fait** : les deux règles ajoutées le 9 déc. par Noé dans `docs/TRAVAIL/README.md`. (1) **Gore de Goofy violent, réaliste, « un peu horrible », uniquement dans Goofy** ; (2) **légèreté : on optimise, on ne retire rien, chargement paresseux, instances, LOD**. Ma liste (`agent-7-creatures.md`) n'a pas changé : ses 8 points étaient déjà livrés (v4, fusionnée au lot 15).
- **Bloquant** : rien. **Assets** : aucun besoin. Seul `common/creatures/` est modifié (`gore.js` réécrit, `crowd.js`, `creature.js`, `index.js`, `demo/`, `AGENT.md`).
- **Pour l'agent 2 (Goofy)** : il faut désormais écrire **`createGore({ game: 'goofy', … })`** ; sans `game: 'goofy'` le gore est une version inerte (rien ne s'affiche). Les agents 1 (Libre) et 3 (Arcade) n'ont rien à faire : même si quelqu'un branche le gore par erreur, il ne dessine rien.

## 1. Gore violent et réaliste, réservé à Goofy
- **Garde-fou dans le module** : `createGore` sans `game: 'goofy'` renvoie un gore **inerte** (mêmes méthodes, `enabled: false`, aucun dessin, aucun coût). Testé : dans Libre, une balle tue le cerf (il tombe) sans aucune goutte ni tache.
- **Dans Goofy** (testé) : **jets de sang qui giclent par saccades** (battement) à la blessure et qui suivent la bête ; gouttes qui retombent et tachent ; **blessés qui saignent en marchant** (traînée de gouttes et de taches) ; **flaques qui s'agrandissent** sous les corps (7 s) ; éclaboussures en éventail ; **viscères et os** qui giclent ; **membres, tête, queue arrachés**, même sans mort si le coup dépasse 30 % des PV, qui volent, **saignent en vol**, rebondissent et tachent ; plus de morceaux pour roquette, lame et choc. Matière propre à chaque créature (rouge, sève ambrée, poussière de sable, bave verte, ichor de l'araignée). Style voxel : taches pixélisées.
- **Bug corrigé en route** : sous un fort tir, les petites gouttes recyclaient les grandes flaques (un seul anneau de 74 taches). Maintenant deux anneaux (grandes flaques réservées / petites traces) : les flaques durent 50 s.
- **Coût** : 1 appel pour toutes les gouttes, 1 pour toutes les taches, 8 morceaux au plus ; **0,1 ms par image** sous Node en plein tir ; `quality` selon le palier.

## 2. Légèreté : on optimise, on ne retire rien
- **Chargement paresseux** (nouveau) : au chargement du module **0 modèle** n'est construit ; un modèle n'est cuit qu'au premier animal de ce type/style/variante demandé (`bakedModels(THREE)` : 0 → 2 après 2 animaux). Une foule instanciée n'existe que tant qu'elle a des membres : vide depuis `pruneAfter` secondes (30 par défaut) elle est **libérée**, et la redemander ne re-cuit rien (cache partagé). Testé.
- **Déjà là, vérifié** : instanciation (une foule = quelques appels pour tous), niveaux de détail (complet près, fusionné = 1 appel au milieu, masqué au loin et derrière la caméra), monstres individuels à LOD, gore à pools fixes.
- **Aucun graphisme, effet ni animal retiré** : le LOD ne masque qu'au loin ; le nombre d'animaux reste réglé par `density` / `maxAnimals`.

## Mesures (démo, rendu **logiciel**, charge machine variable)
Appels de rendu (fiables) : 80 animaux **428 → 73** ; troupeaux (28 animaux) **28** ; ambiance (24 oiseaux, 40 poissons, 60 insectes) **49** ; combat avec gore à son maximum (4 monstres, troupeau, 258 gouttes, 106 taches, 8 morceaux) **46 à 53**. Les ms CPU varient du simple au triple d'une exécution à l'autre (3,7 à 12 ms) : indicatifs seulement.

## Vérifié
Console sans erreur sur les modes combat, troupeaux, ambiance. Sous Node (Three r128) : 232 variantes de modèle sans valeur invalide ; gore inerte hors Goofy ; gore Goofy (jets, flaques, morceaux, saignement) 0 position invalide ; pools ; chargement paresseux et libération ; régression des 14 autres scénarios (combat, troupeaux, ambiance, IA des monstres). `check-imports` : rien dans `common/creatures/` (plus gros fichier : 276 lignes).

## Pas fait / limites
- **Toujours aucune mesure sur un vrai M1** : à regarder avec F3 (surtout pendant un gros combat : ~50 appels).
- Le sang ne tache pas la voiture ni les murs (sol seulement) ; le démembrement est ponctuel (pas de blessure qui évolue sur le corps). Aucun son.
- Le LOD de la foule fige les bêtes à plus de ~40 m (pas de pas) : c'est le prix de 1 appel au lieu de 5 à 12 ; seuils réglables (`near`, `far`).
- Aucun retour d'intégration des agents 1 et 2 n'était disponible.
