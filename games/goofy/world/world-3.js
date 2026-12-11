// Groupe de modules (23-structures.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { clamp, h2, mixv, mulberry32, ss } from './world-1.js';

// ======== world/23-structures.js ========
// ================= structures : outils de construction et modèles communs =================
// Chaque modèle est construit UNE fois (couleurs de sommet, faces plates), puis recopié déjà placé dans un seul maillage par chunk.
// Les fenêtres sont à part : leur teinte suit l'heure (verre sombre le jour, lumière chaude quand la nuit tombe).
// Repère d'un modèle : origine au centre de la base, y vers le haut, la FAÇADE regarde +z.

export const K = h => { const c = new THREE.Color(h); return [Math.pow(c.r, 2.2), Math.pow(c.g, 2.2), Math.pow(c.b, 2.2)]; };   // couleur sRGB -> linéaire

// ---------- matériaux ----------
export const structMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 1 });
const winU = { uWinDark: { value: new THREE.Color() }, uWinWarm: { value: new THREE.Color() }, uWinCool: { value: new THREE.Color() }, uWinLamp: { value: new THREE.Color() } };
export const winMat = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
winMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, winU);
  sh.fragmentShader = 'uniform vec3 uWinDark; uniform vec3 uWinWarm; uniform vec3 uWinCool; uniform vec3 uWinLamp;\n' + sh.fragmentShader.replace('#include <color_fragment>',
    // vColor.r = allumée (0..1), vColor.g = teinte : < 0,78 jaune chaud, < 1,2 blanc bleuté (télé), < 2,5 vert (sorcière), au-delà : plafonnier / lampe, clair même le jour
    'float lt = clamp(vColor.r, 0.0, 1.0);\n    vec3 lc = vColor.g > 1.2 ? vec3(0.25, 1.0, 0.4) * uWinWarm.g : (vColor.g > 0.78 ? uWinCool : uWinWarm);\n    diffuseColor.rgb = vColor.g > 2.5 ? uWinLamp * (0.55 + 0.45 * lt) : mix(uWinDark, lc, lt);');
};
export const signTex = new THREE.CanvasTexture(document.createElement('canvas'));
signTex.encoding = THREE.sRGBEncoding;
export const signMat = new THREE.MeshBasicMaterial({ map: signTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function updateWindows(dl) {
  const nl = clamp((0.62 - dl) / 0.45, 0, 1);                    // 0 le jour -> 1 la nuit : elles s'allument pendant la longue tombée du soir
  winU.uWinDark.value.setRGB(mixv(0.06, 0.02, nl), mixv(0.1, 0.03, nl), mixv(0.14, 0.05, nl));
  winU.uWinWarm.value.setRGB(mixv(0.06, 1.0, nl), mixv(0.1, 0.62, nl), mixv(0.14, 0.22, nl));
  winU.uWinCool.value.setRGB(mixv(0.06, 0.5, nl), mixv(0.1, 0.72, nl), mixv(0.14, 1.0, nl));
  winU.uWinLamp.value.setRGB(mixv(0.8, 1.0, nl), mixv(0.8, 0.86, nl), mixv(0.77, 0.58, nl));
}
GS.updateWindows = updateWindows;
updateWindows(1);

// ---------- panneaux : une planche d'affiches dessinées (texte + filet), choisies par numéro ----------
const SIGN_CELLS = [
  ['ROUTE INFINIE', 'toujours tout droit', '#2c2f31', '#f2f0e4', '#e9b82e'],
  ['STATION-SERVICE', '24 h / 24', '#b6342b', '#ffffff', '#ffffff'],
  ['GARAGE', 'réparations · tôlerie', '#245a93', '#ffffff', '#f2c744'],
  ['PROCHAIN VILLAGE', '3 km', '#1f6b4a', '#ffffff', '#ffffff'],
  ['BOULANGERIE', 'pain · croissants · tartes', '#efe2c4', '#5a3418', '#a86a2e'],
  ['HÔTEL DU REPOS', 'chambres · calme absolu', '#16233f', '#f3e3a1', '#f3c04a'],
  ['FERME DU COIN', 'lait · œufs · fromage', '#e8e2d0', '#a52b22', '#a52b22'],
  ['RESTAURANT', 'ouvert tard', '#3a2a22', '#f4efe6', '#e9a23a'],
  ['PÊCHE · APPÂTS', 'sur la droite', '#2e6c80', '#ffffff', '#ffe08a'],
  ['ATTENTION', 'animaux sur la route', '#f2c744', '#1b1b1b', '#1b1b1b'],
  ['LA VACHE QUI RIT JAUNE', 'à 100 $ pièce', '#d9d6c9', '#1f2a2e', '#c5382d'],
  ['PROCHAINE STATION', 'quelque part', '#2c2f31', '#f2f0e4', '#e9b82e'],
  ['SALOON', 'bière · whisky · poker', '#4a2f1d', '#f0dcae', '#c98a3a'],
  ['SHERIFF', 'ici on ne court pas', '#5a4a36', '#efe3c3', '#b08a46'],
  ['BANQUE', 'fermée depuis 1887', '#3b3a36', '#d9cfae', '#b09a52'],
  ['GRAND HÔTEL', 'chambre avec vue sur rien', '#5d3a2a', '#f1dfb8', '#c9a24a']
];
const SIGN_COLS = 4;
const SIGN_ROWS = 4;
function drawSigns() {
  const cw = 512, ch = 256, q = 2;                                // cellule de 512 × 256 : le texte reste net de près comme de loin
  const cv = signTex.image;
  cv.width = cw * SIGN_COLS; cv.height = ch * SIGN_ROWS;
  const g = cv.getContext('2d');
  const F1 = s => s + 'px "RI Num", Impact, "Arial Narrow", sans-serif', F2 = s => '600 ' + s + 'px "RI Txt", Arial, sans-serif';
  SIGN_CELLS.forEach(([t1, t2, bg, fg, ac], i) => {
    const x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * ch;
    g.fillStyle = bg; g.fillRect(x, y, cw, ch);
    g.strokeStyle = ac; g.lineWidth = 5 * q; g.strokeRect(x + 6 * q, y + 6 * q, cw - 12 * q, ch - 12 * q);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 44 * q; g.font = F1(fs);
    while (g.measureText(t1).width > cw - 40 * q && fs > 18 * q) { fs -= 2; g.font = F1(fs); }
    g.fillText(t1, x + cw / 2, y + 52 * q);
    g.fillStyle = ac; g.fillRect(x + 38 * q, y + 82 * q, cw - 76 * q, 3 * q);
    fs = 21 * q; g.font = F2(fs); g.fillStyle = fg;
    while (g.measureText(t2).width > cw - 40 * q && fs > 11 * q) { fs -= 1; g.font = F2(fs); }
    g.fillText(t2, x + cw / 2, y + 106 * q);
  });
  signTex.anisotropy = 4; signTex.needsUpdate = true;
}
drawSigns();
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('46px "RI Num"'), document.fonts.load('600 20px "RI Txt"')]).then(drawSigns, () => {});

