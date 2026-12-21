> Retours de Noé du 6 décembre : voir `docs/NOE/RETOURS-NOE-6DEC.md` (classés par agent).

# Tout ce que Noé a demandé (à jour au 2 décembre 2026 ; retours du 6 décembre : `RETOURS-NOE-6DEC.md`, tâches en cours : `CONSIGNES-VAGUE-B.md`)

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


## Retours de Noé après le premier test (3 décembre 2026)
**Pour les trois jeux**
- **Aucun son** pour l'instant, dans aucun jeu, et plus de réglages de son. Le son reste la priorité la plus basse.
- Flammes de capot : mieux que la fumée, mais pas encore bonnes (mission 4).
- Déformation de la carrosserie : moche, à refaire ou à retirer tant qu'elle n'est pas belle (mission 4).
- Plus de variété dans les véhicules croisés (pas la même voiture que le joueur).
- Ciel, météo et mode vol : très bien, à garder tels quels.
- Vignette d'Arcade du menu : la voiture rouge est dans la voiture de police, à corriger (mission 2).

**Goofy**
- Vue intérieure à retravailler : voir le paysage, retirer l'écran inutile, un seul compteur d'argent.
- Sapin (désodorisant) : un seul, accroché au rétroviseur intérieur, qui bouge dans les virages ; rien d'autre autour.
- Design aligné sur le menu (interface `common/ui`, thème `goofy`), pas un autre jeu.
- Système d'étoiles de police : à décider avec Noé (pas sûr de le garder).
- **Page de triche** (`games/goofy/cheats.html`), ouverte par un bouton discret dans les réglages : 1 million, vitesse au choix, etc. **Goofy seulement.** Libre et Arcade n'ont aucune triche intégrée.

## Esprit de Goofy (Noé, 3 décembre 2026)
Goofy est un jeu **pour le fun, sans réfléchir** : simple, on peut tricher, on fait n'importe quoi (comme le mode créatif de Minecraft où l'on brûle les villages, ou GTA avec des codes de triche : voler des voitures, tout exploser, balles explosives). Innover un peu, pas trop ; design cohérent avec le reste de Road World.
## Icône
La grande icône est belle, mais illisible en petit : prévoir une version simplifiée (une grosse voiture, sans lettres ni personnage) pour 16 à 64 px et le favicon.

## Retours de Noé et de ses amis après la mise en ligne de `next` (4 décembre 2026)
**Fait par le chef** : menu (phrase « Trois jeux de conduite… » supprimée, bouton hors connexion déplacé sous les tuiles : l'en-tête ne se casse plus), écran des réglages sur une colonne (plus de débordement), compteur d'argent du HUD plus petit.
**Pour tous les jeux**
- **Touches classiques** : se déplacer / conduire avec **Z Q S D** (et les flèches), comme dans tous les jeux ; à pied aussi. Voir `AGENTS.md`.
- **Feux arrière** sur les véhicules (mission 4 et jeux qui ont leurs propres modèles : Arcade, Libre).
**Libre**
- Vue à la première personne mal faite : **pas de plafond** (pavillon), on ne voit pas bien ; à refaire avec la mission 4.
**Goofy**
- Touche **G** : **retirer le screamer** ; garder les effets de couleurs (disco, etc.).
**À éclaircir avec Noé** : « énormes … aux PNJ, deux fois leur taille » (remarque d'un ami, à préciser) ; « il y a des marins ».
