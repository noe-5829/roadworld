// Gestion des couleurs — DÉCISION UNIQUE pour tout Road World (voir docs/requests/1-chef-couleurs.md).
//
// Règle : le rendu sort en sRGB (renderer.outputEncoding = THREE.sRGBEncoding, fixé par boot.js).
//   - Une couleur écrite en hexadécimal « comme à l'écran » (#e26858, 0x61b15b…) passe par color(hex) :
//     Three r128 traite les hex bruts comme LINÉAIRES, donc sans conversion elles sortent trop claires.
//   - Les textures de couleur sont en sRGB (le chargeur s'en charge) ; les textures de données
//     (normales, rugosité…) restent linéaires : loader {type:'texture', data:true}.
//   - Les couleurs de sommets (attribut `color`) doivent être converties avec colorArray()/color().
//   - Les modèles glTF sont déjà corrects (GLTFLoader gère l'encodage de ses matériaux).

/** Couleur Three à partir d'un hex « d'écran » (nombre 0xRRGGBB ou texte '#rrggbb'). Crée un nouvel objet. */
export function color(hex) {
  const THREE = window.THREE;
  const c = new THREE.Color(hex);
  return c.convertSRGBToLinear();
}

/** Comme color(), mais écrit dans une couleur existante (aucune allocation : pour les boucles chaudes). */
export function setColor(target, hex) {
  return target.set(hex).convertSRGBToLinear();
}

/** Remplit un tableau plat [r,g,b, r,g,b…] (couleurs de sommets) à partir d'une liste d'hex d'écran. */
export function colorArray(hexes, out) {
  const THREE = window.THREE;
  const tmp = new THREE.Color();
  const arr = out || new Float32Array(hexes.length * 3);
  for (let i = 0; i < hexes.length; i++) {
    tmp.set(hexes[i]).convertSRGBToLinear();
    arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b;
  }
  return arr;
}

/** Inverse : hex d'écran (nombre) d'une couleur Three linéaire. Utile pour le DOM ou l'interface. */
export function toScreenHex(threeColor) {
  const THREE = window.THREE;
  return new THREE.Color().copy(threeColor).convertLinearToSRGB().getHex();
}
