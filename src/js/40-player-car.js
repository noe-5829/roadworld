// ================= voiture du joueur =================
const car = new THREE.Group();
car.rotation.order = 'YXZ';
scene.add(car);

function addBox(parent, w, h, d, m, x, y, z) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); parent.add(o); return o;
}

const interior = new THREE.Group();
car.add(interior);
const mDark = new THREE.MeshLambertMaterial({ color: 0x1b1d22, emissive: 0x08090a });
const mBlack = new THREE.MeshBasicMaterial({ color: 0x050505 });
const mSeat = new THREE.MeshLambertMaterial({ color: 0x2c3038, emissive: 0x0a0b0d });
const mTrim = new THREE.MeshLambertMaterial({ color: 0x3b3f48, emissive: 0x0c0d10 });
const mAccent = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
const mirrorGlass = useEnv(new THREE.MeshStandardMaterial({ color: 0xa9bfd4, roughness: 0.08, metalness: 0.9 }), 1);
const bodyMat = useEnv(new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.19, metalness: 0.52, clearcoat: 1, clearcoatRoughness: 0.075 }), 1.15);
const paintMats = [bodyMat];                                   // peinture : rouge, or (Léviathan) ou noircie (épave)
function ibox(w, h, d, m, x, y, z, rx, ry, rz) {
  const o = addBox(interior, w, h, d, m, x, y, z);
  if (rx) o.rotation.x = rx; if (ry) o.rotation.y = ry; if (rz) o.rotation.z = rz;
  return o;
}
// tableau de bord, capot, console
ibox(2.1, 0.5, 0.9, mDark, 0, 0.7, -0.85);
ibox(2.06, 0.05, 0.85, mTrim, 0, 0.96, -0.86, 0.06);
ibox(2.0, 0.24, 2.2, bodyMat, 0, 0.78, -2.4, -0.06);
ibox(0.4, 0.14, 0.1, mBlack, -0.4, 1.04, -0.6);
ibox(0.3, 0.3, 1.25, mTrim, 0, 0.6, 0.05);
const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mBlack); knob.position.set(0, 0.8, -0.1); interior.add(knob);
ibox(0.34, 0.2, 0.03, new THREE.MeshBasicMaterial({ color: 0x1e3a8a }), 0.1, 1.04, -0.5, -0.35);
// montants, rails de vitre, pavillon
for (const sx of [-1, 1]) {
  ibox(0.08, 0.71, 0.1, mDark, sx * 0.84, 1.17, -0.27, 0.885);
  ibox(0.07, 0.06, 1.8, mDark, sx * 0.9, 0.95, 0.55);
  ibox(0.07, 0.5, 0.1, mDark, sx * 0.88, 1.15, 0.95);
  ibox(0.08, 0.55, 2.2, mTrim, sx * 0.96, 0.7, 0.45);
  ibox(0.1, 0.08, 0.7, mDark, sx * 0.9, 0.86, 0.2);
}
ibox(1.8, 0.04, 2.2, mTrim, 0, 1.43, 0.7);
ibox(1.7, 0.06, 0.1, mDark, 0, 1.38, 0.02);
// sieges
for (const sx of [-0.4, 0.45]) {
  ibox(0.5, 0.12, 0.55, mSeat, sx, 0.6, 0.62);
  ibox(0.5, 0.75, 0.12, mSeat, sx, 0.98, 0.95, -0.14);
  ibox(0.26, 0.2, 0.1, mSeat, sx, 1.42, 1.0);
  ibox(0.5, 0.02, 0.02, mAccent, sx, 0.67, 0.35);
}
ibox(1.6, 0.5, 0.2, mSeat, 0, 0.85, 1.75);
ibox(1.6, 0.12, 0.5, mSeat, 0, 0.6, 1.45);
// retroviseur
ibox(0.32, 0.09, 0.03, mDark, 0, 1.28, -0.08);
ibox(0.28, 0.065, 0.01, mirrorGlass, 0, 1.28, -0.063);
ibox(0.02, 0.1, 0.02, mBlack, 0, 1.34, -0.06, 0.5);

