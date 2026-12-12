// Effets de Road World (mission 4) : explosions, étincelles, débris, flammes, fumée, marques de pneus, brûlures.
// Contrat §8 : createFx(ctx) → { update, explosion, sparks, debris, flame, smoke, dispose } + ajouts (voir AGENT.md).
// createFx(ctx) renvoie TOUJOURS la même instance pour un même ctx (les véhicules et le jeu partagent les mêmes réserves de particules).
//
// RÈGLES ABSOLUES (Noé) :
//  - aucune fumée ne vient vers la caméra : montée < 8 m, invisible à moins de 3 m, absente en vue intérieure ;
//  - un capot abîmé = des FLAMMES accrochées au capot (langues de feu vives qui lèchent la tôle), pas un panache de fumée ;
//  - aucune sphère qui se dilate : flammes et explosion sont faites de langues de feu qui naissent, s'allongent et s'effilent ;
//  - AUCUN SON (ce module n'en joue jamais) ; tout est généré par code, aucun fichier, hors connexion.
import { color } from '../core/index.js';
import { createParticleSet, makeBillboardMaterial, makeHaloTexture, makeFlameTexture } from './particles.js';

const instances = new WeakMap();
const CUBE_FIRE = [0xfad24c, 0xff9a24, 0xe2461a];
const FIRE = [0xffd24a, 0xff8a1e, 0xe2461a, 0xfff2a8];
const BLACK = 0x1a1816;
const SLOTS = 8;

