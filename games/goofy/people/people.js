// Groupe de modules (43-people.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { xform } from '../tools/tools.js';

// ======== people/43-people.js ========
// ================= personnages : joueur à pied, policiers, passants =================
// Un personnage = un corps fusionné (tête avec visage, buste, bassin, coiffure, accessoires) + quatre membres articulés (jambes, bras).
// Couleurs par sommet, un seul matériau : cinq maillages par personnage, géométries partagées entre personnages de même tenue.
export const personMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const personCache = new Map();
const HIP_Y = 0.9;
const SHOULDER_Y = 1.47;
// couleurs vraies : le moteur traite les couleurs de sommet comme linéaires, on convertit donc depuis le sRVB (comme K() pour les bâtiments)
function paintLin(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3), r = Math.pow(c.r, 2.2), gr = Math.pow(c.g, 2.2), b = Math.pow(c.b, 2.2);
  for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gr; a[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const lighten = (hex, k) => { const c = new THREE.Color(hex); c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k); return c.getHex(); };

// o : { skin, hair, hairStyle: short|long|bald|none, top, sleeves: short|long, pants, shoes, hat: cap|kepi|helmet|null, hatColor, vest, patch, bag, belt, weapon: pistol|rifle|null }
function personGeos(o) {
  const key = JSON.stringify(o);
  let e = personCache.get(key); if (e) return e;
  const parts = [];
  const B = (w, h, d, hex, x, y, z) => parts.push(xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h, d)), hex), x, y, z));
  const skin = o.skin, dark = lighten(skin, 0.78);
  // bassin, ceinture, buste
  B(0.37, 0.2, 0.225, o.pants, 0, HIP_Y + 0.02, 0);
  B(0.385, 0.045, 0.235, o.belt || 0x1a1a1a, 0, HIP_Y + 0.14, 0);
  B(0.4, 0.2, 0.23, o.top, 0, HIP_Y + 0.27, 0);
  B(0.44, 0.3, 0.245, o.top, 0, HIP_Y + 0.52, 0);
  B(0.5, 0.1, 0.235, o.top, 0, SHOULDER_Y - 0.04, 0);                       // épaules
  if (o.collar) B(0.22, 0.04, 0.19, o.collar, 0, SHOULDER_Y + 0.045, 0);
  // gilet pare-balles et écusson
  if (o.vest) {
    B(0.47, 0.4, 0.27, o.vest, 0, HIP_Y + 0.46, 0);
    B(0.1, 0.1, 0.05, lighten(o.vest, 1.25), -0.14, HIP_Y + 0.28, -0.14); B(0.1, 0.1, 0.05, lighten(o.vest, 1.25), 0.14, HIP_Y + 0.28, -0.14);
    if (o.patch) { B(0.22, 0.07, 0.012, o.patch, 0, HIP_Y + 0.6, -0.141); B(0.3, 0.1, 0.012, o.patch, 0, HIP_Y + 0.56, 0.141); }
  }
  // cou, tête, visage
  B(0.09, 0.08, 0.09, dark, 0, SHOULDER_Y + 0.085, 0);
  B(0.205, 0.23, 0.215, skin, 0, SHOULDER_Y + 0.25, 0);
  B(0.03, 0.065, 0.03, skin, -0.117, SHOULDER_Y + 0.25, 0.005); B(0.03, 0.065, 0.03, skin, 0.117, SHOULDER_Y + 0.25, 0.005);   // oreilles
  B(0.036, 0.034, 0.01, 0x15161a, -0.052, SHOULDER_Y + 0.275, -0.1125); B(0.036, 0.034, 0.01, 0x15161a, 0.052, SHOULDER_Y + 0.275, -0.1125);   // yeux
  B(0.05, 0.012, 0.01, lighten(o.hair || 0x2b1d0e, 1.1), -0.052, SHOULDER_Y + 0.31, -0.1125); B(0.05, 0.012, 0.01, lighten(o.hair || 0x2b1d0e, 1.1), 0.052, SHOULDER_Y + 0.31, -0.1125);   // sourcils
  B(0.032, 0.05, 0.035, dark, 0, SHOULDER_Y + 0.245, -0.121);               // nez
  B(0.07, 0.013, 0.01, 0x7a3b2e, 0, SHOULDER_Y + 0.19, -0.1125);           // bouche
  // coiffure
  const hs = o.hairStyle || 'short', hc = o.hair || 0x2b1d0e, hy = SHOULDER_Y + 0.25;
  if (hs !== 'bald' && hs !== 'none') {
    B(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 0.005);
    B(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1);
    B(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01); B(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01);
    B(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107);
    if (hs === 'long') B(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11);
  }
  // couvre-chef
  const hat = o.hat, tc = o.hatColor || 0x222222;
  if (hat === 'cap') { B(0.23, 0.08, 0.24, tc, 0, hy + 0.15, 0.005); B(0.19, 0.018, 0.11, tc, 0, hy + 0.115, -0.16); }
  else if (hat === 'kepi') { B(0.235, 0.075, 0.245, tc, 0, hy + 0.15, 0.005); B(0.27, 0.025, 0.27, tc, 0, hy + 0.2, 0); B(0.2, 0.015, 0.085, 0x0e0e10, 0, hy + 0.12, -0.16); B(0.045, 0.045, 0.012, 0xe6b730, 0, hy + 0.15, -0.126); }
  else if (hat === 'helmet') { B(0.255, 0.15, 0.27, tc, 0, hy + 0.12, 0.005); B(0.23, 0.065, 0.02, 0x07080a, 0, hy + 0.05, -0.133); B(0.04, 0.12, 0.2, tc, -0.135, hy + 0.04, 0.01); B(0.04, 0.12, 0.2, tc, 0.135, hy + 0.04, 0.01); }
  // sac à dos
  if (o.bag) { B(0.3, 0.38, 0.14, o.bag, 0, HIP_Y + 0.52, 0.2); B(0.26, 0.12, 0.04, lighten(o.bag, 1.3), 0, HIP_Y + 0.4, 0.28); }
  if (o.weapon) B(0.06, 0.14, 0.05, 0x151515, 0.225, HIP_Y + 0.02, 0);     // étui à la ceinture
  const body = GS.mergeGeos(parts);

  const limb = (list) => GS.mergeGeos(list.map(([w, h, d, hex, x, y, z]) => xform(paintLin(GS.plain(new THREE.BoxGeometry(w, h, d)), hex), x, y, z)));
  const sh = o.shoes || 0xf0f0f0;
  const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten(sh, 0.55), 0, -0.9, -0.05]]);
  const long = o.sleeves === 'long';
  const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
  // l'arme est dessinée autour de la main (origine = main) : on la contre-tourne pour qu'elle pointe droit devant quand le bras se lève
  const wp = o.weapon === 'rifle' ? limb([[0.06, 0.1, 0.55, 0x121316, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 0x0a0a0b, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 0x121316, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 0x121316, 0, -0.01, 0.15]])
          : o.weapon === 'pistol' ? limb([[0.045, 0.07, 0.2, 0x141517, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 0x141517, 0, -0.04, -0.02]]) : null;
  // version lointaine : tout dans un seul maillage (au-delà d'une centaine de mètres on ne voit plus les membres bouger)
  const far = GS.mergeGeos([body, xform(leg.clone(), -0.1, HIP_Y, 0), xform(leg.clone(), 0.1, HIP_Y, 0), xform(arm.clone(), -0.285, SHOULDER_Y, 0), xform(arm.clone(), 0.285, SHOULDER_Y, 0)]);
  e = { body, far, leg, arm, wp };
  personCache.set(key, e); return e;
}

