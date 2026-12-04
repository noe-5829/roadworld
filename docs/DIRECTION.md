# Direction des trois jeux (brouillon du chef, à valider avec Noé)

Idée de Noé (4 déc. soir) : les trois jeux ne se ressemblent pas forcément en graphismes, mais ils sont **intimement liés**. Goofy serait « une version de Libre avec des trucs en plus » (progression, etc.). Rien n'est décidé : ce document sert de base à la discussion.

## Ce qui est déjà commun (acquis)
- Même menu, même interface, mêmes polices, mêmes touches (Z Q S D + flèches), mêmes réglages.
- Mêmes véhicules, personnages et effets (`common/vehicles`, `people`, `fx`), même ciel, mêmes modèles 3D.
- Une sauvegarde par jeu, dans le navigateur.

## Trois pistes pour les lier davantage
A. **Un seul monde, trois façons de jouer.** Libre = le monde en balade calme. Goofy = le même monde, mais avec argent, boutique, boss, délire. Arcade = le même monde, mais en poursuite et missions. Même carte, mêmes villes, mêmes voitures.
B. **Une progression partagée.** Les voitures et couleurs débloquées dans un jeu sont utilisables dans les autres (un « garage commun »), mais chaque jeu garde sa propre sauvegarde de partie. Contradiction possible avec « une sauvegarde par jeu » : à trancher.
C. **Un univers partagé, sans lien technique.** Mêmes lieux, mêmes personnages, mêmes blagues, mais chaque jeu reste indépendant.

## Ce que ça change pour le code
- A demande que Goofy et Arcade **réutilisent le monde de Libre** (`games/libre/world/` à passer dans `common/`). C'est un gros chantier, à faire par un seul agent, avant que 6 et 7 aillent trop loin.
- B demande un module `common/garage` et une clé de sauvegarde commune (contrat à changer).
- C ne demande presque rien.

## Questions ouvertes
Voir `docs/QUESTIONS.md`, section « Direction des jeux ».
