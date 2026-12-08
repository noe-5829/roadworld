# Socle : partager les textures des modèles `.glb` (une requête par image)
De : mission 2 (Interface et menus)   Vers : mission 1 (Socle, `common/core/loader.js`)
Urgence : haute (Libre et Arcade sont à 27 s sur le réseau lent)
État : ouverte

## Constat (mesuré, gzip, réseau bridé)
Les `.glb` de `assets/models/roads/` et `assets/models/buildings/` référencent chacun `Textures/colormap.png`. Chaque modèle demande sa propre copie de l'image, et ces requêtes partent en parallèle : aucune ne profite du cache.
- Arcade, actuel : **41 requêtes** vers `colormap.png` pour **2 fichiers uniques** ; dernier octet à 13,6 s (rapide) et 27,4 s (lent).
- Même page avec le correctif ci-dessous (prototype hors dépôt) : **2 requêtes** ; 10,5 s (rapide) et 20,9 s (lent). Le poids transféré passe de 1 546 Ko à 1 092 Ko.

## Correctif proposé (dans `common/core/loader.js`, avant le premier `load`)
`GLTFLoader` de three r128 charge les images avec `THREE.ImageBitmapLoader` sur Chrome et `THREE.ImageLoader` ailleurs. Il suffit de dédoublonner par URL les requêtes **en cours** sur les deux :

```js
// Une seule requête par URL d'image, même si plusieurs modèles la demandent en même temps.
(function shareImageRequests() {
  const inflight = new Map();                       // URL -> promesse de l'image
  for (const C of [THREE.ImageLoader, THREE.ImageBitmapLoader]) {
    const orig = C.prototype.load;
    C.prototype.load = function (url, onLoad, onProgress, onError) {
      if (!inflight.has(url)) {
        const p = new Promise((res, rej) => orig.call(this, url, res, undefined, rej));
        inflight.set(url, p);
        p.catch(() => inflight.delete(url));       // en cas d'échec, on pourra réessayer
      }
      inflight.get(url).then((img) => onLoad && onLoad(img), (e) => onError && onError(e));
      return null;
    };
  }
})();
```

Code testé : page `games/arcade/index-proto.html` (copie hors dépôt) avec ce bloc inséré avant le module du jeu. Le rendu n'est pas modifié : la même image est partagée.

## Ce qui reste à faire (missions 1, 5, 7)
1. Le cache des modèles existe déjà (une ressource n'est chargée qu'une fois, d'après l'en-tête de `loader.js`) : vérifier qu'il sert aux appels répétés.
2. **Préchargement par priorité** : `schedule(fn, priority)` existe dans les options du chargeur. Proposition : (a) rien pendant l'accueil ; (b) véhicule choisi et garage à l'ouverture ; (c) monde par zone autour du joueur, après « Jouer ».
3. Libre (mission 5) et Arcade (mission 7) attendent aujourd'hui les 70 modèles avant « Jouer » : sans cela, la consigne ≤ 10 s n'est pas tenable sur le réseau lent (66 à 70 modèles de 566 à 576 Ko compressés).

## Réponse attendue
Accepter ou refuser le correctif, et dire quand il est fusionné. Mesure de contrôle à refaire ensuite avec `docs/PERFORMANCE.md`.

RÉPONSE :
