# Livraison — Agent 1 : commandes (A, Tab, voler)

## MESSAGE POUR LE CHEF
- Fait : (8) A = avancer sans arrêt, Tab = turbo (comme Maj), E = voler.
- Blocage : aucun. Demande à l'agent du noyau : libellés des deux nouvelles actions (`docs/requests/1-core-libelles-commandes.md`).
- Assets : aucun besoin.

## Fait (vu à l'écran, aucune erreur console ; check-imports OK)
- **A** : la voiture (ou le personnage à pied) avance sans arrêt ; se coupe avec A, S/↓ ou Espace. Pas en vol.
- **Tab** : turbo, identique à Maj (le navigateur ne change plus de zone : Tab est bloqué par le noyau).
- **E** : voler / atterrir (re-appuie). Z/S vitesse, Espace monter, X descendre, Maj/Tab pour aller plus vite. Utilise le vol de `common/vehicles` (relief respecté, jamais sous le sol). Aucune cascade et aucun argent en vol (sinon ce serait une triche) ; le compteur de cascades est remis à zéro à l'atterrissage. Descendre de la voiture coupe le vol et l'avance automatique.
- Aide en bas de l'écran mise à jour.

## À savoir
- Je n'ai pas conduit en vrai (Chromium sans GPU) : vol, A et turbo vus à l'écran, pas ressentis. Vitesse max en vol réglée par `common/vehicles` (120, 260 avec turbo) : dis-moi si c'est trop.
- Pas mesuré sur un vrai M1.
