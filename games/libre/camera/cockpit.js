// Habitacle de la vue à la première personne : pavillon (plafond), montants de pare-brise fins, tableau de bord bas, capot,
// volant qui tourne, rétroviseur (vraie vue arrière, rafraîchie 1 image sur 3 ; simple vitre sombre au palier « low »).
// Tout est dessiné dans le repère de la caméra (œil du conducteur à l'origine, avant = −Z) : le groupe est un enfant de la caméra.
import { MeshBuilder, lin, shade } from '../world/builder.js';

const L = -0.62, R = 1.18, CX = (L + R) / 2;                 // parois gauche / droite (le conducteur est à gauche) et milieu de l'habitacle
const ROOF = lin(0x8d887d), TRIM = lin(0x1b1c20), PILLAR = lin(0x17181b), DOOR = lin(0x25272b), DASH = lin(0x2c2f34), DASHTOP = lin(0x3b3f45);

export function createCockpit(ctx) {
  const THREE = ctx.THREE, cam = ctx.camera;
  if (!cam.parent) ctx.scene.add(cam);                         // la caméra doit être dans la scène pour que ses enfants soient dessinés
  const group = new THREE.Group(); group.visible = false; group.rotation.order = 'XYZ';
  const q = (b, a, bb, c, d, col) => b.quad(a, bb, c, d, col);

  // structure fixe (une seule géométrie, matériau sans éclairage : la teinte suit la lumière du jour)
  const b = new MeshBuilder(512);
  q(b, [L, 0.42, 0.9], [R, 0.42, 0.9], [R, 0.42, -0.6], [L, 0.42, -0.6], ROOF);                       // pavillon
  q(b, [L, 0.42, -0.6], [R, 0.42, -0.6], [R, 0.32, -0.62], [L, 0.32, -0.62], TRIM);                   // bandeau haut du pare-brise
  for (const [x, s] of [[L, 1], [R, -1]]) {
    q(b, [x - 0.02 * s, 0.42, -0.58], [x + 0.06 * s, 0.42, -0.58], [x + 0.02 * s, -0.33, -1.1], [x - 0.07 * s, -0.33, -1.1], PILLAR);   // montant avant, fin
    q(b, [x, 0.42, -0.58], [x, 0.31, -0.58], [x, 0.31, 0.9], [x, 0.42, 0.9], TRIM);                  // longeron de pavillon
    q(b, [x, 0.42, 0.28], [x, 0.42, 0.38], [x, -0.3, 0.38], [x, -0.3, 0.28], PILLAR);                // montant central
    q(b, [x, -0.28, -1.0], [x, -0.28, 0.95], [x, -0.75, 0.95], [x, -0.75, -1.0], DOOR);              // portière
    q(b, [x, -0.28, -1.0], [x - 0.12 * s, -0.3, -1.0], [x - 0.12 * s, -0.3, 0.9], [x, -0.28, 0.9], shade(DOOR, 1.5));   // appui de portière
  }
  q(b, [L, -0.4, -0.5], [R, -0.4, -0.5], [R, -0.34, -1.05], [L, -0.34, -1.05], DASHTOP);              // dessus du tableau de bord
  q(b, [L, -0.4, -0.5], [R, -0.4, -0.5], [R, -0.9, -0.42], [L, -0.9, -0.42], DASH);                   // face vers le conducteur
  q(b, [-0.3, -0.4, -0.64], [0.3, -0.4, -0.64], [0.3, -0.3, -0.8], [-0.3, -0.3, -0.8], shade(DASH, 0.85));   // visière des compteurs
  q(b, [-0.3, -0.4, -0.64], [-0.3, -0.3, -0.8], [-0.3, -0.45, -0.8], [-0.3, -0.45, -0.64], shade(DASH, 0.7));
  q(b, [0.3, -0.4, -0.64], [0.3, -0.3, -0.8], [0.3, -0.45, -0.8], [0.3, -0.45, -0.64], shade(DASH, 0.7));
  q(b, [CX - 0.18, -0.4, -0.5], [CX + 0.18, -0.4, -0.5], [CX + 0.18, -0.36, -0.9], [CX - 0.18, -0.36, -0.9], shade(DASHTOP, 1.15));   // écran central
  q(b, [CX - 0.15, -0.9, -0.2], [CX + 0.15, -0.9, -0.2], [CX + 0.15, -0.4, -0.45], [CX - 0.15, -0.4, -0.45], shade(DASH, 0.8));        // console
  const body = new THREE.Mesh(b.build(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  body.frustumCulled = false; group.add(body);

  // capot (à la couleur de la voiture)
  const hb = new MeshBuilder(16);
  hb.quad([L + 0.02, -0.30, -1.05], [R - 0.02, -0.30, -1.05], [R - 0.2, -0.38, -2.6], [L + 0.2, -0.38, -2.6], [1, 1, 1]);
  const hood = new THREE.Mesh(hb.build(THREE), new THREE.MeshBasicMaterial({ color: 0xaa2222, side: THREE.DoubleSide }));
  hood.frustumCulled = false; group.add(hood);

  // compteurs : deux cadrans qui restent lisibles la nuit (matériau à part, non assombri)
  const gb = new MeshBuilder(64);
  const dial = (x, y, z, r, col) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832, c = ((i + 1) / 10) * 6.2832; gb.tri(x, y, z, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, z, x + Math.cos(c) * r, y + Math.sin(c) * r * 0.9, z, col); } };
  dial(-0.14, -0.375, -0.795, 0.065, lin(0xbfe3ee)); dial(0.14, -0.375, -0.795, 0.065, lin(0xf0c36a));
  gb.quad([-0.145, -0.38, -0.794], [-0.135, -0.38, -0.794], [-0.12, -0.34, -0.794], [-0.13, -0.34, -0.794], lin(0xd23b2a));
  const gauges = new THREE.Mesh(gb.build(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  gauges.frustumCulled = false; group.add(gauges);

  // volant : couronne en perles + 3 branches, incliné vers le conducteur, tourne avec la direction
  const wb = new MeshBuilder(256), WC = lin(0x16171a);
  const bead = (x, y, s) => { const h = s / 2; wb.quad([x - h, y - h, h], [x + h, y - h, h], [x + h, y + h, h], [x - h, y + h, h], WC); wb.quad([x - h, y + h, -h], [x + h, y + h, -h], [x + h, y - h, -h], [x - h, y - h, -h], shade(WC, 0.8)); wb.quad([x - h, y + h, h], [x + h, y + h, h], [x + h, y + h, -h], [x - h, y + h, -h], shade(WC, 1.3)); wb.quad([x - h, y - h, -h], [x + h, y - h, -h], [x + h, y - h, h], [x - h, y - h, h], shade(WC, 0.7)); wb.quad([x + h, y - h, h], [x + h, y - h, -h], [x + h, y + h, -h], [x + h, y + h, h], shade(WC, 0.9)); wb.quad([x - h, y - h, -h], [x - h, y - h, h], [x - h, y + h, h], [x - h, y + h, -h], shade(WC, 0.9)); };
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832; bead(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.034); }
  for (const a of [Math.PI, 0, -Math.PI / 2]) for (let r = 0.03; r < 0.16; r += 0.03) bead(Math.cos(a) * r, Math.sin(a) * r, 0.026);
  bead(0, 0, 0.07);
  const spin = new THREE.Mesh(wb.build(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  spin.frustumCulled = false;
  const pivot = new THREE.Group(); pivot.position.set(0, -0.5, -0.62); pivot.rotation.x = -1.0; pivot.add(spin); group.add(pivot);

  // rétroviseur
  const high = ctx.perf.quality !== 'low';
  const rt = high ? new THREE.WebGLRenderTarget(256, 80, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) : null;
  const mcam = new THREE.PerspectiveCamera(34, 256 / 80, 1, 650); mcam.rotation.order = 'YXZ';
  const mirrorMat = new THREE.MeshBasicMaterial(rt ? { map: rt.texture, toneMapped: false } : { color: 0x56626e });
  const mg = new THREE.PlaneGeometry(0.27, 0.085);
  if (rt) { const uv = mg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }      // image inversée comme dans un miroir
  const mirror = new THREE.Mesh(mg, mirrorMat); mirror.position.set(CX - 0.02, 0.255, -0.6); mirror.rotation.set(0.05, 0.12, 0);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.115, 0.02), new THREE.MeshBasicMaterial({ color: 0x15161a }));
  frame.position.set(CX - 0.02, 0.255, -0.612); frame.rotation.copy(mirror.rotation);
  const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: 0x15161a })); stalk.position.set(CX - 0.02, 0.31, -0.6);
  mirror.frustumCulled = frame.frustumCulled = stalk.frustumCulled = false;
  group.add(frame, mirror, stalk);
  cam.add(group);

  const hoodBase = new THREE.Color(0xaa2222);
  let tick = 0;
  const api = {
    group,
    setColor(hex) { hoodBase.set(hex).convertSRGBToLinear(); },
    /** Une fois par image, en vue intérieure. rot : décalage de la tête (la voiture reste fixe) ; steer −1..1 ; daylight 0..1. */
    update(show, rot, steer, daylight) {
      group.visible = show;
      if (!show) return;
      group.rotation.set(rot.x, rot.y, rot.z);
      pivot.children[0].rotation.z = -steer * 1.6;
      const k = 0.3 + 0.7 * daylight;
      body.material.color.setScalar(k); hood.material.color.copy(hoodBase).multiplyScalar(k); spin.material.color.setScalar(0.4 + 0.6 * daylight);
    },
    /** Vue arrière du rétroviseur : à appeler juste avant le rendu principal. */
    renderMirror(show, car, vehicleGroup) {
      if (!rt || !show || (tick++ % 3) !== 0) return;
      const r = ctx.renderer, au = r.shadowMap.autoUpdate;
      mcam.position.copy(cam.position); mcam.position.y += 0.1; mcam.rotation.set(-0.03, car.yaw + Math.PI, 0);
      group.visible = false; vehicleGroup.visible = false; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(rt); r.render(ctx.scene, mcam); r.setRenderTarget(null);
      r.shadowMap.autoUpdate = au; vehicleGroup.visible = true; group.visible = true;
    },
  };
  return api;
}
