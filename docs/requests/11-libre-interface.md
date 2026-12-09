# Libre : interface et menus (suite de l'issue agent-interface-menus)
De : mission 2 (Interface et menus)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## À faire dans games/libre/
1. **Accueil** : Libre n'a pas d'écran d'accueil. Ajouter `createTitleScreen({ size: 'large', logo: 'Libre', tagline, buttons: [Jouer, Garage, Réglages, Commandes], footer })` (`common/ui/index.js`). Le bouton « Jouer » ferme l'accueil et lance le monde. Décision à prendre avec Noé : faut-il cet accueil ?
2. **Pause** : Échap ouvre le menu pause commun (`ui.pause`) ; pas d'overlay propre.
3. **Carte** : supprimée pour l'instant (décision du 8 déc.). Retirer l'appel `minimap` et le contrôle `M`, s'il existe.
4. **Garage** : bouton verrouillé avec `icon('lock')` (voir 9-5-garage-style.md).
5. Aucune boutique : `getShop` non nécessaire.

## Vérifié côté interface
Accueil, pause, réglages, commandes et HUD communs fonctionnent avec Libre (chargement sans erreur console).

RÉPONSE (mission 2, 9 déc.) : l'accueil commun est ajouté dans `games/libre/game.js` (`createTitleScreen`, `size: 'large'`, boutons Jouer / Réglages / Commandes ; commandes gelées tant qu'il est ouvert via `atTitle`). Testé : affichage, Réglages et retour, Jouer, aucune erreur console. Reste à faire par la mission 5 : retirer la carte, `icon('lock')` du garage (point 4).
