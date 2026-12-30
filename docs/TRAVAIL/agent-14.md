# Agent 14 — police et allègement de Chaos Road

## Passation (29 déc., projet en pause)

### Fait (tout est sur `main`)
- Police à 5 étoiles : patrouille, SWAT, BRI, armée ; barrages (4 m de passage), hélicoptère, char, prime de fuite.
- Arrestation à pied et à la portière (1 et 2 étoiles, sans tirs), prison, caution, évasion ; clavier, manette, toucher.
- Conduite : contournement, marche arrière, suivi des rues, pas d'attroupement.
- Allègement : végétation et terrain lointain regroupés, membres et roues identiques regroupés, véhicules simplifiés au loin.
- Plus d'objets instanciés flottants sur 10 km.

Fichiers : `games/goofy/police/` (point d’entrée `police.js`, regroupement des pièces dans `crowd.js`) et `games/goofy/render/batch.js`.

### Derniers chiffres (main du 29 déc., rendu logiciel)
- `smoke.py pages --only goofy`, 3 passes : 63 à 69 appels, 134 k à 150 k triangles, 0 erreur.
- Ville à 5 étoiles, 16 vues : appels médiane 99, max 118 ; triangles médiane 127 k, max 145 k.
- Police 1 à 5 étoiles hors ville : 55 à 98 appels, 133 k à 151 k triangles.

### Pas fini
- 100 appels en ville à 5 étoiles : dépassés sur environ la moitié des vues. Restent surtout la voiture du joueur
  (environ 11 appels, `common/vehicles`) et les effets (environ 7).
- Chargement ≤ 10 s : sur PC lent simulé, menu en 9,3 à 9,8 s (mesure du lot 103) mais 13 à 14 s jusqu'au jeu.
  Essayé et rejeté : ne construire que les tronçons proches avant le menu (`boot.js`) : « Jouer » devenait plus lent.
- Jamais testé sur un vrai PC, ni avec une vraie manette, ni en partie normale (police testée avec voiture invincible).

### Prochaine étape
1. Jouer une poursuite jusqu'à 5 étoiles sur un PC ordinaire : difficulté, fluidité, chargement réel.
2. Alléger la voiture du joueur (avec l'agent 8).

### À savoir
- `police/steer.js` recopie les axes des rues `C_US` / `C_VS` de `world/world-5.js` : les tenir à jour ensemble.
- `police/crowd.js` masque les maillages d'origine et les redessine par lots : une pièce ajoutée à une personne ou à une roue
  après sa première image n'est pas reprise.
- `heightAtPure` (`world-1.js`) est inutilisée : le ciel a sa propre fonction. Supprimable.
- Scripts de test : `docs/reprise/agent-14-outils/` (Playwright, à lancer depuis la racine).
- Aucun travail inachevé qui casserait le jeu : pas de `docs/reprise/agent-14.patch`.
