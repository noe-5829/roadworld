// Chargement par cellules autour de la caméra : plus généreux devant que derrière, sans à-coup.
//
//   const st = createStreamer(ctx, { cell: 64, build(cx, cz) { …; return group; }, loadRadius: 400 });
//   à chaque pas :  st.update(camera.position, cameraForward);
//
// • build(cx, cz) construit la cellule (cx, cz) : son origine locale est le COIN de la cellule (cx·cell, cz·cell) en coordonnées MONDE.
//   Le streamer positionne l'objet (origine flottante comprise). `place:false` pour garder la main sur la position.
//   build peut renvoyer : un Object3D · une Promise<Object3D> · un GÉNÉRATEUR (function* … yield … return objet) pour découper
//   un gros travail en tranches ≤ 1 ms (chaque `yield` rend la main au budget de ctx.perf.schedule).
// • Cycle de vie d'une cellule : en attente → construite → visible ⇄ en veille (retirée de la scène, gardée en mémoire) → libérée.
//   Veille = objet retiré de la scène (coût GPU nul), réveil instantané. Libération (dispose) seulement au-delà de unloadRadius.
// • Hystérésis : une cellule visible reste visible jusqu'à 18 % plus loin que son seuil de chargement → pas de clignotement.
const KEEP = 1.18;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const ss = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };

/**
 * @param {object} ctx
 * @param {{cell:number, build:(cx:number,cz:number)=>any, loadRadius?:number, unloadRadius?:number, backFactor?:number,
 *   parent?:object, place?:boolean, maxQueue?:number, onLoad?:(obj:object,cx:number,cz:number)=>void, onUnload?:(obj:object,cx:number,cz:number)=>void,
 *   disposeMaterials?:boolean}} opts
 *   loadRadius : rayon DEVANT la caméra (m) ; par défaut 90 % de ctx.perf.tier.viewDistance (là où le brouillard du ciel a fini de fondre le décor), et jamais plus que viewDistance.
 *   backFactor : rayon derrière = backFactor × loadRadius (0,4). unloadRadius : défaut 1,6 × loadRadius.
 */
