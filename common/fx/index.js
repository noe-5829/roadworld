// STUB v0 — remplacé par la mission 4. L'API ne change pas : voir docs/CONTRACT.md §8.
// RÈGLE : aucune fumée ne doit venir vers la caméra. Des FLAMMES sur le capot, de la fumée qui monte et disparaît vite.
export function createFx(ctx) {
  return {
    update(dt) {},
    explosion(position, power = 1) {},
    sparks(position, normal, count = 8) {},
    debris(position, palette, count = 12) {},
    /** Flammes accrochées à un objet 3D (capot d'une voiture endommagée). Retourne { stop() }. */
    flame(object3D, localOffset, size = 1) { return { stop() {} }; },
    smoke(position, size = 1) {},
    dispose() {},
  };
}