// ---------- constructeur ----------
GS.SB = null;
export function sbBegin() { GS.SB = { s: [], w: [], g: [], circ: [], svc: [], top: 0, n: 0, fx: 0, fz: 0 }; }
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v3 = new THREE.Vector3();
const _s3 = new THREE.Vector3();
const _zA = new THREE.Vector3(0, 0, 1);
const _dv = new THREE.Vector3();
// couleur de sommet : un léger grain par pièce, et par face pour les boîtes (jamais par triangle : la diagonale se verrait)
function addColor(g, c, perFace) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), id = ++GS.SB.n;
  const base = 0.975 + 0.05 * h2(id * 17 + 3, 91);
  for (let i = 0; i < n; i++) {
    const k = perFace ? 0.965 + 0.07 * h2(id * 31 + ((i / 6) | 0), 57) : base;
    a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
export function part(geo, c, x, y, z, ry, sx, sy, sz, rx, rz) {
  const g = GS.plain(geo);
  _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e);
  _m4.compose(_v3.set(x, y, z), _q, _s3.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
  g.applyMatrix4(_m4); addColor(g, c, geo.type === 'BoxGeometry'); GS.SB.s.push(g);
  return g;
}
// boîte posée : centre (x, z), BAS à y ; rotation ry autour de y, rz = inclinaison
export function pBox(w, h, d, c, x, y, z, ry, rz) { return part(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry, 1, 1, 1, 0, rz); }
// cylindre (rayon bas, rayon haut), BAS à y ; rx / rz le couchent (autour du centre)
export function pCyl(rb, rt, h, seg, c, x, y, z, ry, rx, rz) { return part(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y + h / 2, z, ry, 1, 1, 1, rx, rz); }
export function pCone(r, h, seg, c, x, y, z) { return part(new THREE.ConeGeometry(r, h, seg), c, x, y + h / 2, z); }
export function pSph(r, c, x, y, z, sx, sy, sz, seg) { return part(new THREE.SphereGeometry(r, seg || 10, Math.max(5, (seg || 10) >> 1)), c, x, y, z, 0, sx, sy, sz); }
// segment fin entre deux points (fils électriques, câbles) : boîte allongée orientée
export function pSeg(ax, ay, az, bx, by, bz, th, c) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.001;
  const g = GS.plain(new THREE.BoxGeometry(th, th, len));
  _q.setFromUnitVectors(_zA, _dv.set(dx / len, dy / len, dz / len));
  _m4.compose(_v3.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q, _s3.set(1, 1, 1));
  g.applyMatrix4(_m4); addColor(g, c, false); GS.SB.s.push(g);
}
// obstacle : cylindre vertical (x, z, rayon, sommet) ; cb / cr : houppier au-dessus de cb (rayon cr) ; air : ne compte qu'en vol
export function pCirc(x, z, r, top, cb, cr, air) { GS.SB.circ.push([x, z, r, top, cb || 0, cr || r, !!air]); GS.SB.top = Math.max(GS.SB.top, top); }
// soubassement : un bloc qui plonge de 3 m sous le niveau 0 (le terrain le plus haut de l'emprise) : sur une pente, le côté bas montre de la pierre au lieu de flotter
export function pFoot(w, d, top, c, x, z) { pBox(w, 3.0 + top, d, c || STONE, x || 0, -3.0, z || 0); }

