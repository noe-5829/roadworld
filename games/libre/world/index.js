// Le monde de Libre : relief infini, routes, villes, végétation — chargé par cellules autour de la caméra.
import { createStreamer } from '../../../common/render/index.js';
import { createColliders } from './colliders.js';
import { createCellBuilder, CELL } from './cell.js';
import { makeTemplates } from '../vegetation/templates.js';
import { heightAt, biomeOf } from './terrain.js';
import { SEA, BIOME_FR } from './shape.js';
import { createWater } from './water.js';
import { applyNature } from '../models/nature.js';

export { heightAt, biomeOf, normalAt } from './terrain.js';
export { CELL, SEA, BIOME_FR };

/**
 * @param {object} ctx
 * @param {{eggs?:object, models?:object}} deps  eggs : { draw(env, h) } dessine les monuments d'une cellule ; models : gabarits GLB (models/index.js)
 */
export function createWorld(ctx, deps = {}) {
  const THREE = ctx.THREE;
  const world = new THREE.MeshLambertMaterial({ vertexColors: true });
  const windows = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const colliders = createColliders(CELL);
  const prebuilt = new Map();                                     // cellules construites d'avance (écran de chargement)
  const templates = makeTemplates();
  if (deps.models && deps.models.ready) applyNature(templates, deps.models);
  const state = { thin: 1 };                                      // 1 = tout ; plus bas = moins d'objets (végétation) quand le jeu rame
  const build = createCellBuilder(ctx, { models: deps.models, thin: () => state.thin, templates, materials: { world, windows }, colliders, eggs: deps.eggs });
  const streamer = createStreamer(ctx, {
    cell: CELL,
    build(cx, cz) { const k = cx + ',' + cz, p = prebuilt.get(k); if (p) { prebuilt.delete(k); return p; } return build(cx, cz); },
    onUnload(obj, cx, cz) { colliders.remove(cx, cz); },
    maxQueue: 6,
  });
  const water = createWater(ctx);
  ctx.scene.add(water.mesh);

  const api = {
    colliders, streamer, water, state, materials: { world, windows },
    heightAt, biomeOf,
    /** Sol sous (x, z) pour un corps à l'altitude y : relief, toits, rampes. */
    groundAt(x, z, y = 1e9) { const g = heightAt(x, z), s = colliders.surface(x, z, y, g); return s > g ? s : g; },
    /** Repousse un disque hors des obstacles (voir colliders.push). */
    push: (x, z, y, r) => colliders.push(x, z, y, r),
    /** Construit d'avance les cellules (cx, cz) autour de (x, z) ; rend la main entre chaque cellule. */
    async prebuild(x, z, radius, onProgress) {
      const ccx = Math.floor(x / CELL), ccz = Math.floor(z / CELL), n = Math.ceil(radius / CELL), list = [];
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) list.push([ccx + a, ccz + b, a * a + b * b]);
      list.sort((p, q) => p[2] - q[2]);
      let done = 0;
      for (const [cx, cz] of list) {
        if (Math.hypot((cx + 0.5) * CELL - x, (cz + 0.5) * CELL - z) > radius) { done++; continue; }
        const gen = build(cx, cz); let step; do { step = gen.next(); } while (!step.done);
        prebuilt.set(cx + ',' + cz, step.value);
        if (++done % 3 === 0) { if (onProgress) onProgress(done / list.length); await new Promise((r) => setTimeout(r, 0)); }
      }
    },
    update(camPos, forward, dt, time, daylight) {
      streamer.update(camPos, forward);
      water.update(camPos, time);
      const k = 1 - daylight;                                       // fenêtres : sombres le jour, allumées la nuit
      windows.color.setRGB(0.22 + 0.78 * k, 0.32 + 0.68 * k, 0.5 + 0.5 * k);
    },
    biomeName: (x, z) => BIOME_FR[biomeOf(x, z)] || '',
  };
  return api;
}
