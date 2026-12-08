# Livraison — Libre plus réaliste

## Fait (vérifié à l'écran : pluie de jour, nuit, plein jour ; aucune erreur console)
- **Conduite** (`games/libre/drive/realism.js`) : transfert de masse (le nez plonge au freinage, se relève à l'accélération, la caisse penche dans les virages, ressort amorti), cercle d'adhérence (freiner ou accélérer en virage use le grip), suspension qui suit les bosses et s'écrase aux réceptions (la suspension achetée amortit mieux).
- **Sols** : asphalte sec/mouillé (jusqu'à −34 % d'adhérence, freinage allongé), herbe et terre qui deviennent de la **boue** sous la pluie, neige et sable (réglages de la physique commune, + pneus neige de la boutique).
- **Sol mouillé** : `world.setWetness(w)` (nouveau, `common/world/`) assombrit terrain, routes et lointain ; Libre le branche sur `sky.weather.wetness`.
- **Phares** : lumière plus large et plus longue, plus forte sous la pluie/le brouillard, plus **faisceaux visibles** (2 cônes, 2 appels de rendu) qui ressortent dans la pluie et la nuit.
- **Eau** : vaguelettes (relief fabriqué en code) qui glissent et accrochent le soleil.
- **Végétation** : densité +35 % au niveau `max` (le chargement par morceaux et la baisse automatique si < 30 i/s restent actifs).
- **Caméra** : léger tremblement à grande vitesse (plus fort en boost), petit roulis en virage, champ de vision élargi en boost.
- Pour vérifier : `?weather=rain|clear|fog|storm|snow` et `?hour=22` forcent la météo et l'heure.

## À savoir
- Le moteur de physique reste celui du module véhicules (pas modifié) : la couche réaliste ajuste ses réglages à chaque image. Un vrai modèle de suspension/pneus par roue serait un travail de l'Agent 8.
- Pas mesuré sur un vrai Mac M1 (rendu logiciel ici) : le budget d'appels de rendu ne change presque pas (+2 pour les faisceaux), mais la végétation `max` est à surveiller ; la baisse automatique la réduit si besoin.
- Pas fait : ombres plus fines (réglées par le module ciel), reflets du ciel dans l'eau, marquages de route supplémentaires (il y a déjà ligne centrale et bords).
