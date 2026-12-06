// Train de Libre : il PASSE, c'est tout (on ne peut ni monter dedans ni le conduire). Rails posés à 18 m à côté de la grande route la plus proche ;
// un petit train (locomotive + 3 wagons) y roule tout seul, va et vient, et reste invisible là où la voie n'a pas de route (montagne, mer).
// Tout est construit en code, sans fichier ni son. Les rails sont redessinés autour du joueur quand il s'éloigne (fenêtre de 700 m).
import { roadX, isHwy, roadAllowed, lin } from '../../../common/world/index.js';

const OFF = 18, WIN = 350, SEGM = 8, SPEED = 26;

export function createTrains(ctx, world) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  const railMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const track = new THREE.Mesh(new THREE.BufferGeometry(), railMat);
  track.frustumCulled = false;
  group.add(track);
  ctx.scene.add(group);

  // ----- le train -----
  const train = new THREE.Group(), parts = [];
  const box = (w, h, l, hex, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: new THREE.Color(...lin(hex)) }));
    m.position.set(0, y, z); m.castShadow = true; return m;
  };
  const cars = [{ l: 12, c: 0x2f4f8a, h: 3.4 }, { l: 16, c: 0xb8452d, h: 3.2 }, { l: 16, c: 0xc9a23a, h: 3.2 }, { l: 16, c: 0xb8452d, h: 3.2 }];
  let zc = 0;
  for (const c of cars) {
    const g = new THREE.Group();
    g.add(box(2.8, c.h, c.l, c.c, 0.9 + c.h / 2, 0));
    g.add(box(2.9, 0.5, c.l - 0.4, 0x2b2b2e, 0.8, 0));
    g.add(box(2.9, 0.7, c.l * 0.8, 0x111418, 0.9 + c.h * 0.65, 0));            // bande de vitres
    g.userData.z = zc - c.l / 2; zc -= c.l + 1.2; train.add(g); parts.push(g);
  }
  const window_ = { z0: 0, idx: 0, built: false };
  const st = { s: 0, dir: -1, idx: null, wait: 0 };
  ctx.scene.add(train); train.visible = false;

  let side = 1;
  const sideX = (idx, z) => roadX(idx, z) + OFF * side;
  function nearestHwy(x) { let best = null; for (let i = Math.floor(x / 700) - 2; i <= Math.ceil(x / 700) + 2; i++) if (isHwy(i)) { const d = Math.abs(roadX(i, 0) - x); if (!best || d < best.d) best = { i, d }; } return best ? best.i : 0; }

  function rebuild(idx, zc0) {
    let best = -1;                                                           // côté de la route où la voie a le plus de terrain praticable
    for (const sd of [1, -1]) { let n = 0; for (let z = zc0 - WIN; z < zc0 + WIN; z += SEGM * 2) if (roadAllowed(roadX(idx, z) + OFF * sd, z) >= 0.95) n++; if (n > best) { best = n; side = sd; } }
    const pos = [], col = [], nor = [], g0 = lin(0x8a8378), s0 = lin(0x4a3a2c), r0 = lin(0xb9bcc2);
    const quad = (a, b, c, d, cl) => { for (const p of [a, c, b, a, d, c]) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); col.push(cl[0], cl[1], cl[2]); } };
    const z1 = zc0 - WIN, z2 = zc0 + WIN;
    for (let z = Math.floor(z1 / SEGM) * SEGM; z < z2; z += SEGM) {
      const xa = sideX(idx, z), xb = sideX(idx, z + SEGM);
      if (roadAllowed(xa, z) < 0.95 || roadAllowed(xb, z + SEGM) < 0.95) continue;
      const ya = world.heightAt(xa, z) + 0.45, yb = world.heightAt(xb, z + SEGM) + 0.45;
      quad([xa - 2.1, ya, z], [xa + 2.1, ya, z], [xb + 2.1, yb, z + SEGM], [xb - 2.1, yb, z + SEGM], g0);                    // ballast
      for (const side of [-0.72, 0.72]) quad([xa + side - 0.09, ya + 0.1, z], [xa + side + 0.09, ya + 0.1, z], [xb + side + 0.09, yb + 0.1, z + SEGM], [xb + side - 0.09, yb + 0.1, z + SEGM], r0);   // rails
      for (let k = 0; k < SEGM; k += 2) { const t = k / SEGM, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + 0.06, zz = z + k; quad([x - 1.4, y, zz], [x + 1.4, y, zz], [x + 1.4, y, zz + 0.45], [x - 1.4, y, zz + 0.45], s0); }   // traverses
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    track.geometry.dispose(); track.geometry = geo; track.receiveShadow = true;
    window_.z0 = zc0; window_.idx = idx; window_.built = true;
  }

  return {
    update(dt, px, pz) {
      const idx = nearestHwy(px);
      if (!window_.built || idx !== window_.idx || Math.abs(pz - window_.z0) > 150) rebuild(idx, pz);
      // le train : il traverse la fenêtre, repart dans l'autre sens après une pause
      if (st.idx !== idx) { st.s = pz - (st.first === undefined ? (/trainnow/.test(location.search) ? 45 : 140) : WIN) * st.dir; st.first = 1; st.idx = idx; }
      if (st.wait > 0) { st.wait -= dt; train.visible = false; return; }
      st.s += st.dir * SPEED * dt;
      if ((st.dir > 0 && st.s > pz + WIN + 80) || (st.dir < 0 && st.s < pz - WIN - 80)) { st.dir = -st.dir; st.wait = 25 + Math.random() * 25; st.s = pz - st.dir * (WIN + 60); return; }
      const ok = roadAllowed(sideX(idx, st.s), st.s) >= 0.95;
      train.visible = ok;
      if (!ok) return;
      // chaque élément suit la voie : position sur le sol, cap selon la pente de la route
      for (const g of parts) {
        const zz = st.s + st.dir * g.userData.z, x = sideX(idx, zz), x2 = sideX(idx, zz + 2), y = world.heightAt(x, zz) + 0.6, y2 = world.heightAt(x2, zz + 2) + 0.6;
        g.position.set(x, y, zz); g.rotation.set(0, 0, 0);
        g.lookAt(x2, y2, zz + 2);
      }
      train.position.set(0, 0, 0);
    },
    dispose() { ctx.scene.remove(group); ctx.scene.remove(train); },
  };
}
