// ================= circulation =================
const traffic = [];
const MAXT = 12;
let trafficTimer = 1;
const TRAFFIC_COLORS = [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x2c3e50, 0x8e44ad, 0xe67e22, 0x95a5a6];
const CAR_NAME = { hatch: 'Citadine', pickup: 'Pick-up', van: 'Camionnette', truck: 'Camion' };

const trafficMat = useEnv(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3 }), 0.65);
const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const GLASS = 0x0f1b28, TRIM = 0x15171a, HEADC = 0xfff1c9, TAILC = 0xc41c1c;
const trafficCache = new Map(), wheelCache = new Map();

function buildTraffic(type, hex) {
  const key = type + hex;
  let e = trafficCache.get(key); if (e) return e;
  const body = [], lamp = [];
  const P_ = (g, c, x, y, z) => { const q = paint(plain(g), c); if (x !== undefined) xform(q, x, y, z); return q; };
  const bx = (w, h, d, c, x, y, z, list) => (list || body).push(P_(new THREE.BoxGeometry(w, h, d), c, x, y, z));
  const lights = (hz, tz, y, sx, w) => { for (const s of [-1, 1]) { bx(w || 0.36, 0.12, 0.05, HEADC, s * sx, y, hz, lamp); bx(w || 0.36, 0.12, 0.05, TAILC, s * sx, y, tz, lamp); } };
  let circles;
  if (type === 'hatch') {
    body.push(P_(profileGeo([[-1.9, 0.32], [-1.96, 0.56], [-1.78, 0.72], [-1.0, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5], [1.9, 0.32]], 1.8, 0.08), hex));
    body.push(P_(profileGeo([[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]], 1.56, 0.025), GLASS));
    body.push(P_(profileGeo([[0.0, 1.27], [0.06, 1.36], [0.9, 1.38], [0.97, 1.3]], 1.6, 0.03), hex));
    bx(1.7, 0.2, 0.1, TRIM, 0, 0.4, -2.0); bx(1.7, 0.2, 0.1, TRIM, 0, 0.4, 2.0);
    lights(-2.02, 2.02, 0.66, 0.55);
    circles = [{ z: 0, r: 2.1 }];
  } else if (type === 'pickup') {
    body.push(P_(profileGeo([[-2.3, 0.32], [-2.36, 0.6], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62], [2.3, 0.32]], 1.9, 0.08), hex));
    body.push(P_(profileGeo([[-1.2, 0.9], [-0.72, 1.42], [0.28, 1.46], [0.56, 0.9]], 1.64, 0.025), GLASS));
    body.push(P_(profileGeo([[-0.72, 1.4], [-0.68, 1.48], [0.22, 1.5], [0.26, 1.42]], 1.68, 0.03), hex));
    bx(1.8, 0.3, 1.9, 0x2c2f34, 0, 1.0, 1.45);
    bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, -2.38); bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, 2.4);
    lights(-2.42, 2.42, 0.7, 0.62);
    circles = [{ z: -0.5, r: 2.1 }, { z: 1.2, r: 1.9 }];
  } else if (type === 'van') {
    body.push(P_(profileGeo([[-2.2, 0.32], [-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.32]], 1.95, 0.1), hex));
    body.push(P_(profileGeo([[-2.18, 1.22], [-1.77, 1.76], [-1.42, 1.76], [-1.46, 1.22]], 1.7, 0.02), GLASS));
    for (const s of [-1, 1]) bx(0.03, 0.42, 1.0, GLASS, s * 1.0, 1.42, -1.0);
    bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, -2.25); bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, 2.3);
    lights(-2.3, 2.3, 0.7, 0.65, 0.34);
    circles = [{ z: -0.4, r: 2.2 }, { z: 1.4, r: 2.0 }];
  } else { // camion
    bx(2.3, 2.1, 2.2, hex, 0, 1.7, -4);
    bx(2.1, 0.7, 0.08, GLASS, 0, 2.3, -5.11);
    bx(2.5, 2.8, 6.4, 0xdcdcdc, 0, 2.2, 0.6);
    bx(2.2, 0.4, 9.4, TRIM, 0, 0.75, -0.2);
    lights(-5.14, 4.53, 0.9, 0.8, 0.4);
    circles = [{ z: -3.8, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
  }
  e = { body: mergeGeos(body), lamp: mergeGeos(lamp), circles };
  trafficCache.set(key, e);
  return e;
}
function wheelGeo(rad) {
  const k = rad.toFixed(2);
  let g = wheelCache.get(k); if (g) return g;
  const parts = [];
  const tire = new THREE.CylinderGeometry(rad, rad, 0.32, 14); tire.rotateZ(Math.PI / 2);
  parts.push(paint(plain(tire), 0x0d0d0f));
  const rim = new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, 0.34, 10); rim.rotateZ(Math.PI / 2);
  parts.push(paint(plain(rim), 0x7d838b));
  for (let i = 0; i < 3; i++) parts.push(xform(paint(plain(new THREE.BoxGeometry(0.36, rad * 1.3, 0.07)), 0xc4c9cf), 0, 0, 0, i * Math.PI / 3));
  g = mergeGeos(parts); wheelCache.set(k, g); return g;
}
function makeTrafficCar(type, hex) {
  const e = buildTraffic(type, hex);
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const bm = new THREE.Mesh(e.body, trafficMat); bm.castShadow = true; g.add(bm);
  g.add(new THREE.Mesh(e.lamp, lightsMat));
  const spins = [], wheels = [];
  const rad = { hatch: 0.34, pickup: 0.4, van: 0.38, truck: 0.5 }[type];
  const zs = { hatch: [-1.2, 1.2], pickup: [-1.5, 1.5], van: [-1.5, 1.5], truck: [-3.6, 0.8, 2.6] }[type];
  const track = type === 'hatch' ? 0.9 : (type === 'truck' ? 1.0 : 0.95);
  const wg = wheelGeo(rad);
  for (const z of zs) for (const sx of [-1, 1]) {
    const sp = new THREE.Group();
    sp.position.set(sx * track, rad, z);
    sp.add(new THREE.Mesh(wg, trafficMat));
    g.add(sp); spins.push(sp);
  }
  scene.add(g);
  return { g, spins, circles: e.circles, body: bm };
}