// maillage à la main : triangles / quads. mDone oriente chaque face vers l'extérieur (loin du centre de la pièce) : aucun souci de sens.
function mb() { return { p: [], c: [] }; }
function mTri(m, a, b, c, col) { m.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) m.c.push(col[0], col[1], col[2]); }
function mQuad(m, a, b, c, d, col) { mTri(m, a, b, c, col); mTri(m, a, c, d, col); }
function mDone(m, x, y, z, ry) {
  const P = m.p, n = P.length / 9;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < P.length; i += 3) { cx += P[i]; cy += P[i + 1]; cz += P[i + 2]; }
  cx /= P.length / 3; cy /= P.length / 3; cz /= P.length / 3;
  for (let t = 0; t < n; t++) {
    const o = t * 9, ex = P[o + 3] - P[o], ey = P[o + 4] - P[o + 1], ez = P[o + 5] - P[o + 2], fx = P[o + 6] - P[o], fy = P[o + 7] - P[o + 1], fz = P[o + 8] - P[o + 2];
    const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    const mx = (P[o] + P[o + 3] + P[o + 6]) / 3 - cx, my = (P[o + 1] + P[o + 4] + P[o + 7]) / 3 - cy, mz = (P[o + 2] + P[o + 5] + P[o + 8]) / 3 - cz;
    if (nx * mx + ny * my + nz * mz < 0) for (let k = 0; k < 3; k++) { const tmp = P[o + 3 + k]; P[o + 3 + k] = P[o + 6 + k]; P[o + 6 + k] = tmp; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.computeVertexNormals();
  const col = new Float32Array(m.c), k = 0.975 + 0.05 * h2(++GS.SB.n * 17 + 3, 91);
  for (let i = 0; i < col.length; i++) col[i] *= k;
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  _e.set(0, ry || 0, 0); _q.setFromEuler(_e);
  _m4.compose(_v3.set(x || 0, y || 0, z || 0), _q, _s3.set(1, 1, 1)); g.applyMatrix4(_m4);
  GS.SB.s.push(g);
}
// toit à deux pans : faîte le long de z, largeur w (x), longueur d (z), hauteur h ; over = débord. gc = couleur du pignon.
export function pRoof(w, h, d, c, gc, x, y, z, ry, over, thick, strips) {
  over = over === undefined ? 0.45 : over;
  const W = w / 2 + over, D = d / 2 + 0.3, m = mb(), t = thick === undefined ? 0.03 : thick;
  const y1 = h * over / W;                       // hauteur de la pente à l'aplomb du mur
  const ns = strips === undefined ? Math.max(3, Math.round(Math.hypot(W, h) / 0.5)) : strips;   // rangées de tuiles : une bande un peu plus claire, une un peu plus sombre
  for (const s of [-1, 1]) for (let i = 0; i < ns; i++) {
    const t0 = i / ns, t1 = (i + 1) / ns, k = ns > 1 ? (i % 2 ? 0.93 : 1.04) * (0.985 + 0.03 * h2(i * 13 + 7, (s + 2) * 31)) : 1, cc = [c[0] * k, c[1] * k, c[2] * k];
    const a = [s * W * (1 - t0), h * t0], b = [s * W * (1 - t1), h * t1];
    mQuad(m, [a[0], a[1], -D], [a[0], a[1], D], [b[0], b[1], D], [b[0], b[1], -D], cc);
  }
  mQuad(m, [-W, -t, D], [-W, -t, -D], [W, -t, -D], [W, -t, D], gc);            // dessous (avant-toit)
  const Z = d / 2, hw = w / 2;
  for (const s of [1, -1]) {                       // pignons
    const P = [[-hw, -t, s * Z], [hw, -t, s * Z], [hw, y1, s * Z], [0, h, s * Z], [-hw, y1, s * Z]];
    mTri(m, P[0], P[1], P[2], gc); mTri(m, P[0], P[2], P[3], gc); mTri(m, P[0], P[3], P[4], gc);
  }
  mDone(m, x, y, z, ry);
}
// toit à quatre pans
function pHip(w, h, d, c, x, y, z, ry, over) {
  over = over === undefined ? 0.4 : over;
  const W = w / 2 + over, D = d / 2 + over, rl = Math.max(0.01, D - W), m = mb();
  mTri(m, [-W, 0, D], [W, 0, D], [0, h, rl], c); mTri(m, [W, 0, -D], [-W, 0, -D], [0, h, -rl], c);
  mQuad(m, [-W, 0, -D], [-W, 0, D], [0, h, rl], [0, h, -rl], c); mQuad(m, [W, 0, D], [W, 0, -D], [0, h, -rl], [0, h, rl], c);
  mQuad(m, [-W, -0.05, D], [-W, -0.05, -D], [W, -0.05, -D], [W, -0.05, D], c);
  mDone(m, x, y, z, ry);
}
// toit brisé (mansarde) de la grange : faîte le long de x
function pGambrel(len, d, hLow, hTop, c, gc, x, y, z, ry) {
  const D = d / 2 + 0.35, f = 0.66, m = mb(), L = len / 2 + 0.3;
  const pr = [[-D, 0], [-D * f, hLow], [0, hTop], [D * f, hLow], [D, 0]];
  for (let i = 0; i < 4; i++) { const a = pr[i], b = pr[i + 1]; mQuad(m, [-L, a[1], a[0]], [L, a[1], a[0]], [L, b[1], b[0]], [-L, b[1], b[0]], c); }
  mQuad(m, [-L, -0.03, -D], [L, -0.03, -D], [L, -0.03, D], [-L, -0.03, D], gc);
  const e = d / 2, E = [[-e, 0], [e, 0], [e * f, hLow], [0, hTop], [-e * f, hLow]];
  for (const s of [1, -1]) for (const k of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) {
    const X = s * len / 2;
    mTri(m, [X, E[k[0]][1], E[k[0]][0]], [X, E[k[1]][1], E[k[1]][0]], [X, E[k[2]][1], E[k[2]][0]], gc);
  }
  mDone(m, x, y, z, ry);
}
// fenêtre : un quad qui regarde +z avant rotation (ry). lit : 0 éteinte … 1 allumée (la nuit) ; tint : teinte de la lumière
export function pWin(w, h, x, y, z, ry, lit, tint) {
  const g = GS.plain(new THREE.PlaneGeometry(w, h));
  _e.set(0, ry || 0, 0); _q.setFromEuler(_e);
  _m4.compose(_v3.set(x, y + h / 2, z), _q, _s3.set(1, 1, 1)); g.applyMatrix4(_m4);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = lit; a[i * 3 + 1] = tint === undefined ? 0.3 : tint; a[i * 3 + 2] = 0; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); GS.SB.w.push(g);
}
// plafonnier / lampe : quad clair même le jour, qui s'illumine la nuit ; rx = π/2 le tourne vers le bas
function pLamp(w, h, x, y, z, ry, rx, lit) {
  const g = GS.plain(new THREE.PlaneGeometry(w, h));
  _e.set(rx || 0, ry || 0, 0, 'YXZ'); _q.setFromEuler(_e);
  _m4.compose(_v3.set(x, y, z), _q, _s3.set(1, 1, 1)); g.applyMatrix4(_m4);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = lit === undefined ? 1 : lit; a[i * 3 + 1] = 3; a[i * 3 + 2] = 0; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); GS.SB.w.push(g);
}
// affiche : cellule i de la planche de panneaux ; regarde +z avant rotation
export function pSign(w, h, cell, x, y, z, ry) {
  const g = GS.plain(new THREE.PlaneGeometry(w, h)), uv = new Float32Array(12);
  const cx = cell % SIGN_COLS, cy = Math.floor(cell / SIGN_COLS), u0 = cx / SIGN_COLS, u1 = (cx + 1) / SIGN_COLS, v1 = 1 - cy / SIGN_ROWS, v0 = 1 - (cy + 1) / SIGN_ROWS;
  const U = [[u0, v1], [u0, v0], [u1, v1], [u0, v0], [u1, v0], [u1, v1]];     // ordre des 6 sommets d'un PlaneGeometry non indexé
  for (let i = 0; i < 6; i++) { uv[i * 2] = U[i][0]; uv[i * 2 + 1] = U[i][1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  _e.set(0, ry || 0, 0); _q.setFromEuler(_e);
  _m4.compose(_v3.set(x, y + h / 2, z), _q, _s3.set(1, 1, 1)); g.applyMatrix4(_m4);
  GS.SB.g.push(g);
}
// fin du modèle : fusion + le pied des murs est un peu plus sombre
export function sbEnd() {
  const out = { s: null, w: null, g: null, circ: GS.SB.circ, svc: GS.SB.svc, pk: GS.SB.pk || null, top: GS.SB.top, fx: GS.SB.fx, fz: GS.SB.fz, rad: Math.hypot(GS.SB.fx, GS.SB.fz) / 2, slope: GS.SB.slope || 2.6 };
  if (GS.SB.s.length) {
    const g = GS.mergeGeos(GS.SB.s), p = g.attributes.position.array, c = g.attributes.color.array;
    for (let i = 0; i < p.length; i += 3) {
      const ao = 0.8 + 0.2 * ss(0, 3.0, p[i + 1]);
      c[i] *= ao; c[i + 1] *= ao; c[i + 2] *= ao;
    }
    out.s = g;
  }
  if (GS.SB.w.length) out.w = GS.mergeGeos(GS.SB.w);
  if (GS.SB.g.length) {
    let total = 0; for (const g of GS.SB.g) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2); let o = 0;
    for (const g of GS.SB.g) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.g = G;
  }
  GS.SB = null;
  return out;
}

// ---------- palettes ----------
const WALLS = [0xece3cf, 0xe4d2a8, 0xc9d2c4, 0xd8c6b4, 0xb7c7d1, 0xe9d9c9, 0xddb98a].map(K);
const ROOFS = [0x8a3b2c, 0x5d4a42, 0x37454f, 0x7a2f2a, 0x4e5b46, 0x6d5a52].map(K);
const DOORS = [0x2d4f7a, 0x7a2f2a, 0x2f5a3d, 0x4a3425, 0xc79a3a].map(K);
const BRICK = K(0x93432f);
const STONE = K(0x8c8a84);
const TRIMC = K(0xf3efe3);
export const DARK = K(0x2a2c2e);
const WOOD = K(0x6b4a30);
const GLASSK = K(0x2b3a46);
export const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];

