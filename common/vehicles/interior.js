// Vue intérieure d'un véhicule : habitacle propre, pare-brise dégagé, volant qui tourne, rétroviseur intérieur avec un point
// d'accroche (pendule) où l'on suspend un petit objet — le sapin. Construit à la première demande, invisible hors de la vue intérieure
// (donc aucun coût en vue extérieure). Habitacle et sièges fusionnés, volant, doublure des .glb, deux compteurs : une dizaine d'appels de rendu.
// Repère : celui du véhicule (avant = −Z). La caméra se place sur `interior.eyeAnchor` (position des yeux du conducteur).
import { boxPart, assemble } from './geo.js';

const DASH = 0x1d1f23, DASH2 = 0x272a30, SEAT = 0x2f323a, SEAT2 = 0x3a3e48, PILLAR = 0x1b1d21, MIRROR = 0x17181b, MIRRORFACE = 0xa9bfcc, WHEEL = 0x101113, CHROME = 0x9aa3ab;

function toGeo(THREE, parts) {
  const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
  g.computeBoundingSphere(); return g;
}

// Géométrie de la doublure d'un .glb : la carrosserie peinte, ou (livrée d'origine : taxi, police) les éléments fixes sans les vitres.
// Les attributs sont partagés avec le véhicule : la doublure se déforme avec lui.
function liningGeo(THREE, tpl, meshes) {
  if (tpl.paintable && !tpl.lineFixed) return meshes.paint.geometry;
  const src = meshes.fixed.geometry, g = new THREE.BufferGeometry(), glass = tpl.layers.fixed.regions.get('glass') || [], idx = [];
  g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal);
  for (let i = 0; i < src.attributes.position.count; i++) if (!glass.some((r) => i >= r.start && i < r.start + r.count)) idx.push(i);
  g.setIndex(idx); g.boundingSphere = src.boundingSphere;
  return g;
}