export function createFx(ctx) {
  const known = instances.get(ctx);
  if (known) return known;
  const THREE = ctx.THREE;
  const tc = new THREE.Color();
  const lin = (hex, out) => { tc.set(hex).convertSRGBToLinear(); out[0] = tc.r; out[1] = tc.g; out[2] = tc.b; return out; };
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0], rnd = Math.random;
  const tier = () => (ctx.perf && ctx.perf.tier && ctx.perf.tier.particles) || 1;

  const group = new THREE.Group(); group.name = 'fx';
  ctx.scene.add(group);
  const halo = makeHaloTexture(THREE), flameTex = makeFlameTexture(THREE);
  const mats = new Float32Array(16 * SLOTS);                      // matrices des objets qui portent des flammes

  const cubes = createParticleSet(THREE, { geometry: new THREE.BoxGeometry(1, 1, 1), material: new THREE.MeshBasicMaterial(), max: 520, gravity: 22, bounce: 0.35, tumble: true });
  const shards = createParticleSet(THREE, { geometry: new THREE.TetrahedronGeometry(0.7), material: new THREE.MeshBasicMaterial(), max: 320, gravity: 20, bounce: 0.3, tumble: true });
  const flames = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, flameTex, false, false, true), max: 320, billboard: true, lick: true, mats });   // fusion NORMALE (pas additive) : les flammes restent vives et orange en plein jour
  const glows = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, halo, true, false, false), max: 160, billboard: true, mats });
  const smokeSet = createParticleSet(THREE, { geometry: new THREE.PlaneGeometry(1, 1), material: makeBillboardMaterial(THREE, halo, false, true, false), max: 100, billboard: true });
  const sets = [cubes, shards, flames, glows, smokeSet];
  const caps = [520, 320, 320, 160, 100];
  sets.forEach((s, i) => { s.mesh.renderOrder = i < 2 ? 2 : 3; group.add(s.mesh); });

  // marques au sol : tirets plats (pneus) et brûlures (disques)
  const flat = (geo, opacity, max) => {
    const mat = new THREE.MeshBasicMaterial({ color: color(0x0e0d0c), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; m.renderOrder = 1;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m);
    return { m, max, n: 0, ptr: 0 };
  };
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const disc = new THREE.CircleGeometry(0.5, 14); disc.rotateX(-Math.PI / 2);
  const marks = flat(quad, 0.5, 220), scorches = flat(disc, 0.55, 40);
  const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), mp = new THREE.Vector3(), ms = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function stamp(set, x, y, z, yaw, sx, sz) {
    const i = set.ptr; set.ptr = (set.ptr + 1) % set.max; if (set.n < set.max) set.n++;
    mq.setFromAxisAngle(up, yaw); mm.compose(mp.set(x, y, z), mq, ms.set(sx, 1, sz));
    set.m.setMatrixAt(i, mm); set.m.count = set.n; set.m.instanceMatrix.needsUpdate = true;
  }

  const emitters = [];                                              // jusqu'à SLOTS flammes en même temps
  let interior = false, now = 0, lastExplicit = -9, lastAuto;
  const fx = {
    group, halo,
    /** Hauteur du sol pour les débris : le jeu peut la remplacer (fx.ground = (x, z) => …). */
    ground: (x, z) => 0,
    stats: { get live() { return cubes.live + shards.live + flames.live + glows.live + smokeSet.live; } },

    /** À appeler une fois par pas de simulation (dt = 1/60). */
    update(dt) { now += dt; lastExplicit = now; fx._step(dt); },
    /** Utilisé par les véhicules : n'avance les effets que si le jeu ne l'a pas fait lui-même depuis un moment. */
    autoUpdate(dt) {
      const st = ctx.time ? ctx.time.now : undefined;
      if (st !== undefined && st === lastAuto) return;               // un seul avancement par pas, quel que soit le nombre de véhicules
      lastAuto = st;
      if (now - lastExplicit > 0.12) { now += dt; fx._step(dt); }
    },
    _step(dt) {
      const k = tier();
      sets.forEach((s, i) => s.setCap(caps[i] * k));
      for (let i = emitters.length - 1; i >= 0; i--) {
        const e = emitters[i];
        if (!e.on) { emitters.splice(i, 1); continue; }
        if (!e.obj.parent && !e.obj.isScene) { if ((e.lost += dt) > 0.5) { e.on = false; emitters.splice(i, 1); continue; } } else e.lost = 0;
        e.obj.updateWorldMatrix(true, false);
        e.obj.matrixWorld.toArray(mats, e.slot * 16);
        fx._emit(e, dt, k);
      }
      const g = (x, z) => fx.ground(x, z);
      cubes.update(dt, g); shards.update(dt, g); flames.update(dt); glows.update(dt); smokeSet.update(dt);
      for (const s of sets) s.flush();
    },
    /** Langues de feu sur l'emplacement du capot : variées en taille, légèrement teintées, piquées de braises. */
    _emit(e, dt, k) {
      e.acc += dt * 20 * e.size * k;
      while (e.acc >= 1) {
        e.acc -= 1;
        const big = rnd() < 0.35, h = e.size * (big ? 0.85 + rnd() * 0.5 : 0.45 + rnd() * 0.4);
        const warm = 0.88 + rnd() * 0.12;
        flames.spawn(e.off.x + (rnd() - 0.5) * e.ext[0], e.off.y, e.off.z + (rnd() - 0.5) * e.ext[1], (rnd() - 0.5) * 0.5, 0.5 + rnd() * 0.6, (rnd() - 0.5) * 0.3, h, 0.34 + rnd() * 0.3, 1, warm, warm * 0.85, { aspect: 0.46 + rnd() * 0.18, own: e.slot, alpha: big ? 0.95 : 0.85 });
      }
      e.glow -= dt;
      if (e.glow <= 0) { e.glow = 0.18; lin(0xff5a14, tmp); glows.spawn(e.off.x, e.off.y + 0.08 * e.size, e.off.z, 0, 0, 0, 0.9 * e.size, 0.4, tmp[0], tmp[1], tmp[2], { alpha: 0.24, own: e.slot }); }
      e.ember -= dt;
      if (e.ember <= 0) {
        e.ember = 0.22 / Math.max(0.4, k); lin(0xffb347, tmp);
        glows.spawn(e.off.x + (rnd() - 0.5) * e.ext[0], e.off.y + 0.15, e.off.z + (rnd() - 0.5) * e.ext[1], (rnd() - 0.5) * 0.9, 1.2 + rnd() * 1.4, (rnd() - 0.5) * 0.9, 0.07, 0.8 + rnd() * 0.5, tmp[0], tmp[1], tmp[2], { alpha: 0.9, own: e.slot });
      }
    },

    /** Explosion : éclair bref de taille fixe, langues de feu qui jaillissent, éclats ; jamais de boule qui gonfle.
     *  opts.style : 'normal' (éclats) ou 'cubes' (Arcade : cubes orange/jaunes puis noirs). */
    explosion(p, power = 1, opts) {
      const style = (opts && opts.style) || 'normal', pw = Math.max(0.6, power), k = tier();
      const px = p.x, py = p.y + 0.5, pz = p.z;
      lin(0xffe2b0, tmp); glows.spawn(px, py + 0.4, pz, 0, 0, 0, 2.4 * pw, 0.1, tmp[0], tmp[1], tmp[2], { alpha: 0.85 });      // éclair : taille fixe, s'éteint
      const nt = Math.ceil(16 * pw * k);
      for (let i = 0; i < nt; i++) {
        const a = rnd() * 6.283, sp = 1.5 + rnd() * 4 * Math.sqrt(pw), warm = 0.85 + rnd() * 0.15;
        flames.spawn(px + Math.cos(a) * rnd() * 0.9, py + rnd() * 0.6, pz + Math.sin(a) * rnd() * 0.9, Math.cos(a) * sp, 2.5 + rnd() * 5, Math.sin(a) * sp, (1.3 + rnd() * 1.6) * pw, 0.5 + rnd() * 0.5, 1, warm, warm * 0.85, { aspect: 0.5 + rnd() * 0.15, alpha: 0.95 });
      }
      if (style === 'cubes') {
        const n = Math.ceil(46 * pw * k);
        for (let i = 0; i < n; i++) {
          const dark = i % 4 === 3; lin(dark ? BLACK : CUBE_FIRE[i % 3], tmp);
          const a = rnd() * 6.283, sp = 3 + rnd() * 11 * Math.sqrt(pw);
          cubes.spawn(px + (rnd() - 0.5), py + (rnd() - 0.3), pz + (rnd() - 0.5), Math.cos(a) * sp, 4 + rnd() * 12, Math.sin(a) * sp, 0.25 + rnd() * 0.5, (dark ? 1.6 : 0.9) + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
        }
      } else {
        const n = Math.ceil(30 * pw * k);
        for (let i = 0; i < n; i++) {
          lin(i % 5 === 4 ? BLACK : FIRE[i % 4], tmp);
          const a = rnd() * 6.283, sp = 3 + rnd() * 12 * Math.sqrt(pw);
          shards.spawn(px + (rnd() - 0.5), py + rnd() - 0.3, pz + (rnd() - 0.5), Math.cos(a) * sp, 3 + rnd() * 12, Math.sin(a) * sp, 0.16 + rnd() * 0.4, 0.8 + rnd() * 0.7, tmp[0], tmp[1], tmp[2]);
        }
      }
      fx.sparks(p, null, Math.ceil(12 * pw));
      fx.scorch(px, pz, 2.4 * Math.min(pw, 1.8));
    },

    /** Flash de bouche d'une arme : éclair bref de taille fixe + langue de feu vers l'avant (dir = direction du tir, unitaire). */
    muzzleFlash(p, dir, size = 1) {
      lin(0xfff0b0, tmp); glows.spawn(p.x, p.y, p.z, 0, 0, 0, 0.9 * size, 0.05, tmp[0], tmp[1], tmp[2], { alpha: 0.9 });
      flames.spawn(p.x + dir.x * 0.25 * size, p.y + dir.y * 0.25 * size, p.z + dir.z * 0.25 * size, dir.x * 5, dir.y * 5 + 0.5, dir.z * 5, 0.55 * size, 0.07 + rnd() * 0.04, 1, 0.9, 0.7, { aspect: 0.55, alpha: 0.95 });
    },
    /** Une flamme libre (traînée de roquette) : taille, vitesse initiale (opt.). */
    flameBit(p, size = 0.4, vx = 0, vy = 0, vz = 0) {
      const warm = 0.85 + rnd() * 0.15;
      flames.spawn(p.x, p.y, p.z, vx, vy + 0.4, vz, size, 0.16 + rnd() * 0.1, 1, warm, warm * 0.8, { aspect: 0.5, alpha: 0.95 });
    },

    /** Étincelles vives ; normal = direction d'éjection privilégiée (optionnelle). */
    sparks(p, normal, n = 8) {
      n = Math.ceil(n * tier());
      for (let i = 0; i < n; i++) {
        lin(i & 1 ? 0xfff2a8 : 0xffb347, tmp);
        const sp = 2 + rnd() * 8, a = rnd() * 6.283, nx = normal ? normal.x * sp : 0, nz = normal ? normal.z * sp : 0;
        cubes.spawn(p.x, p.y, p.z, nx + Math.cos(a) * 3, 1 + rnd() * 5, nz + Math.sin(a) * 3, 0.05 + rnd() * 0.06, 0.25 + rnd() * 0.3, tmp[0], tmp[1], tmp[2]);
      }
    },

    /** Débris : palette = couleurs d'écran (hex). opts.style 'cubes' (défaut) ou 'shards' ; opts.speed ; opts.size. */
    debris(p, palette, n = 12, opts) {
      const pal = palette && palette.length ? palette : [0x9a9a9a], style = (opts && opts.style) || 'cubes', sp0 = (opts && opts.speed) || 7, sz = (opts && opts.size) || 1;
      n = Math.ceil(n * tier());
      const set = style === 'shards' ? shards : cubes;
      for (let i = 0; i < n; i++) {
        lin(pal[i % pal.length], tmp);
        const a = rnd() * 6.283, sp = sp0 * (0.4 + rnd() * 0.8);
        set.spawn(p.x, p.y, p.z, Math.cos(a) * sp, 2 + rnd() * sp * 0.8, Math.sin(a) * sp, (0.1 + rnd() * 0.22) * sz, 1.6 + rnd() * 1.4, tmp[0], tmp[1], tmp[2]);
      }
    },

    /** Flammes accrochées à un objet 3D (capot d'une voiture abîmée) : elles le suivent exactement.
     *  opts.extent = [largeur, profondeur] de la zone qui brûle (m). Renvoie { stop(), setSize(n) }. */
    flame(object3D, localOffset, size = 1, opts) {
      if (emitters.length >= SLOTS) { const old = emitters.shift(); old.on = false; }
      const used = new Set(emitters.map((e) => e.slot)); let slot = 0; while (used.has(slot)) slot++;
      const off = localOffset || { x: 0, y: 0, z: 0 };
      const e = { obj: object3D, off: { x: off.x || 0, y: off.y || 0, z: off.z || 0 }, ext: (opts && opts.extent) || [0.9 * size, 0.7 * size], size, slot, acc: 0, glow: 0, ember: 0, lost: 0, on: true };
      emitters.push(e);
      return { stop() { e.on = false; }, setSize(n) { e.size = n; }, get active() { return e.on; } };
    },

    /** Mince filet de fumée (n'est plus utilisé par les flammes ni par l'explosion) : monte < 8 m, invisible près de la caméra, absent en vue intérieure. */
    smoke(p, size = 1, dark) {
      if (interior) return;
      lin(dark ? 0x3a3835 : 0x8d8a84, tmp2);
      smokeSet.spawn(p.x + (rnd() - 0.5) * 0.3, p.y, p.z + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.6, 2.2 + rnd() * 1.2, (rnd() - 0.5) * 0.6, 0.55 * size, 1.5 + rnd() * 0.7, tmp2[0], tmp2[1], tmp2[2], { grow: 0.9, alpha: dark ? 0.5 : 0.4 });
    },
    /** Vue intérieure : plus aucune fumée (règle absolue). */
    setInteriorView(on) { interior = !!on; if (interior) smokeSet.clear(); },

    tireMark(x, y, z, yaw, width = 0.3, length = 0.8) { stamp(marks, x, y + 0.03, z, yaw, width, length); },
    scorch(x, z, size = 2, y) { stamp(scorches, x, (y !== undefined ? y : fx.ground(x, z)) + 0.04, z, rnd() * 6.283, size, size); },

    clear() { for (const s of sets) s.clear(); for (const s of [marks, scorches]) { s.n = 0; s.ptr = 0; s.m.count = 0; } emitters.length = 0; },
    dispose() {
      off && off();
      for (const s of sets) s.dispose();
      for (const s of [marks, scorches]) { s.m.geometry.dispose(); s.m.material.dispose(); s.m.dispose(); }
      halo.dispose(); flameTex.dispose(); ctx.scene.remove(group); instances.delete(ctx);
    },
  };
  // origine flottante : les particules libres et les marques suivent le recentrage (les flammes suivent leur objet)
  const off = ctx.events && ctx.events.on ? ctx.events.on('world:rebase', (p) => {
    for (const s of sets) s.shift(p.dx, p.dz);
    for (const s of [marks, scorches]) { const a = s.m.instanceMatrix.array; for (let i = 0; i < s.n; i++) { a[i * 16 + 12] -= p.dx; a[i * 16 + 14] -= p.dz; } s.m.instanceMatrix.needsUpdate = true; }
  }) : null;
  instances.set(ctx, fx);
  return fx;
}