// ---------- fenêtre alignée sur un mur ----------
// mur : 0 = +z (façade), 1 = +x, 2 = -z, 3 = -x ; w, d = taille du bâtiment ; pos = abscisse le long du mur (vu de dehors, vers la droite)
export function wallWin(w, d, wall, pos, y, ww, wh, r, litP, shut, frame) {
  const ry = [0, Math.PI / 2, Math.PI, -Math.PI / 2][wall], sn = Math.sin(ry), cs = Math.cos(ry);
  const half = (wall % 2 === 0 ? d : w) / 2, side = wall % 2 === 1;
  const at = (p, o) => [sn * (half + o) + cs * p, cs * (half + o) - sn * p];
  const lit = r() < litP ? 0.78 + 0.22 * r() : 0, tint = r();
  if (frame) { const [fx, fz] = at(pos, 0.02); pBox(side ? 0.06 : ww + 0.22, wh + 0.22, side ? ww + 0.22 : 0.06, frame, fx, y - 0.11, fz); }
  const [gx, gz] = at(pos, 0.055); pWin(ww, wh, gx, y, gz, ry, lit, tint);
  if (shut) for (const s of [-1, 1]) { const [sx, sz] = at(pos + s * (ww / 2 + ww * 0.24), 0.05); pBox(side ? 0.08 : ww * 0.46, wh, side ? ww * 0.46 : 0.08, shut, sx, y, sz); }
}

// =====================================================================================================
//                                       MODÈLES
// =====================================================================================================
export const TPL = {};
export function tpl(name, seed, fn) { const k = name + '#' + seed; if (!TPL[k]) { sbBegin(); fn(mulberry32(seed * 7919 + 17)); TPL[k] = sbEnd(); } return TPL[k]; }

