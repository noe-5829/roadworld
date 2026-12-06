// Monde commun de Libre et de Goofy : relief infini, eau, routes, villages, bâtiments, végétation, chargement par morceaux.
// Aucune règle de jeu ici (ni score, ni argent, ni easter egg) : les jeux ajoutent leur couche par-dessus (voir hooks.decorate).
// API publique de tout `common/world/` : les jeux n'importent QUE ce fichier. Description et choix de conception : docs/requests/5-monde-commun.md.
import { createStreamer } from '../render/index.js';
import { createColliders } from './colliders.js';
import { createCellBuilder, CELL } from './cell.js';
import { makeTemplates } from './vegetation/templates.js';
import { createModels } from './models/index.js';
import { applyNature } from './models/nature.js';
import { heightAt, biomeOf } from './terrain.js';
import { SEA, BIOME_FR } from './shape.js';
import { createWater } from './water.js';
import { setWorldSeed } from './noise.js';
import { roadFeatures } from './roads.js';
import { createVehicleWorld } from './vehicle-world.js';

// Outils que les jeux utilisent pour lire la carte ou dessiner leurs propres monuments dans une cellule.
export { heightAt, biomeOf, normalAt } from './terrain.js';
export { biomeAt } from './shape.js';
export { S, WARP, HWY_HALF, LANE_HALF, isHwy, halfWidth, roadX, roadZ, roadTangent, nearestRoad, roadAllowed, roadFeatures, settlementAt, settlementNear, settlementWeight } from './roads.js';
export { MeshBuilder, template, box, cyl, blob, gable, wedge, lin, mix, shade } from './builder.js';
export { hash2, noise2, fbm, rng } from './noise.js';
export { CELL, SEA, BIOME_FR };

/** Niveaux de qualité : résolution du relief (mailles par côté de cellule), part de végétation, part de la distance de vue. */
export const QUALITY = {
  max: { res: 24, vegetation: 1, view: 1 },
  standard: { res: 16, vegetation: 0.7, view: 0.8 },
  light: { res: 12, vegetation: 0.4, view: 0.6 },
};
const FEATURES = { ramps: true, pads: true, villages: true, sites: true, vegetation: true, water: true };

/**
 * @param {object} ctx
 * @param {{seed?:number, quality?:'max'|'standard'|'light', features?:Partial<typeof FEATURES>, hooks?:{decorate?:(env:object, h:Function)=>void}}} [opts]
 *   hooks.decorate(env, h) : le jeu dessine ses monuments dans la cellule (env : { b, x0, z0, cell, boxes, circles, wedges, excl, ... } ; h(i, j) hauteur de la grille).
 */
export function createWorld(ctx, opts = {}) {
  const THREE = ctx.THREE;
  const quality = QUALITY[opts.quality] ? opts.quality : 'max', profile = QUALITY[quality];
  const features = { ...FEATURES, ...(opts.features || {}) };
  if (opts.seed) setWorldSeed(opts.seed);
  const hooks = opts.hooks || {};

  const world = new THREE.MeshLambertMaterial({ vertexColors: true });
  const windows = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const colliders = createColliders(CELL);
  const prebuilt = new Map();                                     // cellules construites d'avance (écran de chargement)
  const templates = makeTemplates();
  const models = createModels(ctx);
  const state = { thin: 1 };                                      // 1 = tout ; plus bas = moins d'objets (végétation) quand le jeu rame
  const build = createCellBuilder(ctx, {
    models, thin: () => state.thin, templates, profile, features, materials: { world, windows }, colliders, decorate: hooks.decorate,
  });
  const streamer = createStreamer(ctx, {
    cell: CELL,
    get loadRadius() { const vd = (ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance) || 600; return Math.min(vd, vd * 0.9 * profile.view); },
    build(cx, cz) { const k = cx + ',' + cz, p = prebuilt.get(k); if (p) { prebuilt.delete(k); return p; } return build(cx, cz); },
    onUnload(obj, cx, cz) { colliders.remove(cx, cz); },
    maxQueue: 6,
  });
  const water = createWater(ctx);
  water.mesh.visible = features.water;
  ctx.scene.add(water.mesh);

  const api = {
    quality, config: { seed: opts.seed || 0, quality, features, profile },
    colliders, streamer, water, state, models, materials: { world, windows },
    heightAt, biomeOf,
    /** Charge les modèles GLB (une seule fois, mis en cache) et les convertit. Un échec laisse les modèles de secours en code. À appeler avant prebuild. */
    async load(onProgress) {
      await models.load(onProgress);
      if (models.errors.length) console.warn('[world] modèles :', models.errors.join(' | '));
      if (models.ready) applyNature(templates, models);
    },
    /** Sol sous (x, z) pour un corps à l'altitude y : relief, toits, rampes. */
    groundAt(x, z, y = 1e9) { const g = heightAt(x, z), s = colliders.surface(x, z, y, g); return s > g ? s : g; },
    /** Repousse un disque hors des obstacles : { x, z, nx, nz, hit } (normale de l'obstacle vers le corps). */
    push: (x, z, y, r) => colliders.push(x, z, y, r),
    /** Vrai si (x, z) est sur une plaque de vitesse dessinée par le monde (l'effet est une règle du jeu). */
    padAt(x, z) {
      if (!features.pads) return false;
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        for (const p of roadFeatures(cx + a, cz + b, CELL).pads) {
          const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dx = x - p.x, dz = z - p.z;
          if (Math.abs(dx * fx + dz * fz) < 4 && Math.abs(-dx * fz + dz * fx) < 3) return true;
        }
      }
      return false;
    },
    /** Le monde tel que le voient les véhicules (createVehicle) : { groundAt, blocked, surface }. solid:false = pas de collisions (trafic). */
    vehicleWorld: (o) => createVehicleWorld(api, o),
    /** 0.25..1 : moins d'objets dans les NOUVELLES cellules si le jeu rame (jamais moins de qualité). */
    setThin(k) { state.thin = Math.max(0.25, Math.min(1, k)); },
    /** Construit d'avance les cellules autour de (x, z) ; rend la main entre chaque cellule. */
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