/** meshes : les maillages du véhicule ({ paint, fixed }), nécessaires à la doublure des .glb. */
export function buildInterior(THREE, tpl, style, meshes) {
  const I = tpl.interior, w = tpl.spec.w, [ex, ey, ez] = I.eye, B = (c, s, hex, rot) => boxPart(THREE, c, s, hex, '', 'fixed', rot);
  const GLB = !!tpl.glb, parts = [], sideX = Math.abs(ex) < 0.05 ? 0.5 : -ex;
  const cabW = I.cabW, dashW = I.hasCabin ? cabW * 0.96 : Math.min(w * 0.8, 1.6);
  const dashZ = I.hasCabin ? I.zmin + 0.3 : ez - 0.95, dashY = I.hasCabin ? I.belt + 0.1 - 0.05 : ey - 0.5;
  if (!GLB) {
  // tableau de bord bas : le pare-brise reste dégagé et la route se voit par-dessus le capot
  parts.push(B([0, dashY, dashZ], [dashW, 0.16, 0.45], DASH), B([0, dashY + 0.09, dashZ + 0.08], [dashW * 0.96, 0.04, 0.26], DASH2), B([ex, dashY + 0.13, dashZ + 0.05], [0.5, 0.06, 0.26], MIRROR), B([ex, dashY + 0.05, dashZ + 0.24], [0.46, 0.14, 0.04], DASH2));
  parts.push(B([0, dashY - 0.12, dashZ + 0.35], [0.28, 0.35, 0.3], DASH2));                         // console centrale
  }
  for (const sx of [ex, sideX]) {                                                                    // sièges avant
    parts.push(B([sx, ey - 0.64, ez + 0.4], [0.5, 0.16, 0.55], SEAT), B([sx, ey - 0.3, Math.min(ez + 0.72, I.hasCabin ? I.zmax - 0.14 : 9)], [0.48, 0.66, 0.13], SEAT), B([sx, ey + 0.1, Math.min(ez + 0.76, I.hasCabin ? I.zmax - 0.2 : 9)], [0.22, 0.17, 0.1], SEAT2));
  }
  if (I.hasCabin && I.zmax - ez > 1.6) {                                                             // banquette arrière
    const bz = ez + 1.15;
    parts.push(B([0, ey - 0.64, bz], [cabW * 0.82, 0.16, 0.55], SEAT), B([0, ey - 0.3, bz + 0.32], [cabW * 0.82, 0.66, 0.13], SEAT));
  }
  let dial = { y: dashY + 0.125, z: dashZ + 0.29 };                                                   // compteurs : face au conducteur
  // .glb : la coque n'a qu'une face (vers l'extérieur). On ajoute le bas de l'habitacle, sinon la route se voit à travers.
  if (GLB && I.hasCabin) {
    const floorY = I.belt - 0.55, front = I.zmin - 0.25, back = Math.max(front + 0.3, Math.min(I.zmin + 0.34, ez - 0.55));
    dial = { y: I.belt + 0.02, z: back - 0.015 };
    parts.push(B([ex, I.belt - 0.005, back - 0.045], [0.27, 0.13, 0.05], DASH));                          // boîtier des compteurs
    parts.push(B([0, I.belt - 0.14, (front + back) / 2], [cabW * 0.98, 0.18, back - front], DASH),      // tableau de bord (passe sous le capot)
      B([0, (floorY + I.belt - 0.2) / 2, front + 0.04], [cabW * 0.98, I.belt - 0.2 - floorY, 0.08], DASH2),   // tablier
      B([0, floorY, (front + I.zmax) / 2], [cabW * 0.98, 0.04, I.zmax - front], SEAT));                  // plancher
  }
  let mirrorPos;
  if (I.hasCabin) {
    const x = cabW / 2 - 0.045, dy = I.top - I.belt, dz = I.roofZ0 - I.zmin, L = Math.hypot(dy, dz), ang = -Math.atan2(dy, dz);
    if (!GLB) for (const s of [-1, 1]) parts.push(B([s * x, (I.belt + I.top) / 2, (I.zmin + I.roofZ0) / 2], [0.07, 0.07, L], PILLAR, [ang, 0, 0]));    // montants de pare-brise, fins (le .glb a les siens, vus de l'extérieur seulement)
    if (!GLB) parts.push(B([0, I.top - 0.06, I.roofZ0 - 0.03], [cabW - 0.02, 0.17, 0.2], PILLAR));        // bandeau de pavillon : cache le bord de la tôle peinte, le ciel de pavillon se prolonge derrière
    if (!GLB) parts.push(B([0, I.top - 0.102, (I.roofZ0 - 0.12 + I.zmax - 0.1) / 2], [cabW - 0.04, 0.024, I.zmax - I.roofZ0 - 0.1 + 0.12], SEAT2));         // ciel de pavillon gris : cache l'envers de la tôle peinte
    mirrorPos = GLB ? [0, I.top - 0.14, I.roofZ0 - 0.15] : [0, I.top - 0.2, I.roofZ0 + 0.16];
  } else mirrorPos = [0, ey + 0.3, ez - 0.7];
  // rétroviseur : tige + boîtier + face miroir côté conducteur (+Z)
  parts.push(B([mirrorPos[0], mirrorPos[1] + 0.085, mirrorPos[2] - 0.02], [0.03, 0.12, 0.03], MIRROR), B(mirrorPos, [0.3, 0.085, 0.04], MIRROR), B([mirrorPos[0], mirrorPos[1], mirrorPos[2] + 0.022], [0.27, 0.06, 0.008], MIRRORFACE));
  const geo = toGeo(THREE, parts);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const group = new THREE.Group(); group.name = 'interior'; group.visible = false;
  const mesh = new THREE.Mesh(geo, mat); group.add(mesh);
  // doublure : l'envers de la carrosserie (portes, montants, ailes) en sombre, visible seulement de l'intérieur
  const shell = GLB ? liningGeo(THREE, tpl, meshes) : null, both = GLB && tpl.lineFixed && tpl.paintable, lining = shell ? new THREE.MeshLambertMaterial({ color: 0x3a3d45, side: THREE.BackSide }) : null;
  if (lining) group.add(new THREE.Mesh(shell, lining));
  if (both) group.add(new THREE.Mesh(meshes.paint.geometry, lining));
  // volant : anneau + moyeu + branches, incliné vers le conducteur, tourne avec la direction
  const wheelTilt = new THREE.Group(); wheelTilt.position.set(ex, ey - (GLB ? 0.36 : 0.4), ez - (GLB ? 0.45 : 0.55)); wheelTilt.rotation.x = -0.5; group.add(wheelTilt);
  const wheelSpin = new THREE.Group(); wheelTilt.add(wheelSpin);
  const rim = [], rimHex = GLB ? 0x4a4f59 : WHEEL;     // .glb : volant plus clair, sinon il se fond dans le tableau de bord
  if (style === 'voxel') for (const [c, s] of [[[0, 0.17, 0], [0.38, 0.045, 0.05]], [[0, -0.17, 0], [0.38, 0.045, 0.05]], [[0.17, 0, 0], [0.045, 0.38, 0.05]], [[-0.17, 0, 0], [0.045, 0.38, 0.05]]]) rim.push(boxPart(THREE, c, s, rimHex, '', 'fixed'));
  else { const t = new THREE.TorusGeometry(0.17, 0.02, 6, 16).toNonIndexed(); rim.push({ pos: Float32Array.from(t.attributes.position.array), nor: Float32Array.from(t.attributes.normal.array), hex: rimHex, tag: '', layer: 'fixed' }); }
  rim.push(boxPart(THREE, [0, 0, 0], [0.09, 0.09, 0.05], CHROME, '', 'fixed'), boxPart(THREE, [0, 0, 0], [0.34, 0.03, 0.03], rimHex, '', 'fixed'), boxPart(THREE, [0, -0.08, 0], [0.03, 0.15, 0.03], rimHex, '', 'fixed'));
  const wheelMesh = new THREE.Mesh(toGeo(THREE, rim), mat); wheelSpin.add(wheelMesh);
  // compteurs : vitesse à gauche ; à droite l'état de la voiture (aiguille + témoin vert, orange, rouge)
  const R0 = 0.05, gaugeMat = new THREE.MeshBasicMaterial({ vertexColors: true }), needleMat = new THREE.MeshBasicMaterial({ color: 0xff5a30 }), lampMat = new THREE.MeshBasicMaterial({ color: 0x37d060 });
  const disc = (r, hex) => { const g = new THREE.CircleGeometry(r, 20).toNonIndexed(); return { pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), hex, tag: '', layer: 'fixed' }; };
  const face = [disc(R0, CHROME), disc(R0 * 0.9, 0x0c0d10)];
  for (let i = 0; i < face[1].pos.length; i += 3) face[1].pos[i + 2] += 0.001;
  for (let k = 0; k <= 8; k++) { const a = 2.36 - k * 0.59; face.push(boxPart(THREE, [-Math.sin(a) * R0 * 0.74, Math.cos(a) * R0 * 0.74, 0.003], [0.004, 0.009, 0.001], 0xe8edf2, '', 'fixed', [0, 0, a])); }
  const faceGeo = toGeo(THREE, face), needleGeo = new THREE.BoxGeometry(0.004, R0 * 0.8, 0.002).translate(0, R0 * 0.3, 0), lampGeo = new THREE.CircleGeometry(0.008, 10);
  const faces = [];   // une géométrie par cadran : un jeu peut retoucher les couleurs de l'habitacle
  const gauge = (x) => { const g = new THREE.Group(); g.position.set(x, dial.y, dial.z); const needle = new THREE.Mesh(needleGeo, needleMat); needle.position.z = 0.006; needle.rotation.z = 2.36; const own = faceGeo.clone(); faces.push(own); g.add(new THREE.Mesh(own, gaugeMat), needle); group.add(g); return { g, needle }; };
  const speedo = gauge(ex - 0.062), state = gauge(ex + 0.062), lamp = new THREE.Mesh(lampGeo, lampMat); lamp.position.set(0, -0.022, 0.007); state.g.add(lamp);
  const turn = (needle, k, dt) => { needle.rotation.z += (2.36 - 4.72 * Math.max(0, Math.min(1, k)) - needle.rotation.z) * Math.min(1, dt * 10); };
  // point d'accroche : pendule sous le rétroviseur (on y suspend le sapin avec hang())
  const hook = new THREE.Group(); hook.position.set(mirrorPos[0], mirrorPos[1] - 0.05, mirrorPos[2] + 0.03); group.add(hook);
  const eyeAnchor = new THREE.Group(); eyeAnchor.position.set(ex, ey, ez); group.add(eyeAnchor);

  const sw = { ax: 0, az: 0, vx: 0, vz: 0, held: null };
  const I2 = {
    group, eye: new THREE.Vector3(ex, ey, ez), eyeAnchor, hook, mirror: new THREE.Vector3(...mirrorPos), steeringWheel: wheelSpin,
    /** Suspend un objet 3D sous le rétroviseur (il pend vers le bas depuis son origine, décalée de `length` m, et se balance avec les accélérations). Un seul objet à la fois. */
    hang(obj, length = 0) { I2.unhang(); hook.add(obj); obj.position.set(0, -length, 0); sw.held = obj; return obj; },
    unhang() { if (sw.held) { hook.remove(sw.held); sw.held = null; } },
    get held() { return sw.held; },
    speedNeedle: speedo.needle, stateGauge: state.g, stateLamp: lamp,
    /** aLat : accélération latérale (m/s², + = vers la droite) ; aFwd : accélération avant (m/s²) ; steer −1..1 ;
     *  speed01 : vitesse / vitesse maximale ; state01 : points de vie 0..1, ou null si le jeu les compte lui-même (cadran masqué). */
    update(dt, aLat, aFwd, steer, speed01 = 0, state01 = null) {
      if (!group.visible) return;
      wheelSpin.rotation.z += ((-steer * 1.6) - wheelSpin.rotation.z) * Math.min(1, dt * 14);
      const tz = Math.max(-0.6, Math.min(0.6, -aLat * 0.035)), tx = Math.max(-0.6, Math.min(0.6, -aFwd * 0.028));
      sw.vz += ((tz - sw.az) * 110 - sw.vz * 3.2) * dt; sw.az += sw.vz * dt;
      sw.vx += ((tx - sw.ax) * 110 - sw.vx * 3.2) * dt; sw.ax += sw.vx * dt;
      hook.rotation.z = sw.az; hook.rotation.x = sw.ax;
      turn(speedo.needle, speed01, dt);
      state.g.visible = state01 !== null;
      speedo.g.position.x = state01 !== null ? ex - 0.062 : ex;                 // seul, le compteur de vitesse est centré
      if (state01 !== null) { turn(state.needle, state01, dt); lampMat.color.setHex(state01 > 0.6 ? 0x37d060 : state01 > 0.3 ? 0xffa620 : 0xff2a20); }
    },
    dispose() { faceGeo.dispose(); faces.forEach((g) => g.dispose()); needleGeo.dispose(); lampGeo.dispose(); gaugeMat.dispose(); needleMat.dispose(); lampMat.dispose(); geo.dispose(); wheelMesh.geometry.dispose(); mat.dispose(); if (lining) { lining.dispose(); if (shell !== meshes.paint.geometry) shell.dispose(); } },
  };
  return I2;
}

