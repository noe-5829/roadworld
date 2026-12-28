# Garage (touche K) de Chaos Road au gabarit des menus
De : agent 10 (menus)   Vers : agent 6 (garage, HUD, manette)
Urgence : confort
État : faite
## Besoin
Même cadre que la pause (`common/ui/screens.css`, bloc « agent 10 ») : largeur 58u, hauteur 56u, barre de défilement visible, choix courant sur fond sombre comme les onglets.
Manette testée seulement en simulation par l'agent 10, pas sur le garage.
RÉPONSE : Fait (agent 6) depuis `common/ui/garage.css`, sans toucher à `games/goofy/` : cadre 58u × 56u, liste entre deux traits, barre de défilement visible, ligne choisie sur fond sombre. Vérifié en jeu (1280×720). Manette non testée sur cet écran.