function laneX(k, z, zdir) { return k * ROAD_SP + wig(z, k) + 3.3 * (zdir < 0 ? 1 : -1); }

function trySpawnTraffic() {
  if (Math.abs(roadOffset(P.x, P.z)) > 500) return;
  const k = Math.round(P.x / ROAD_SP);
  const zdir = Math.random() < 0.5 ? -1 : 1;
  const z = P.z + (Math.random() < 0.5 ? 1 : -1) * (420 + Math.random() * 180);
  for (const o of traffic) if (o.k === k && o.zdir === zdir && Math.abs(o.z - z) < 60) return;
  const r = Math.random();
  const type = r < 0.55 ? 'hatch' : (r < 0.7 ? 'pickup' : (r < 0.9 ? 'van' : 'truck'));
  const m = makeTrafficCar(type, TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]);
  const v = 18 + Math.random() * 14;
  traffic.push({ type, g: m.g, body: m.body, spins: m.spins, circles: m.circles, k, z, zdir, v, vt: v, x: laneX(k, z, zdir), y: 0, yaw: 0, fx: 0, fz: zdir, pitch: 0, base: v, wOn: true });
}

function updateTraffic(dt) {
  trafficTimer -= dt;
  if (trafficTimer <= 0) { trafficTimer = 0.7; if (traffic.length < MAXT) trySpawnTraffic(); }
  for (let i = traffic.length - 1; i >= 0; i--) {
    const T = traffic[i];
    if (Math.hypot(T.x - P.x, T.z - P.z) > 800) { scene.remove(T.g); traffic.splice(i, 1); continue; }
    // vitesse souhaitée : ralentir derrière un véhicule ou devant le joueur
    let vt = T.base;
    for (const o of traffic) {
      if (o === T || o.k !== T.k || o.zdir !== T.zdir) continue;
      const gap = (o.z - T.z) * T.zdir - 6;
      if (gap > 0 && gap < 40) vt = Math.min(vt, o.v, Math.max(0, gap * 1.2));
    }
    const gp = (P.z - T.z) * T.zdir - 6;
    if (gp > 0 && gp < 40 && Math.abs(P.x - T.x) < 2.8) vt = Math.min(vt, Math.max(0, gp * 1.2));
    T.v += clamp(vt - T.v, -25 * dt, 6 * dt);

    const dxdz = (wig(T.z + 1, T.k) - wig(T.z - 1, T.k)) / 2;
    T.z += T.zdir * T.v * dt / Math.sqrt(1 + dxdz * dxdz);
    T.x = laneX(T.k, T.z, T.zdir);
    const dxv = dxdz * T.zdir, dzv = T.zdir, l = Math.hypot(dxv, dzv);
    T.fx = dxv / l; T.fz = dzv / l;
    T.yaw = Math.atan2(-T.fx, -T.fz);
    const hf = surfaceAt(T.x + T.fx * 1.8, T.z + T.fz * 1.8), hb = surfaceAt(T.x - T.fx * 1.8, T.z - T.fz * 1.8);
    T.y = (hf + hb) / 2;
    T.pitch = Math.atan2(hf - hb, 3.6);
    const dd = Math.hypot(T.x - P.x, T.z - P.z), nearC = dd < 150;
    if (nearC) for (const s of T.spins) s.rotation.x -= T.v * dt / 0.4;
    if (nearC !== T.wOn) { T.wOn = nearC; for (const s of T.spins) s.visible = nearC; }
    T.body.castShadow = dd < 125;
    T.g.visible = dd < 640;
  }
}


