// Fabrication d'un modèle de véhicule (style 'lowpoly' ou 'voxel') : trois couches fusionnées + roues + pièces mobiles.
//   paint : la carrosserie (une seule couleur, matériau partagé par couleur)         → déformable, repeignable
//   fixed : vitres, pare-chocs, accessoires, bandes (couleurs de sommets)             → déformable
//   lamp  : feux (couleurs de sommets modifiables : phares, freins, recul, gyrophares)→ déformable
// Les éléments détachables (capot, portières, pare-chocs, rétroviseurs) sont des PLAGES de sommets étiquetées dans ces couches :
// on les extrait à la volée, il n'y a donc aucun appel de rendu en plus tant qu'ils sont en place.
import { REGULAR } from './catalog.js';
import { ORIGINALS } from './catalog-voxel.js';
import { GLB_ONLY } from './catalog-glb.js';
import { EVOLUTION } from './catalog-evo.js';
import { boxPart, cylPart, profilePart, topAt, columnRange, refineAssemble, assemble, separateCoplanar, DETAIL, BUDGET } from './geo.js';
import { glbTemplateFor } from './glb.js';

const GLASS = 0x0f1b28, TRIM = 0x15171a, HEADC = 0xfff1c9, TAILC = 0xc41c1c, REVC = 0x35302c;
export const ALL = { ...REGULAR, ...ORIGINALS, ...GLB_ONLY, ...EVOLUTION };
export const MODEL_IDS = Object.keys(ALL);

/** Fiche complète d'un modèle (héritage `base` résolu, extras chaînés). */
export function resolveSpec(id, tier = 0) {
  let raw = ALL[id]; if (!raw) throw new Error('Véhicule inconnu : « ' + id + ' ». Disponibles : ' + MODEL_IDS.join(', '));
  let t;
  if (raw.tiers) { t = Math.max(0, Math.min(raw.tiers.length - 1, tier | 0)); raw = { ...raw, ...raw.tiers[t], tier: t, tiers: undefined }; }
  const chain = []; for (let s = raw; s; s = s.base ? ALL[s.base] : null) chain.unshift(s);
  const spec = Object.assign({}, ...chain);
  spec.id = id; spec.tier = t; spec.extrasList = chain.map((s) => s.extras).filter(Boolean);
  return spec;
}

const cache = new WeakMap();
/** Gabarit (partagé, jamais modifié) d'un modèle : les véhicules en copient les tableaux. */
export { DETAIL };
/** source : 'auto' (modèle Kenney/Quaternius s'il est chargé et que le style est lowpoly, sinon modèle en code), 'code' (toujours le modèle en code), 'glb'. */
export function getTemplate(THREE, id, style, detail = 'normal', source = 'auto', tier = 0, glbId = id) {
  let m = cache.get(THREE); if (!m) cache.set(THREE, (m = new Map()));
  const spec = resolveSpec(id, tier), dl = DETAIL[detail] || DETAIL.normal;
  if (source !== 'code' && style === 'lowpoly') {
    const key = glbId + '|glb|' + detail; let t = m.get(key);
    if (!t) { t = glbTemplateFor(THREE, glbId, spec, dl, BUDGET[dl] || 9500); if (t) m.set(key, t); }
    if (t) return t;
  }
  const key = id + '|' + style + '|' + detail + '|' + (spec.tier ?? 0); let t = m.get(key);
  if (!t) m.set(key, (t = buildTemplate(THREE, spec, style, dl)));
  return t;
}

