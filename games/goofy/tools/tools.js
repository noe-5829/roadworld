// Groupe de modules (31-tools.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { useEnv } from '../render/render.js';

// ======== tools/31-tools.js ========
const _o = new THREE.Object3D();                       // objet de travail pour composer les matrices
// ================= outils de modélisation (formes partagées) =================
const geoCache = new Map();
const matCache = new Map();
export function bgeo(w, h, d) {
  const k = w + ',' + h + ',' + d;
  let g = geoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); }
  return g;
}
export function lamC(hex) {
  let m = matCache.get('l' + hex);
  if (!m) { m = new THREE.MeshLambertMaterial({ color: hex }); matCache.set('l' + hex, m); }
  return m;
}
function stdC(hex) {
  let m = matCache.get('s' + hex);
  if (!m) { m = useEnv(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.27, metalness: 0.38 }), 0.9); matCache.set('s' + hex, m); }
  return m;
}
export function mbox(parent, w, h, d, mat, x, y, z) {
  const o = new THREE.Mesh(bgeo(w, h, d), mat);
  o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
}
// --- fusion de formes : peu d'appels de dessin = un jeu fluide ---
function plain(g) {                       // copie non indexée : position + normale
  const n = g.index ? g.toNonIndexed() : g.clone();
  if (!n.attributes.normal) n.computeVertexNormals();
  n.deleteAttribute('uv'); if (n.attributes.uv2) n.deleteAttribute('uv2');
  return n;
}
GS.plain = plain;
export function paint(g, hex) {                  // couleur par sommet
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(hex);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export function xform(g, x, y, z, rx, ry, rz, sx, sy, sz) {
  _o.position.set(x || 0, y || 0, z || 0); _o.rotation.set(rx || 0, ry || 0, rz || 0);
  _o.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
  _o.updateMatrix(); g.applyMatrix4(_o.matrix); return g;
}
function mergeGeos(list) {
  let total = 0, hasCol = false;
  for (const g of list) { total += g.attributes.position.count; if (g.attributes.color) hasCol = true; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = hasCol ? new Float32Array(total * 3).fill(1) : null;
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
GS.mergeGeos = mergeGeos;
// une pièce animée (userData.keep, ou userData.s = sens de balancement d'une jambe / d'un bras) n'est jamais fusionnée
export function isKept(o, root) { for (let p = o; p && p !== root; p = p.parent) if (p.userData && (p.userData.keep || p.userData.s !== undefined)) return true; return false; }
export function mergeByMaterial(root, refine, only) {   // fusionne les maillages immobiles qui partagent un matériau (refine = longueur max d'arête : maillage assez fin pour se déformer ; only = ensemble de matériaux concernés)
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4();
  const groups = new Map(), dead = [];
  root.traverse(o => {
    if (!o.isMesh || o === root || isKept(o, root)) return;
    const g = plain(o.geometry);
    g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    const k = o.material.uuid;
    let e = groups.get(k); if (!e) { e = { mat: o.material, list: [], cast: o.castShadow }; groups.set(k, e); }
    e.list.push(g); dead.push(o);
  });
  for (const o of dead) o.parent.remove(o);
  for (const e of groups.values()) { let g = mergeGeos(e.list); if (refine && (!only || only.has(e.mat))) g = refineGeo(g, refine); const m = new THREE.Mesh(g, e.mat); m.castShadow = e.cast; root.add(m); }
}

// Subdivision adaptative et CONFORME d'un maillage non indexé (position + normale [+ couleur]) :
// toute arête plus longue que maxLen est coupée en deux, et son voisin aussi (aucune fissure quand les sommets bougent).
// Sert à rendre la carrosserie assez fine pour que les bosses se voient.
function refineGeo(g, maxLen) {
  const hasCol = !!g.attributes.color;
  const pa = g.attributes.position.array, na = g.attributes.normal.array, ca = hasCol ? g.attributes.color.array : null;
  const idOf = new Map(); let nid = 0;
  const vid = (x, y, z) => { const k = Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000); let v = idOf.get(k); if (v === undefined) { v = nid++; idOf.set(k, v); } return v; };
  // un coin = [x, y, z, nx, ny, nz, r, g, b, id]
  let tris = [];
  for (let i = 0; i < pa.length; i += 9) {
    const t = [];
    for (let c = 0; c < 3; c++) {
      const o = i + c * 3;
      t.push([pa[o], pa[o + 1], pa[o + 2], na[o], na[o + 1], na[o + 2], hasCol ? ca[o] : 0, hasCol ? ca[o + 1] : 0, hasCol ? ca[o + 2] : 0, vid(pa[o], pa[o + 1], pa[o + 2])]);
    }
    tris.push(t);
  }
  const L2 = maxLen * maxLen, ek = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
  const mid = (p, q, id) => {
    const nx = p[3] + q[3], ny = p[4] + q[4], nz = p[5] + q[5], l = Math.hypot(nx, ny, nz) || 1;
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, nx / l, ny / l, nz / l, (p[6] + q[6]) / 2, (p[7] + q[7]) / 2, (p[8] + q[8]) / 2, id];
  };
  const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  for (let pass = 0; pass < 9; pass++) {
    const marked = new Map();
    let any = false;
    for (const t of tris) for (let e = 0; e < 3; e++) {
      const p = t[e], q = t[(e + 1) % 3];
      if (d2(p, q) > L2) { const k = ek(p[9], q[9]); if (!marked.has(k)) { marked.set(k, nid++); any = true; } }
    }
    if (!any) break;
    const out = [];
    for (const t of tris) {
      const f = [0, 1, 2].map(e => marked.get(ek(t[e][9], t[(e + 1) % 3][9])));
      const n = (f[0] !== undefined) + (f[1] !== undefined) + (f[2] !== undefined);
      if (!n) { out.push(t); continue; }
      const M = e => mid(t[e], t[(e + 1) % 3], f[e]);
      if (n === 3) {
        const m0 = M(0), m1 = M(1), m2 = M(2);
        out.push([t[0], m0, m2], [m0, t[1], m1], [m2, m1, t[2]], [m0, m1, m2]);
      } else if (n === 1) {
        const k = f[0] !== undefined ? 0 : (f[1] !== undefined ? 1 : 2);
        const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = M(k);
        out.push([a, m, c], [m, b, c]);
      } else {
        const k = f[0] === undefined ? 0 : (f[1] === undefined ? 1 : 2);   // l'arête non coupée
        const a = t[(k + 1) % 3], b = t[(k + 2) % 3], c = t[k], ma = M((k + 1) % 3), mb = M((k + 2) % 3);
        // a-b et b-c coupées (a,b,c = coins tournés) ; ma = milieu de a-b, mb = milieu de b-c
        out.push([ma, b, mb]);
        if (d2(a, mb) < d2(ma, c)) out.push([a, ma, mb], [a, mb, c]); else out.push([ma, mb, c], [a, ma, c]);
      }
    }
    tris = out;
  }
  const n = tris.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = hasCol ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const t of tris) for (let c = 0; c < 3; c++) {
    const v = t[c];
    pos[o] = v[0]; pos[o + 1] = v[1]; pos[o + 2] = v[2]; nor[o] = v[3]; nor[o + 1] = v[4]; nor[o + 2] = v[5];
    if (col) { col[o] = v[6]; col[o + 1] = v[7]; col[o + 2] = v[8]; }
    o += 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// ================= carrosserie déformable =================
// Jusqu'à 8 bosses. Chacune : un centre (repère de la voiture), un rayon, une direction d'enfoncement, une profondeur.
// Le même champ de déformation s'applique à toute la carrosserie (peinture, vitres, pare-chocs, phares) : les pièces restent collées.
// Effet purement visuel : la simulation ne lit jamais ces valeurs (vitesse et réactions de la voiture ne changent pas).
export const DENT_N = 8;
export const dentA = [];
export const dentB = [];
for (let i = 0; i < DENT_N; i++) { dentA.push(new THREE.Vector4(0, 0, 0, 1)); dentB.push(new THREE.Vector4(0, 0, 0, 0)); }
const DENT_GLSL = `
uniform vec4 uDentA[8];
uniform vec4 uDentB[8];
varying float vDmg; varying vec3 vLp;
vec3 dentField(vec3 p, inout vec3 n, out float dmg) {
  vec3 disp = vec3(0.0); vec3 dn = vec3(0.0); dmg = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 B = uDentB[i];
    if (B.w <= 0.0) continue;
    vec4 A = uDentA[i];
    vec3 d = p - A.xyz;
    float R2 = A.w * A.w;
    float q = dot(d, d) / R2;
    if (q >= 1.0) continue;
    float f = 1.0 - q;
    float f2 = f * f;
    float cr = 0.8 + 0.34 * sin(d.x * 9.0 + float(i) * 1.7) * sin(d.y * 8.0 + 0.7) * sin(d.z * 10.0 + 2.3);   // plis de tôle
    float amt = B.w * f2 * cr;
    disp += B.xyz * amt + vec3(0.0, 0.34 * amt * (1.0 - abs(B.y)) * smoothstep(0.62, 0.85, p.y), 0.0);       // le capot flambe vers le haut
    dn += (-4.0 * f * B.w / R2) * d * dot(B.xyz, n);
    dmg += f2 * min(1.0, B.w * 3.0 + 0.04);
  }
  n = normalize(n - dn);
  return disp;
}`;
// o.tint / o.tintAmt : couleur de la tôle mise à nu ; o.rough : la peinture devient mate, rayée
export function makeDentable(mat, o) {
  o = o || {};
  const lit = !mat.isMeshBasicMaterial;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDentA = { value: dentA }; sh.uniforms.uDentB = { value: dentB };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + DENT_GLSL)
      .replace('void main() {', 'void main() {\n  vec3 dNrm = vec3(normal); float dDmg; vec3 dDisp = dentField(position, dNrm, dDmg); vDmg = dDmg; vLp = position;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = dNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += dDisp;');
    if (lit) {
      sh.uniforms.uTint = { value: new THREE.Color(o.tint === undefined ? 0x2a2725 : o.tint) };
      sh.uniforms.uTintAmt = { value: o.tintAmt || 0 }; sh.uniforms.uRough = { value: o.rough || 0 };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying float vDmg; varying vec3 vLp;
uniform vec3 uTint; uniform float uTintAmt; uniform float uRough;
float dh3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1,0,0)), f.x), mix(dh3(i + vec3(0,1,0)), dh3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dh3(i + vec3(0,0,1)), dh3(i + vec3(1,0,1)), f.x), mix(dh3(i + vec3(0,1,1)), dh3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// relief de tôle froissée : même principe que le bump map de three.js, mais la hauteur est calculée sur place
vec3 dentBump(vec3 sp, vec3 sn, vec2 dh) {
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * sn - g);
}`)
        .replace('void main() {', `void main() {
  float dChip = 0.0, dRim = 0.0, dH = 0.0;
  if (vDmg > 0.01) {
    float m = vDmg * 1.35 + 0.4 * (dn3(vLp * 20.0) - 0.5) + 0.12 * (dn3(vLp * 57.0) - 0.5);   // masque de peinture arrachée
    dChip = smoothstep(0.38, 0.5, m);                                                              // tôle à nu, suie
    dRim = smoothstep(0.3, 0.38, m) * (1.0 - dChip);                                               // liseré de métal clair
    dH = (dn3(vLp * 30.0) - 0.5 + 0.35 * (dn3(vLp * 77.0) - 0.5)) * 0.013 * clamp(vDmg * 1.6, 0.0, 1.0);
  }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, uTint, dChip * uTintAmt);\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.66, 0.64), dRim * 0.6 * uTintAmt);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.84, clamp(dChip + dRim + vDmg * 0.5, 0.0, 1.0) * uRough);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = dentBump(-vViewPosition, normal, vec2(dFdx(dH), dFdy(dH)));   // (hors de tout if : les dérivées restent valides)')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat *= 1.0 - clamp(dChip + dRim + vDmg * 0.6, 0.0, 1.0) * uRough;\n#endif');
    }
  };
  mat.customProgramCacheKey = () => 'dent' + (lit ? 'L' : 'B') + (o.tintAmt ? 't' : '');
  mat.needsUpdate = true;
  return mat;
}
export function profileGeo(pts, width, bevel) {  // silhouette de profil extrudée sur la largeur
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const dep = width - 2 * bevel;
  const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -dep / 2); g.rotateY(-Math.PI / 2);
  return g;
}

