// Easter eggs : placement déterministe dans le monde (recherche en spirale autour d'un point d'ancrage par egg),
// dessin des monuments dans les cellules, découverte à l'approche, récompenses cosmétiques, journal.
import { EGGS, COLORS, VEHICLES, START_COLORS, START_VEHICLES } from './list.js';
import { props } from './props.js';
import { S, SEA, biomeAt, heightAt, nearestRoad, roadAllowed, flatLand, roadTangent, roadX, settlementNear, wedge } from '../../../common/world/index.js';

export { COLORS, VEHICLES };
const RADIUS = { pyramid: 22, henge: 18, billboard: 16, leviathan: 22, windmill: 16, rooftop: 22, rooftop2: 22, dino: 20, islet: 14, waterfall: 14, treehouse: 16, gate: 14 };

function flatAround(x, z, h, tol, far) {
  for (const [dx, dz] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) if (Math.abs(heightAt(x + dx, z + dz) - h) > tol) return false;
  if (far) for (const d of [20, 40, 60]) if (Math.abs(heightAt(x, z + d) - h) > 1.3) return false;     // la rampe d'accès arrive par le sud
  return true;
}
const clearOfBuilt = (x, z, margin) => { const r = nearestRoad(x, z); return !(r.d < r.half + margin && roadAllowed(x, z) > 0.1) && !settlementNear(x, z) && !settlementNear(x + 40, z) && !settlementNear(x - 40, z); };

/** Teste un candidat pour le type de site demandé ; renvoie { y, ground } ou null. */
function test(site, def, x, z) {
  const h = heightAt(x, z);
  if (site === 'lake') {
    if (h > SEA - 3) return null;
    for (const [dx, dz] of [[10, 0], [-10, 0], [0, 10], [0, -10], [18, 18]]) if (heightAt(x + dx, z + dz) > SEA - 1.8) return null;
    return { y: SEA, ground: h };
  }
  if (h < SEA + 0.25) return null;
  const biome = biomeAt(x, z, h);
  if (site === 'beach') { if (biome !== 'beach' || !flatAround(x, z, h, 1.4)) return null; return { y: h, ground: h }; }
  if (!clearOfBuilt(x, z, 26) || biome === 'ocean') return null;
  const ramp = def.kind === 'rooftop' || def.kind === 'rooftop2';
  if (site === 'hill') { if (h < 28 || h > 88 || biome === 'snow' || !flatAround(x, z, h, 2.2)) return null; return { y: h, ground: h }; }
  if (site === 'flat') { if (h < SEA + 2 || biome === 'snow' || !flatAround(x, z, h, 0.9, ramp)) return null; return { y: h, ground: h }; }
  const want = { plains: ['plains'], forest: ['forest', 'birch'], desert: ['desert'], savanna: ['savanna'], jungle: ['jungle'], snow: ['snow'] }[site];
  if (!want || !want.includes(biome) || !flatAround(x, z, h, site === 'snow' ? 1.6 : 1.0)) return null;
  return { y: h, ground: h };
}

function findSite(def, k, taken) {
  const a0 = k * 2.399963 + 0.7;
  if (def.site === 'road') {                                       // au bord d'une grande route (i pair), côté choisi par le rang
    const i = 2 * Math.round((Math.cos(a0) * (260 + k * 190)) / (2 * S)), zc = Math.sin(a0) * (260 + k * 190), t = { x: 0, z: 0 };
    for (let n = 0; n < 900; n++) {
      const z = zc + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 18, x = roadX(i, z);
      if (flatLand(x, z) < 0.99 || settlementNear(x, z) || settlementNear(x, z + 60) || settlementNear(x, z - 60)) continue;
      const near = Math.abs(z - Math.round(z / S) * S); if (near < 120) continue;
      roadTangent(true, i, z, t);
      const nx = -t.z, nz = t.x, side = k % 2 ? 1 : -1, off = def.kind === 'gate' ? 0 : 16;      // n = perpendiculaire à la route
      const sx = x + nx * side * off, sz = z + nz * side * off, h = heightAt(sx, sz);
      if (Math.abs(heightAt(sx + 6, sz) - h) > 1.2 || Math.abs(heightAt(sx - 6, sz) - h) > 1.2) continue;
      if (taken.some((q) => Math.hypot(q.x - sx, q.z - sz) < 150)) continue;
      // panneau : face tournée vers la route ; arche : plan de l'anneau en travers de la route
      const yaw = def.kind === 'billboard' ? Math.atan2(-nx * side, -nz * side) : def.kind === 'gate' ? Math.atan2(-nz, nx) : 0;
      return { x: sx, z: sz, y: h, ground: h, yaw };
    }
    return null;
  }
  for (let pass = 0; pass < 3; pass++) {
    const r0 = (230 + k * 190) * (1 + pass * 0.9);
    for (let n = 0; n < 1300; n++) {
      const r = r0 + 22 * Math.sqrt(n), a = a0 + n * 2.399963, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const t = test(def.site, def, x, z);
      if (!t || taken.some((q) => Math.hypot(q.x - x, q.z - z) < 150)) continue;
      return { x, z, y: t.y, ground: t.ground, yaw: 0 };
    }
  }
  return null;
}

