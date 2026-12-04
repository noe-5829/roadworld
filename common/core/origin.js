// Origine flottante : la scène est recentrée tous les STEP mètres pour garder la précision des flottants 32 bits.
//
// Vocabulaire : « monde » = coordonnées absolues du jeu (illimitées) ; « scène » = coordonnées Three (proches de 0).
//   monde = scène + décalage        (décalage = origin.x, origin.z)
//
// Le noyau ne déplace AUCUN objet à ta place (il ne connaît pas les états de ton jeu). Quand la scène est
// recentrée, il émet  world:rebase {dx, dz}  : tu dois soustraire (dx, dz) à toutes les positions de scène
// (objets Three ET nombres que tu gardes à part : états de voitures, points de passage…). Aide : origin.shift(obj).
const STEP = 1000;

export function createOrigin(events, step = STEP) {
  let ox = 0, oz = 0;
  const api = {
    /** Distance (m) à partir de laquelle on recentre. */
    step,
    get x() { return ox; },
    get z() { return oz; },
    /**
     * À appeler à chaque pas avec la position de SCÈNE de l'objet suivi (joueur / caméra).
     * Recentre si on s'est éloigné de plus de `step` mètres. Retourne true si un recentrage a eu lieu.
     */
    update(x, z) {
      if (Math.abs(x) < step && Math.abs(z) < step) return false;
      const dx = Math.abs(x) >= step ? Math.round(x / step) * step : 0;
      const dz = Math.abs(z) >= step ? Math.round(z / step) * step : 0;
      ox += dx; oz += dz;
      events.emit('world:rebase', { dx, dz });
      return true;
    },
    /** monde → scène. `out` optionnel pour éviter l'allocation. */
    toScene(x, z, out = {}) { out.x = x - ox; out.z = z - oz; return out; },
    /** scène → monde. */
    toWorld(x, z, out = {}) { out.x = x + ox; out.z = z + oz; return out; },
    /** Aide pour le gestionnaire de world:rebase : décale un Object3D (ou plusieurs) de −(dx, dz). */
    shift(objects, payload) {
      const list = Array.isArray(objects) ? objects : [objects];
      for (const o of list) { o.position.x -= payload.dx; o.position.z -= payload.dz; }
    },
    /** Remet le décalage à zéro (nouvelle partie / nouveau monde). Ne déplace rien et n'émet rien. */
    reset() { ox = 0; oz = 0; },
  };
  return api;
}
