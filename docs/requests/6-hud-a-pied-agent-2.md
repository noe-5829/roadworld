# Demande de l'agent 6 à l'agent 2 (Chaos Road) : HUD à pied

À pied, le compteur « 0 » et la barre de nitro restent affichés (vérifié en jeu, touche F).
Dans `games/goofy/ui/ui-2.js`, envoyer `null` à pied suffit :

    hud.set('speed', GS.onFoot ? null : Math.round(spdH * 3.6));

La barre de nitro suit toute seule le compteur (règle dans `common/ui/hud.css`). La « Vie » reste affichée.