// un seul sapin magique, au milieu de la vue intérieure : accroché par une pince au bord haut du pare-brise, pile dans l'axe du conducteur
const sapinPivots = [], wisps = [];
{
  const pts = [[0,0],[0.035,-0.06],[0.02,-0.06],[0.055,-0.115],[0.03,-0.115],[0.07,-0.18],[0.012,-0.18],[0.012,-0.205],[-0.012,-0.205],[-0.012,-0.18],[-0.07,-0.18],[-0.03,-0.115],[-0.055,-0.115],[-0.02,-0.06],[-0.035,-0.06]];
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const treeGeo = new THREE.ShapeGeometry(sh);
  const wc = document.createElement('canvas'); wc.width = wc.height = 64;
  const wg = wc.getContext('2d'), wgr = wg.createRadialGradient(32, 32, 2, 32, 32, 30);
  wgr.addColorStop(0, 'rgba(255,255,255,0.9)'); wgr.addColorStop(1, 'rgba(255,255,255,0)');
  wg.fillStyle = wgr; wg.fillRect(0, 0, 64, 64);
  const wispTex = new THREE.CanvasTexture(wc);
  const c = new THREE.Color(0x1faa4f); c.r = Math.pow(c.r, 2.2); c.g = Math.pow(c.g, 2.2); c.b = Math.pow(c.b, 2.2);   // vert « Magic Tree » en sRGB -> linéaire (sinon il est délavé)
  ibox(0.05, 0.03, 0.06, mDark, -0.4, 1.355, 0.02);                     // la pince sur le bord du pare-brise
  const pv = new THREE.Group();
  pv.position.set(-0.4, 1.335, -0.03);
  const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  const tree = new THREE.Mesh(treeGeo, mat); tree.position.y = -0.03; tree.scale.setScalar(0.42);
  pv.add(tree);
  const band = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  band.position.set(0, -0.03 - 0.115 * 0.42, 0.002); band.scale.setScalar(0.6); pv.add(band);
  const str = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.03, 0.003), mBlack); str.position.y = -0.015; pv.add(str);
  interior.add(pv); sapinPivots.push(pv);
  for (let k = 0; k < 3; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: wispTex, color: c, transparent: true, opacity: 0, depthWrite: false }));
    interior.add(sp); wisps.push({ sp, pv, o: k / 3 });
  }
}

const wheelPivot = new THREE.Group();
wheelPivot.position.set(-0.4, 0.9, -0.1);
wheelPivot.rotation.x = -0.6;
interior.add(wheelPivot);
const steerWheel = new THREE.Group();
wheelPivot.add(steerWheel);
steerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 24), mBlack));
addBox(steerWheel, 0.36, 0.035, 0.03, mBlack, 0, 0, 0);
addBox(steerWheel, 0.035, 0.18, 0.03, mBlack, 0, -0.09, 0);

// compteur numerique
const clCan = document.createElement('canvas'); clCan.width = 256; clCan.height = 128;
const clCtx = clCan.getContext('2d'), clTex = new THREE.CanvasTexture(clCan);
const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: clTex }));
cluster.position.set(-0.4, 1.1, -0.52); cluster.rotation.x = -0.42; interior.add(cluster);
let clT = 0;
function drawCluster(kmh, nitv, lock, cash) {
  const g = clCtx, frac = Math.min(1, kmh / 260);
  g.fillStyle = '#04070d'; g.fillRect(0, 0, 256, 128);
  g.lineWidth = 10; g.lineCap = 'round';
  g.strokeStyle = '#1b2433'; g.beginPath(); g.arc(128, 100, 78, Math.PI * 0.85, Math.PI * 2.15); g.stroke();
  g.strokeStyle = frac > 0.7 ? '#f87171' : '#38bdf8'; g.beginPath(); g.arc(128, 100, 78, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * frac)); g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 46px system-ui'; g.textAlign = 'center'; g.fillText(Math.round(kmh), 128, 84);
  g.font = 'bold 14px system-ui'; g.fillStyle = '#94a3b8'; g.fillText('km/h', 128, 104);
  g.fillStyle = '#1b2433'; g.fillRect(70, 112, 116, 7); g.fillStyle = lock ? '#f87171' : '#38bdf8'; g.fillRect(70, 112, 116 * nitv / 100, 7);
  g.fillStyle = '#86efac'; g.font = 'bold 15px system-ui'; g.textAlign = 'right'; g.fillText('$' + cash, 248, 20);
  clTex.needsUpdate = true;
}

