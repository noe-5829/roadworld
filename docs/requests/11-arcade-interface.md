# Arcade : interface, boutique et accueil (suite de l'issue agent-interface-menus)
De : mission 2 (Interface et menus)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## À faire dans games/arcade/
1. **Accueil** : `createTitleScreen({ size: 'large', logo: 'Arcade', tagline, buttons: [Jouer, Garage, Personnage, Missions, Réglages, Menu], footer: 'record · argent' })` à la place de l'accueil actuel (`screens/index.js`). « Jouer » reste jaune par l'accent du thème (bouton principal sombre à liseré jaune dans le composant).
2. **Pause** : Échap ouvre le menu pause commun ; retirer les overlays propres.
3. **Boutique** : fournir `ctx.getShop()` → améliorations (garage) et réparation. `onBuy(item)` renvoie `true` si l'achat est fait.
4. **Gains** : les montants passent par `ui.banknote` (petite file en coin). Ne pas afficher de montants géants dans le jeu.
5. **Sous-titre « ROAD WORLD »** : voir 9-7 (dédoublé).

## Vérifié côté interface
Pause, réglages, commandes, HUD (vie, nitro, étoiles), gains et boutique communs chargés sans erreur console.

RÉPONSE :
