// Gabarits de squelette : un quadrupède ou un bipède se décrit par quelques mesures, le gabarit en tire
// les pièces (corps, tête, queue, pattes) et les réglages de marche. Voir creature.js pour l'animation.
// Repère : mètres, Y haut, AVANT = −Z (contrat), origine au sol, au centre de l'animal.
import { B, S, C, T, tint } from './geo.js';

const PI = Math.PI;

/**
 * Quadrupède (cerf, loup, vache, chien, rat…). Mesures : len/wid/hgt = torse (Z/X/Y), legH = hauteur des pattes,
 * neck = longueur du cou, hw/hh/hl = tête (larg./haut./long.), lw = épaisseur des pattes.
 * Options : col dark headCol legCol hoof belly eye · snout 'pointy'|'blunt'|'short' · ears 'round'|'long'|'pointed'|'floppy'|'none'
 * bodyExtra/headExtra/tailParts (pièces en plus) · gait 'trot'|'bound' · legR (pattes droites plus courtes) · roll (inclinaison).
 */
export function quadruped(o) {
  const { len, wid, hgt, legH } = o;
  const col = o.col, dark = o.dark === undefined ? tint(col, 0.55) : o.dark;
  const hc = o.headCol === undefined ? col : o.headCol, lc = o.legCol === undefined ? col : o.legCol;
  const hoof = o.hoof === undefined ? 0x2a211c : o.hoof, eye = o.eye === undefined ? 0x0e0e0e : o.eye;
  const neck = o.neck === undefined ? 0.25 : o.neck, nw = o.nw === undefined ? wid * 0.5 : o.nw;
  const hw = o.hw, hh = o.hh, hl = o.hl, lw = o.lw === undefined ? 0.1 : o.lw;
  const hipY = legH + hgt * 0.12, by = legH + hgt * 0.5, topY = legH + hgt;
  const legR = o.legR === undefined ? 1 : o.legR, roll = o.roll || 0;

  // torse : trois ellipsoïdes (poitrail, ventre, croupe) pour une silhouette moins « œuf »
  const body = [
    S(wid, hgt, len * 0.78, col, 0, by, 0),
    S(wid * 0.95, hgt * 1.04, len * 0.46, col, 0, by + hgt * 0.03, -len * 0.2),
    S(wid * 0.92, hgt * 0.98, len * 0.44, col, 0, by - hgt * 0.01, len * 0.24),
  ];
  if (o.belly !== undefined) body.push(S(wid * 0.72, hgt * 0.45, len * 0.7, o.belly, 0, by - hgt * 0.3, 0));
  if (o.bodyExtra) body.push(...o.bodyExtra);

  // cou + tête (pivot au sommet du cou)
  const hpy = topY + neck * 0.9 - hh * 0.1, hpz = -(len * 0.5 + (o.reach === undefined ? 0.08 : o.reach));
  body.push(T([[0, by + hgt * 0.15, -len * 0.3], [0, (by + hgt * 0.15 + hpy) / 2 + neck * 0.1, (-len * 0.3 + hpz) / 2], [0, hpy - hh * 0.1, hpz + hl * 0.12]], nw * 0.62, nw * 0.46, col));
  const sn = o.snout || 'blunt', sc = o.snoutCol === undefined ? tint(hc, 0.85) : o.snoutCol;
  const head = [S(hw, hh, hl * 0.62, hc, 0, 0, -hl * 0.22)];
  if (sn === 'pointy') head.push(S(hw * 0.5, hh * 0.5, hl * 0.62, sc, 0, -hh * 0.1, -hl * 0.58), S(hw * 0.2, hh * 0.2, hw * 0.2, 0x151515, 0, -hh * 0.06, -hl * 0.9));
  else if (sn === 'short') head.push(S(hw * 0.62, hh * 0.52, hl * 0.4, sc, 0, -hh * 0.2, -hl * 0.55), S(hw * 0.3, hh * 0.16, hw * 0.16, 0x1b1512, 0, -hh * 0.15, -hl * 0.78));
  else head.push(S(hw * 0.8, hh * 0.55, hl * 0.42, sc, 0, -hh * 0.2, -hl * 0.62), S(hw * 0.5, hh * 0.18, hw * 0.12, tint(sc, 0.6), 0, -hh * 0.18, -hl * 0.84));
  for (const sx of [-1, 1]) head.push(S(hw * 0.14, hh * 0.18, hw * 0.12, eye, sx * hw * 0.4, hh * 0.12, -hl * 0.33));
  const ears = o.ears || 'round', ed = o.earCol === undefined ? dark : o.earCol;
  for (const sx of [-1, 1]) {
    if (ears === 'round') head.push(S(hw * 0.3, hh * 0.38, hw * 0.12, ed, sx * hw * 0.52, hh * 0.5, hl * 0.02, 0, 0, sx * 0.5));
    else if (ears === 'long') head.push(S(hw * 0.22, hh * 1.7, hw * 0.12, hc, sx * hw * 0.34, hh * 1.0, hl * 0.06, 0.2, 0, sx * 0.14), S(hw * 0.12, hh * 1.4, hw * 0.08, ed, sx * hw * 0.34, hh * 1.0, hl * 0.03, 0.2, 0, sx * 0.14));
    else if (ears === 'pointed') head.push(C(hw * 0.34, hh * 0.65, hw * 0.2, hc, sx * hw * 0.32, hh * 0.62, hl * 0.02, 0, 0, sx * 0.12));
    else if (ears === 'floppy') head.push(B(hw * 0.14, hh * 0.75, hw * 0.4, ed, sx * hw * 0.58, -hh * 0.05, hl * 0.02, 0, 0, sx * 0.2));
  }
  if (o.headExtra) head.push(...o.headExtra);

  const hz = Math.max(hw, hh) * 0.75, bz = Math.max(wid, hgt) * 0.62;
  const def = {
    rig: 'quad', body, upper: null,
    zones: [{ n: 'body', x: 0, y: by, z: -len * 0.18, r: bz, m: 1 }, { n: 'body', x: 0, y: by, z: len * 0.22, r: bz * 0.97, m: 1 }, { n: 'head', x: 0, y: hpy, z: hpz - hl * 0.3, r: hz, m: 2 }],
    head: { pivot: [0, hpy, hpz], parts: head, base: { x: o.headPitch || 0, y: 0, z: o.headRoll || 0 } },
    tail: o.tailParts ? { pivot: [0, by + hgt * 0.18, len * 0.5 - 0.04], parts: o.tailParts } : null,
    limbs: [], roll, baseY: 0,
    height: o.height === undefined ? topY + neck + hh * 0.6 : o.height,
    length: len + hl * 0.9,
    radius: Math.max(wid, len) * 0.5 + 0.12,
    gait: { kind: o.gait || 'trot', stride: o.stride === undefined ? len * 1.5 + legH : o.stride, walk: o.walk === undefined ? 1.4 : o.walk, run: o.run === undefined ? 5.5 : o.run, bob: o.bob === undefined ? 0.03 : o.bob },
  };

  // pattes : pivot à la hanche, tube + sabot ; cuisses plus fortes derrière
  const bound = def.gait.kind === 'bound';
  let tipMin = 1e9;
  for (const sx of [-1, 1]) for (const front of [true, false]) {
    const L = hipY * (sx > 0 ? legR : 1), hoofH = Math.min(0.09, L * 0.16), x = sx * wid * 0.3;
    const parts = [
      T([[0, 0, 0], [0, -L * 0.5, front ? -0.01 : 0.03], [0, -(L - hoofH), 0]], lw * 0.62, lw * 0.42, lc),
      B(lw * 1.05, hoofH, lw * 1.25, hoof, 0, -L + hoofH / 2, -lw * 0.1),
    ];
    if (front) parts.push(S(lw * 1.6, L * 0.36, lw * 1.8, col, 0, -L * 0.13, 0));
    else parts.push(S(lw * (o.thigh || 1.9), L * (o.thigh ? 0.6 : 0.46), lw * (o.thigh || 1.9) * 1.1, col, 0, -L * 0.17, 0.02));
    const ph = bound ? (front ? 0 : 0.9) : ((sx < 0) === front ? 0 : PI);   // trot : diagonales ; bond : paires
    const wph = (sx < 0 ? (front ? 0.25 : 0) : (front ? 0.75 : 0.5)) * 2 * PI;   // pas : gauche arrière, gauche avant, droite arrière, droite avant, un quart de cycle chacun
    def.limbs.push({ pivot: [x, hipY, front ? -len * 0.3 : len * 0.3], parts, ph, wph, ax: 'x', amp: bound ? (front ? 0.8 : 1.0) : 0.7, role: 'leg', front });
    tipMin = Math.min(tipMin, x * Math.sin(roll) + (hipY - L) * Math.cos(roll));
  }
  def.baseY = roll ? -tipMin : 0;            // un animal incliné (dahu) pose ses pattes les plus basses au sol
  return def;
}

