# Journal du contrat

## 1.0.0 — 2 décembre 2026
Version initiale : `ctx`, `defineGame`, entrées par actions, sauvegarde/réglages, UI, ciel, rendu, véhicules/personnages/effets, ressources, événements.

## 1.1.0 — noyau v1
Ajouts rétro-compatibles : couleurs (`color`, sortie sRGB), origine flottante complète, entrées (réassignation mémorisée, manette, souris verrouillée, `describe`), sauvegarde de secours, réglage `fpsCap`, chargeur (type audio, `warm` réel, erreurs lisibles, libération), performances (paliers, résolution adaptative, `schedule` annulable, F3), audio procédural, événements `core:contextlost` / `core:contextrestored`, `boot()` peut renvoyer `null`. Détails : demandes `1-chef-*.md`.

Ajouts rétro-compatibles de la mission 3 (rangés dans la même version 1.1.0) : `createSky` (options et retours étendus, météo `sky.weather` à 8 états, événements `sky:phase` `sky:weather` `sky:lightning` `sky:thunder`, `attachSkyDebug`) ; rendu (`createStreamer` étendu, `createRelevance.isRelevantXZ/weight`, `warmCameraModes` asynchrone, nouveaux outils `createInstanceBatch` `mergeStatic` `createLod` `createSpatialGrid` `disposeObject`). Référence détaillée : `common/sky/AGENT.md` et `common/render/AGENT.md`.

## Son désactivé (3 décembre 2026)
Décision de Noé : aucun son dans aucun jeu pour l'instant. `ctx.audio` garde la même API mais ne fait rien (aucun contexte Web Audio, aucune erreur) ; les réglages de volume sont retirés (noyau et écran des réglages). Rien à changer dans les jeux, qui ne doivent plus jouer de son eux-mêmes.

## 1.2.0 — 6 décembre 2026
Ajouts rétro-compatibles : **monde commun** `common/world/` (`createWorld`, niveaux de qualité `max`/`standard`/`light`, `surface`, `groundAt`, voir `CONTRACT.md` § 10 ter) ; **module véhicules, personnages, effets** de la mission 4 (`createVehicle`, `createPerson`, `createCrowd`, `fx.*`) ; **`legacySave`** (reprise unique d'anciennes clés) ; `createSettings` et `createSave` exportés ; `audio.beep` muet ; `createPanelCycle` dans `common/ui`. Modules à venir : `common/creatures/` (animaux, monstres) et `common/stunts/` (sauts, tricks).

## 1.3.0 — 7 décembre 2026
Ajouts rétro-compatibles : **créatures** `common/creatures/` (animaux, monstres par biome, araignée géante ; voir `common/creatures/AGENT.md`) ; **cascades** `common/stunts/` (`createStuntTracker`, `createAirControl`, `createStuntHud`, événements `stunts:*`, argent ; voir `CONTRACT.md` § 10 quinquies et `common/stunts/AGENT.md`) ; **écran-titre commun** `createTitleScreen`, `icon`, `PALETTE` (`CONTRACT.md` § 10 quater). `world.surface()` renvoie `'road'` sur les routes.
