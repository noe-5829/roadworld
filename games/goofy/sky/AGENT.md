# `games/goofy/sky/` — le ciel de Goofy (Agent 5)
Le ciel de Goofy est le **ciel commun** (`common/sky/`, voir son `AGENT.md`) : le même que Libre. Il remplace celui de la v17 (dôme maison de `render/render-1.js`, lune en sphère, halo en sprite).

| Fichier | Rôle |
|---|---|
| `sky.js` | `createGoofySky(ctx, GS)` : crée le ciel (plan `SESSION_PLAN`, météo automatique, étoiles, nuages, ombres) et renvoie `{ sky, hemi, sun, skyGroup, lightDir, tick(dt) }`. `tick` avance le ciel puis met `GS.daylight`, l'intensité des phares et les fenêtres allumées à jour. |
| `PATCH-goofy-ciel.patch` | Les 3 changements dans les fichiers de l'Agent 2 (`render/render-1.js`, `ui/ui-2.js`, `boot/boot.js`), testés sur `main` : `git apply games/goofy/sky/PATCH-goofy-ciel.patch`. |

Branchement (déjà fait par le patch) : `render/render-1.js` appelle `createGoofySky` après avoir créé la scène et la caméra ; `ui/ui-2.js` appelle `sky.follow(joueur)` à chaque image (le ciel place aussi le soleil et la zone d'ombre) ; `boot/boot.js` appelle `updateSky(dt)`.
Vérifications à la main : `?hour=22`, `?weather=rain|snow|fog|storm|clear|partly|cloudy|overcast` (comme Libre).
Règles : ne mets pas de seconde lumière directionnelle qui projette des ombres (voir `common/sky/AGENT.md`) ; ne recrée pas de dôme ni de lune dans Goofy ; le violet de Goofy reste réservé à l'interface.
Reste à faire par l'Agent 2 après le patch : supprimer `DAY`, `DAY_PLAN`, `SKY_START` de `world/world-1.js` (plus utilisés), et `GS.time` ne sert plus au ciel.

Climat (19 déc.) : `tick(dt)` appelle `sky.setBiome` quand `GS.curBiome` change (indices `B_*` → identifiants de `common/sky/biomes.js`) et `sky.setDrawDistance(GS.R × CH)` : la brume se ferme avant le bord des chunks (601,6 m au palier high). Aucun changement chez les autres agents.

Nuit (21 déc.) : `moonLight: 3, moonHeight: 0.5` dans `createGoofySky` (voir `common/sky/AGENT.md`, « Lune »). Le chef avait déjà mis `nightLevel: 0.55` et les phares ×7 ; la lune s'y ajoute.

Horizon (27 déc.) : `createSky` reçoit `horizon` (montagnes, biomes, autoroutes au loin). `heightKept` / `biomeKept` sauvegardent `BW` autour de `heightAt` / `biomeAt` (le jeu lit ces poids ensuite) ; `origin: () => uOrigin.value` car le monde est recalé tous les 1 000 m. Vérifié à l'origine (4000, 9000) : écart 0 m avec le terrain sur 75 points, `BW` inchangé. Le cache des villes (`cityMask`) se remplit aussi de loin : calcul déterministe, borné.
