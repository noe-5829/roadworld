# Goofy (agent 2) — livraison 2 : le monde commun

## MESSAGE POUR LE CHEF
**Goofy tourne maintenant sur `common/world/`** (le monde de Libre) : relief, biomes, végétation, routes, villages et villes ne viennent plus de l'ancien monde de la v17 (supprimé de `games/goofy/world/`, remplacé par une petite couche de traduction `world/world.js`). Tout ce qui est propre à Goofy est conservé : voiture qui évolue, monstres de biome, araignée, boss déclenchés, météores, chaos total, canon, Bolide X, thème violet, progression. **Budget respecté** : mesure du testeur (`tools/smoke.py pages --only goofy`) = **0 erreur, 123 appels de rendu, 110 000 triangles** (p95) ; avant : 224 / 405 000, et à l'origine 437 / 1,16 M. `check-imports` OK. **Pas encore fait** : armes, physique et vol de Libre, pause Échap avec onglet Boutique, HUD (barres, étoiles) — inchangés depuis la livraison 1.

## Ce qui change dans le jeu
- Départ sur la grande route centrale du monde commun, au sec, hors village. Coordonnées **absolues** (plus d'origine flottante). Les collisions (arbres, rochers, bâtiments) et le relief de la voiture viennent de `world.vehicleWorld()` ; les collisions de la police, du joueur à pied et du vol turbo passent par `world.push`.
- Le **trafic** et la **police** roulent sur les grandes routes du monde commun.
- **« Réparer en station »** devient **réparer dans un village ou une ville** (les stations-service de la v17 n'existent plus).
- Rayon de chargement réglé par le palier de performance du noyau (`ctx.perf.tier`).
- Chargement : le décor autour du départ est construit **avant** que « Jouer » s'allume. Les modules de Goofy sont regroupés par dossier (30 fichiers → 24 groupes) et `index.html` précharge les 126 modules de la page (`modulepreload`, régénérable par `games/goofy/make-preload.py`). Le nombre de requêtes monte (146) parce que le monde commun apporte ses propres modules, mais elles partent toutes en parallèle ; la page est prête en ~1,3 s dans mon navigateur (mesure sans carte graphique, donc à confirmer).

## Perdu avec l'ancien monde (à savoir)
- La **circulation et les passants de la ville** de la v17 (voitures de ville, piétons, compteur « personnes écrasées » alimenté par eux), les structures animées (éoliennes) et les stations-service. Le monde commun a ses propres villes (bâtiments avec collisions) mais pas ces habitants.
- Le **ciel** reste celui de la v17 (pas `common/sky`).

## Demande à l'agent 1 (monde)
- **Biome manquant** : le monde commun n'a pas la **Toundra** de Goofy comme biome distinct (steppe froide et plate, à basse altitude) ; je la rattache à `snow`. Si elle doit exister à part, ajoute-la à `common/world` (`biomeAt`).
- Passants et circulation dans les villes : voir si `common/people` (foule) peut les fournir.

## Vérifié
Navigateur sans accélération graphique (jeu très ralenti) : chargement, conduite ZQSD, vol, turbo, marche à pied (touches), achats, évolution, garage, panneaux H, effacement, monstres qui mordent, tests dans la forêt, la savane, la taïga et une ville (conduite à 120 km/h dans la ville, sans erreur). Dans ce navigateur, les villes se construisent lentement : je n'ai pas pu juger visuellement les bâtiments ni les « trous » de chargement. **Sensations, vitesses réelles et villes à confirmer sur une vraie machine.**
