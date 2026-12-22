# Consignes agent 10

**Rôle :** menus et triches. Tu écris dans `games/goofy/ui/`, `games/goofy/cheats.html`, et tu ajoutes des règles **à la fin** de `common/ui/screens.css` pour les menus. Garage, HUD et manette restent à l'agent 6 (demande-lui par `docs/requests/`). La page d'accueil est à l'agent 11.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Les mots de Noé : `docs/NOE/DICTEES/2026-12-21-aprem-menus-docs-reponses.txt`.

Déjà fait (ne le refais pas) : « tout débloquer », météo, heure, vol permanent, apparition de véhicules, argent jusqu'à 10 M (garde `1e7`).

## Tes tâches, dans l'ordre (la première non faite)
1. **Menu triche = un vrai menu** au même style que les autres. Aujourd'hui : les lignes du menu pause transparaissent et traversent le panneau, le titre déborde, la liste des véhicules est une liste blanche du navigateur, un message passe par-dessus le HUD.
2. **Onglet choisi** : le chef a retiré la barre violette du menu pause (lot 81) ; applique le même état partout (boutique, garage, triches).
3. **Défilement visible** : on doit voir qu'on peut faire défiler (barre visible, dernière ligne coupée proprement). La liste des commandes est le premier cas.
4. **Même gabarit** pour tous les menus de jeu (pause, boutique, commandes, réglages, triches) : même largeur, même hauteur, mêmes boutons.
5. **Textes inutiles à retirer** (la phrase du menu pause est déjà retirée ; cherche les autres). Seulement l'utile.
6. **Exporter / importer ma sauvegarde** dans les Réglages de Chaos Road (Noé : oui). Le noyau a `export/import`, la migration est dans `games/goofy/save/migrate.js`.
7. **Menu triche de Libre** : une première version existe (`games/libre/cheats/`, agent 5) ; aligne son style avec l'agent 13.

Noé joue sur ordinateur : pas de version téléphone à faire. Vérifie par de vraies captures en 1440×900 et 1280×720. Zip : `agent-10_(description)_AAAA-MM-JJ_HHhMM.zip`.