// retourne { g, root, body, legs[2], arms[2], wp } : g = position/orientation ; root = balancement et inclinaison
export function buildPerson(o) {
  const e = personGeos(o);
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const body = new THREE.Mesh(e.body, personMat); body.castShadow = true; root.add(body);
  const mk = (geo, x, y, ph) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); pv.add(new THREE.Mesh(geo, personMat)); root.add(pv); return { pv, ph }; };
  const legs = [mk(e.leg, -0.1, HIP_Y, 0), mk(e.leg, 0.1, HIP_Y, Math.PI)];
  const arms = [mk(e.arm, -0.285, SHOULDER_Y, Math.PI), mk(e.arm, 0.285, SHOULDER_Y, 0)];
  let wp = null;
  if (e.wp) { wp = new THREE.Group(); wp.position.set(0, -0.63, 0); wp.add(new THREE.Mesh(e.wp, personMat)); wp.visible = false; arms[1].pv.add(wp); }
  return { g, root, body, legs, arms, wp, e, far: false, ph: 0, aim: 0, fall: 0 };
}
export function setPersonLOD(p, far) {                     // loin : un seul maillage immobile ; près : membres articulés
  if (p.far === far) return; p.far = far;
  p.body.geometry = far ? p.e.far : p.e.body;
  for (const l of p.legs) l.pv.visible = !far;
  for (const l of p.arms) l.pv.visible = !far;
}
// pose de marche simple (passants éloignés ou morts) : ph = phase, amp = amplitude en radians
function poseWalk(per, ph, amp) {
  for (const l of per.legs) l.pv.rotation.x = Math.sin(ph + l.ph) * amp;
  for (const l of per.arms) l.pv.rotation.x = Math.sin(ph + l.ph) * amp * 0.9;
}