export function createStreamer(ctx, opts) {
  const cell = opts.cell, inv = 1 / cell;
  const parent = opts.parent || ctx.scene;
  const backFactor = opts.backFactor ?? 0.4, maxQueue = opts.maxQueue ?? 8, place = opts.place !== false;
  const cells = new Map();                       // clé → { cx, cz, obj, state, x, z }
  const stats = { loaded: 0, visible: 0, asleep: 0, pending: 0, built: 0, freed: 0 };
  let ox = 0, oz = 0;                            // décalage monde = scène + (ox, oz) (origine flottante)
  const cand = [];
  let lastX = NaN, lastZ = NaN, lastFx = 9, lastFz = 9, force = true, queued = 0;
  const tierVD = () => (ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance) || 600;
  const loadR = () => Math.min(opts.loadRadius ?? tierVD() * 0.9, tierVD());
  const unloadR = () => opts.unloadRadius ?? loadR() * 1.6;

  function readOrigin() {
    if (ctx.origin && ctx.origin.toWorld) { const w = ctx.origin.toWorld(0, 0); ox = w.x; oz = w.z; } else { ox = 0; oz = 0; }
  }
  readOrigin();
  const offs = [];
  if (ctx.events) {
    offs.push(ctx.events.on('world:rebase', () => {
      readOrigin();
      for (const c of cells.values()) if (c.obj && place) c.obj.position.set(c.cx * cell - ox, c.obj.position.y, c.cz * cell - oz);
      force = true;
    }));
    offs.push(ctx.events.on('perf:quality', () => { force = true; }));
  }

  function finish(c, obj) {
    c.building = false; stats.pending--;
    if (c.state === 'dead' || !obj) { if (obj && c.state === 'dead') dispose(obj, c); return; }
    c.obj = obj;
    if (place) obj.position.set(c.cx * cell - ox, obj.position.y, c.cz * cell - oz);
    obj.name = obj.name || 'cell ' + c.cx + ',' + c.cz;
    c.state = 'asleep'; stats.built++; stats.loaded++; stats.asleep++;
    if (opts.onLoad) opts.onLoad(obj, c.cx, c.cz);
    force = true;                                // la cellule est prête : réévaluer pour l'afficher au prochain update
  }

  function dispose(obj, c) {
    if (opts.onUnload) opts.onUnload(obj, c.cx, c.cz);
    obj.traverse((o) => {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
      if (opts.disposeMaterials && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      if (o.isInstancedMesh && o.dispose) o.dispose();
    });
  }

  // Construction : une tâche ctx.perf.schedule par cellule ; les générateurs sont avancés ≤ 1 ms par passage.
  function startBuild(c, priority) {
    c.state = 'pending'; c.building = true; stats.pending++; queued++;
    const run = () => {
      if (c.state === 'dead') { queued--; c.building = false; stats.pending--; return; }       // plus voulue : coût nul
      let res;
      try { res = c.gen || opts.build(c.cx, c.cz); } catch (e) { queued--; c.building = false; stats.pending--; c.state = 'dead'; cells.delete(key(c.cx, c.cz)); console.error('[streamer] build', e); return; }
      if (res && typeof res.next === 'function') {
        c.gen = res;
        const end = performance.now() + 1;
        let step;
        do { step = res.next(); } while (!step.done && performance.now() < end && c.state !== 'dead');
        if (!step.done) { schedule(run, priority); return; }                                  // la suite au prochain passage
        c.gen = null; queued--; finish(c, step.value);
      } else if (res && typeof res.then === 'function') {
        queued--;
        res.then((o) => finish(c, o), (e) => { c.building = false; stats.pending--; c.state = 'dead'; cells.delete(key(c.cx, c.cz)); console.error('[streamer] build', e); });
      } else { queued--; finish(c, res); }
    };
    schedule(run, priority);
  }
  const schedule = (fn, p) => (ctx.perf && ctx.perf.schedule ? ctx.perf.schedule(fn, p) : setTimeout(fn, 0));

  function show(c) { if (c.state !== 'visible') { if (c.state === 'asleep') stats.asleep--; c.state = 'visible'; stats.visible++; parent.add(c.obj); } }
  function sleep(c) { if (c.state === 'visible') { stats.visible--; c.state = 'asleep'; stats.asleep++; parent.remove(c.obj); } }
  function free(c) {
    if (c.state === 'visible') { stats.visible--; parent.remove(c.obj); } else if (c.state === 'asleep') stats.asleep--;
    if (c.obj) { stats.loaded--; stats.freed++; dispose(c.obj, c); c.obj = null; }
    c.state = 'dead'; cells.delete(key(c.cx, c.cz));
  }

  const streamer = {
    stats,
    /** @param {{x:number,z:number}} camPos position de la caméra (scène) @param {{x:number,z:number}} camForward direction avant (n'a pas besoin d'être normalisée) */
    update(camPos, camForward) {
      let fx = camForward.x, fz = camForward.z;
      const fl = Math.hypot(fx, fz);
      if (fl < 0.2) { fx = lastFx > 5 ? 0 : lastFx; fz = lastFx > 5 ? -1 : lastFz; } else { fx /= fl; fz /= fl; }   // regard vertical : garde la dernière direction
      const x = camPos.x + ox, z = camPos.z + oz;                        // en coordonnées monde
      const moved = (x - lastX) * (x - lastX) + (z - lastZ) * (z - lastZ);
      const turned = (fx - lastFx) * (fx - lastFx) + (fz - lastFz) * (fz - lastFz);
      if (!force && moved < cell * cell * 0.0225 && turned < 0.0036) return;   // < 0,15 cellule et < 3,5° : rien n'a changé
      lastX = x; lastZ = z; lastFx = fx; lastFz = fz; force = false;

      const R = loadR(), U = unloadR(), back = R * backFactor;
      const n = Math.ceil(R * inv) + 1, ccx = Math.floor(x * inv), ccz = Math.floor(z * inv);

      // 1) cellules voulues : on demande la construction (les plus utiles d'abord) et on réveille les cellules construites
      for (let cx = ccx - n; cx <= ccx + n; cx++) for (let cz = ccz - n; cz <= ccz + n; cz++) {
        const mx = (cx + 0.5) * cell - x, mz = (cz + 0.5) * cell - z;
        const d = Math.sqrt(mx * mx + mz * mz);
        const w = d > 1e-3 ? 0.5 + 0.5 * (mx * fx + mz * fz) / d : 1;       // 1 devant, 0 derrière
        const lim = back + (R - back) * ss(0.15, 0.95, w);                  // rayon de chargement dans cette direction
        const k = key(cx, cz);
        const c = cells.get(k);
        if (!c) {
          if (d - cell * 0.7 <= lim) cand.push({ cx, cz, pri: 1000 - d + w * 120 });   // la cellule la plus proche du bord compte
        } else if (c.obj) {
          const keep = c.state === 'visible' ? lim * KEEP : lim;             // hystérésis : une cellule visible tient plus longtemps
          if (d - cell * 0.7 <= keep) show(c); else sleep(c);
        }
      }
      if (cand.length) {                                                    // construction : les plus utiles d'abord (proches et devant)
        cand.sort((a, b) => b.pri - a.pri);
        for (let i = 0; i < cand.length && queued < maxQueue; i++) {
          const q = cand[i], c = { cx: q.cx, cz: q.cz, obj: null, state: 'new', building: false, gen: null };
          cells.set(key(q.cx, q.cz), c);
          startBuild(c, q.pri);
        }
        cand.length = 0;
      }
      // 2) cellules déjà connues hors de la fenêtre carrée : veille puis libération
      for (const c of cells.values()) {
        const mx = (c.cx + 0.5) * cell - x, mz = (c.cz + 0.5) * cell - z;
        if (Math.abs(c.cx - ccx) > n || Math.abs(c.cz - ccz) > n) {
          if (c.obj && c.state === 'visible') sleep(c);
        }
        if (mx * mx + mz * mz > U * U) {
          if (c.state === 'pending') c.state = 'dead', cells.delete(key(c.cx, c.cz));     // construction annulée (la tâche s'arrêtera seule)
          else free(c);
        }
      }
    },
    /** Retire et libère toutes les cellules (changement de monde, retour au menu). */
    clear() {
      for (const c of [...cells.values()]) { if (c.state === 'pending') { c.state = 'dead'; cells.delete(key(c.cx, c.cz)); } else free(c); }
      force = true;
    },
    /** Objet de la cellule qui contient le point monde (x, z), ou null si pas (encore) construite. */
    cellAt(x, z) { const c = cells.get(key(Math.floor(x * inv), Math.floor(z * inv))); return c ? c.obj : null; },
    /** Parcourt les cellules construites : fn(obj, cx, cz, visible). */
    forEachLoaded(fn) { for (const c of cells.values()) if (c.obj) fn(c.obj, c.cx, c.cz, c.state === 'visible'); },
    /** Force une réévaluation au prochain update (après un changement de réglage). */
    refresh() { force = true; },
    dispose() { offs.forEach((off) => off && off()); streamer.clear(); },
  };
  return streamer;
}