const ext = new THREE.Group();
car.add(ext);
const glassMat = useEnv(new THREE.MeshPhysicalMaterial({ color: 0x0e1a26, roughness: 0.075, metalness: 0.48, clearcoat: 1, clearcoatRoughness: 0.035 }), 1.2);
const blackMat = new THREE.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.38, metalness: 0.22 });
const chromeMat = useEnv(new THREE.MeshStandardMaterial({ color: 0xe0e5eb, roughness: 0.19, metalness: 0.92 }), 1.3);
const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6d5 });
const tailMat = new THREE.MeshBasicMaterial({ color: 0x7a0b0b });
const revMat = new THREE.MeshBasicMaterial({ color: 0x35302c });            // feux de recul : s'allument en blanc quand on recule
const tailMatTraffic = new THREE.MeshBasicMaterial({ color: 0x9a1212 });
// normales lissées : on moyenne les facettes voisines tant que l'angle reste doux (les arêtes vives restent vives)
function smoothGeo(g, deg) {
  const src = g.index ? g.toNonIndexed() : g;
  src.computeVertexNormals();
  const pos = src.attributes.position, nor = src.attributes.normal, n = pos.count, cosT = Math.cos(deg * Math.PI / 180);
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos.getX(i) * 400) + ',' + Math.round(pos.getY(i) * 400) + ',' + Math.round(pos.getZ(i) * 400);
    (groups.get(k) || groups.set(k, []).get(k)).push(i);
  }
  const out = new Float32Array(n * 3);
  for (const idx of groups.values()) {
    for (const i of idx) {
      let x = 0, y = 0, z = 0; const ax = nor.getX(i), ay = nor.getY(i), az = nor.getZ(i);
      for (const j of idx) { const bx = nor.getX(j), by = nor.getY(j), bz = nor.getZ(j); if (ax * bx + ay * by + az * bz > cosT) { x += bx; y += by; z += bz; } }
      const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    }
  }
  src.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return src;
}
// courbe douce passant par les points (Catmull-Rom), échantillonnée
function curvePts(pts, n) { return new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n).map(v => [v.x, v.y]); }
function extProfile(pts, width, bevel, mat, smooth) {
  const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
  const dep = width - 2 * bevel;
  let g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: smooth ? 5 : 3, curveSegments: 1 });
  g.translate(0, 0, -dep / 2); g.rotateY(-Math.PI / 2);
  if (smooth) g = smoothGeo(g, 38);
  const m = new THREE.Mesh(g, mat); ext.add(m); return m;
}
// carrosserie : coupé bas, capot long en pente, arrière tombant — profil lissé
{
  const top = curvePts([[-2.04, 0.50], [-1.98, 0.66], [-1.55, 0.755], [-0.95, 0.815], [-0.45, 0.865], [0.6, 0.885], [1.4, 0.89], [1.92, 0.84], [2.07, 0.70]], 36);
  extProfile([[-2.0, 0.34], ...top, [2.02, 0.34]], 1.9, 0.14, bodyMat, true);
  const glass = curvePts([[-0.62, 0.9], [-0.25, 1.17], [0.2, 1.37], [0.7, 1.41], [1.15, 1.30], [1.55, 1.06], [1.78, 0.91]], 24);
  extProfile([...glass], 1.6, 0.05, glassMat, true);
  const roof = curvePts([[0.05, 1.36], [0.35, 1.43], [0.8, 1.45], [1.12, 1.40]], 14);
  extProfile([...roof, [1.1, 1.36], [0.05, 1.33]], 1.64, 0.04, bodyMat, true);
}
addBox(ext, 1.95, 0.22, 0.14, blackMat, 0, 0.42, -2.2);
addBox(ext, 1.95, 0.22, 0.14, blackMat, 0, 0.42, 2.2);
for (const sx of [-1, 1]) {
  addBox(ext, 0.4, 0.14, 0.06, headMat, sx * 0.62, 0.7, -2.16);
  addBox(ext, 0.45, 0.12, 0.06, tailMat, sx * 0.62, 0.72, 2.16);
  addBox(ext, 0.06, 0.25, 0.1, blackMat, sx * 0.6, 1.04, 2.0);
  addBox(ext, 0.22, 0.07, 0.05, revMat, sx * 0.56, 0.43, 2.28);
}
addBox(ext, 1.75, 0.06, 0.42, bodyMat, 0, 1.18, 2.0);