// marche, course, visée, chute : spd = vitesse en m/s, aim = 0..1 (bras tendus vers l'avant), fall = 0..1 (s'effondre vers l'avant)
export function animatePerson(p, dt, spd, aim, fall) {
  const moving = spd > 0.15;
  if (moving) p.ph += dt * (4 + spd * 1.8);                              // cadence réglée sur la longueur de foulée : les pieds ne glissent pas
  const amp = moving ? Math.min(0.9, 0.25 + spd * 0.09) : 0, s = Math.sin(p.ph) * amp;
  p.aim += ((aim || 0) - p.aim) * Math.min(1, dt * 12);
  p.fall += ((fall || 0) - p.fall) * Math.min(1, dt * 7);
  p.legs[0].pv.rotation.x = s; p.legs[1].pv.rotation.x = -s;
  const sway = Math.sin(p.ph * 0.5) * 0.03 * (moving ? 1 : 0);
  const free = 1 - p.aim;                                                // les bras se lèvent vers l'avant pour viser (rotation x positive = vers l'avant)
  p.arms[0].pv.rotation.x = -s * 0.9 * free + p.aim * 1.3;
  p.arms[1].pv.rotation.x = s * 0.9 * free + p.aim * 1.5;
  p.arms[0].pv.rotation.z = -0.05 - sway * free + p.aim * 0.2;
  p.arms[1].pv.rotation.z = 0.05 + sway * free;
  if (p.wp) { p.wp.visible = p.aim > 0.4; p.wp.rotation.x = -p.arms[1].pv.rotation.x; }
  p.root.position.y = Math.abs(Math.cos(p.ph)) * amp * 0.08 * (1 - p.fall) + p.fall * 0.12;
  p.root.rotation.x = -(Math.min(0.2, spd * 0.022) * (1 - p.fall) + p.fall * 1.5);
}

// tenues : passants (au hasard), joueur à pied, policiers
const PED_SHIRT = [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x8e44ad, 0xe67e22, 0x16a085];
const PED_PANTS = [0x1f2a44, 0x3b3b3b, 0x5b4a3a, 0x2c3e50, 0x6b6f76];
const PED_SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const PED_HAIR = [0x2b1d0e, 0x6b4423, 0xd4a64a, 0x111111, 0xb8472a];
export function pedLook(r) {
  const o = { skin: PED_SKIN[r() * 5 | 0], hair: PED_HAIR[r() * 5 | 0], hairStyle: r() < 0.18 ? 'long' : r() < 0.1 ? 'bald' : 'short', top: PED_SHIRT[r() * 8 | 0], sleeves: r() < 0.45 ? 'long' : 'short', pants: PED_PANTS[r() * 5 | 0], shoes: r() < 0.5 ? 0xf0f0f0 : 0x2b2b2b };
  if (r() < 0.22) { o.hat = 'cap'; o.hatColor = PED_SHIRT[r() * 8 | 0]; }
  if (r() < 0.2) o.bag = [0x333a44, 0x6b3b2a, 0x2c5d4a][r() * 3 | 0];
  return o;
}
export const LOOK_PLAYER = { skin: 0xe0ac69, hair: 0x2b1d0e, hairStyle: 'short', top: 0xb91c1c, sleeves: 'long', pants: 0x2b3a55, shoes: 0xf0f0f0, hat: 'cap', hatColor: 0x16181b, collar: 0x16181b };
export const LOOK_COP = { skin: 0xe8b88a, hair: 0x2b1d0e, hairStyle: 'short', top: 0x1d2b4a, sleeves: 'long', pants: 0x152033, shoes: 0x0e0f12, hat: 'kepi', hatColor: 0x16213a, vest: 0x0f1218, patch: 0xdfe3e8, belt: 0x0d0d0d, collar: 0x16213a, weapon: 'pistol' };
export const LOOK_SWAT = { skin: 0xd9a574, hair: 0x2b1d0e, hairStyle: 'none', top: 0x15171a, sleeves: 'long', pants: 0x15171a, shoes: 0x0a0a0b, hat: 'helmet', hatColor: 0x23262b, vest: 0x2a2d33, patch: 0xdfe3e8, belt: 0x0d0d0d, weapon: 'rifle' };
