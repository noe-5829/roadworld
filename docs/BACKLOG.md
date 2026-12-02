# Tout ce que Noé a demandé (à jour au 2 décembre 2026)

Noé est français, joue sur **PC / MacBook Air M1** (Zen Browser ou Helium), clavier **AZERTY**. Pas de téléphone. Il ne veut **pas de campagnes de tests** : il teste en ligne et dit ce qui ne va pas. Il déteste le design « IA » (verre dépoli, dégradés néon génériques, étiquettes en capitales espacées) : design original, cohérent, avec seulement des infos utiles. Le son est la **priorité la plus basse**.

## Pour les trois jeux
- Vrai **menu principal** (choix des 3 jeux) et vrai **menu pause**, réglages.
- **Nouvelle icône** (la SVG actuelle est « moche ») dans l'esprit de la référence.
- **Optimisation invisible** (voir `PERFORMANCE.md`) : ne charger que ce qui est vu, pas de pause au changement de caméra, pas de monstres/arbres lointains. **Ciel et soleil magnifiques.**
- **Voiture qui se déforme de façon réaliste** ; **plus de fumée qui arrive au milieu de l'écran** → flammes sur le capot.
- Fonctionner sur PC ordinaire ; open source ; jouable dans le navigateur.
- Marche arrière avec S (pas en vol).
- **Jouable hors connexion, toujours** (condition principale de Noé) : bouton « Télécharger pour jouer hors connexion » dans le menu (service worker `sw.js` + `precache.json`, fabriqué par `python3 chef/build_root.py`). Règle pour tous : un jeu ne charge que des fichiers du dépôt, jamais de CDN, de police ou d image distante.

## Libre
Monde ouvert réaliste et beau, un peu GTA/Minecraft : se balader, profiter, **petits easter eggs**, **sauts**, biomes riches (jamais d'arbres roses/violets), villages, bâtiments, **train** (voie ferrée + navette : idée à reprendre avec Noé, aucun code existant), cycle jour/nuit (journée courte, nuit lente). **Sans agents ni police.** Les villes ont plu à ses amis.

## Goofy (Route Infinie)
Version « n'importe quoi » : images sur Gabriel Vatal, boss, explosions partout, météores, Chaos total, canon automatique 100 000 $, Léviathan 1 M$, Moteur renforcé, police rigolote, à pied. **L'âme de Route Infinie** (voir `LEGACY-V17.md`). Easter eggs **qui rapportent de l'argent**. À faire : migrer proprement, supprimer la fumée vers la caméra.

## Arcade (inspirée de Smashy Road: Wanted 2)
Niveaux de recherche (étoiles) et IA de police poussée ; véhicules de police et d'intervention variés (hélicoptères, SWAT, chars…) ; collisions et destruction ; **argent et billets animés** ; **véhicules et personnages à débloquer** (raretés) ; **missions / quêtes secondaires** ; **plein d'easter eggs** ; **sauts** ; sortir de la voiture ; HUD et menus au plus près de la référence ; monde libre où on fait ce qu'on veut : on est poursuivi **si on fait trop de dégâts**.

## Collaboration
Des amis de Noé aideront avec leur propre IA : **zéro conflit** entre versions/dossiers. Noé sauvegarde lui-même chaque version en téléchargeant le zip du dépôt depuis GitHub.

## Plus tard (idées déjà évoquées)
Passerelles entre les jeux (univers partagé « Roadverse » : mêmes villes/garages), multijoueur et classements (nécessitent un service externe, hors GitHub Pages).
