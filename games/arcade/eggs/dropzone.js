// Point de largage d'une caisse : la chaussée dégagée la plus proche de la cible, sinon un terrain nu et roulable.
// Jamais sur un bâtiment, une plate-forme, un tremplin, un décor solide ni dans l'eau (hors ponts).
import { CELL, roadAt, isWater, isHw, SIDEWALK } from '../world/layout.js';

const ROAD_CLEAR = 2.2, GROUND_CLEAR = 4, REACH = 96;

export function createDropZone(S) {
  /** Rien de dur à moins de `clear` mètres (cellule chargée obligatoire : sinon on ne peut rien garantir). */
  function free(x, z, clear) {
    if (!S.world.loaded(x, z) || isWater(x, z) || S.world.nearRamp(x, z)) return false;
    let ok = true;
    S.world.queryStatic(x, z, clear, 0, (kind, ref) => { if (kind === 'box' || ref.def.solid) ok = false; });
    return ok;
  }
  /** Sur la partie roulante d'une route (ni trottoir, ni terre-plein d'autoroute). */
  function onRoad(x, z) {
    const r = roadAt(x, z); if (!r) return false;
    const d = Math.abs((r.axis === 'v' ? x : z) - r.line * CELL);
    return isHw(r.line) ? d > 2 && d < r.half - 1.5 : d <= r.half - SIDEWALK;
  }
  /** Parcourt des anneaux de plus en plus larges autour de (tx, tz) : le premier point accepté est le plus proche. */
  function spiral(tx, tz, accept) {
    for (let r = 0; r <= REACH; r += 2) {
      const n = Math.max(1, Math.ceil((r * 6.283) / 3));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.283, x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r;
        if (accept(x, z)) return { x, z };
      }
    }
    return null;
  }
  return {
    free,
    /** Le point (x, z) convient-il encore ? */
    ok: (x, z) => free(x, z, ROAD_CLEAR),
    find: (tx, tz) => spiral(tx, tz, (x, z) => onRoad(x, z) && free(x, z, ROAD_CLEAR)) || spiral(tx, tz, (x, z) => free(x, z, GROUND_CLEAR)),
  };
}