// ---------- maison ----------
export function houseT(seed) {
  return tpl('house', seed, r => {
    const w = 7.6 + r() * 2.2, d = 6.2 + r() * 1.6, two = r() < 0.42, wh = two ? 5.7 : 3.0;
    const wall = pick(WALLS, r), roof = pick(ROOFS, r), door = pick(DOORS, r), shut = r() < 0.6 ? pick(DOORS, r) : null;
    pFoot(w + 0.5, d + 0.5, 0.35);
    pBox(w, wh, d, wall, 0, 0.2, 0);
    pBox(w + 0.16, 0.22, d + 0.16, TRIMC, 0, 0.2, 0);                      // plinthe claire
    const rh = (d / 2 + 0.5) * 0.62;
    pRoof(d, rh, w, roof, wall, 0, wh + 0.2, 0, Math.PI / 2, 0.5);
    pBox(0.8, 2.4, 0.8, BRICK, w * 0.28, wh + 0.2, -d * 0.12); pBox(1.0, 0.18, 1.0, STONE, w * 0.28, wh + 2.45, -d * 0.12);      // cheminée
    const dx = r() < 0.5 ? 0 : (r() < 0.5 ? -w * 0.18 : w * 0.18);        // porte + auvent
    pBox(1.05, 2.15, 0.16, door, dx, 0.2, d / 2 + 0.05);
    pBox(1.7, 0.2, 1.4, TRIMC, dx, 2.65, d / 2 + 0.7); pBox(0.14, 2.45, 0.14, TRIMC, dx - 0.75, 0.2, d / 2 + 1.25); pBox(0.14, 2.45, 0.14, TRIMC, dx + 0.75, 0.2, d / 2 + 1.25);
    pBox(2.0, 0.2, 1.1, STONE, dx, 0.0, d / 2 + 0.7);
    for (let f = 0; f < (two ? 2 : 1); f++) {                              // fenêtres
      const y = 0.2 + f * 2.75 + 0.95;
      for (const sx of [-1, 1]) { const px = sx * w * 0.3; if (f === 0 && Math.abs(px - dx) < 1.5) continue; wallWin(w, d, 0, px, y, 1.05, 1.3, r, 0.55, shut, TRIMC); }
      if (two && f === 1) wallWin(w, d, 0, dx, y, 1.05, 1.3, r, 0.55, shut, TRIMC);
      wallWin(w, d, 1, 0, y, 1.0, 1.3, r, 0.5, null, TRIMC); wallWin(w, d, 3, 0, y, 1.0, 1.3, r, 0.5, null, TRIMC);
      wallWin(w, d, 2, -w * 0.22, y, 1.0, 1.3, r, 0.45, null, TRIMC); wallWin(w, d, 2, w * 0.22, y, 1.0, 1.3, r, 0.45, null, TRIMC);
    }
    let ex = 0;
    if (r() < 0.4) {                                                       // garage accolé
      pBox(3.4, 2.7, d * 0.85, wall, -w / 2 - 1.7, 0.2, -d * 0.07); pBox(3.9, 0.18, d * 0.85 + 0.4, roof, -w / 2 - 1.7, 2.9, -d * 0.07);
      pBox(2.6, 2.1, 0.1, TRIMC, -w / 2 - 1.7, 0.2, d * 0.35 + 0.05); for (let i = 0; i < 3; i++) pBox(2.6, 0.05, 0.12, STONE, -w / 2 - 1.7, 0.7 + i * 0.6, d * 0.35 + 0.06);
      pCirc(-w / 2 - 1.7, 0, 2.1, 3.0); ex = 3.4;
    }
    if (r() < 0.5) {                                                       // clôture blanche
      const n = 12, x0 = -w / 2 - 1, step = (w + 2) / n;
      for (let i = 0; i <= n; i++) { const px = x0 + i * step; if (Math.abs(px - dx) < 1.3) continue; pBox(0.11, 0.95, 0.11, TRIMC, px, 0, d / 2 + 3.2); }
      pBox(w + 2, 0.07, 0.07, TRIMC, 0, 0.35, d / 2 + 3.2); pBox(w + 2, 0.07, 0.07, TRIMC, 0, 0.7, d / 2 + 3.2);
    }
    const rr = d / 2 + 0.1; pCirc(-w / 3, 0, rr, wh + rh); pCirc(0, 0, rr, wh + rh); pCirc(w / 3, 0, rr, wh + rh);
    GS.SB.fx = w + ex; GS.SB.fz = d + 1.2;
  });
}

// ---------- grange + silo + hangar à foin ----------
export function barnT(seed) {
  return tpl('barn', seed, r => {
    const w = 12.5, d = 9.2, wh = 4.6, red = pick([K(0x9b2d22), K(0x8a2a20), K(0xa8472e)], r), roof = pick([K(0x4a4d52), K(0x6a3a2b)], r);
    pFoot(w + 0.4, d + 0.4, 0.3);
    pBox(w, wh, d, red, 0, 0.2, 0);
    pGambrel(w, d, 2.6, 4.2, roof, red, 0, wh + 0.2, 0, 0);
    pBox(4.2, 3.4, 0.14, TRIMC, 0, 0.2, d / 2 + 0.06); pBox(3.8, 3.1, 0.18, K(0x7a2018), 0, 0.2, d / 2 + 0.07);     // grandes portes à croisillons
    pBox(0.12, 3.1, 0.22, TRIMC, 0, 0.2, d / 2 + 0.09);
    for (const s of [-1, 1]) { pBox(0.12, 3.6, 0.22, TRIMC, s * 1.0, 0.1, d / 2 + 0.1, 0, s * 0.74); pBox(0.12, 3.6, 0.22, TRIMC, s * 1.0, 0.1, d / 2 + 0.1, 0, -s * 0.74); }
    pBox(1.6, 1.3, 0.14, TRIMC, 0, wh + 0.5, d / 2 + 0.06); pBox(1.3, 1.0, 0.18, DARK, 0, wh + 0.65, d / 2 + 0.07);   // lucarne du foin
    for (const x of [-3.6, 3.6]) pWin(0.9, 0.9, x, 2.2, d / 2 + 0.05, 0, r() < 0.4 ? 1 : 0, r());
    for (const x of [-3.5, 0, 3.5]) pWin(0.9, 0.9, x, 2.2, -d / 2 - 0.05, Math.PI, 0, 0.3);
    const sx = w / 2 + 2.6, sz = -d / 2 + 2.2;                           // silo
    pCyl(1.95, 1.95, 10.5, 12, K(0x9fa9ae), sx, 0, sz); pCone(2.15, 1.7, 12, K(0x4d555a), sx, 10.5, sz);
    for (let i = 1; i < 7; i++) pCyl(2.0, 2.0, 0.12, 12, K(0x7d878c), sx, i * 1.5, sz);
    pBox(0.5, 10.5, 0.08, K(0x7d878c), sx - 0.4, 0.2, sz + 1.92, 0.2);
    pBox(4.4, 2.8, d * 0.7, K(0x7a5a3c), -w / 2 - 2.2, 0.2, -d * 0.1); pBox(5, 0.16, d * 0.7 + 0.5, roof, -w / 2 - 2.2, 3.0, -d * 0.1);   // appentis
    for (let i = 0; i < 3; i++) pCyl(0.7, 0.7, 1.2, 10, K(0xd7b85a), -w / 2 - 5 + (i % 2) * 1.4, 0, d / 2 + 1.5 + (i >> 1) * 1.3, 0, 0, Math.PI / 2);   // balles de foin
    pCirc(-w / 3.2, 0, d / 2, 7); pCirc(0, 0, d / 2, 7); pCirc(w / 3.2, 0, d / 2, 7); pCirc(sx, sz, 2.0, 12); pCirc(-w / 2 - 2.2, 0, 2.6, 3.2);
    GS.SB.fx = w + 11.5; GS.SB.fz = d + 3.2;
  });
}