/** Le sapin désodorisant : petit arbre plat en trois étages, avec son fil. À passer à `vehicle.interior.hang(makeFir(ctx))`. */
export function makeFir(ctx) {
  const THREE = ctx.THREE, c = new THREE.Color(), pos = [], col = [];
  const tri = (a, b, d, hex) => { c.set(hex).convertSRGBToLinear(); for (const p of [a, b, d]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); } };
  const quad = (x0, y0, x1, y1, hex) => { tri([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], hex); tri([x0, y0, 0], [x1, y1, 0], [x0, y1, 0], hex); };
  // origine = point d'accroche ; l'arbre pend vers le bas
  quad(-0.0015, -0.095, 0.0015, 0, 0x16181b);                               // fil
  tri([0, -0.1, 0], [-0.03, -0.135, 0], [0.03, -0.135, 0], 0x2f9a45);        // étage du haut
  tri([0, -0.12, 0], [-0.042, -0.162, 0], [0.042, -0.162, 0], 0x35a84d);
  tri([0, -0.145, 0], [-0.055, -0.195, 0], [0.055, -0.195, 0], 0x2a8a3e);    // étage du bas
  quad(-0.008, -0.195, 0.008, -0.215, 0x6b4423);                             // tronc
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const o = new THREE.Group(); o.name = 'sapin'; o.add(m); o.userData.height = 0.215;
  o.rotation.y = 0.35;
  return o;
}
