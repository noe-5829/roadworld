# Livraison 03CL — ciel, météo et optimisation invisible (mission 3)

## En clair (pour Noé)
**Ce que tu reçois**
- Un **ciel réaliste** : soleil avec son halo, lune qui change de forme, étoiles, nuages qui bougent, aube et crépuscule orangés et rose poudré (jamais de violet), nuit toujours lisible.
- Un **système de météo** : dégagé, éclaircies, nuageux, couvert, brouillard, pluie, orage (avec éclairs et tonnerre en retard, comme dans la vraie vie) et neige. La météo change en douceur, et elle peut changer toute seule (mode automatique).
- Un **style plat pour Arcade** : aplats de couleur, longues ombres plates comme dans ta référence.
- Les **outils pour que le jeu consomme moins** sans rien perdre : ne charger que ce qu’on voit autour du joueur, aucune pause quand on change de caméra, répéter un objet sans le recréer, etc.

**Comment l’essayer, sans rien installer** : la page d’aperçu (heure, météo, éclair, style réaliste ou plat) et l’image `apercu-meteo.png`.

**Ce que tu as à faire** : donner ce zip tel quel à l’IA « chef », qui l’intègre au jeu. Rien d’autre. Les trois fichiers dans `docs/requests/` sont des **notes pour d’autres IA** (le chef, le noyau) ; tu n’as pas à y répondre.

**Ce qui n’est pas fait** : je n’ai pas pu mesurer la fluidité sur ton vrai Mac ; les tests ont tourné sur un navigateur sans carte graphique. Les nombres d’appels de rendu sont mesurés, pas le temps réel. Si ça saccade chez toi, dis-le-moi et j’ajuste. Les photos de référence du ciel prévues par la mission n’étaient pas dans le zip.

## Fait (technique)
- **Ciel** (`common/sky/`) : `createSky`, styles `realistic` et `flat` ; dégradé atmosphérique, soleil (disque, couronne, halo), lune avec phase, étoiles, nuages (3 niveaux selon le palier), aube/crépuscule, brouillard et fond qui suivent l’heure, une seule lumière qui ombre (soleil le jour, lune la nuit), cycle réglable par `plan` (défaut : journée courte, crépuscule de 230 s sur 1000 s), `daylight`, `sky:phase`. Ciel identique en sortie linéaire et en sRGB.
- **Météo** (`sky.weather`) : 8 états, transitions douces, mode automatique (graine réglable), lectures pour les jeux (`rain`, `snow`, `wind`, `wetness`, `snowCover`, `sky.brightness` pour les phares), événements `sky:weather`, `sky:lightning`, `sky:thunder` (en retard de distance/343 s, avec la direction) pour le son. Pluie et neige = un objet chacun, calculés dans le shader.
- **Rendu** (`common/render/`) : `createStreamer`, `createRelevance`, `warmCameraModes`, `createInstanceBatch`, `mergeStatic`, `createLod`, `createObjectPool`, `createSpatialGrid`, `disposeObject`.
- **Réglage** : `attachSkyDebug` (panneau heure, vitesse, météo, éclair, ombres) et démo `common/sky/demo/index.html` (`?weather=storm`, `?hour=`, `?az=`, `?style=flat`, `?auto=1`, `?nowarm=1`…).
- **Jeu modèle prêt à copier** : `docs/requests/3-chef-template-ciel/game.js` (ciel réaliste, ombres, touche M = météo, T = +2 h, `?debug`) — testé dans une copie du modèle ; le dossier du modèle appartient au chef.
- `docs/PERFORMANCE.md` : mesures et recettes ; `AGENT.md` du ciel et du rendu à jour.

## Mesuré (navigateur sans GPU, `renderer.info`)
- Ciel réaliste : **2 appels de rendu, 1 triangle** ; 1 appel sous un ciel couvert ; **pire cas 3 appels** (orage avec éclair, ou pluie→neige). Style plat : 2 à 4. Cible ≤ 6 tenue.
- Préchauffage : passage en vue intérieure **+0 programme, 8 ms** au pire ; sans préchauffage **+2 programmes, un rendu de 882 ms** (la pause de la v17).
- Streamer : ~2 000 m de conduite, géométries stables (pas de fuite), aucun programme compilé en route.

## Contrôles faits
Démo, jeu modèle amélioré et page d’aperçu chargés sans erreur console ; captures relues pour les huit états météo, le crépuscule, la nuit, la lune, l’éclair figé à l’instant du flash (tracé visible, tonnerre reçu avec le bon retard et le bon azimut), le style plat en vue de dessus, les sorties linéaire / sRGB / sRGB+ACES, le changement de palier en cours de partie. Vrai Three r128 sous Node : lots d’instances, fusion, LOD, pertinence, calage des ombres, machine à états de la météo (transitions, sol mouillé/sec, mode auto sur 4 h de jeu, même graine = même météo).
**Bogues trouvés par ces tests et corrigés** : couleurs par instance perdues (tampon à taille nulle avec Three r128) ; ciel mauve en sortie sRGB ; décor coupé net à l’horizon ; pluie invisible (directive de shader mal placée) ; éclair qui tombait derrière la caméra ; nuit sous les nuages quasi noire ; brouillard et pluie mal placés en vue de dessus.

## Demandes ouvertes (`docs/requests/`, pour d’autres IA)
- `3-chef-template-ciel.md` : remplacer `games/_template/game.js` par la version fournie.
- `3-1-couleurs-origine.md` (vers le noyau) : confirmer `ctx.origin.toWorld(0,0)` ; prévenir si un tone mapping est activé.
- `3-chef-contrat-ajouts.md` : inscrire les ajouts rétro-compatibles (dont la météo) au contrat, version mineure.

## Écart à la mission
Le disque et le halo du soleil sont dessinés dans le shader du ciel et non avec un « sprite » : même rendu, sans grand additif plein écran et sans appel de rendu en plus.
