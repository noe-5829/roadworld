# Retours de Noé, 14 déc. soir (test en ligne de Chaos Road puis Libre)

Priorité : bugs bloquants → Chaos Road → Libre → Arcade (ordre de Noé inchangé). Assets de la bibliothèque d'abord, jamais de code « moche » refait à la main.

## Chaos Road (ex-Goofy)
1. **Triches** : « tout débloquer » (voitures, armes, améliorations, Bolide X, modes), plus d'options. Argent 3 M : fait (lot 49). → agent 6 (UI) + agent 2.
2. **Menus** mieux organisés et plus clairs : choisir/améliorer ses voitures, boutique/garage lisibles. → agent 6 (avec agent 2 pour les données).
3. **Hélicoptère** : le mode vol n'apporte rien et le **boost** ne marche pas. À régler : boost possible en hélicoptère. Sa physique est jugée excellente : ne pas la toucher. → agent 8 / 2.
4. **Mode vol** : quel que soit le véhicule, voler doit aller **plus vite que sur la route**. → agent 8 (physics) + agent 2.
5. **Rareté des voitures** : tri dans le bon ordre commun → rare → épique → mythique → légendaire, avec des couleurs par rareté inspirées de Smashy Road (sans copier). → agent 6 + agent 2.
6. **Nuit trop noire** : on ne voit rien. Éclaircir (lune, ambiance, phares). → agent 5 (ciel).
7. **Météo** dans le menu triche (tous les temps possibles), avec les assets. → agent 5 + agent 6.
8. À très grande vitesse (2000 km/h) : téléportation, et la vie (les « vies ») charge mal. Pas prioritaire, le jeu n'est pas fait pour ça.
9. Utiliser les assets de véhicules de la bibliothèque (dossier `transports/`) : est-ce judicieux ? Réponse attendue de l'agent 8 dans sa livraison.

## Libre
1. **Menu triche dans Libre** (se balader comme on veut, météo). → agent 5 + agent 6.
2. **Touches fléchées** : réservées aux **sauts et figures**, dans tous les jeux. → agents 2, 5, 3 avec agent 8 (stunts).
3. Routes, base du jeu : « on dirait que les bases n'ont pas été posées » ; la voiture se casse trop vite et ne se répare pas toute seule (voulu : réparation payante).
4. **Eau** très buggée (clignote). Jeu qui clignote à chaque chargement. → agent 1 / 9.
5. **Train** : très bien mais très buggé. → agent 1.
6. **Voiture plus maniable** à grande vitesse dans la prairie. Touche Tab : aller plus vite, voiture un peu moins rapide par défaut. → agent 5 / 8.
7. **Supprimer les anciennes maisons moches** (maisons de bord de route codées à la main), utiliser les assets. → agent 1.
8. **PNJ communs** : mêmes personnages dans Libre et Chaos Road (`common/creatures`/people). → agent 7.
9. **Compteur de vitesse non centré** (insupportable) ; compteur de temps inutile (à expliquer ou retirer) ; on ne peut pas quitter le jeu facilement ; on traverse le véhicule en sortant ; la voiture part toute seule après être sortie ; en POV on se sent immense ; en caméra libre les menus disparaissent. → agents 5 et 6.
10. Clic droit = tourner la vue (test, peut-être pas une bonne idée). → agent 5.
11. **Vision** : Libre et Chaos Road doivent évoluer **en parallèle** : ce qui est bien dans l'un passe dans l'autre (code commun dans `common/`).

## À répéter à tous
« Utilisez les assets. » Aucun asset moche d'avant. Les mesures d'adoption sont dans `docs/ASSETS-ADOPTION.md`.
