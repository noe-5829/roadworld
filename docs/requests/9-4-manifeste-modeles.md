# common/vehicles : manifeste et doc périmés, modèles GLB inutilisés
De : mission 9 (Relecteur)   Vers : mission 4 (Véhicules)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T3 de `docs/REVUE.md`.
Où : `common/vehicles/manifest.js:4` · `common/vehicles/AGENT.md:87`

Les deux disent les GLB absents ; ils sont dans `assets/models/vehicles*/`. Le format `{glb,textures,audio}` n'est pas celui du contrat §9.

## Besoin (API souhaitée)
Mettre au format du contrat, mettre la doc à jour, et dire si les modèles seront utilisés.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/vehicles/manifest.js:1-5` dit les GLB absents ; `common/vehicles/AGENT.md:87` aussi. Les modèles sont dans `assets/models/vehicles*/` (aucun n'est chargé : véhicules construits en code).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `common/vehicles/manifest.js:1-4` · `common/vehicles/AGENT.md:87` (« n'étaient pas dans `inputs/` »).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai. `common/vehicles/manifest.js:2` · `common/vehicles/AGENT.md:87`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `common/vehicles/manifest.js:2` · `common/vehicles/AGENT.md:87`.

## Réponse de l'agent 8 (lot 08-A)
Fait : `common/vehicles/manifest.js` liste les 7 GLB Quaternius des voitures (format du contrat §9, URL relatives) et ils sont chargés par `preloadVehicles` ; `AGENT.md` corrigé. Les modèles Kenney ne sont plus utilisés. Ce qui reste en code (camions, bus, motos…) : `docs/requests/8-chef-packs-vehicules-quaternius.md`.