export function createEggs(ctx) {
  const sites = [], found = new Set(ctx.save.get('eggs', []));
  EGGS.forEach((def, k) => {
    const s = findSite(def, k, sites);
    if (s) { s.def = def; sites.push(s); }
  });
  const colors = () => new Set([...START_COLORS, ...sites.filter((s) => found.has(s.def.id) && s.def.reward.color).map((s) => s.def.reward.color)]);
  const vehicles = () => new Set([...START_VEHICLES, ...sites.filter((s) => found.has(s.def.id) && s.def.reward.vehicle).map((s) => s.def.reward.vehicle)]);

  const api = {
    sites, found,
    get total() { return sites.length; },
    get count() { return found.size; },
    unlocked: () => ({ colors: [...colors()], vehicles: [...vehicles()] }),

    /** Dessine, dans la cellule de env, les monuments dont le centre y tombe ; réserve la place autour pour la végétation. */
    draw(env, h) {
      const { x0, z0, cell } = env;
      for (const s of sites) {
        const rad = RADIUS[s.def.kind] || 12, k = s.def.kind;
        if (s.x < x0 - 70 || s.x > x0 + cell + 70 || s.z < z0 - 70 || s.z > z0 + cell + 70) continue;
        env.excl.push(s.x, s.z, k === 'rooftop' || k === 'rooftop2' ? 36 : rad + 8);
        if (s.x < x0 || s.x >= x0 + cell || s.z < z0 || s.z >= z0 + cell) continue;
        const p = {
          b: env.b, lx: s.x - x0, lz: s.z - z0, y: s.y, x: s.x, z: s.z, yaw: s.yaw, ground: s.ground, T: env.T, R: mulberry(s.def.id),
          circle: (dx, dz, r, top) => env.circles.push(s.x + dx, s.z + dz, r, top),
          rect: (dx, dz, hw, hd, top) => env.boxes.push(s.x + dx, s.z + dz, hw, hd, top),
          ramp: (len, wid, height, half) => {
            const sz = s.z + half + len;
            wedge(env.b, s.x - x0, sz - z0, 0, -1, 0, len, wid, s.y, 0, height);
            env.wedges.push(s.x, sz, 0, -1, len, wid, 0, height);
          },
        };
        props[k](p);
      }
    },

    /** À appeler avec la position du joueur : renvoie le premier egg tout juste découvert (ou null). */
    check(px, pz) {
      for (const s of sites) {
        if (found.has(s.def.id)) continue;
        const dx = px - s.x, dz = pz - s.z, r = s.def.r;
        if (dx * dx + dz * dz < r * r) {
          found.add(s.def.id);
          ctx.save.set('eggs', [...found]);
          ctx.events.emit('libre:easteregg', { id: s.def.id, name: s.def.name });
          return s.def;
        }
      }
      return null;
    },

    /** Contenu du journal (nœud DOM) : trouvés avec leur récompense, les autres avec leur indice. */
    journal() {
      journalStyle();
      const root = document.createElement('div'); root.className = 'egg-journal';
      const head = document.createElement('div'); head.className = 'egg-head';
      head.textContent = found.size + ' / ' + sites.length + ' easter eggs découverts';
      root.append(head);
      for (const s of sites) {
        const ok = found.has(s.def.id), row = document.createElement('div');
        const rw = s.def.reward.color ? 'Couleur : ' + COLORS[s.def.reward.color].name : 'Véhicule : ' + VEHICLES[s.def.reward.vehicle].name;
        row.className = ok ? 'egg-row is-found' : 'egg-row';
        row.textContent = ok ? '✔ ' + s.def.name + ' — ' + rw : '? ' + s.def.hint;
        root.append(row);
      }
      return root;
    },
  };
  return api;
}

// Journal aux couleurs de l'interface commune (jetons --rw-*)
function journalStyle() {
  if (document.getElementById('egg-css')) return;
  const st = document.createElement('style'); st.id = 'egg-css';
  st.textContent = '.egg-journal{max-height:56vh;overflow:auto;display:flex;flex-direction:column;gap:6px;text-align:left}'
    + '.egg-head{font-weight:700;margin-bottom:4px}'
    + '.egg-row{padding:6px 10px;border-left:4px solid var(--rw-shade,#777)}'
    + '.egg-row.is-found{border-left-color:var(--rw-money,#5fc58a)}';
  document.head.appendChild(st);
}

function mulberry(str) {
  let t = 0; for (let i = 0; i < str.length; i++) t = (Math.imul(t, 31) + str.charCodeAt(i)) >>> 0;
  return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
