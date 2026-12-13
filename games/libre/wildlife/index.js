import { createCreature, listCreatures } from '../../../common/creatures/index.js';   // animaux seulement : aucun monstre, aucune araignée
import { SEA, settlementNear, biomeOf, blob, box, heightAt, lin, nearestRoad, shade, template } from '../../../common/world/index.js';
// Faune inoffensive : les animaux du module common/creatures (cerfs, loups, vaches, chiens…, jamais de monstres) et des oiseaux dessinés ici. Ils vivent autour du joueur (apparition et disparition
// loin de l'écran), s'éloignent quand on approche, ne font jamais de mal et ne sont jamais blessés — pas de sang, pas de collision.

const DARK = lin(0x2a2622), WHITE = lin(0xf2efe6);
// Quadrupède générique : corps (long, haut, large), pattes, cou, tête. Orienté vers −Z.
function beast(b, o) {
  const { L, H, W, leg, col, neck = 0.5, head = 0.4, legCol = shade(col, 0.8), tail = WHITE, ears = true } = o;
  box(b, -W / 2, leg, -L / 2, W, H, L, col, 0, shade(col, 1.08));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(b, sx * W * 0.35 - 0.06, 0, sz * L * 0.36 - 0.06, 0.13, leg + 0.05, 0.13, legCol);
  box(b, -0.09, leg + H * 0.7, -L / 2 - 0.1, 0.2, neck + H * 0.2, 0.22, col);
  const hy = leg + H * 0.7 + neck + H * 0.15;
  box(b, -head * 0.3, hy, -L / 2 - head * 1.3, head * 0.6, head * 0.55, head * 1.1, shade(col, 1.04));
  if (ears) { box(b, -head * 0.45, hy + head * 0.5, -L / 2 - head * 0.5, 0.07, head * 0.4, 0.1, shade(col, 0.8)); box(b, head * 0.4, hy + head * 0.5, -L / 2 - head * 0.5, 0.07, head * 0.4, 0.1, shade(col, 0.8)); }
  box(b, -0.06, leg + H * 0.8, L / 2, 0.12, 0.2, 0.14, tail);
}
const T = {};
function templates() {
  if (T.deer) return T;
  T.deer = template((b) => beast(b, { L: 1.5, H: 0.7, W: 0.5, leg: 0.75, col: lin(0xa6693a), neck: 0.45, head: 0.38 }));
  T.rabbit = template((b) => { beast(b, { L: 0.45, H: 0.26, W: 0.2, leg: 0.1, col: lin(0xb8a58c), neck: 0.04, head: 0.16, ears: false }); box(b, -0.1, 0.5, -0.4, 0.05, 0.22, 0.05, lin(0xb8a58c)); box(b, 0.05, 0.5, -0.4, 0.05, 0.22, 0.05, lin(0xb8a58c)); });
  T.zebra = template((b) => { beast(b, { L: 1.8, H: 0.8, W: 0.55, leg: 0.8, col: WHITE, neck: 0.4, head: 0.4, legCol: DARK }); for (let i = 0; i < 5; i++) box(b, -0.3, 0.8, -0.8 + i * 0.35, 0.6, 0.82, 0.12, DARK); });
  T.giraffe = template((b) => { beast(b, { L: 1.7, H: 0.9, W: 0.55, leg: 1.5, col: lin(0xe3b34b), neck: 1.9, head: 0.4, legCol: lin(0xd8a640) }); for (let i = 0; i < 7; i++) box(b, (i % 2 ? 0.2 : -0.28), 1.7 + (i * 0.37) % 2.2, -0.9 - (i % 3) * 0.02, 0.1, 0.12, 0.1, lin(0x7a4a22)); });
  T.camel = template((b) => { beast(b, { L: 1.9, H: 0.9, W: 0.6, leg: 1.0, col: lin(0xc9a56a), neck: 0.8, head: 0.4, ears: false }); blob(b, 0, 2.15, -0.2, 0.34, 0.4, 0.34, lin(0xbf9a5d), 3, 0.08); blob(b, 0, 2.15, 0.45, 0.34, 0.4, 0.34, lin(0xbf9a5d), 4, 0.08); });
  const wing = (up) => (b) => { blob(b, 0, 0, 0, 0.12, 0.1, 0.3, lin(0x3a3a3e), 7, 0.05);
    for (const s of [-1, 1]) b.tri(s * 0.1, 0.02, -0.15, s * 0.1, 0.02, 0.2, s * 0.9, up ? 0.4 : -0.3, 0.05, lin(0x4a4a50)),
      b.tri(s * 0.1, 0.02, 0.2, s * 0.1, 0.02, -0.15, s * 0.9, up ? 0.4 : -0.3, 0.05, lin(0x35353a)); };
  T.bird0 = template(wing(true)); T.bird1 = template(wing(false));
  return T;
}
const CBIOME = { plains: 'plains', forest: 'birch', birch: 'birch', taiga: 'taiga', snow: 'taiga', savanna: 'desert', desert: 'desert', badlands: 'desert', jungle: 'plains', mountain: 'mountain' };
const FAUNA = {};
const HABITAT_OLD = { plains: ['deer', 'rabbit'], forest: ['deer', 'rabbit'], birch: ['deer', 'rabbit'], taiga: ['deer'], savanna: ['zebra', 'giraffe'], desert: ['camel'], jungle: ['deer'], snow: ['deer'], beach: [], ocean: [] };