// Détails de carrosserie pour une silhouette plus crédible.
const grilleMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.52, metalness: 0.48 });
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.88 });
const mirrorMat = useEnv(new THREE.MeshPhysicalMaterial({ color: 0x202a34, roughness: 0.12, metalness: 0.9, clearcoat: 1 }), 1);
const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa52b });
addBox(ext, 1.18, 0.22, 0.045, grilleMat, 0, 0.54, -2.18);
addBox(ext, 1.82, 0.12, 0.18, rubberMat, 0, 0.34, -2.17);
addBox(ext, 1.82, 0.11, 0.18, rubberMat, 0, 0.34, 2.17);
for (const sx of [-1, 1]) {
  // Rétroviseurs : bras fixé à l'épaule de la portière, boîtier galbé (plus de boîte qui flotte)
  const mirrorArm = addBox(ext, 0.2, 0.045, 0.06, blackMat, sx * 1.02, 0.93, -0.6);
  mirrorArm.rotation.z = sx * 0.34;
  const mirror = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mirrorMat);
  mirror.scale.set(0.065, 0.085, 0.14); mirror.position.set(sx * 1.1, 1.0, -0.6); mirror.rotation.y = sx * 0.1; mirror.castShadow = true; ext.add(mirror);
  // Side skirts and metallic door handles.
  addBox(ext, 0.09, 0.16, 2.65, rubberMat, sx * 0.94, 0.43, 0.02);
  addBox(ext, 0.035, 0.035, 0.19, chromeMat, sx * 0.966, 0.92, 0.35);
  // Small amber side repeaters.
  addBox(ext, 0.035, 0.075, 0.19, amberMat, sx * 0.972, 0.77, -0.72);
}
const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.32, 32); tireGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(0.235, 0.235, 0.335, 24); rimGeo.rotateZ(Math.PI / 2);
const spokeMat = new THREE.MeshLambertMaterial({ color: 0x333333 });
const archGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.03, 24); archGeo.rotateZ(Math.PI / 2);
const wheels = [];
// les roues ont leurs propres matériaux (la carrosserie, elle, se déforme)
const wBlack = blackMat.clone(), wChrome = useEnv(chromeMat.clone(), 1.3), wGrille = grilleMat.clone();
for (const [sx, sz, front] of [[-1, -1.4, true], [1, -1.4, true], [-1, 1.4, false], [1, 1.4, false]]) {
  const pivot = new THREE.Group();
  pivot.position.set(sx * 0.95, 0.36, sz);
  const spin = new THREE.Group();
  pivot.add(spin);
  spin.add(new THREE.Mesh(tireGeo, wBlack));
  spin.add(new THREE.Mesh(rimGeo, wChrome));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.345, 16), wGrille);
  hub.rotation.z = Math.PI / 2;
  spin.add(hub);
  const spokeGeo = new THREE.BoxGeometry(0.035, 0.27, 0.035);
  for (let k = 0; k < 5; k++) {
    const spoke = new THREE.Mesh(spokeGeo, wChrome);
    spoke.rotation.x = k * Math.PI * 2 / 5;
    spoke.position.x = sx * 0.006;
    spin.add(spoke);
  }
  addBox(spin, 0.34, 0.08, 0.42, spokeMat, 0, 0, 0);
  ext.add(pivot);
  const arch = new THREE.Mesh(archGeo, rubberMat); arch.position.set(sx * 0.955, 0.36, sz); ext.add(arch);
  wheels.push({ pivot, spin, front });
}
ext.traverse(o => { if (o.isMesh) o.castShadow = true; });
const flames = [];
for (const sx of [-1, 1]) {
  const fg = new THREE.ConeGeometry(0.16, 1, 10); fg.rotateX(Math.PI / 2); fg.translate(0, 0, 0.5);
  const f = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  f.position.set(sx * 0.55, 0.5, 2.2); f.visible = false; ext.add(f); flames.push(f);
}

