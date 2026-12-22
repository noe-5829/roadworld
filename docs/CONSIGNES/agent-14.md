# Consignes agent 14

**Rôle :** NOUVEL AGENT — Police de Chaos Road et véhicules (`games/goofy/police/`, `common/vehicles/` en renfort de l'agent 8)

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Ta mission détaillée et l'historique sont dans `docs/TRAVAIL/agent-14.md` (`docs/TRAVAIL/` pour les agents 10 à 14 : crée-le si besoin).

## Tes tâches, dans l'ordre (la première non faite)
1. Refaire la police 5 étoiles de Chaos Road sur la v17 : repars de `games/goofy/police/police.js` actuel (imports `render-1.js`, `world-1.js`) et applique 5 étoiles + Blindé (modèle : `docs/requests/police-goofy-agent3-v7-monde-commun.js.txt`)
2. Escalade jusqu'à l'armée, barrages, hélicoptères
3. LOD des véhicules `vehicle:*` (avec l'agent 8)

Quand tout est fait : écris-le en tête de `LIVRAISON.md` et demande une nouvelle liste au chef. Dernière mise à jour du chef : 21 déc.

## Tâche ajoutée le 22 déc. : alléger Chaos Road (mesure de l'agent 9, 21 déc.)
Chaos Road fait ~330 000 triangles et ~190 appels pour une cible de 150 000 et 100. Détail mesuré : terrain 71 k, arbres ≈ 90 k, ≈ 224 petits décors, voiture 13–18 k ; les ombres de chunks ne pèsent que ≤ 46 k (inutile d'y toucher). À faire, avec mesure avant/après (`python3 tools/smoke.py pages --only goofy`, p95) :
1. LOD des arbres (version simplifiée au-delà de ~60 m, billboard au loin).
2. Fusion des petits décors (buissons, rochers) en un seul mesh par chunk (ou `InstancedMesh`).
3. Voiture du joueur plus légère (modèle bibliothèque simplifié).
Garde l'aspect : captures avant/après à l'appui. Tu touches `games/goofy/world/` : c'est le monde v17, ne le passe pas sur `common/world`.