// ---- collisions et destruction ----
let carsDestroyed = 0;
const wrecks = [];
function destroyTraffic(T, i, power, lite) {
  createExplosion(T.x, T.y, T.z, power, lite);
  traffic.splice(i, 1);
  if (lite) scene.remove(T.g);
  else {   // l'épave est projetée en avant en tournoyant, puis retombe et explose une seconde fois
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sp = 16 + 9 * power + Math.hypot(P.vx, P.vz) * 0.45;
    wrecks.push({ g: T.g, x: T.x, y: T.y, z: T.z, vx: fx * sp + (Math.random() - 0.5) * 6, vz: fz * sp + (Math.random() - 0.5) * 6, vy: 11 + Math.random() * 6,
      sx: (Math.random() - 0.5) * 7, sy: (Math.random() - 0.5) * 5, sz: (Math.random() - 0.5) * 8, rx: T.pitch || 0, ry: T.yaw, rz: 0, age: 0, pf: 0 });
  }
  carsDestroyed++;
  $('kills').textContent = carsDestroyed;
  addMoney(CAR_REW[T.type] || 30, CAR_NAME[T.type] || 'Voiture');
}
function collideTraffic() {
  for (let i = traffic.length - 1; i >= 0; i--) {
    const T = traffic[i];
    const tbx = Math.sin(T.yaw), tbz = Math.cos(T.yaw);
    let hit = false, impact = 0, hnx = 0, hnz = 0;
    for (const c of T.circles) {
      const cx = T.x + tbx * c.z, cz = T.z + tbz * c.z;
      const ex = P.x - cx, ez = P.z - cz, rr = c.r + 1.7;
      const d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
        const rel = (P.vx - T.fx * T.v) * nx + (P.vz - T.fz * T.v) * nz;
        impact = Math.max(impact, Math.abs(rel));
        // Le joueur conserve l'avantage : la voiture percutée est éjectée et détruite.
        P.x += nx * (rr - d) * 0.45; P.z += nz * (rr - d) * 0.45;
        hit = true; hnx = nx; hnz = nz;
        break;
      }
    }
    if (hit) {
      const pw = clamp(impact / 22, 0.8, 1.8);
      destroyTraffic(T, i, pw, false);
      carCrash({ sev: clamp(4 + impact * 0.2, 4, 15), nx: hnx, nz: hnz, t: null });   // une bosse de plus sur le capot (visuel seulement)
      // le souffle de l'explosion propulse la voiture vers l'avant
      const kick = 12 + 8 * pw, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      P.vx += fx * kick; P.vz += fz * kick; nitK = Math.min(1, nitK + 0.7);
    }
  }
}
