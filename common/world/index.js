// Monde commun de Libre et de Goofy : relief infini, eau, routes, villages, bâtiments, végétation, chargement par morceaux.
// Aucune règle de jeu ici (ni score, ni argent, ni easter egg) : les jeux ajoutent leur couche par-dessus (voir hooks.decorate).
// API publique de tout `common/world/` : les jeux n'importent QUE ce fichier. Description et choix de conception : docs/requests/5-monde-commun.md.
import { createStreamer } from '../render/index.js';
import { createColliders } from './colliders.js';
import { createCellBuilder, CELL } from './cell.js';
import { makeTemplates } from './vegetation/templates.js';
import { makeGoofyTemplates } from './vegetation/goofy.js';
import { createCrops } from './crops.js';
import { createRoadworks } from './roadworks.js';
import { createGuardrails } from './guardrails.js';
import { createCityLights } from './city-lights.js';
import { createModels } from './models/index.js';
import { applyNature, applyLibrary } from './models/nature.js';
import { heightAt, biomeOf } from './terrain.js';
import { SEA, BIOME_FR } from './shape.js';
import { createWater } from './water.js';
import { setWorldSeed } from './noise.js';
import { roadFeatures, settlementNear } from './roads.js';
import { createVehicleWorld } from './vehicle-world.js';

// Outils que les jeux utilisent pour lire la carte ou dessiner leurs propres monuments dans une cellule.
export { heightAt, biomeOf, normalAt } from './terrain.js';
export { biomeAt } from './shape.js';
export { biomeWeights, dominant, BW } from './relief.js';        // climat « pur » (10 biomes, poids mélangés) : Goofy lit le biome ici, sans l'altitude ni les villes
export { S, WARP, HWY_HALF, LANE_HALF, isHwy, halfWidth, roadX, roadZ, roadTangent, nearestRoad, roadAllowed, flatLand, roadFeatures, settlementAt, settlementNear, settlementWeight } from './roads.js';
export { MeshBuilder, template, box, cyl, blob, gable, wedge, lin, mix, shade } from './builder.js';
export { hash2, noise2, fbm, rng } from './noise.js';
export { CELL, SEA, BIOME_FR };

