# Livraison — mission 2 : chargeur de modèles (demande à la mission 1)

## Ce qui n'est PAS fait dans mon dossier
La demande touche `common/core/loader.js`, qui appartient à la mission 1 (Socle) selon `OWNERS.md`. Je ne l'ai donc pas écrite dans `main`. Le correctif est proposé dans `docs/requests/10-socle-chargeur-textures.md`, avec le code.

## Ce qui est fait
- **Partage des textures** : prototype hors dépôt, testé sur la vraie page Arcade. 41 requêtes `colormap.png` deviennent 2.
- **Préchargement par priorité** et **cache des modèles** : le cache existe déjà (d'après l'en-tête de `loader.js`) ; le préchargement par priorité est proposé dans la demande, pour les missions 1, 5 et 7.

## Mesures (Arcade, gzip, réseau bridé, dernier octet réseau)
| Version | Rapide (1,6 Mb/s) | Lent (750 kb/s) | Requêtes `colormap.png` | Poids compressé |
|---|---|---|---|---|
| Actuelle | 13,6 s | 27,4 s | 41 (2 uniques) | 1 546 Ko |
| Avec correctif (prototype) | 10,5 s | 20,9 s | 2 (2 uniques) | 1 092 Ko |

Le correctif ne suffit pas seul : sur le réseau lent, Arcade reste au-dessus de 10 s, car les 70 `.glb` sont chargés avant « Jouer ». C'est la séparation par zone (missions 5 et 7) qui réglera le reste.

## Points à trancher
- Mission 1 : accepter le correctif de `loader.js` (ou demander une autre solution).
- Missions 5 et 7 : ne pas attendre tous les `.glb` avant « Jouer ».
