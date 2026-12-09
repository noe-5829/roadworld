# Travailler à plusieurs (agents et humains) sans conflit

## Principes
- **Un dossier, un propriétaire** (`OWNERS.md`). Tu n'écris que chez toi. Zéro fichier partagé en écriture libre.
- **Le contrat est le seul point de rencontre** (`docs/CONTRACT.md`). Tu codes contre le contrat, pas contre le code des autres.
- **Les modules communs sont maintenant livrés** (`common/*/index.js`) : lis leur `AGENT.md` et utilise-les ; ne réécris pas ce qu'ils font. Ne modifie jamais le stub d'un autre ; ton jeu doit marcher avec le stub *et* avec la version finale.
- **Le chef (Claude) fusionne.** Il copie les dossiers livrés dans le dépôt principal. Comme les dossiers sont disjoints, il n'y a pas de conflit de fusion.

## Pour des amis avec leur propre IA
1. Clone le dépôt, crée une branche : `agent/<mission>-<sujet>` (ex. `agent/5-libre-cascades`).
2. Ton IA lit `AGENTS.md`, `OWNERS.md`, le `AGENT.md` du dossier concerné. Elle ne modifie que ce dossier.
3. Pour toute modification hors de ce dossier : écris `docs/requests/<de>-<vers>-<sujet>.md` (voir ci-dessous). Ne touche pas aux fichiers des autres.
4. Ouvre une *pull request* vers `main` : un seul dossier propriétaire par PR. Le chef (ou Noé) relit et fusionne.
5. Message de commit : `<dossier> : ce qui change` (ex. `common/sky : nuages animés`).

## Demandes entre missions (`docs/requests/`)
Un fichier par demande, nommé `<de>-<vers>-<sujet>.md`, contenant : **contexte**, **besoin** (API souhaitée), **urgence** (bloquant ou confort), **état** (`ouverte`/`acceptée`/`faite`). Le destinataire (ou le chef) répond en ajoutant une ligne `RÉPONSE :`. Personne n'édite la demande d'un autre à part cette ligne.

## Versions et changements cassants
`API_VERSION` (SemVer) dans `common/core/api-version.js`. Ajout rétro-compatible = mineure. Changement cassant = majeure, décidé par le chef, noté dans `docs/CONTRACT-CHANGELOG.md`, avec une période où l'ancienne forme reste acceptée.

## Définition de « terminé » (pour une mission)
1. Les livrables listés dans le `AGENT.md` sont là, et l'API publique du contrat est respectée.
2. La page `games/_template/index.html` (ou ton jeu) se charge **sans erreur dans la console**.
3. Aucun fichier hors de ton dossier n'a été modifié.
4. Les ressources ajoutées sont inscrites dans `assets/licenses/SOURCES-ET-LICENCES.md` (nom, auteur, licence, URL).
5. Ton `AGENT.md` est à jour : ce qui est fait, ce qui reste, les pièges, la consommation attendue.
6. **Pas de tests exigés** (consigne de Noé). Relis ton code avant de livrer.

## Livraison
Dépose le dossier modifié (et seulement lui) : zip ou branche. Joins un court `LIVRAISON.md` : fait / pas fait / demandes ouvertes.
**Durée de vie du zip : 72 h.** Noé Project Manager le supprime automatiquement ; livre un zip complet et autonome, sans renvoyer à un zip précédent.
