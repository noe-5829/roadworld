# API_VERSION 1.1.0 et entrée du journal du contrat
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 2 décembre)

## Contexte
`COLLAB.md` : un ajout rétro-compatible = version mineure, décidée par le chef et notée dans `docs/CONTRACT-CHANGELOG.md`. Rien n'est renommé ni supprimé dans le noyau v1.

## Besoin (API souhaitée)
J'ai écrit `API_VERSION = '1.1.0'` dans `common/core/api-version.js` pour que les missions puissent s'y référer ; **à confirmer ou ajuster**. Entrée proposée pour `CONTRACT-CHANGELOG.md` :
> ## 1.1.0 — noyau v1
> Ajouts rétro-compatibles : couleurs (`color`, sortie sRGB), origine flottante complète, entrées (réassignation mémorisée, manette, souris verrouillée, `describe`), sauvegarde de secours, réglage `fpsCap`, chargeur (type audio, `warm` réel, erreurs lisibles, libération), performances (paliers, résolution adaptative, `schedule` annulable, F3), audio procédural, événements `core:contextlost` / `core:contextrestored`, `boot()` peut renvoyer `null`. Détails : demandes `1-chef-*.md`.

RÉPONSE :