// ---------- cabane en rondins ----------
export function cabinT(seed, snowy) {
  return tpl('cabin' + (snowy ? 'S' : ''), seed, r => {
    const w = 6.6 + r() * 1.4, d = 5.2 + r(), wh = 2.7, logs = [K(0x6e4a2c), K(0x7a5433), K(0x62422a), K(0x84603c)], dk = K(0x3a291e);
    pFoot(w + 0.5, d + 0.5, 0.25);
    const n = 9, lh = wh / n;
    for (let i = 0; i < n; i++) {
      const c = logs[(i * 5 + seed) % 4], y = 0.25 + i * lh;
      pBox(w + 0.5, lh * 0.94, 0.42, c, 0, y, d / 2); pBox(w + 0.5, lh * 0.94, 0.42, c, 0, y, -d / 2);
      pBox(0.42, lh * 0.94, d - 0.4, c, w / 2, y, 0); pBox(0.42, lh * 0.94, d - 0.4, c, -w / 2, y, 0);
    }
    const rh = 2.5;
    pRoof(d, rh, w, dk, K(0x6e4a2c), 0, wh + 0.28, 0, Math.PI / 2, 0.7);
    if (snowy) pRoof(d + 0.1, rh + 0.13, w + 0.1, K(0xeef3f7), K(0xeef3f7), 0, wh + 0.31, 0, Math.PI / 2, 0.74, 0.02, 1);   // une couche de neige sur le toit
    pBox(0.9, 3.2, 0.9, K(0x7d7a72), w * 0.3, wh + 0.0, -d * 0.2); pBox(1.1, 0.16, 1.1, K(0x5d5a54), w * 0.3, wh + 3.2, -d * 0.2);
    pBox(1.0, 2.0, 0.18, dk, 0, 0.25, d / 2 + 0.22);
    wallWin(w, d, 0, -w * 0.3, 1.0, 1.1, 1.0, r, 0.8, null, dk); wallWin(w, d, 0, w * 0.28, 1.0, 1.1, 1.0, r, 0.7, null, dk);
    wallWin(w, d, 1, 0, 1.0, 1.0, 0.9, r, 0.6, null, dk);
    pBox(w * 0.6, 0.18, 1.6, K(0x5d4126), 0, 0.15, d / 2 + 1.0); pBox(0.2, 2.5, 0.2, K(0x5d4126), -w * 0.28, 0.2, d / 2 + 1.7); pBox(0.2, 2.5, 0.2, K(0x5d4126), w * 0.28, 0.2, d / 2 + 1.7);
    pBox(w * 0.66, 0.16, 1.9, dk, 0, 2.7, d / 2 + 1.0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) pCyl(0.17, 0.17, 1.6, 7, K(0x8a6a44), -w / 2 - 1.1, 0.2 + i * 0.32 + 0.0, -d * 0.2 + j * 0.34 + i * 0.17, 0, Math.PI / 2, 0);   // bûcher
    const rr = d / 2 + 0.1; pCirc(-w / 3, 0, rr, wh + rh); pCirc(0, 0, rr, wh + rh); pCirc(w / 3, 0, rr, wh + rh);
    GS.SB.fx = w + 2.2; GS.SB.fz = d + 2.6;
  });
}

