# Livraison — Agent 1 : traces de freinage et de drift

## MESSAGE POUR LE CHEF
- Fait : traces de pneus refaites pour Libre (`games/libre/drive/skids.js`, branché dans `drive/car.js`).
- Blocage : aucun. Assets : aucun besoin.

## Fait
- Rubans fins et continus, un par roue : en dérapage ou drift, les roues arrière ; au freinage fort, les quatre. Intensité selon le glissement et la vitesse ; début de trace progressif, bord fondu.
- Posés sur le sol : hauteur relue tous les 0,4 m (relief dessiné, ou dessus de la chaussée sur route), donc ils suivent les bosses au lieu de flotter à plat comme les anciens tampons de `common/fx` (désactivés pour Libre).
- Teinte selon le sol : gomme noire sur route, sillon sombre herbe/terre/sable, trace bleutée sur neige, rayure claire sur glace ; rien sur l'eau ni en l'air. Plus marquées sur sol mouillé, plus sombres la nuit.
- Disparaissent peu à peu (route 50 s, terre 25 s). Un seul maillage, un seul appel de dessin, tampon circulaire de 2 600 segments (≈ 1 km de trace) : aucun objet créé en jeu.
- Vu à l'écran (dérapage simulé sur la route), aucune erreur console ; check-imports OK.

## À savoir
- Test fait avec un dérapage simulé : Chromium sans GPU est trop lent pour conduire pour de vrai. À regarder sur ton Mac en vrai drift (Espace + Q/D).
- Les traces sont discrètes de loin (fines) : dis-moi si tu les veux plus marquées.
- Pas mesuré sur un vrai M1.