/**
 * Bipède (monstres, silhouette humanoïde). Les pièces du haut du corps sont données par rapport à la HANCHE
 * (y=0) : le pivot « upper » les penche vers l'avant (stoop). Mesures : legL legW hipW · torso [tw,th,td] ·
 * armL armW hand · head [hw,hh,hd] neck · blocky (membres en boîtes) · torsoParts (remplace le torse) · couleurs col legCol armCol headCol foot · zonesExtra (points faibles en plus).
 */
export function biped(o) {
  const [tw, th, td] = o.torso, [hw, hh, hd] = o.head;
  const col = o.col, legCol = o.legCol === undefined ? col : o.legCol, armCol = o.armCol === undefined ? col : o.armCol, headCol = o.headCol === undefined ? col : o.headCol;
  const foot = o.foot === undefined ? tint(legCol, 0.6) : o.foot, neck = o.neck === undefined ? 0.1 : o.neck;
  const legL = o.legL, legW = o.legW, armL = o.armL, armW = o.armW, hand = o.hand || armW * 1.6;
  const stoop = o.stoop || 0, blocky = !!o.blocky;

  const body = o.torsoParts ? o.torsoParts.slice() : [blocky ? B(tw, th, td, col, 0, th / 2, 0) : S(tw, th, td, col, 0, th * 0.5, 0)];
  if (!blocky && !o.torsoParts) body.push(S(tw * 0.9, th * 0.4, td * 0.95, tint(col, 0.9), 0, th * 0.12, 0));      // bassin
  if (o.bodyExtra) body.push(...o.bodyExtra);
  const head = [blocky ? B(hw, hh, hd, headCol, 0, 0, -hd * 0.2) : S(hw, hh, hd, headCol, 0, 0, -hd * 0.2)];
  if (o.headExtra) head.push(...o.headExtra);

  const def = {
    rig: 'biped', body, upper: { pivot: [0, legL, 0], pitch: -stoop },
    head: { pivot: [0, th + neck, -td * 0.18 - (o.headFwd || 0)], parts: head, base: { x: o.headPitch === undefined ? stoop * 0.6 : o.headPitch, y: 0, z: 0 } },
    tail: o.tailParts ? { pivot: [0, th * 0.1, td * 0.4], parts: o.tailParts } : null,
    limbs: [], roll: 0, baseY: 0,
    height: o.height === undefined ? legL + (th + neck + hh) * Math.cos(stoop) : o.height,
    length: Math.max(td, 0.5) + (o.reach || 0.4), radius: Math.max(tw, 0.6) * 0.5 + 0.2,
    gait: { kind: 'biped', stride: o.stride === undefined ? legL * 1.7 : o.stride, walk: o.walk === undefined ? 1.2 : o.walk, run: o.run === undefined ? 4.5 : o.run, bob: o.bob === undefined ? 0.04 : o.bob },
  };
  const cs = Math.cos(stoop), sn = Math.sin(stoop), hdz = -(th + neck) * sn - td * 0.18 - (o.headFwd || 0) - hd * 0.2;
  def.zones = [{ n: 'body', x: 0, y: legL + th * 0.5 * cs, z: -th * 0.5 * sn, r: Math.max(tw, td) * 0.7, m: 1 }, { n: 'legs', x: 0, y: legL * 0.5, z: 0, r: Math.max(legW * 3, o.hipW * 1.4), m: 0.7 },
    { n: 'head', x: 0, y: legL + (th + neck) * cs, z: hdz, r: Math.max(hw, hh, hd) * 0.75, m: 2 }, ...(o.zonesExtra || [])];
  const legPart = (L) => (blocky
    ? [B(legW * 2, L, legW * 2, legCol, 0, -L / 2, 0), B(legW * 2.3, 0.14, legW * 3.2, foot, 0, -L + 0.07, -legW * 0.6)]
    : [T([[0, 0, 0], [0, -L * 0.5, -0.04], [0, -L + 0.08, 0]], legW, legW * 0.7, legCol), B(legW * 2.2, 0.1, legW * 3.4, foot, 0, -L + 0.05, -legW * 0.8)]);
  const armPart = (sx) => {
    const p = blocky
      ? [B(armW * 2, armL, armW * 2, armCol, 0, -armL / 2, 0), B(hand, hand, hand, tint(armCol, 0.85), 0, -armL - hand * 0.3, 0)]
      : [T([[0, 0, 0], [0, -armL * 0.5, -armL * 0.05], [0, -armL, -armL * 0.03]], armW, armW * 0.8, armCol), S(hand, hand * 1.2, hand, tint(armCol, 0.85), 0, -armL - hand * 0.2, -armL * 0.03)];
    if (o.armExtra) p.push(...o.armExtra(sx, armL));
    return p;
  };
  for (const sx of [-1, 1]) {
    def.limbs.push({ pivot: [sx * o.hipW, legL, 0], parts: legPart(legL), ph: sx < 0 ? 0 : PI, ax: 'x', amp: 0.6, role: 'leg' });
    def.limbs.push({ pivot: [sx * (tw / 2 + armW * 0.6), th * 0.9, 0], parts: armPart(sx), ph: sx < 0 ? PI : 0, ax: 'x', amp: o.armSwing === undefined ? 0.5 : o.armSwing, role: 'arm', up: true });
  }
  return def;
}
