# Livraison — vague B, agent 6 (interface) : issue #33

Base : `main` téléchargée au début de cette vague. Mon dossier, selon `OWNERS.md` : `common/ui/`, `menu/`. Je n'ai rien écrit dans `common/core/` (désormais mission 1).

## Les trois tâches de l'issue #33

1. **Tokens et titre cohérents (Libre vert, Goofy violet, Arcade jaune)** — vérifié dans `tokens.css` : `arcade` jaune `--rw-yellow`, `libre` `#5fc58a`, `goofy` `#a777ff`. Trouvé et corrigé : le liseré d'accent du bouton principal de l'écran-titre était presque invisible sur le fond bleu de Libre. Épaissi de 0,45 à 1,1 × `--u`. Captures avant/après pour les trois thèmes.
2. **Aider Goofy et Libre à brancher l'écran-titre commun** — le composant est vérifié : un vrai clic sur « Jouer » appelle `onPress`, `hide()` masque l'écran. Exemple complet de branchement ajouté dans `common/ui/AGENT.md` (section « Brancher l'écran-titre dans un jeu »). Demandes Goofy et Libre mises à jour (`docs/requests/10-goofy-design.md`, `10-libre-design.md`) avec les points à trancher par Noé.
3. **Zip et LIVRAISON.md** — ce fichier et le zip.

## Changements dans le zip

- `common/ui/AGENT.md` : écran-titre (retour de `show/hide/remove`, liseré à 1,1 × `--u`), exemple de branchement.
- `common/ui/screens.css` : liseré du bouton principal de l'écran-titre à 1,1 × `--u`.
- `docs/requests/10-goofy-design.md`, `10-libre-design.md` : mise à jour (exemple, points à trancher).

Aucun autre fichier n'a changé dans `common/ui/` ou `menu/`.

## Vérifications

- Clic souris réel sur « Jouer » : `onPress` appelé une fois ; `hide()` masque l'écran.
- Captures des trois thèmes (écran-titre) avant/après le liseré : le liseré est lisible sur les trois fonds.
- Menu, Libre, Goofy et Arcade se chargent sans erreur console (sur la version finale, sans campagne de tests).
- `precache.json` contient déjà `title.js`, `panels.js`, `icons.js`, `screens.css` et `tokens.css`.
- `docs/DESIGN.md` ne mentionne plus « Goofy orange ».

## Points à trancher (Noé)

- Goofy : garder l'aperçu de la voiture à droite de l'accueil, ou le déplacer ?
- Libre : faut-il un accueil avant le monde, ou seulement un bouton « Menu » en pause ?
- Bouton principal de l'écran-titre : face sombre avec liseré d'accent (choix actuel), plutôt que face accent pleine.

## Hors de mon dossier

- Goofy et Arcade doivent encore migrer leur accueil (demandes `10-goofy-design.md` et `10-arcade-design.md`).
- Le sous-titre « ROAD WORLD » d'Arcade et son bouton « Menu » sont dans `docs/requests/9-7-*`, à Arcade.