// ---------- immeuble de bourg ----------
const BLD_WALLS = [0x9a4f3a, 0xc9a063, 0x93a58a, 0x6f8197, 0xe0d7c3, 0xa9a9a3, 0xb8765a].map(K);
export function buildingT(seed, floors) {
  return tpl('bld' + floors, seed, r => {
    const w = 9 + r() * 4, d = 8 + r() * 3, fh = 3.1, g0 = 4.5, wh = g0 + (floors - 1) * fh, wall = pick(BLD_WALLS, r), band = K(0xece6d6);
    const cellS = [4, 5, 7, 4, 2, 6][Math.floor(r() * 6) % 6];
    pFoot(w + 0.4, d + 0.4, 0.25);
    pBox(w, wh, d, wall, 0, 0.25, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(0.55, wh + 0.1, 0.55, band, sx * w / 2, 0.25, sz * d / 2);       // chaînes d'angle
    for (let f = 1; f < floors; f++) pBox(w + 0.28, 0.26, d + 0.28, band, 0, g0 + (f - 1) * fh + 0.12, 0);                  // corniches d'étage
    pBox(w + 0.5, 0.5, d + 0.5, band, 0, wh + 0.25, 0);
    pBox(w + 0.2, 0.55, 0.22, wall, 0, wh + 0.75, d / 2); pBox(w + 0.2, 0.55, 0.22, wall, 0, wh + 0.75, -d / 2); pBox(0.22, 0.55, d, wall, w / 2, wh + 0.75, 0); pBox(0.22, 0.55, d, wall, -w / 2, wh + 0.75, 0);   // acrotère
    const awn = pick([K(0xb5392e), K(0x2e5f8a), K(0x2f7a4a), K(0xc89a2a)], r);       // rez-de-chaussée : vitrine, porte, store rayé
    pBox(w * 0.62, 2.35, 0.14, GLASSK, -w * 0.12, 0.45, d / 2 + 0.02);
    pWin(w * 0.58, 2.1, -w * 0.12, 0.55, d / 2 + 0.1, 0, 0.9, 0.2);
    pBox(1.2, 2.4, 0.14, pick(DOORS, r), w * 0.33, 0.25, d / 2 + 0.06);
    pSign(2.6, 1.3, cellS, -w * 0.12, 3.2, d / 2 + 0.16, 0);                              // enseigne du commerce
    for (let i = 0; i < 6; i++) pBox(w * 0.74 / 6, 0.17, 1.52, i % 2 ? TRIMC : awn, -w * 0.12 - w * 0.37 + (i + 0.5) * w * 0.74 / 6, 2.95, d / 2 + 0.55);
    for (let f = 1; f < floors; f++) {                                       // étages
      const y = g0 + (f - 1) * fh + 0.7, nW = Math.max(2, Math.round(w / 3.3)), nD = Math.max(2, Math.round(d / 3.3));
      for (let i = 0; i < nW; i++) { const px = -w / 2 + (i + 0.5) * w / nW; wallWin(w, d, 0, px, y, 1.15, 1.6, r, 0.45, null, band); wallWin(w, d, 2, px, y, 1.15, 1.6, r, 0.4, null, band); }
      for (let i = 0; i < nD; i++) { const pz = -d / 2 + (i + 0.5) * d / nD; wallWin(w, d, 1, pz, y, 1.15, 1.6, r, 0.4, null, band); wallWin(w, d, 3, pz, y, 1.15, 1.6, r, 0.4, null, band); }
    }
    pBox(2.6, 2.4, 2.6, K(0x8d8b86), w * 0.2, wh + 0.5, -d * 0.15);          // local technique, château d'eau
    if (r() < 0.55) { const tx = -w * 0.25, tz = d * 0.1; for (const [sx, sz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) pBox(0.12, 1.2, 0.12, DARK, tx + sx, wh + 0.5, tz + sz); pCyl(1.15, 1.15, 1.7, 10, K(0x8a5a3a), tx, wh + 1.7, tz); pCone(1.3, 0.7, 10, K(0x4a4d52), tx, wh + 3.4, tz); }
    const rr = Math.min(w, d) / 2 + 0.2, top = wh + 1.2; pCirc(-w / 4, 0, rr, top); pCirc(w / 4, 0, rr, top);
    GS.SB.fx = w + 0.8; GS.SB.fz = d + 1.2;
  });
}

// ---------- église ----------
export function churchT(seed) {
  return tpl('church', seed, r => {
    const w = 6.6, d = 13.5, wh = 5.4, wall = K(0xe6dfcf), roof = K(0x4b4f57);
    pFoot(w + 0.6, d + 0.6, 0.3);
    pBox(w, wh, d, wall, 0, 0.2, 0);
    pRoof(w, 3.4, d, roof, wall, 0, wh + 0.2, 0, 0, 0.35);
    const tz = d / 2 + 0.6; pBox(4.6, 11.5, 4.6, wall, 0, 0.2, tz); pBox(4.9, 0.3, 4.9, STONE, 0, 11.7, tz); pBox(4.9, 0.3, 4.9, STONE, 0, 5.4, tz);   // clocher
    for (const s of [-1, 1]) { pBox(0.12, 1.8, 1.1, DARK, s * 2.31, 8.6, tz); pBox(1.1, 1.8, 0.12, DARK, 0, 8.6, tz + s * 2.31); }
    pBox(1.7, 2.2, 0.14, K(0x5b3a24), 0, 0.2, tz + 2.33); pBox(2.1, 0.2, 0.9, STONE, 0, 0.0, tz + 2.7);
    pHip(4.5, 5.6, 4.5, roof, 0, 12.0, tz, 0, 0.25);
    pBox(0.14, 1.5, 0.14, K(0xd3a93a), 0, 17.6, tz); pBox(0.7, 0.14, 0.14, K(0xd3a93a), 0, 18.4, tz);
    pWin(0.9, 1.0, 0, 8.4, tz + 2.37, 0, 0.5, 0.2);
    for (const z of [-3.6, -0.2, 3.2]) for (const s of [-1, 1]) wallWin(w, d, s > 0 ? 1 : 3, z, 1.8, 0.95, 2.6, r, 0.85, null, K(0xcfc7b4));
    pWin(1.1, 2.2, 0, 2.2, -d / 2 - 0.05, Math.PI, 0.9, 0.2);
    pCirc(0, -d / 4, w / 2 + 0.1, 8.6); pCirc(0, d / 5, w / 2 + 0.1, 8.6); pCirc(0, tz, 2.5, 18);
    GS.SB.fx = w + 1; GS.SB.fz = d + 5.5;
  });
}

// ---------- moulin à vent : la tour est fixe, les ailes (windmillBlades) tournent dans un maillage à part ----------
export function windmillT(seed) {
  return tpl('mill', seed, r => {
    const cream = K(0xe9e1cc), roofC = K(0x5a3d2b);
    pCyl(3.3, 3.3, 3.6, 8, STONE, 0, -3.0, 0);
    pCyl(3.0, 1.95, 9.2, 8, cream, 0, 0.0, 0);
    pCone(2.5, 2.5, 8, roofC, 0, 9.2, 0);
    pBox(1.1, 2.1, 0.2, K(0x4a3425), 0, 0.2, 2.85);
    pWin(0.8, 1.0, 0, 4.4, 2.37, 0, 0.8, 0.3); pWin(0.7, 0.9, 1.45, 6.2, 1.9, 0.62, 0.5, 0.3);
    pBox(2.2, 0.16, 1.2, K(0x6b4b34), 0, 0.0, 3.2);
    pCirc(0, 0, 3.2, 11.8);
    GS.SB.fx = 7; GS.SB.fz = 8; GS.SB.slope = 2.2;
  });
}
export const MILL_HUB = [0, 8.3, 2.55];
export function windmillBlades() {
  const k = 'blades#0';
  if (TPL[k]) return TPL[k];
  sbBegin();
  const spar = K(0x6b4b34), sail = K(0xe8dcc0), hub = K(0x2f2a26);
  pBox(0.5, 0.5, 0.7, hub, 0, -0.25, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a);
    part(new THREE.BoxGeometry(0.26, 7.6, 0.14), spar, -sn * 3.8, cs * 3.8, 0, 0, 1, 1, 1, 0, a);
    part(new THREE.BoxGeometry(1.5, 5.4, 0.06), sail, cs * 0.95 - sn * 4.3, sn * 0.95 + cs * 4.3, 0.1, 0, 1, 1, 1, 0, a);
    for (let j = 0; j < 5; j++) { const t = 1.9 + j * 1.0; part(new THREE.BoxGeometry(1.5, 0.08, 0.1), spar, cs * 0.95 - sn * t, sn * 0.95 + cs * t, 0.16, 0, 1, 1, 1, 0, a); }
  }
  GS.SB.fx = 8; GS.SB.fz = 1;
  TPL[k] = sbEnd();
  return TPL[k];
}

// ---------- station-service + garage (la tôle y est réparée sous l'auvent) ----------
export function stationT(seed) {
  return tpl('station', seed, r => {
    const white = K(0xf3f0e8), red = K(0xc2362b), blue = K(0x2c6a9a), conc = K(0x7a7e7f);
    pBox(28, 0.5, 21, conc, 0, -0.35, -1.5);                                   // dalle : x ±14, z −12 → +9
    pFoot(27.6, 20.6, -0.3, conc, 0, -1.5);
    for (const x of [-7.6, 7.6]) for (const z of [0.8, 7.4]) pBox(0.5, 5.2, 0.5, white, x, 0.15, z);
    pBox(17.4, 0.55, 8.6, white, 0, 5.35, 4.1); pBox(17.6, 0.3, 8.8, red, 0, 5.05, 4.1); pBox(17.6, 0.3, 8.8, red, 0, 5.9, 4.1);
    pLamp(17.0, 8.2, 0, 5.03, 4.1, 0, Math.PI / 2, 1);                        // sous-face lumineuse
    for (const x of [-4.6, 4.6]) {                                              // 2 îlots, 2 pompes chacun
      pBox(1.1, 0.24, 5.6, K(0x9a9c9c), x, 0.0, 4.1);
      for (const z of [2.7, 5.5]) { pBox(0.6, 1.75, 0.5, z > 4 ? red : blue, x, 0.2, z); pBox(0.5, 0.45, 0.04, GLASSK, x, 1.2, z - 0.27); pBox(0.64, 0.14, 0.54, DARK, x, 1.95, z); }
    }
    pBox(10.4, 3.9, 5.6, white, -3.2, 0.2, -6.4); pBox(10.8, 0.5, 6.0, red, -3.2, 4.1, -6.4);       // boutique
    pBox(7, 2.4, 0.12, GLASSK, -3.6, 0.4, -3.55); pWin(6.6, 2.1, -3.6, 0.5, -3.47, 0, 0.9, 0.2);
    pBox(1.1, 2.2, 0.12, blue, 0.4, 0.25, -3.55);
    pBox(5.2, 4.8, 6.4, K(0xc9ccce), 9.4, 0.2, -6.4); pBox(5.6, 0.4, 6.8, K(0x6c7073), 9.4, 5.0, -6.4);   // garage
    pBox(3.6, 3.5, 0.16, K(0x8a8f92), 9.4, 0.25, -3.12); for (let i = 0; i < 6; i++) pBox(3.6, 0.05, 0.18, K(0x6c7073), 9.4, 0.6 + i * 0.55, -3.1);
    pBox(0.5, 9.0, 0.5, K(0xd9d9d6), 12.4, 0.0, 6.8); pBox(3.0, 2.7, 0.4, white, 12.4, 8.6, 6.8); pBox(3.2, 0.3, 0.5, red, 12.4, 11.3, 6.8);   // pylône
    pSign(2.8, 1.35, 1, 12.4, 9.9, 7.02, 0); pSign(2.8, 1.35, 2, 12.4, 8.65, 7.02, 0);
    pSign(2.8, 1.35, 1, 12.4, 9.9, 6.58, Math.PI); pSign(2.8, 1.35, 2, 12.4, 8.65, 6.58, Math.PI);
    for (let i = 0; i < 4; i++) pCyl(0.5, 0.5, 0.3, 12, DARK, 12.2, i * 0.3 - 0.35 + 0.35, -2.2 + (i % 2) * 0.1, 0, Math.PI / 2, 0);                  // pneus
    for (let i = 0; i < 3; i++) pCyl(0.3, 0.3, 0.9, 8, i === 1 ? red : blue, -9.0 + i * 0.7, 0.0, -3.0);                                              // bidons
    GS.SB.svc.push({ x: 0, z: 4.1, r: 5.2, type: 'repair' });
    for (const x of [-7.6, 7.6]) for (const z of [0.8, 7.4]) pCirc(x, z, 0.55, 5.9);
    for (const x of [-4.6, 4.6]) for (const z of [2.7, 5.5]) pCirc(x, z, 0.9, 2.2);
    pCirc(-6.4, -6.4, 3.0, 4.6); pCirc(-3.2, -6.4, 3.0, 4.6); pCirc(0, -6.4, 3.0, 4.6); pCirc(9.4, -6.4, 3.4, 5.4); pCirc(12.4, 6.8, 0.6, 11.5);
    GS.SB.fx = 28; GS.SB.fz = 21; GS.SB.slope = 2.0;
  });
}

// ---------- panneau publicitaire ----------
export function billboardT(cell) {
  return tpl('bill', cell, r => {
    const steel = K(0x8b8f91);
    pBox(0.42, 12.4, 0.42, steel, -4.6, -3.0, 0); pBox(0.42, 12.4, 0.42, steel, 4.6, -3.0, 0);
    pBox(12.8, 5.5, 0.4, K(0x2d3033), 0, 6.0, 0); pBox(13.1, 0.4, 1.1, steel, 0, 5.6, 0.25);
    pSign(12.2, 4.9, cell, 0, 6.3, 0.22, 0);
    for (const x of [-4, 0, 4]) { pBox(0.12, 0.7, 0.12, steel, x, 11.5, 0.45, 0, -0.5); pBox(0.5, 0.18, 0.4, K(0x303436), x, 12.1, 0.6); }
    pCirc(-4.6, 0, 0.7, 9.4); pCirc(4.6, 0, 0.7, 9.4); pCirc(0, 0, 0.5, 11.8, 5.4, 6.4, true);
    GS.SB.fx = 13.4; GS.SB.fz = 2; GS.SB.slope = 3.2;
  });
}
