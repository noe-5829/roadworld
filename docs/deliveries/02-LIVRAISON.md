# Livraison — mission 2 : chargement, sauvegardes, accueils

Périmètre : `common/ui/` et `menu/`. Le reste (noyau, plafond d'images, batterie, perte du contexte WebGL, accueils des jeux) est dans d'autres missions ; voir plus bas.

## 1. Chargement : mesures
Mesuré sur `main` (chargement complet de la page, sans compression — hébergement réel plus rapide) :

| Page | Rapide (3G, 1,6 Mb/s, 150 ms) | Lent (750 kb/s, 300 ms) | Poids transféré |
|---|---|---|---|
| Menu | 1,5 s | 3,1 s | 211 Ko |
| Libre | 5,0 s | 10,3 s | 787 Ko |
| Goofy | 5,1 s | 10,6 s | 816 Ko |
| Arcade | 5,1 s | 10,5 s | 821 Ko |

- Le plus gros fichier est `vendor/three/three.min.js` : 603 Ko brut, **149 Ko compressé**. Avec la compression de l'hébergeur, les pages passent largement sous 10 s sur les deux réseaux. Les mesures ci-dessus sont sans compression.
- Ce qui reste hors de mon dossier : les jeux doivent précharger les modèles `.glb` (15 Mo au total) et ne pas bloquer l'accueil sur leur chargement. Mission 1 (noyau) et missions 5, 6, 7 (jeux).

## 2. Sauvegardes (réglages)
- **Import** : fichier limité à 2 Mo ; JSON vérifié ; si le fichier est invalide, message d'erreur clair (modale rouge) ; **confirmation** avant de remplacer la partie ; si `ctx.save.import` échoue, message d'erreur et la partie actuelle n'est pas modifiée.
- **Export** : erreur capturée (message rouge) ; succès annoncé par une notification.
- **Effacer la partie** : si le stockage est indisponible, message d'erreur et la partie n'est pas effacée.
- Testé : fichier invalide et fichier valide (page de test, `captures-sauvegarde/`).

## 3. Composants déjà dans ce zip (mission 2, livraison précédente)
- Boutique (`shop.js`), message d'erreur (`ui.modal({ tone: 'bad' })`), liseré clair des cartes, toasts en Pixelify Sans, écran-titre `size: 'large'`. Non encore fusionnés dans `main` au moment de cette livraison : ils sont inclus.

## Non fait, hors de mon périmètre
- **Plafond d'images** (`settings.fpsCap`) : appliqué par la boucle de rendu, donc noyau et jeux. Le réglage existe déjà dans l'interface.
- **Batterie** : la limitation d'images sur batterie faible doit être décidée par le noyau (mission 1).
- **Perte du contexte WebGL** : gestion dans le renderer (noyau et jeux). Aucun composant de ma part.
- **Accueils des jeux** : `createTitleScreen` (normal et `size:'large'`) est prêt et documenté dans `common/ui/AGENT.md`. Les jeux doivent l'appeler : missions 5, 6, 7.

## Points à trancher (Noé)
- Sur la limite de 2 Mo à l'import : suffisante pour les sauvegardes actuelles, à confirmer.
