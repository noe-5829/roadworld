// Constructeur de géométries « en blocs » : boîtes, rampes, toits à deux pentes, quads de sol.
// Tout est fusionné dans UNE BufferGeometry à couleurs de sommets (aplats, aucune texture).
// Repère local d'un objet : avant = −Z, Y haut. `y` = bas de la boîte, (x, z) = centre.
import { color } from '../../../common/core/index.js';

const cache = new Map();                       // hex → [r, g, b] linéaires (règle des couleurs du noyau)
export function rgb(hex) {
  let c = cache.get(hex);
  if (!c) { const t = color(hex); c = [t.r, t.g, t.b]; cache.set(hex, c); }
  return c;
}
/** Éclaircit (k > 1) ou assombrit (k < 1) un hex d'écran. */
export function shade(hex, k) {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * k)), g = Math.min(255, Math.round(((hex >> 8) & 255) * k)), b = Math.min(255, Math.round((hex & 255) * k));
  return (r << 16) | (g << 8) | b;
}
export function mix(a, b, t) {
  const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

export class VB {
  constructor() { this.p = []; this.n = []; this.c = []; this.count = 0; }

  /** Un triangle ou un quad ; pts = [[x,y,z]…] en repère local ; n = normale locale. */
  face(pts, n, hex, ox, oy, oz, cs, sn) {
    const col = rgb(hex);
    const nx = n[0] * cs + n[2] * sn, nz = -n[0] * sn + n[2] * cs;
    const tri = (a, b, c) => {
      for (const q of [a, b, c]) {
        const x = q[0] * cs + q[2] * sn, z = -q[0] * sn + q[2] * cs;
        this.p.push(ox + x, oy + q[1], oz + z); this.n.push(nx, n[1], nz); this.c.push(col[0], col[1], col[2]);
      }
      this.count += 3;
    };
    tri(pts[0], pts[1], pts[2]);
    if (pts.length === 4) tri(pts[0], pts[2], pts[3]);
  }

  /** Boîte. o.yaw : rotation autour de Y ; o.bottom : dessiner le dessous ; o.tilt : non géré (garder simple). */
  box(cx, y, cz, w, h, d, hex, o) {
    const yaw = (o && o.yaw) || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex, cx, y, cz, cs, sn);
    F([[hx, 0, hz], [hx, 0, -hz], [hx, h, -hz], [hx, h, hz]], [1, 0, 0]);
    F([[-hx, 0, -hz], [-hx, 0, hz], [-hx, h, hz], [-hx, h, -hz]], [-1, 0, 0]);
    F([[-hx, 0, hz], [hx, 0, hz], [hx, h, hz], [-hx, h, hz]], [0, 0, 1]);
    F([[hx, 0, -hz], [-hx, 0, -hz], [-hx, h, -hz], [hx, h, -hz]], [0, 0, -1]);
    F([[-hx, h, hz], [hx, h, hz], [hx, h, -hz], [-hx, h, -hz]], [0, 1, 0]);
    if (o && o.bottom) F([[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]], [0, -1, 0]);
    return this;
  }
  /** Quad horizontal (sol, route, ligne) : centre (cx, cz), taille w × d, hauteur y. */
  top(cx, cz, w, d, y, hex) {
    const hx = w / 2, hz = d / 2;
    this.face([[-hx, 0, hz], [hx, 0, hz], [hx, 0, -hz], [-hx, 0, -hz]], [0, 1, 0], hex, cx, y, cz, 1, 0);
    return this;
  }
  /** Rampe : bas (hauteur 0) du côté −Z local, haut (h) du côté +Z local. */
  wedge(cx, y, cz, w, h, d, hex, o) {
    const yaw = (o && o.yaw) || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex, cx, y, cz, cs, sn);
    const l = Math.hypot(2 * hz, h), sy = 2 * hz / l, sz = -h / l;
    F([[-hx, h, hz], [hx, h, hz], [hx, 0, -hz], [-hx, 0, -hz]], [0, sy, sz]);
    F([[-hx, 0, hz], [hx, 0, hz], [hx, h, hz], [-hx, h, hz]], [0, 0, 1]);
    F([[hx, 0, hz], [hx, 0, -hz], [hx, h, hz]], [1, 0, 0]);
    F([[-hx, 0, -hz], [-hx, 0, hz], [-hx, h, hz]], [-1, 0, 0]);
    return this;
  }
  /** Toit à deux pentes, faîtage le long de Z local. */
  gable(cx, y, cz, w, h, d, hex, o) {
    const yaw = (o && o.yaw) || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const hx = w / 2, hz = d / 2, F = (pts, n) => this.face(pts, n, hex, cx, y, cz, cs, sn);
    const l = Math.hypot(h, hx), a = h / l, b = hx / l, shade2 = (o && o.hex2) || hex;
    F([[-hx, 0, -hz], [-hx, 0, hz], [0, h, hz], [0, h, -hz]], [-a, b, 0]);
    this.face([[0, h, -hz], [0, h, hz], [hx, 0, hz], [hx, 0, -hz]], [a, b, 0], shade2, cx, y, cz, cs, sn);
    F([[-hx, 0, hz], [hx, 0, hz], [0, h, hz]], [0, 0, 1]);
    F([[hx, 0, -hz], [-hx, 0, -hz], [0, h, -hz]], [0, 0, -1]);
    return this;
  }
  /** Fusionne une autre construction translatée. */
  add(other, dx = 0, dy = 0, dz = 0) {
    for (let i = 0; i < other.p.length; i += 3) this.p.push(other.p[i] + dx, other.p[i + 1] + dy, other.p[i + 2] + dz);
    for (let i = 0; i < other.n.length; i++) this.n.push(other.n[i]);
    for (let i = 0; i < other.c.length; i++) this.c.push(other.c[i]);
    this.count += other.count;
    return this;
  }
  geometry() {
    const THREE = window.THREE, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// ---- matériaux partagés (un par usage) ----
let mats = null;
export function materials() {
  if (mats) return mats;
  const THREE = window.THREE;
  mats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    burnt: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(0x5a5a5a) }),
    hurt: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(0xb9b0a8) }),
    flash: new THREE.MeshLambertMaterial({ vertexColors: true, color: color(0xffffff), emissive: color(0xffffff) }),
    redLamp: new THREE.MeshBasicMaterial({ color: color(0xe24b4b) }),
    blueLamp: new THREE.MeshBasicMaterial({ color: color(0x4a6cf0) }),
    tailDim: new THREE.MeshBasicMaterial({ color: color(0x9a2323) }),
    tailOn: new THREE.MeshBasicMaterial({ color: color(0xff3b30) }),
    lampOff: new THREE.MeshBasicMaterial({ color: color(0x222630) }),
    glow: new THREE.MeshBasicMaterial({ color: color(0xfad24c) }),
    cube: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    water: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };
  return mats;
}
