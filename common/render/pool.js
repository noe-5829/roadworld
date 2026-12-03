// Pool d'objets : aucune création/destruction en boucle (particules, balles, débris, piétons…).
// Compatible avec le contrat : createObjectPool(factory, size) → { get, release }.
/**
 * @param {()=>any} factory  crée un objet neuf
 * @param {number} size      nombre d'objets créés d'avance
 * @param {{onGet?:(o:any)=>void, onRelease?:(o:any)=>void, max?:number, track?:boolean}} opts
 *   max : au-delà, get() réutilise le plus ancien objet actif (suit les actifs si track) ou renvoie null ;
 *   track : mémorise les objets actifs (forEachActive, releaseAll).
 */
export function createObjectPool(factory, size = 32, opts = {}) {
  const free = [];
  const active = opts.track ? new Set() : null;
  let created = 0;
  const make = () => { created++; return factory(); };
  for (let i = 0; i < size; i++) free.push(make());
  const pool = {
    get created() { return created; },
    get free() { return free.length; },
    get active() { return active ? active.size : created - free.length; },
    /** Prend un objet (créé seulement si le pool est vide et que `max` le permet). */
    get() {
      let o = free.pop();
      if (o === undefined) {
        if (opts.max && created >= opts.max) {
          if (!active) return null;
          o = active.values().next().value;            // recycle le plus ancien
          active.delete(o); if (opts.onRelease) opts.onRelease(o);
        } else o = make();
      }
      if (active) active.add(o);
      if (opts.onGet) opts.onGet(o);
      return o;
    },
    release(o) {
      if (active) { if (!active.delete(o)) return; }     // double libération ignorée
      if (opts.onRelease) opts.onRelease(o);
      free.push(o);
    },
    /** Crée n objets d'avance (à faire derrière l'écran de chargement). */
    prewarm(n) { while (free.length < n) free.push(make()); },
    forEachActive(fn) { if (active) active.forEach(fn); },
    releaseAll() { if (active) [...active].forEach((o) => pool.release(o)); },
  };
  return pool;
}
