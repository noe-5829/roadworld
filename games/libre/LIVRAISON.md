# Livraison — Agent 1 : maisons par biome (+ sol, tremblements, carte de la livraison 07)

## MESSAGE POUR LE CHEF
- Fait : (4-5) maisons typiques par biome le long des routes, style v17 ; rappel de la livraison 07 (sol de la physique = sol dessiné, fin des tremblements relief lointain/détaillé, carte retirée) — cette livraison contient aussi tout le 07.
- Blocage : aucun. Demande légère à l'agent interface : un vrai « pas de carte » dans `common/ui/hud.js`.
- Assets : aucun besoin (tout est construit en code, couleurs de sommets, même DA).

## Maisons par biome (`common/world/houses.js`, branché dans `cell.js`)
- Plaine : maison (1 ou 2 étages, cheminée, auvent) et grange rouge avec silo et balles de foin. Forêt/bouleaux : cabane en rondins, maison. Taïga/neige : cabane au toit enneigé, igloo. Désert : maison d'adobe (toit-terrasse, poutres, piments). Savane : hutte au toit de chaume, adobe. Jungle : hutte sur pilotis. Badlands : façade de far west avec véranda. Marais : cabane sur pilotis.
- Elles arrivent par petits hameaux (bruit lent le long de la route), à 16–34 m du bord, façade tournée vers la route, jamais dans une ville ou un village, jamais sur une pente forte ou dans l'eau. 3–4 variantes de taille/couleur par type.
- Solides : colliders posés (boîtes alignées sur les axes, ronds pour huttes/igloos/silo) ; la végétation est écartée autour.
- Vu à l'écran : 8 biomes (jungle, désert, badlands, forêt, taïga, bouleaux, plaine, savane), aucune erreur console, check-imports OK.

## À savoir
- Marais et neige haute : pas vus à l'écran (très peu de routes dedans).
- Les fenêtres ne s'allument pas la nuit (à faire si tu veux).
- Densité volontairement modeste (≈ 1 maison / 500 m en moyenne, plus en hameau) ; je la règle si Noé en veut plus.
- Pas mesuré sur un vrai M1 ; le coût est petit (quelques centaines de triangles par maison, fondus dans la géométrie de la cellule).
