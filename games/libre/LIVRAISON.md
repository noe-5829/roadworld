# MESSAGE POUR LE CHEF — livraison 21 (vérification du monde commun côté Goofy, branche `goofy-common-world`)

**Demande** : vérifier chargement/déchargement des routes et `terrainAt`/`groundAt` (routes qui disparaissent, sol traversable).

**Fait / constaté** (Goofy de la branche `goofy-common-world` lancé en rendu logiciel, ~3 i/s, sans erreur console)
- Sol : après 5 téléportations (0,0 / 3000,-2000 / -5000,4000 / 800,1200 / retour), `groundAt` = `terrainAt` (à 0,1 m) et la voiture se pose dessus ; la formule `heightAt` s'en écarte de 0 à 0,3 m. La cellule sous le joueur est toujours chargée (0 manque sur 120 mesures en roulant à 40 et 100 m/s).
- Routes : elles sont dessinées par les cellules proches (128 m, rayon ≈ 140–420 m selon `viewDistance`) ET par le relief lointain (`farStreamer`, routes comprises) ; une capture sur autoroute montre la route continue jusqu'à l'horizon. Aucune route disparue observée.
- Limite : devant la voiture, seule 1 cellule proche (≈ 128 m) est prête à 100 m/s en rendu logiciel (jusqu'à 16 % de manques sur la cellule suivante) : à 3 i/s c'est le temps de construction, pas une règle du monde. Sur un vrai Mac, à surveiller si des routes « poppent » à très haute vitesse (nitro) : on pourrait alors élargir `loadRadius` vers l'avant (mon dossier, `common/world/index.js`).
- Le triangle vert près de la route sur une capture est une rampe de cascade du monde commun (voulue).

**Pas fait** : correctif (je n'ai rien trouvé à corriger dans `common/world`). Si « sol traversable » vient d'objets Goofy (animaux, gens) posés avec `surfaceAt`, c'est déjà aligné sur le sol dessiné depuis le lot 22 sur la branche `goofy-common-world`. Un cas précis (coordonnées + vidéo) m'aiderait.
**Bloquant** : aucun. Rien mesuré sur un vrai M1.