function buildTemplate(THREE, spec, style, detailLen) {
  const vox = style === 'voxel', parts = [], S = { w: spec.w, hex: 0xffffff };
  const add = (x, y, z, w, h, d, hex, tag, layer) => parts.push(boxPart(THREE, [x, y, z], [w, h, d], hex, tag, layer));
  const w = spec.w, sill = spec.sill ?? 0.32;
  let zf, zb;
  const body = spec.body;
  if (body && spec.cabin && !spec.flatCabin) {                       // habitacle 25 % plus haut que le dessin d'origine : place pour la vue intérieure (pare-brise dégagé)
    const ref = Math.min(...spec.cabin.map((p) => p[1]));
    spec = { ...spec, cabin: spec.cabin.map(([z, y]) => [z, y > ref + 1e-6 ? ref + (y - ref) * (spec.cabinScale ?? 1.25) : y]) };
  }
  if (body) {
    zf = body[0][0]; zb = body[body.length - 1][0];
    const shape = [[zf, sill], ...body, [zb, sill]];
    if (!vox) {
      parts.push(profilePart(THREE, shape, w, 0.1, 0xffffff, '', 'paint', 40));
      if (spec.cabin) parts.push(profilePart(THREE, spec.cabin, spec.cabW, 0.04, GLASS, 'glass', 'fixed', 40));
      if (spec.cabin) { const top = spec.cabin.reduce((a, p) => Math.max(a, p[1]), 0); const roofZ = spec.cabin.filter((p) => p[1] > top - 0.06).map((p) => p[0]);
        parts.push(profilePart(THREE, [[Math.min(...roofZ) - 0.1, top - 0.05], [Math.min(...roofZ), top + 0.03], [Math.max(...roofZ), top + 0.03], [Math.max(...roofZ) + 0.1, top - 0.05]], spec.cabW + 0.04, 0.04, 0xffffff, 'roof', 'paint', 40)); }
    } else {                                                          // voxel : tranches de blocs calculées depuis le même profil
      const cell = Math.max(0.36, (zb - zf) / 11);
      for (let z = zf; z < zb - 1e-6; z += cell) {
        const zc = Math.min(zb, z + cell / 2), d = Math.min(cell, zb - z), top = topAt(body, zc);
        add(0, (sill + top) / 2, zc - 0 , w, top - sill, d + 0.001, 0xffffff, '', 'paint');
        parts[parts.length - 1].layer = 'paint';
      }
      if (spec.cabin) {
        const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), cc = Math.max(0.36, (z1 - z0) / 5);
        let topAll = 0;
        for (let z = z0; z < z1 - 1e-6; z += cc) {
          const zc = Math.min(z1, z + cc / 2), r = columnRange(spec.cabin, zc); if (!r) continue;
          const d = Math.min(cc, z1 - z); add(0, (r[0] + r[1]) / 2, zc, spec.cabW, r[1] - r[0], d + 0.001, GLASS, 'glass', 'fixed'); topAll = Math.max(topAll, r[1]);
        }
        add(0, topAll + 0.05, (z0 + z1) / 2, spec.cabW + 0.04, 0.1, z1 - z0 - 0.1, 0xffffff, 'roof', 'paint');
      }
    }
  } else { zf = spec.len[0]; zb = spec.len[1]; }
  S.zf = zf; S.zb = zb;
  if (spec.parts) spec.parts(add, S);
  for (const ex of spec.extrasList) ex(add, S);

  // panneaux détachables et accessoires communs
  const sideTop = (z) => (body ? topAt(body, z) : sill + 1.0);
  if (body && spec.hood !== false && spec.cabin) {
    const z0 = zf + 0.4, z1 = Math.min(...spec.cabin.map((p) => p[0])) - 0.05;
    if (z1 > z0 + 0.4) {
      const y0 = sideTop(z0), y1 = sideTop(z1), L = Math.hypot(z1 - z0, y1 - y0);
      // le biseau de 0,1 m relève la tôle : le capot est posé à la surface réelle, légèrement en relief
      parts.push(boxPart(THREE, [0, (y0 + y1) / 2 + 0.1 + 0.005, (z0 + z1) / 2], [w - 0.28, 0.05, L], 0xffffff, 'hood', 'paint', [-Math.atan2(y1 - y0, z1 - z0), 0, 0]));
      S.hood = [0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2];
    }
  }
  if (body && spec.door !== false && spec.cabin) {
    const dz = spec.door || [Math.min(...spec.cabin.map((p) => p[0])) + 0.1, Math.max(...spec.cabin.map((p) => p[0])) - 0.3];
    const zc = (dz[0] + dz[1]) / 2, top = sideTop(zc) + 0.05, h = top - sill;
    for (const s of [-1, 1]) parts.push(boxPart(THREE, [s * (w / 2 + 0.005), sill + h / 2, zc], [0.05, h, dz[1] - dz[0]], 0xffffff, 'door_' + (s < 0 ? 'l' : 'r'), 'paint'));
  }
  if (spec.bumper !== false) {
    const bh = 0.22, by = sill + bh / 2 - 0.06, bw = (spec.boxed ? w : w) * 0.96;
    parts.push(boxPart(THREE, [0, by, zf - 0.06], [bw, bh, 0.16], TRIM, 'bumper_f', 'fixed'), boxPart(THREE, [0, by, zb + 0.06], [bw, bh, 0.16], TRIM, 'bumper_r', 'fixed'));
  }
  if (spec.mirrors !== false && body && spec.cabin) {
    const zm = Math.min(...spec.cabin.map((p) => p[0])) + 0.2, ym = sideTop(zm) + 0.2;
    for (const s of [-1, 1]) parts.push(boxPart(THREE, [s * (w / 2 + 0.1), ym, zm], [0.14, 0.11, 0.07], TRIM, 'mirror_' + (s < 0 ? 'l' : 'r'), 'fixed'));
  }
  // feux : phares, feux arrière, feux de recul
  const L = spec.lights || {}, lx = L.x ?? w * 0.31, lw = L.w ?? 0.36;
  const hz = L.hz ?? (body ? zf - 0.115 : zf - 0.03), tz = L.tz ?? (body ? zb + 0.115 : zb + 0.03), ly = L.y ?? (body ? topAt(body, zf + 0.25) - 0.15 : sill + 0.5);
  if (!spec.bike) for (const s of [-1, 1]) {
    parts.push(boxPart(THREE, [s * lx, ly, hz], [lw, 0.12, 0.06], HEADC, 'head', 'lamp'), boxPart(THREE, [s * lx, ly + 0.02, tz], [lw, 0.12, 0.06], TAILC, 'tail', 'lamp'), boxPart(THREE, [s * (lx - lw * 0.3), ly - 0.2, tz + 0.01], [lw * 0.5, 0.07, 0.05], REVC, 'rev', 'lamp'));
  } else {
    parts.push(boxPart(THREE, [0, ly, hz], [lw, 0.14, 0.06], HEADC, 'head', 'lamp'), boxPart(THREE, [0, ly, tz], [lw, 0.1, 0.06], TAILC, 'tail', 'lamp'), boxPart(THREE, [0, ly - 0.15, tz], [lw * 0.6, 0.06, 0.05], REVC, 'rev', 'lamp'));
  }

  separateCoplanar(parts);                                           // pas de faces confondues : plus de scintillement
  // maillage assez fin pour que la tôle puisse se froisser (les petits éléments ne sont pas touchés)
  const maxLen = spec.refine ?? (detailLen * (zb - zf > 6 ? 1.6 : 1) * (body ? 1 : 1.7));   // maquettes en boîtes : mailles plus grosses (rien à froisser finement)
  const layers = refineAssemble(THREE, parts, maxLen, BUDGET[detailLen] || 9500, !!spec.refine);

  // dimensions (pour les collisions et la caméra)
  const bb = { minY: 9, maxY: 0, maxX: 0 };
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) { bb.maxX = Math.max(bb.maxX, Math.abs(p.pos[i])); bb.maxY = Math.max(bb.maxY, p.pos[i + 1]); bb.minY = Math.min(bb.minY, p.pos[i + 1]); }
  const axles = spec.axles || [], wr = spec.wheelR ?? 0.34;
  // les roues doivent dépasser un peu de la carrosserie (camion, pompiers, camion à glaces : elles étaient cachées dans la caisse)
  let bodyX = 0;
  for (const p of parts) { if (p.layer === 'lamp' || (p.tag && p.tag.startsWith('mirror'))) continue; for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] > 0.3) bodyX = Math.max(bodyX, Math.abs(p.pos[i])); }
  const wideTrack = Math.max(spec.track ?? w / 2 - 0.1, bodyX - (spec.wheelW ?? (style === 'voxel' ? 0.34 : 0.3)) / 2 + 0.07);
  let wheels = [];
  if (spec.wheels) wheels = spec.wheels.slice();
  else for (const az of axles) { const tr = spec.bike ? 0 : wideTrack; if (spec.bike) wheels.push([0, az, az < 0, wr]); else for (const s of [-1, 1]) wheels.push([s * tr, az, az === axles[0], az === axles[axles.length - 1] && spec.rear ? spec.rear : wr]); }
  const dims = { length: zb - zf, width: bb.maxX * 2, height: bb.maxY, zFront: zf, zBack: zb, wheelBase: axles.length ? axles[axles.length - 1] - axles[0] : zb - zf, track: spec.bike ? spec.track ?? w / 2 : wideTrack };
  // vue intérieure : position des yeux du conducteur et repères du pare-brise
  const interior = { eye: spec.eye || null, hasCabin: !!(body && spec.cabin), cabW: spec.cabW || w * 0.85 };
  if (body && spec.cabin) {
    const zs = spec.cabin.map((p) => p[0]), z0 = Math.min(...zs), z1 = Math.max(...zs), top = Math.max(...spec.cabin.map((p) => p[1]));
    const roofZ = spec.cabin.filter((p) => p[1] > top - 0.06).map((p) => p[0]), belt = topAt(body, z0 + 0.15);
    Object.assign(interior, { zmin: z0, zmax: z1, top, belt, roofZ0: Math.min(...roofZ), roofZ1: Math.max(...roofZ) });
    if (!interior.eye) interior.eye = [-spec.cabW * 0.2, belt + 0.1 + 0.25, Math.min(Math.max(Math.min(...roofZ) + 0.35, z0 + 0.52 + 0.1 + 0.55), z1 - 0.45)];
  } else if (!interior.eye) interior.eye = [-w * 0.2, sill + (bb.maxY - sill) * 0.7, zf + (zb - zf) * 0.3];
  const hoodExtent = [Math.max(0.5, w - 0.4), S.hood ? Math.max(0.6, Math.min(1.4, (S.hood[2] - zf) * 1.1)) : 0.9];
  if (globalThis.RW_DEBUG_PARTS) globalThis.RW_DEBUG_PARTS[spec.id + '|' + style] = parts.map((p) => ({ tag: p.tag, layer: p.layer, pos: p.raw ? p.raw[0] : p.pos }));
  return { spec, style, layers, wheels, dims, interior, lamps: { lx: spec.bike ? 0 : lx, ly, hz, tz }, hoodExtent, hoodAnchor: S.hood || [0, sill + 0.6, zf + 0.9], triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0) };
}