/** Niveaux de qualité : résolution du relief (mailles par côté de cellule), part de végétation, part de la distance de vue. */
export const QUALITY = {
  max: { res: 32, vegetation: 1.35, view: 1 },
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

  const world = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 0 });   // par pixel (les phares ne dessinent plus d'étoiles sur la neige)
  // détail du sol : une petite texture qui se répète, ajoutée à la couleur de chaque sommet (grain de l'herbe et de la terre, gravillons et fissures du bitume, taches de teinte). Le bitume est reconnu à sa couleur grise et sombre.
  const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE.RGBAFormat); grey.needsUpdate = true;     // en attendant la vraie texture : gris neutre (rien ne change)
  const detail = { value: grey };
  world.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = detail;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;\nvarying float vDist;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWxz = (modelMatrix * vec4(position, 1.0)).xz; vDist = length((modelViewMatrix * vec4(position, 1.0)).xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;\nvarying float vDist;\nuniform sampler2D uDetail;').replace('#include <color_fragment>', `#include <color_fragment>
      {
        float dist = vDist;
        float near = 1.0 - smoothstep(15.0, 80.0, dist);
        vec3 fine = texture2D(uDetail, vWxz * 0.55).rgb, mid = (texture2D(uDetail, vWxz * 0.031).rgb + texture2D(uDetail, vWxz * 0.0137 + 0.37).rgb) * 0.5;
        float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        float asph = (1.0 - smoothstep(0.03, 0.10, (mx - mn) / max(mx, 0.001))) * (1.0 - smoothstep(0.07, 0.22, lum));
        float snowy = (1.0 - smoothstep(0.14, 0.3, (mx - mn) / max(mx, 0.001))) * smoothstep(0.28, 0.42, lum);
        float calm = 1.0 - 0.95 * snowy;                                  // la neige (claire, peu colorée) n'a presque pas de grain : à plat il se lisait en bandes
        float grain = (fine.r - 0.5) * 0.55 * near * calm, blotch = (mid.b - 0.5) * 0.6 * calm;
        diffuseColor.rgb *= mix(1.0 + grain + blotch, 0.62 + 0.8 * mix(0.5, fine.g, near) + (mid.g - 0.5) * 0.3, asph);
      }`);
  };
  world.customProgramCacheKey = () => 'world-detail';
  const windows = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const colliders = createColliders(CELL);
  const prebuilt = new Map(), farPre = new Map(), lastCam = { x: 1e9, z: 1e9, n: 0 };                                     // cellules construites d'avance (écran de chargement)
  const templates = makeTemplates();
  const gtemplates = makeGoofyTemplates(THREE);
  const models = createModels(ctx);
  const gen = { set: 0, nat: 0 };                                // versions des modèles : une cellule construite avant leur arrivée est refaite en jeu
  const state = { thin: 1 };                                      // 1 = tout ; plus bas = moins d'objets (végétation) quand le jeu rame
  const lampSink = { set() {}, drop() {} };                        // le jeu y branche les lampadaires de nuit (common/sky) : set(clé, [x, y, z, …]) / drop(clé)
  const build = createCellBuilder(ctx, {
    lamps: lampSink, models, gen: () => gen, thin: () => state.thin, templates, gtemplates, profile, features, materials: { world, windows }, colliders, decorate: hooks.decorate,
  });
  const vdist = () => (ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance) || 600;
  const ahead = { lead: 0, v: 0, px: 0, pz: 0 };                                                            // anticipation : plus on roule vite, plus on charge loin devant (la voiture va jusqu'à 200 m/s)
  const nearR = () => Math.max(140, Math.min(420, vdist() * 0.55 * profile.view)) + ahead.lead;          // autour de la voiture : tout le détail (rayon réduit, chargement rapide)
  const farR = () => vdist() * 0.95 + ahead.lead * 1.5;                                                         // au-delà : relief grossier seul (vue lointaine, jusqu'où le brouillard la fond)
  const streamer = createStreamer(ctx, {
    cell: CELL,
    get loadRadius() { return nearR(); },
    build(cx, cz) { const k = cx + ',' + cz, p = prebuilt.get(k); if (p) { prebuilt.delete(k); return p; } return build(cx, cz); },
    onUnload(obj, cx, cz) { colliders.remove(cx, cz); lampSink.drop(cx + ',' + cz); },
    maxQueue: 10,
  });
  // vue lointaine : mêmes cellules de 128 m, mais très peu de points, sans objets ni collisions ; légèrement repoussée en profondeur pour ne jamais passer devant le décor détaillé
  const farMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 0, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
  const farBuild = createCellBuilder(ctx, {
    models, gen: () => gen, thin: () => state.thin, templates, gtemplates, far: true, profile: { res: 8, vegetation: 0, view: 1 }, nearProfile: profile,
    features: { ramps: false, pads: false, villages: false, silhouettes: features.villages, sites: false, vegetation: features.vegetation, water: true },
    materials: { world: farMat, windows }, colliders: { set() {}, remove() {} }, decorate: null,
  });
  const farStreamer = createStreamer(ctx, {
    cell: CELL,
    get loadRadius() { return farR(); },
    get unloadRadius() { return farR() * 1.4; },
    backFactor: 0.7,
    build(cx, cz) { const k = cx + ',' + cz, p = farPre.get(k); if (p) { farPre.delete(k); return p; } return farBuild(cx, cz); },
    onLoad(obj, cx, cz) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); farFix(obj, cx, cz); },
    maxQueue: 6,
  });
  const water = createWater(ctx);
  water.mesh.visible = features.water;
  ctx.scene.add(water.mesh);

  function finishModels(g) {
    if (models.ready) { applyNature(templates, models); applyLibrary(gtemplates, models); }
    if (g === undefined || g === 'roads' || g === 'houses') gen.set++;
    if (g === undefined || g === 'nature') gen.nat++;
    if (g === undefined) { gen.set = 0; gen.nat = 0; }                // chargement complet avant le jeu : rien à refaire
    if (models.errors.length && g === undefined) console.warn('[world] modèles :', models.errors.join(' | '));
  }
  // remplacement en douceur : une cellule construite avec des modèles de secours est refaite (≤ 3 ms par image) puis ses morceaux sont échangés en place
  let job = null;
  const hasSettlement = (cx, cz) => { const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL; for (const [a, b] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) if (settlementNear(x + a * CELL, z + b * CELL)) return true; return false; };
  function restream(cam) {
    if (!job) {
      const g0 = gen.set, g1 = gen.nat;
      let best = null, bd = 1e18;
      const look = (make, penalty) => (obj, cx, cz) => {
        const u = obj.userData, vs = u.genSet || 0, vn = u.genNat || 0;
        if (vs >= g0 && vn >= g1) return;
        if (vs < g0 && vn >= g1 && !hasSettlement(cx, cz)) { u.genSet = g0; return; }     // aucune route ni maison ici : rien à refaire
        const d = Math.hypot((cx + 0.5) * CELL - cam.x, (cz + 0.5) * CELL - cam.z) + penalty;
        if (d < bd) { bd = d; best = { obj, cx, cz, make, far: make === farBuild }; }
      };
      streamer.forEachLoaded(look(build, 0));
      farStreamer.forEachLoaded(look(farBuild, 1e6));                  // les cellules lointaines après les proches
      if (!best) return;
      job = { ...best, it: best.make(best.cx, best.cz) };
    }
    const t0 = performance.now();
    let r;
    do { r = job.it.next(); } while (!r.done && performance.now() - t0 < 3);
    if (!r.done) return;
    const fresh = r.value, { obj: old, far, cx, cz } = job; job = null;
    for (const c of [...old.children]) { old.remove(c); if (c.geometry) c.geometry.dispose(); }
    for (const c of [...fresh.children]) { fresh.remove(c); old.add(c); }
    Object.assign(old.userData, fresh.userData);
    if (far) { old.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); farFix(old, cx, cz); }
  }

  async function loadDetail() {
    try {                                                           // la texture de détail : un échec laisse simplement le sol uni
      await ctx.loader.load(['textures/world-detail']);
      const t = ctx.loader.get('textures/world-detail');
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; detail.value = t; world.needsUpdate = true;
    } catch (e) { console.warn('[world] texture de détail :', e.message || e); }
  }
  // Sol de la physique = EXACTEMENT le sol dessiné : le relief d'une cellule est une grille de triangles (res × res) ; la hauteur analytique
  // (heightAt) s'en écarte de 0,2 à 1 m selon la qualité, et la voiture « traversait le sol » là où le dessin est plus haut. On interpole donc les mêmes triangles.
  const nodeH = new Map();
  function meshHeight(x, z) {
    const S = CELL / profile.res, gx = x / S, gz = z / S, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const H = (a, b) => { const k = a * 100003 + b; let v = nodeH.get(k); if (v === undefined) { if (nodeH.size > 80000) nodeH.clear(); v = heightAt(a * S, b * S); nodeH.set(k, v); } return v; };
    const A = H(i, j), B = H(i + 1, j), C = H(i + 1, j + 1), D = H(i, j + 1);
    if (((i + j) & 1) === 0) return fx >= fz ? A + (B - A) * fx + (C - B) * fz : A + (D - A) * fz + (C - D) * fx;       // diagonale A–C
    return fx + fz <= 1 ? A + (B - A) * fx + (D - A) * fz : C + (D - C) * (1 - fx) + (B - C) * (1 - fz);               // diagonale B–D
  }
  // Le relief lointain (8×8) et le relief détaillé se recouvrent : leurs triangles à peu près à la même hauteur « tremblent » (z-fighting).
  // Sous un anneau de cellules détaillées affichées, la cellule lointaine est cachée ; sur le bord de l'anneau elle est abaissée de 1,4 m (écart max entre les deux maillages ≈ 1,2 m).
  const nearShown = (cx, cz) => { const o = streamer.cellAt((cx + 0.5) * CELL, (cz + 0.5) * CELL); return !!(o && o.parent); };
  function farFix(obj, cx, cz) {
    const own = nearShown(cx, cz);
    let all = own;
    for (let a = -1; a <= 1 && all; a++) for (let b = -1; b <= 1; b++) if (!nearShown(cx + a, cz + b)) { all = false; break; }
    obj.visible = !all;
    obj.position.y = own ? -1.4 : 0;
    const geo = obj.children[0] && obj.children[0].geometry;
    if (geo && geo.userData.ground) geo.setDrawRange(0, own ? geo.userData.ground : geo.attributes.position.count);    // pas d'arbres lointains sous ceux de près
  }
  let farT = 0;
  // Au-delà de `lodDist` mètres (du bord de la cellule), les arbres sont dessinés en version simplifiée ; marge de 12 m contre le clignotement.
  function treeDistance(camPos) {
    const lodDist = Math.max(80, Math.min(160, vdist() * 0.22));        // bas 80 m, moyen 110 m, haut 160 m
    streamer.forEachLoaded((obj) => {
      const mesh = obj.children[0], geo = mesh && mesh.geometry, lod = geo && geo.userData.lod;
      if (!lod) return;
      const dx = Math.max(obj.position.x - camPos.x, 0, camPos.x - obj.position.x - CELL), dz = Math.max(obj.position.z - camPos.z, 0, camPos.z - obj.position.z - CELL);
      const d = Math.hypot(dx, dz), far = geo.userData.far ? d > lodDist - 12 : d > lodDist;
      if (far === !!geo.userData.far) return;
      geo.userData.far = far;
      geo.setDrawRange(far ? lod.detail : 0, far ? lod.base + lod.far : lod.detail + lod.base);
    });
  }
  let surf = null, wetK = 1;
  const crops = createCrops(ctx, { models, material: world, heightAt: (x, z) => api.terrainAt(x, z) });
  const roadworks = createRoadworks(ctx, { models, material: world, heightAt: (x, z) => api.terrainAt(x, z) });
  const cityLights = createCityLights(ctx, { material: world });
  const guardrails = createGuardrails(ctx, { material: world, heightAt: (x, z) => api.terrainAt(x, z) });
  const api = {
    quality, config: { seed: opts.seed || 0, quality, features, profile },
    lamps: lampSink, colliders, streamer, farStreamer, water, state, models, materials: { world, windows },
    heightAt, biomeOf,
    /** Avant « Jouer » : la texture de détail + SEULEMENT les modèles de la zone de départ (zone = { x, z, r } ; un village dans le rayon → le minimum de routes et de maisons, sinon rien : le sol, l'eau et la nature en code suffisent).
     *  Sans zone : tout est chargé (ancien comportement). Un échec laisse les modèles de secours en code. À appeler avant prebuild ; le reste : loadRest(). */
    async load(onProgress, zone) {
      if (!zone) await loadDetail();
      if (!zone) { await models.load(onProgress); finishModels(); return; }
      let village = false;
      for (let dx = -zone.r; dx <= zone.r && !village; dx += 48) for (let dz = -zone.r; dz <= zone.r && !village; dz += 48) if (Math.hypot(dx, dz) <= zone.r + 48 && settlementNear(zone.x + dx, zone.z + dz)) village = true;
      if (village) await models.load(onProgress, models.groups.start);
      else if (onProgress) onProgress(1);
      finishModels();
    },
    /** Après « Jouer » : charge le reste des modèles par familles (routes, maisons, nature), sans bloquer le jeu ; les cellules déjà construites sont refaites peu à peu (update). Rend la main à la fin. */
    async loadRest() {
      await loadDetail();                                                // le grain du sol arrive en jeu (le temps de charger, le sol est uni)
      for (const g of ['roads', 'houses', 'nature']) {
        await models.load(null, models.groups[g]);
        finishModels(g);
        await new Promise((r) => setTimeout(r, 50));
      }
      if (models.errors.length) console.warn('[world] modèles :', models.errors.join(' | '));
    },
    /** Sol sous (x, z) pour un corps à l'altitude y : relief, toits, rampes. */
    /** Relief tel qu'il est DESSINÉ (triangles de la cellule), sans toits ni rampes : la base du sol de la physique. */
    terrainAt: (x, z) => meshHeight(x, z),
    groundAt(x, z, y = 1e9) { const g = meshHeight(x, z), s = colliders.surface(x, z, y, g); return s > g ? s : g; },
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
    /** Sol mouillé (0..1, donné par le ciel : sky.weather.wetness) : assombrit la terre, les routes et le lointain. */
    setWetness(w) { const k = 1 - 0.32 * Math.max(0, Math.min(1, w)); if (Math.abs(k - wetK) > 0.004) { wetK = k; world.color.setScalar(k); farMat.color.setScalar(k); } },
    /** Matière du sol en (x, z) : 'road' | 'water' | 'snow' | 'sand' | 'grass' (les routes et les villes donnent 'road'). */
    surface: (x, z) => (surf || (surf = createVehicleWorld(api, { solid: false }))).surface(x, z),
    /** 0.25..1 : moins d'objets dans les NOUVELLES cellules si le jeu rame (jamais moins de qualité). */
    setThin(k) { state.thin = Math.max(0.25, Math.min(1, k)); },
    /** Construit d'avance les cellules autour de (x, z) ; rend la main entre chaque cellule. */
    /** Construit d'avance, derrière l'écran de chargement : d'abord le détail près du départ, puis la vue lointaine, avec un budget de temps (le reste arrive par morceaux en jouant). */
    async prebuild(x, z, radius, onProgress, budgetMs = 8000) {
      const t0 = performance.now(), ccx = Math.floor(x / CELL), ccz = Math.floor(z / CELL);
      const ring = (R, near) => {
        const n = Math.ceil(R / CELL), list = [];
        for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot((ccx + a + 0.5) * CELL - x, (ccz + b + 0.5) * CELL - z) <= R) list.push([ccx + a, ccz + b, a * a + b * b]);
        return list.sort((p, q) => p[2] - q[2]);
      };
      const near = ring(Math.min(radius, nearR() * 0.85)), far = ring(farR());
      const total = near.length + far.length;
      let done = 0;
      const run = async (list, fn, share) => {
        for (const [cx, cz] of list) {
          if (performance.now() - t0 > budgetMs * share) break;
          fn(cx, cz);
          if (++done % 3 === 0) { if (onProgress) onProgress(Math.min(1, done / total)); await new Promise((r) => setTimeout(r, 0)); }
        }
      };
      const drain = (g) => { let s; do { s = g.next(); } while (!s.done); return s.value; };
      await run(near, (cx, cz) => prebuilt.set(cx + ',' + cz, drain(build(cx, cz))), 0.65);
      await run(far, (cx, cz) => farPre.set(cx + ',' + cz, drain(farBuild(cx, cz))), 1);
      if (onProgress) onProgress(1);
    },
    update(camPos, forward, dt, time, daylight) {
      if (Math.abs(camPos.x - lastCam.x) + Math.abs(camPos.z - lastCam.z) > CELL * 2) lastCam.n = 120;          // téléportation / premier appel : on réévalue (sinon les cellules demandées pour l'ancien endroit bloquent la file)
      lastCam.x = camPos.x; lastCam.z = camPos.z;
      if (lastCam.n > 0) { lastCam.n--; streamer.refresh(); farStreamer.refresh(); }                 // pendant 2 s les demandes sont réévaluées à chaque image
      if (dt > 0 && dt < 0.5) {                                                                   // vitesse de la caméra → distance d'anticipation (0 en dessous de 25 m/s, jusqu'à 260 m)
        const sp = Math.hypot(camPos.x - ahead.px, camPos.z - ahead.pz) / dt;
        if (sp < 400) ahead.v += (sp - ahead.v) * Math.min(1, dt * 2);
        ahead.lead = Math.min(260, Math.max(0, ahead.v - 25) * 1.3);
      }
      ahead.px = camPos.x; ahead.pz = camPos.z;
      const fl = Math.hypot(forward.x, forward.z) || 1, sh = ahead.lead * 0.5;
      const aheadPos = { x: camPos.x + forward.x / fl * sh, z: camPos.z + forward.z / fl * sh };       // centre de chargement décalé devant
      streamer.update(aheadPos, forward);
      if (gen.set || gen.nat) restream(camPos);
      treeDistance(camPos);
      if ((farT -= dt) <= 0) { farT = 0.35; farStreamer.forEachLoaded((obj, cx, cz) => farFix(obj, cx, cz)); }
      farStreamer.update(aheadPos, forward);
      water.update(camPos, time);
      crops.update(dt, camPos);
      roadworks.update(dt, camPos);
      guardrails.update(dt, camPos);
      cityLights.update(dt, camPos);
      const k = 1 - daylight;                                       // fenêtres : sombres le jour, allumées la nuit
      windows.color.setRGB(0.22 + 0.78 * k, 0.32 + 0.68 * k, 0.5 + 0.5 * k);
    },
    biomeName: (x, z) => BIOME_FR[biomeOf(x, z)] || '',
  };
  return api;
}
