// Train de Libre : une ligne à côté de chaque grande route (à 18 m), une gare tous les 700 m (là où la grande route est praticable sur tout le tronçon), un train de 4 éléments qui fait la navette entre deux gares
// (20 s d'arrêt, puis départ en douceur). On peut y MONTER à pied quand il est à quai (touche F) et il vous emmène ; F de nouveau à l'arrivée pour descendre.
// Il a une vraie collision pour les voitures. Tout est construit en code (aucun fichier, aucun son). L'horaire ne dépend que de l'horloge du jeu :
// le train est toujours au même endroit pour tout le monde, sans état à sauvegarder.
import { roadX, isHwy, roadAllowed, settlementNear, lin } from '../../../common/world/index.js';

const OFF = 18, SEG = 700, STOP = 20, V = 26, MARGIN = 150, MOVE = (SEG - 2 * MARGIN) / V, CYCLE = 2 * (STOP + MOVE), HALF_W = 1.5;
const LEN = [12, 16, 16, 16], GAP = 1.2, TOTAL = LEN.reduce((a, b) => a + b, 0) + GAP * 3;
const sideCache = new Map();
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function createTrains(ctx, world) {
  const THREE = ctx.THREE;
  const group = new THREE.Group(), railMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const track = new THREE.Mesh(new THREE.BufferGeometry(), railMat);
  track.frustumCulled = false; track.receiveShadow = true; group.add(track); ctx.scene.add(group);
  const colors = [0x2f4f8a, 0xb8452d, 0xc9a23a, 0xb8452d];
  const L = (hex) => new THREE.Color(...lin(hex));
  const state = { idx: null, k: null, riding: null, prompt: false, trains: new Map(), win: { idx: null, k: null } };

  const trackSide = (idx) => {                                                  // côté de la route où la voie a le plus de terrain praticable (fixe pour toute la ligne)
    if (sideCache.has(idx)) return sideCache.get(idx);
    let best = -1, side = 1;
    for (const sd of [1, -1]) { let n = 0; for (let z = -6000; z < 6000; z += 40) if (roadAllowed(roadX(idx, z), z) >= 0.95 && roadAllowed(roadX(idx, z) + OFF * sd, z) > 0.3) n++; if (n > best) { best = n; side = sd; } }
    sideCache.set(idx, side); return side;
  };
  const trackX = (idx, z) => roadX(idx, z) + OFF * trackSide(idx);
  const segOk = (idx, k) => { for (let z = k * SEG + MARGIN - 40; z <= (k + 1) * SEG - MARGIN + 40; z += 30) if (roadAllowed(roadX(idx, z), z) < 0.95 || settlementNear(trackX(idx, z), z) || settlementNear(roadX(idx, z), z)) return false; return true; };
  const nearestHwy = (x) => { let best = 0, bd = 1e9; for (let i = Math.floor(x / 700) - 2; i <= Math.ceil(x / 700) + 2; i++) if (isHwy(i)) { const d = Math.abs(roadX(i, 0) - x); if (d < bd) { bd = d; best = i; } } return best; };

  // ----- horaire : position du centre du train sur le segment k, et état -----
  function schedule(idx, k, now) {
    const c = (now + hash(idx, k) * CYCLE) % CYCLE, zA = k * SEG + MARGIN, span = SEG - 2 * MARGIN;
    let s, dir, stopped = true, station = 0;                                      // station : 0 = quai de départ (zA), 1 = quai d'arrivée
    const sm = (t) => t * t * (3 - 2 * t);
    if (c < STOP) { s = 0; dir = -1; station = 0; }
    else if (c < STOP + MOVE) { const t = (c - STOP) / MOVE; s = span * sm(t); dir = 1; stopped = false; }
    else if (c < 2 * STOP + MOVE) { s = span; dir = 1; station = 1; }
    else { const t = (c - 2 * STOP - MOVE) / MOVE; s = span * (1 - sm(t)); dir = -1; stopped = false; }
    return { z: zA + s, dir, stopped, station };
  }

  // ----- rails, traverses, quais : reconstruits quand on change de segment -----
  function rebuild(idx, kc) {
    const pos = [], col = [], nor = [], side = trackSide(idx);
    const g0 = lin(0x8a8378), s0 = lin(0x4a3a2c), r0 = lin(0xb9bcc2), p0 = lin(0xc9c4b8), p1 = lin(0x5a5e66), p2 = lin(0xb8452d);
    const quad = (a, b, c, d, cl) => { for (const p of [a, c, b, a, d, c]) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); col.push(cl[0], cl[1], cl[2]); } };
    const quadN = (a, b, c, d, cl, n) => { for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(cl[0], cl[1], cl[2]); } };
    const bx = (x0, x1, y0, y1, z0, z1, cl) => {                               // boîte alignée
      quadN([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], cl, [0, 1, 0]);
      quadN([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cl, [0, 0, 1]); quadN([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cl, [0, 0, -1]);
      quadN([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cl, [1, 0, 0]); quadN([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cl, [-1, 0, 0]);
    };
    for (let k = kc - 1; k <= kc + 1; k++) {
      if (!segOk(idx, k)) continue;
      const z1 = k * SEG + MARGIN - 32, z2 = (k + 1) * SEG - MARGIN + 32;
      for (let z = z1; z < z2; z += 8) {
        const xa = trackX(idx, z), xb = trackX(idx, z + 8), ya = world.heightAt(xa, z) + 0.45, yb = world.heightAt(xb, z + 8) + 0.45;
        quad([xa - 2.1, ya, z], [xa + 2.1, ya, z], [xb + 2.1, yb, z + 8], [xb - 2.1, yb, z + 8], g0);
        for (const sd of [-0.72, 0.72]) quad([xa + sd - 0.09, ya + 0.1, z], [xa + sd + 0.09, ya + 0.1, z], [xb + sd + 0.09, yb + 0.1, z + 8], [xb + sd - 0.09, yb + 0.1, z + 8], r0);
        for (let q = 0; q < 8; q += 2) { const t = q / 8, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + 0.06, zz = z + q; quad([x - 1.4, y, zz], [x + 1.4, y, zz], [x + 1.4, y, zz + 0.45], [x - 1.4, y, zz + 0.45], s0); }
      }
      for (const zs of [k * SEG + MARGIN, (k + 1) * SEG - MARGIN]) {                                     // gare : quai côté route, abri, enseigne
        const xs = trackX(idx, zs) - side * 4.4, ys = world.heightAt(xs, zs) + 0.45;
        bx(xs - 2.2, xs + 2.2, ys - 0.2, ys + 0.3, zs - 38, zs + 38, p0);
        for (const dz of [-14, 14]) for (const dx of [-1.9, 1.9]) bx(xs + dx - 0.1, xs + dx + 0.1, ys + 0.3, ys + 3.4, zs + dz - 0.1, zs + dz + 0.1, p1);
        bx(xs - 2.6, xs + 2.6, ys + 3.4, ys + 3.7, zs - 17, zs + 17, p2);
        bx(xs - 0.1 + side * 1.9, xs + 0.1 + side * 1.9, ys + 0.3, ys + 1.2, zs - 3, zs + 3, p1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    track.geometry.dispose(); track.geometry = geo;
    state.win.idx = idx; state.win.k = kc;
  }

  // ----- un train -----
  function makeTrain() {
    const g = new THREE.Group(), wag = [];
    const box = (w, h, l, hex, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: L(hex) })); m.position.set(0, y, 0); m.castShadow = true; return m; };
    LEN.forEach((len, i) => {
      const w = new THREE.Group(), h = i ? 3.2 : 3.4;
      w.add(box(2.8, h, len, colors[i], 0.9 + h / 2)); w.add(box(2.9, 0.5, len - 0.4, 0x2b2b2e, 0.8)); w.add(box(2.9, 0.7, len * 0.8, 0x111418, 0.9 + h * 0.65));
      w.userData = { len, off: LEN.slice(0, i).reduce((a, b) => a + b, 0) + GAP * i + len / 2 - TOTAL / 2 };      // position du milieu par rapport au centre, côté « arrière »
      g.add(w); wag.push(w);
    });
    ctx.scene.add(g); return { g, wag, boxes: [], st: null };
  }
  function place(tr, idx, k, now) {
    const st = schedule(idx, k, now); tr.st = st; tr.boxes.length = 0;
    for (const w of tr.wag) {
      const z = st.z + st.dir * -w.userData.off, x = trackX(idx, z), x2 = trackX(idx, z + 2);
      const y = world.heightAt(x, z) + 0.6, y2 = world.heightAt(x2, z + 2) + 0.6;
      w.position.set(x, y, z); w.rotation.set(0, 0, 0); w.lookAt(x2, y2, z + 2);
      tr.boxes.push({ x, z, hl: w.userData.len / 2, y });
    }
  }

  const api = {
    get riding() { return !!state.riding; },
    /** Appelé à chaque pas. */
    update(dt, px, pz, now) {
      const idx = nearestHwy(px), kc = Math.floor(pz / SEG);
      if (state.win.idx !== idx || state.win.k !== kc) rebuild(idx, kc);
      for (let k = kc - 1; k <= kc + 1; k++) {
        const key = idx + ':' + k;
        if (!segOk(idx, k)) continue;
        let tr = state.trains.get(key);
        if (!tr) { tr = makeTrain(); tr.idx = idx; tr.k = k; state.trains.set(key, tr); }
        place(tr, idx, k, now);
      }
      for (const [key, tr] of state.trains) if (tr.idx !== idx || Math.abs(tr.k - kc) > 1) { ctx.scene.remove(tr.g); state.trains.delete(key); if (state.riding && state.riding.tr === tr) state.riding = null; }
      state.idx = idx;
      for (const tr of state.trains.values()) tr.wag.forEach((w, i) => { const hide = !!state.riding && state.riding.tr === tr && state.riding.wagon === i; w.children[0].visible = !hide; w.children[2].visible = !hide; });   // la voiture où l'on est assis est ouverte : on voit le paysage
      // invite à monter
      state.prompt = false;
      if (!state.riding) {
        const n = api.nearTrain(px, pz);
        if (n) state.prompt = true;
      }
      if (state.riding) { const tr = state.riding.tr; if (tr.st && !tr.st.stopped) state.riding.moved = true; }
    },
    /** Train à quai tout près (≤ 14 m de la voie, devant une voiture du train) ; sinon null. */
    nearTrain(x, z) {
      for (const tr of state.trains.values()) {
        if (!tr.st || !tr.st.stopped) continue;
        for (const b of tr.boxes) if (Math.abs(z - b.z) < b.hl + 6 && Math.abs(x - trackX(tr.idx, z)) < 26) return { tr, box: b };
      }
      return null;
    },
    get prompt() { return state.prompt; },
    /** Monter : renvoie vrai si on est monté. Le joueur est ensuite porté par seat(). */
    board(x, z) { const n = api.nearTrain(x, z); if (!n) return false; state.riding = { tr: n.tr, wagon: 1, moved: false }; return true; },
    /** Descendre : seulement à quai. Renvoie { x, z, yaw } sur le quai, ou null si le train roule. */
    getOff() {
      const r = state.riding; if (!r) return null;
      if (!r.tr.st.stopped) return null;
      const side = trackSide(r.tr.idx), b = r.tr.boxes[r.wagon], x = trackX(r.tr.idx, b.z) - side * 4.4;
      state.riding = null; return { x, z: b.z, yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2 };
    },
    /** Place du joueur dans le train : { x, y, z, yaw }. */
    seat() {
      const r = state.riding; if (!r) return null;
      const w = r.tr.wag[r.wagon], b = r.tr.boxes[r.wagon];
      return { x: w.position.x, y: b.y + 0.9, z: w.position.z, yaw: r.tr.st.dir > 0 ? 0 : Math.PI };
    },
    /** Collision pour les voitures : { nx, nz } (normale vers l'extérieur) ou false. */
    blocked(x, z, r) {
      for (const tr of state.trains.values()) {
        for (const b of tr.boxes) {
          const bx = trackX(tr.idx, b.z), dx = x - bx, dz = z - b.z, ex = HALF_W + r - Math.abs(dx), ez = b.hl + r - Math.abs(dz);
          if (ex > 0 && ez > 0) return ex < ez ? { nx: Math.sign(dx) || 1, nz: 0 } : { nx: 0, nz: Math.sign(dz) || 1 };
        }
      }
      return false;
    },
    dispose() { ctx.scene.remove(group); for (const tr of state.trains.values()) ctx.scene.remove(tr.g); state.trains.clear(); },
  };
  return api;
}
