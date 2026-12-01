// STUB v0 — remplacé par la mission 3. L'API ne change pas : voir docs/CONTRACT.md §7.
/**
 * Chargement par cellules autour de la caméra, plus généreux devant que derrière.
 * @param {object} ctx
 * @param {{cell:number, build:(cx:number,cz:number)=>object, loadRadius?:number, unloadRadius?:number}} opts
 */
export function createStreamer(ctx, opts) {
  return {
    update(cameraPosition, cameraForward) {},
    clear() {},
    stats: { loaded: 0, pending: 0 },
  };
}

/** Prépare au GPU tout ce qui sera visible après un changement de caméra (évite la pause au changement de vue). */
export function warmCameraModes(ctx, cameras, objects) {}

export function createObjectPool(factory, size = 32) {
  const free = [];
  for (let i = 0; i < size; i++) free.push(factory());
  return { get: () => free.pop() || factory(), release: (o) => free.push(o) };
}
