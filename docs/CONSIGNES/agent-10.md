# Consignes agent 10

**Rôle :** NOUVEL AGENT — Chaos Road : triches et déblocages (`games/goofy/ui/cheats-ui.js`, `ui-1.js`, `ui-2.js`, `save/`)

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Ta mission détaillée et l'historique sont dans `docs/TRAVAIL/agent-10.md` (`docs/TRAVAIL/` pour les agents 10 à 14 : crée-le si besoin).

## Tes tâches, dans l'ordre (la première non faite)
1. Menu triche « tout débloquer » : toutes les voitures, armes, améliorations, Bolide X, modes
2. Plus d'options de triche : heure et météo (`GS.sky`), invincibilité, vol permanent, apparition de véhicules, argent jusqu'à 10 M (garde `1e7`)
3. Menu triche aussi dans Libre (se balader, météo) : demande les points d'entrée à l'agent 13
4. Sauvegarde : « Effacer la partie » remet tout au départ

Quand tout est fait : écris-le en tête de `LIVRAISON.md` et demande une nouvelle liste au chef. Dernière mise à jour du chef : 21 déc.

## Mission ajoutée le 21 déc. : refonte des menus (retour de Noé, voir `docs/NOE/DICTEES/2026-12-21-aprem-menus-docs-reponses.txt`)
Tu es l'agent des menus (avec l'agent 6 pour le code de `games/goofy/ui/`). Ce que Noé veut :
1. **Cohérence** : tous les menus (pause, boutique, garage, triches, options, accueil) ont la même largeur, la même hauteur de base, les mêmes boutons ; aujourd'hui l'un est large, l'autre haut, l'autre carré.
2. **Menu triches = un vrai menu normal**, au même style que les autres (capture de Noé : barre violette parasite en haut, lignes « mouvement réduit » qui traversent le menu, titre qui déborde, description coupée). Corrige-le.
3. **Zones qui défilent** : on doit voir qu'on peut scroller (barre visible, dégradé en bas).
4. **Textes inutiles à supprimer** : « le jeu est en pause, Échap ou Reprendre pour continuer », « touches 1, 2, 3 ou gauche-droite puis Entrée », « La route infinie… ». Moins de texte, que l'utile.
5. **Cartes de l'accueil** : pas de zoom au survol ; l'image suit un peu la souris (parallaxe légère). Les images des cartes seront refaites par Noé avec un générateur d'images : prévois juste des emplacements propres.
6. **Accueil** : bouton Réglages moins noir, plus petit, fond non noir ; les deux boutons de téléchargement (jeu en ligne / zip) doivent être clairement différents ; place « Mettre à jour le jeu » et ces boutons en haut.
7. Vérifie avec de vraies captures d'écran (taille 1440×900 et 1280×720 et téléphone). Pas de style « IA » (verre dépoli, néon, étiquettes en majuscules espacées).
