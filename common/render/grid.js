// Grille spatiale : retrouver les entités proches sans balayer toute la liste (trafic, piétons, monstres, ramassables…).
// Plan XZ. Aucune allocation pendant insert/update/query (les tableaux de sortie sont fournis par l'appelant).
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

/** @param {number} cell  taille d'une case en mètres (≈ le rayon de recherche typique) */
export function createSpatialGrid(cell = 32) {
  const inv = 1 / cell;
  const buckets = new Map();           // clé → tableau d'enregistrements
  const recs = new Map();              // entité → enregistrement { item, x, z, k, i }
  let size = 0;

  function put(r) {
    let b = buckets.get(r.k);
    if (!b) { b = []; buckets.set(r.k, b); }
    r.i = b.length; b.push(r);
  }
  function take(r) {                   // retrait en O(1) : on échange avec le dernier
    const b = buckets.get(r.k);
    const last = b.pop();
    if (last !== r) { b[r.i] = last; last.i = r.i; }
    if (b.length === 0) buckets.delete(r.k);
  }

  const grid = {
    get size() { return size; },
    /** Ajoute (ou déplace) une entité. */
    insert(item, x, z) {
      let r = recs.get(item);
      if (r) return grid.update(item, x, z);
      r = { item, x, z, k: key(Math.floor(x * inv), Math.floor(z * inv)), i: 0 };
      recs.set(item, r); put(r); size++;
    },
    /** Met à jour la position : ne change de case que si nécessaire. */
    update(item, x, z) {
      const r = recs.get(item);
      if (!r) return grid.insert(item, x, z);
      r.x = x; r.z = z;
      const k = key(Math.floor(x * inv), Math.floor(z * inv));
      if (k !== r.k) { take(r); r.k = k; put(r); }
    },
    remove(item) {
      const r = recs.get(item);
      if (!r) return false;
      take(r); recs.delete(item); size--; return true;
    },
    has(item) { return recs.has(item); },
    clear() { buckets.clear(); recs.clear(); size = 0; },
    /** Remplit `out` (vidé d'abord) avec les entités à moins de r mètres ; renvoie out. `filter(item)` optionnel. */
    query(x, z, r, out, filter) {
      out.length = 0;
      grid.forEachInRadius(x, z, r, (item) => { if (!filter || filter(item)) out.push(item); });
      return out;
    },
    /** Appelle fn(item, distanceCarrée) pour chaque entité dans le rayon (aucune allocation). */
    forEachInRadius(x, z, r, fn) {
      const r2 = r * r;
      const x0 = Math.floor((x - r) * inv), x1 = Math.floor((x + r) * inv);
      const z0 = Math.floor((z - r) * inv), z1 = Math.floor((z + r) * inv);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const b = buckets.get(key(cx, cz));
        if (!b) continue;
        for (let i = 0; i < b.length; i++) {
          const e = b[i], dx = e.x - x, dz = e.z - z, d2 = dx * dx + dz * dz;
          if (d2 <= r2) fn(e.item, d2);
        }
      }
    },
    /** L'entité la plus proche dans le rayon (ou null). */
    nearest(x, z, r, filter) {
      let best = null, bd = Infinity;
      grid.forEachInRadius(x, z, r, (item, d2) => { if (d2 < bd && (!filter || filter(item))) { bd = d2; best = item; } });
      return best;
    },
  };
  return grid;
}