// ---- ailes rétractables : rangées dans les flancs, elles sortent, se balayent vers l'arrière puis déploient leur bout (mode vol) ----
const wingsRig = [];
{
  const L = 1.75;                                   // envergure du panneau principal
  const mainShape = new THREE.Shape(); mainShape.moveTo(0, -0.42); mainShape.lineTo(L, 0.18); mainShape.lineTo(L, 0.62); mainShape.lineTo(0, 0.5); mainShape.closePath();
  const tipShape = new THREE.Shape(); tipShape.moveTo(0, -0.0); tipShape.lineTo(0.78, 0.3); tipShape.lineTo(0.78, 0.5); tipShape.lineTo(0, 0.44); tipShape.closePath();
  const mk = (shape, depth, sx, mat) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });   // forme dans (x, y) → on la couche à plat dans (x, z)
    g.rotateX(Math.PI / 2); g.translate(0, depth / 2, 0);
    if (sx < 0) g.scale(-1, 1, 1);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  };
  const wingMat = bodyMat.clone(); wingMat.side = THREE.DoubleSide;
  paintMats.push(wingMat);
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.5, 0.74, 1.15); pivot.userData.keep = true;
    pivot.add(mk(mainShape, 0.05, sx, wingMat));
    const tip = new THREE.Group(); tip.position.set(sx * L, 0, 0.14); tip.userData.keep = true;
    tip.add(mk(tipShape, 0.04, sx, tipMat));
    pivot.add(tip); pivot.visible = false; ext.add(pivot);
    wingsRig.push({ pivot, tip, sx });
  }
}
let wingK = 0;
function updateWings(dt, open) {
  const to = open ? 1 : 0, step = dt * 0.8;
  wingK += clamp(to - wingK, -step, step);
  const vis = wingK > 0.01;
  for (const w of wingsRig) {
    w.pivot.visible = vis;
    if (!vis) continue;
    const e1 = ss(0, 0.62, wingK), e2 = ss(0.5, 1, wingK);
    w.pivot.rotation.y = w.sx * (Math.PI / 2 * (1 - e1) - 0.3 * e1);
    w.tip.rotation.z = w.sx * (Math.PI * (1 - e2) + 0.2 * e2);
    w.pivot.position.y = 0.74 + 0.02 * e1;
  }
}

// Projecteurs et feux avec matériaux émissifs, visibles même dans les zones sombres.
const headHousingMat = new THREE.MeshStandardMaterial({ color: 0x252a30, metalness: 0.8, roughness: 0.2 });
const headGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
for (const sx of [-1, 1]) {
  addBox(ext, 0.46, 0.18, 0.075, headHousingMat, sx * 0.62, 0.73, -2.19);
  addBox(ext, 0.34, 0.105, 0.035, headGlowMat, sx * 0.62, 0.74, -2.235);
}
const head = new THREE.SpotLight(0xffe8bf, 0, 190, 0.48, 0.52);
head.position.set(0, 0.9, -1.5);
const headTarget = new THREE.Object3D();
headTarget.position.set(0, 0, -30);
car.add(head, headTarget);
head.target = headTarget;

// ---- fusion des formes immobiles : beaucoup moins d'appels de dessin (et autant en moins pour les ombres) ----
cluster.userData.keep = true; wheelPivot.userData.keep = true;
for (const pv of sapinPivots) pv.userData.keep = true;
for (const f of flames) f.userData.keep = true;
for (const w of wheels) { w.pivot.userData.keep = true; mergeByMaterial(w.spin); }
mergeByMaterial(ext, 0.24);                // maillage assez fin pour que les bosses se voient
mergeByMaterial(interior, 0.24, new Set([bodyMat]));   // (le capot vu de l'intérieur se froisse lui aussi)
// toute la carrosserie suit le même champ de déformation ; la tôle mise à nu et la vitre fêlée sont des teintes différentes
{
  const paint = { tint: 0x2b2826, tintAmt: 0.85, rough: 1 }, glassFx = { tint: 0xa9b4bd, tintAmt: 0.55, rough: 0.5 };
  const seen = new Set();
  ext.traverse(o => {
    if (!o.isMesh || isKept(o, ext) || seen.has(o.material.uuid)) return;
    seen.add(o.material.uuid);
    makeDentable(o.material, o.material === bodyMat ? paint : (o.material === glassMat ? glassFx : { rough: 0.3 }));
  });
}
