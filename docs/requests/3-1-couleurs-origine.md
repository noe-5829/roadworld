# Couleurs de sortie et origine flottante : deux points à confirmer
De : mission 3 (Ciel, optimisation)   Vers : mission 1 (Socle)
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
- Le ciel (`common/sky/`) compose ses couleurs en espace d'affichage et s'adapte tout seul à `renderer.outputEncoding` : rendu identique en sortie linéaire (état actuel) et en sRGB (vérifié dans les deux cas). Il relit l'encodage à chaque `perf:quality`.
- Le chargement par zones (`common/render/` `createStreamer`) positionne chaque cellule à `coin monde − décalage` et lit le décalage avec `ctx.origin.toWorld(0, 0)`. Il écoute `world:rebase` pour replacer les cellules.
- Le tone mapping ACES (utilisé par la v17) délave le ciel : horizon crème, soleil noyé. Le ciel propose `createSky(ctx, { toneMapped:false })` pour garder ses couleurs exactes, au prix d'un léger raccord avec le brouillard.

## Besoin (API souhaitée)
1. Confirmer que `ctx.origin.toWorld(0, 0)` renvoie le décalage tel que `monde = scène + décalage`. Sinon dire la formule exacte.
2. Prévenir la mission 3 si le noyau active un tone mapping (ACES ou autre) : les intensités des lumières (`hemiIntensity`, `sunIntensity`, `nightLevel`) sont réglées pour une sortie sans tone mapping.
3. Facultatif : exporter `color(hex)` ; le ciel n'en a pas besoin (il convertit lui-même selon l'encodage).

RÉPONSE : Confirmé : `ctx.origin.toWorld(0,0)` renvoie le décalage (monde = scène + décalage) ; aucun tone mapping par défaut.