function geo(THREE, t) {
  const g = new THREE.BufferGeometry();
  const nor = new Int8Array(t.n * 3), col = new Uint16Array(t.n * 3);
  for (let i = 0; i < t.n * 3; i++) { nor[i] = Math.round(t.nor[i] * 127); col[i] = Math.min(65535, Math.max(0, t.col[i] * 65535)); }
  g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.computeBoundingSphere(); return g;
}

export function createWildlife(ctx) {
  const THREE = ctx.THREE, tpl = templates();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geos = {}; for (const k in tpl) geos[k] = geo(THREE, tpl[k]);
  const group = new THREE.Group(); ctx.scene.add(group);
  const list = [];
  let timer = 0, t = 0;
  const rnd = Math.random;                                          // la faune est du décor vivant : pas besoin qu'elle soit déterministe
  let thin = 1;
  const cap = () => { const n = ((ctx.perf && ctx.perf.tier && ctx.perf.tier.maxPeople) || 10) * thin; return { ground: Math.max(3, Math.floor(n * 0.7)), birds: Math.max(2, Math.floor(n * 0.25)) }; };

  function spawn(px, pz, bird) {
    const a = rnd() * 6.2832, d = 70 + rnd() * 160, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, h = heightAt(x, z);
    if (h < SEA + 0.6) return;
    const biome = biomeOf(x, z, h);
    let kind;
    if (bird) { if (biome === 'desert') return; kind = 'bird'; }
    let cr = null;
    if (!bird) {
      const city = settlementNear(x, z), cb = city ? 'city' : CBIOME[biome];
      if (!cb) return;
      if (!city && nearestRoad(x, z).d < 12) return;
      const opts = FAUNA[cb] || (FAUNA[cb] = listCreatures({ biome: cb, kind: 'animal' }).filter((f) => !String(f.id).startsWith('lib_')));
      if (!opts.length) return;
      const f = opts[Math.floor(rnd() * opts.length)]; kind = f.id;
      cr = createCreature(kind, { THREE, style: 'lowpoly', variant: Math.floor(rnd() * f.variants) });
    }
    const mesh = cr ? cr.group : new THREE.Mesh(geos.bird0, mat);
    if (!cr) { mesh.castShadow = false; mesh.rotation.order = 'YXZ'; }
    group.add(mesh);
    list.push({ cr, mesh, kind, bird, x, z, y: bird ? h + 20 + rnd() * 25 : h, yaw: rnd() * 6.2832, speed: 0, wait: rnd() * 4, flee: 0, ph: rnd() * 6, sc: kind === 'rabbit' ? 1 : 0.9 + rnd() * 0.25 });
  }

  return {
    group,
    /** px, pz : joueur ; speed : sa vitesse (m/s) ; byCar : vrai en voiture (une bête heurtée à plus de 5 m/s est renversée). */
    update(dt, px, pz, speed, byCar) {
      t += dt; timer += dt;
      const c = cap(); let nb = 0, ng = 0;
      for (const a of list) a.bird ? nb++ : ng++;
      if (timer > 0.5) { timer = 0; if (ng < c.ground) spawn(px, pz, false); if (nb < c.birds) spawn(px, pz, true); }
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i], dx = a.x - px, dz = a.z - pz, d2 = dx * dx + dz * dz;
        if (d2 > 300 * 300) { group.remove(a.mesh); a.cr && a.cr.dispose(); list.splice(i, 1); continue; }
        if (a.bird) {
          a.yaw += Math.sin(t * 0.3 + a.ph) * dt * 0.5; a.x += -Math.sin(a.yaw) * 9 * dt; a.z += -Math.cos(a.yaw) * 9 * dt;
          a.mesh.geometry = geos[Math.sin(t * 9 + a.ph) > 0 ? 'bird0' : 'bird1'];
          a.mesh.position.set(a.x, a.y + Math.sin(t + a.ph) * 1.2, a.z); a.mesh.rotation.set(0, a.yaw, Math.sin(t * 0.3 + a.ph) * 0.3); continue;
        }
        if (d2 > 220 * 220) continue;                               // trop loin pour valoir un calcul
        if (a.cr && a.cr.dead) {                                    // renversé : reste couché ~20 s (ni sang ni argent), puis disparaît
          a.dead = (a.dead || 0) + dt;
          if (a.dead > 20) { group.remove(a.mesh); a.cr.dispose(); list.splice(i, 1); continue; }
          if (d2 < 140 * 140) a.cr.update(dt);
          continue;
        }
        if (a.cr && byCar && speed > 5 && d2 < 2.6 * 2.6) { a.cr.damage(9999, { dir: { x: dx, z: dz } }); a.cr.update(0); continue; }   // renversé par la voiture
        const near = d2 < (speed > 6 ? 30 : 11) ** 2;
        if (near) { a.flee = 2.5; a.yaw = Math.atan2(-dx, -dz) + Math.sin(a.ph) * 0.4; }      // cap qui l'éloigne du joueur (avant = −Z)
        if (a.flee > 0) { a.flee -= dt; a.speed += (7 - a.speed) * Math.min(1, dt * 4); }
        else {
          a.wait -= dt;
          if (a.wait < 0) { a.wait = 2 + rnd() * 6; if (rnd() < 0.55) { a.speed = 1.1; a.yaw += (rnd() - 0.5) * 2.5; } else a.speed = 0; }
          if (a.speed > 0 && a.wait < 1) a.speed *= 0.97;
        }
        const nx = a.x - Math.sin(a.yaw) * a.speed * dt, nz = a.z - Math.cos(a.yaw) * a.speed * dt, nh = heightAt(nx, nz);
        if (nh < SEA + 0.4 || Math.abs(nh - a.y) > 1.6 * Math.max(dt * 20, 1)) { a.yaw += 2.4; a.speed = 0; }   // l'eau et les falaises les arrêtent
        else { a.x = nx; a.z = nz; a.y = nh; }
        a.mesh.position.set(a.x, a.y, a.z);
        a.mesh.rotation.set(0, a.yaw, 0);
        if (a.cr) { a.cr.play(a.flee > 0 ? 'run' : a.speed > 0.3 ? 'walk' : 'idle'); if (d2 < 140 * 140) a.cr.update(dt); }
      }
    },
    setThin(k) { thin = k; },
    count: () => list.length,
    dispose() { ctx.scene.remove(group); mat.dispose(); for (const k in geos) geos[k].dispose(); },
  };
}
