# Livraison — Agent 1 : nuits (jour plus court, nuit rapide, ciel qui bouge)

## MESSAGE POUR LE CHEF
- Fait : (12) cycle jour/nuit de Libre réglé sans toucher à `common/sky/` : j'utilise ses options `dayLengthSec`, `plan` et `weatherAuto`.
- Blocage : aucun. Rien à demander à l'agent 5 pour cette étape (son API suffisait).
- Assets : aucun besoin.

## Fait (`games/libre/game.js`)
- Cycle de **10 min** (avant : 16 min 40). Jour ≈ 5 min, **tombée de la nuit ≈ 1 min** (17 h → 19 h), **nuit noire ≈ 3 min** (19 h → 4 h 30), aube ≈ 1 min.
- Vérifié : l'heure ne recule jamais (courbe monotone de `common/sky/plan.js`) ; vu à l'écran de 17 h 50 (ciel orange) à 20 h (nuit étoilée), aucune erreur console ; check-imports OK.
- Le ciel change souvent : météo automatique toutes les 100 à 280 s (avant : réglage par défaut).
- L'heure est toujours sauvegardée ; `?hour=` et `?weather=` fonctionnent comme avant.

## À savoir
- Réglages en tête de `game.js` (`NIGHT_CYCLE`, `NIGHT_PLAN`) : dis-moi « nuit plus longue » ou « jour plus court » et je change les chiffres.
- Pas mesuré sur un vrai M1.