/** Géométrie de roue partagée : pneu sombre + jante claire (couleurs de sommets). */
const wheelCache = new WeakMap();
export function wheelGeometry(THREE, r, width, style) {
  let m = wheelCache.get(THREE); if (!m) wheelCache.set(THREE, (m = new Map()));
  const key = r.toFixed(2) + '|' + width.toFixed(2) + '|' + style; let g = m.get(key); if (g) return g;
  const parts = [];
  if (style === 'voxel') {                                           // pneu à 8 pans (plus de dalles noires), jante à 6 pans, moyeu : lisible et chunky
    parts.push(cylPart(THREE, [0, 0, 0], r, width, 8, 0x131416), cylPart(THREE, [0, 0, 0], r * 0.58, width + 0.05, 6, 0x9aa5a0), cylPart(THREE, [0, 0, 0], r * 0.2, width + 0.09, 6, 0xd5d9de));
  } else {
    const tire = new THREE.CylinderGeometry(r, r, width, 14); tire.rotateZ(Math.PI / 2);
    const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, width + 0.02, 10); rim.rotateZ(Math.PI / 2);
    for (const [geo, hex] of [[tire, 0x0d0d0f], [rim, 0x9aa1a8]]) { const gg = geo.toNonIndexed(); parts.push({ pos: Float32Array.from(gg.attributes.position.array), nor: Float32Array.from(gg.attributes.normal.array), hex, tag: '', layer: 'fixed' }); }
    for (let i = 0; i < 3; i++) { const q = boxPart(THREE, [0, 0, 0], [width + 0.04, r * 1.3, 0.07], 0xc4c9cf, '', 'fixed', [i * Math.PI / 3, 0, 0]); parts.push(q); }
  }
  const a = assemble(parts, THREE);
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
  g.computeBoundingSphere(); g.userData.shared = true; m.set(key, g); return g;
}

/** Boîtes d'une pièce mobile (rotor, tourelle…) → géométrie à couleurs de sommets, centrée sur son pivot. */
export function pieceGeometry(THREE, piece) {
  const parts = [], add = (x, y, z, w, h, d, hex) => parts.push(boxPart(THREE, [x, y, z], [w, h, d], hex, '', 'fixed'));
  piece.parts(add);
  const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
  g.computeBoundingSphere(); return g;
}
