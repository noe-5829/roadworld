# Retours de Noé après test en direct (6 décembre 2026, 15 h)

Classés par agent (nouveaux noms, voir `AGENTS-NOMS.md`). Ancienne mission entre parenthèses.

## Général
- Les menus des trois jeux : « incroyables ». Garder **une couleur différente par jeu**. **Orange (Goofy) : à changer** pour une autre couleur.
- Concept compris, « excellente base ». Noé peut fournir des assets, captures, photos : les agents le demandent au chef.
- **Argent et sauts** (Libre et Goofy) : plus on parcourt de route, plus on gagne d'argent ; plus on fait de sauts et plus le saut est long, plus on gagne (compteur de longueur de saut). Les **sauts et tricks** sont une base de Libre et Goofy ; la voiture doit **s'adapter au terrain** (neige ≠ route).
- Animaux : bugués ; il faut des animaux propres, **spécifiques à chaque biome** (un « dahu » en montagne, animaux du désert…).

## Agent 1 — Monde commun + Libre (mission 5)
- Voiture **beaucoup trop lente** (insupportable).
- Un compteur d'argent existe mais on ne voit pas comment gagner : le brancher sur distance + sauts (voir Général).
- Montagnes : beau relief, mais on voit les **triangles** (facettes) : lisser.
- Routes qui **volent** par endroits ; villes de Libre moins bonnes que celles de Goofy.
- Ciel et couchers de soleil : excellents. Garder.
- **Les graphismes de Goofy sont meilleurs** : la base du monde commun reste Goofy (arbres, clôtures, villes, route sans passer à travers les arbres).

## Agent 2 — Goofy (mission 6)
- **Deux panneaux (overlays) prennent tout l'écran**. La touche H doit tourner : les deux → le premier seul → l'autre seul → aucun.
- Léviathan acheté en triche : **impossible de s'en débarrasser** ; il faut pouvoir le retirer (page de triche ou réinitialisation).
- Étoiles de police : plus discrètes.
- Des **villes entières apparaissent d'un coup** et laissent de grands trous : charger plus progressivement.
- Montagnes de Goofy moins marquées que celles de Libre.
- Retrait de la couleur orange (thème).
- Sauts, tricks, longueur de saut → argent.

## Agent 3 — Arcade (mission 7)
- À pied : le personnage ne va pas dans la direction où il tourne.
- Camion rouge et camion à benne orange : bugs.
- **La carte ne se clique pas** : cliquer pour poser des points de destination ; carte plus grande ; **points d'interrogation** pour les easter eggs à découvrir ; **la carte doit toujours être la même**.
- **Transition brutale entre biomes** : à adoucir.
- **Garage** : afficher l'argent ; défilement bugué (véhicules qui se superposent) ; un véhicule possédé s'affiche « en moche » (comme un caddie).
- Véhicules : parfois pas assez rapides, **meurent trop vite** (une voiture est plus solide que ça) ; durabilité à augmenter.
- **Mode spectateur** pour tester (pas un véhicule invincible).
- Tremplins : bien, ils doivent rapporter un peu d'argent. Trop facile de gagner de l'argent (il suffit de prendre un bus).
- « Tirer » : touche pas expliquée.
- Graphismes : « peut mieux faire ».

## Agent 8 — Véhicules, dégâts, personnages, effets (mission 4, toujours là)
- Dégâts : trop fragiles (voir Arcade) ; régler la solidité en `physics` (réaliste / goofy / arcade).
- Voiture trop lente en Libre (vitesse du modèle `realistic`).
- Adhérence selon le terrain (neige, route, herbe, sable).
- Camion à benne orange et camion rouge : défauts de modèle ou de physique à corriger.
- Animaux : s'il peut, des animaux propres par biome (sinon à prévoir avec Noé).

## Décisions de Noé (6 déc., 18 h 45)
- **Arcade = copie la plus proche possible de Smashy Road Wanted 2 en version PC**, dans la limite de la légalité (on reprend le fonctionnement, le style et l'ambiance ; **aucun fichier, nom, personnage ou logo** du jeu d'origine).
- **Mode spectateur d'Arcade** : la voiture normale, **sans dégâts**.
- **Goofy : l'orange est remplacé par un violet.**
- **Animaux** : les agents s'en chargent (animaux simples, stylisés, par biome) ; Noé trouvera un pack plus tard s'il le souhaite.
