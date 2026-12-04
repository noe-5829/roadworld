// Personnages en blocs : torse + tête + chapeau fusionnés ; deux jambes à part (pour marcher).
import { VB } from './voxel.js';

const cache = new Map();
/** { body, leg } géométries pour un « look » (voir data/characters.js). Hauteur totale ≈ 1,75 m. */
export function personGeo(look) {
  const k = JSON.stringify(look);
  let g = cache.get(k);
  if (g) return g;
  const b = new VB(), sk = look.skin, top = look.top, hc = look.hatColor;
  b.box(0, 0.78, 0, 0.62, 0.62, 0.34, top);                         // torse
  b.box(-0.4, 0.82, 0, 0.17, 0.56, 0.2, top); b.box(0.4, 0.82, 0, 0.17, 0.56, 0.2, top);
  b.box(-0.4, 0.74, 0, 0.17, 0.12, 0.2, sk); b.box(0.4, 0.74, 0, 0.17, 0.12, 0.2, sk);
  b.box(0, 1.4, 0, 0.44, 0.44, 0.44, sk);                           // tête
  b.box(-0.1, 1.54, -0.225, 0.07, 0.07, 0.03, 0x12120e); b.box(0.1, 1.54, -0.225, 0.07, 0.07, 0.03, 0x12120e);
  switch (look.hat) {
    case 'casquette': b.box(0, 1.78, 0, 0.5, 0.12, 0.5, hc); b.box(0, 1.76, -0.34, 0.5, 0.05, 0.3, hc); break;
    case 'toque': b.box(0, 1.8, 0, 0.5, 0.4, 0.5, hc); break;
    case 'cowboy': b.box(0, 1.78, 0, 0.84, 0.05, 0.84, hc); b.box(0, 1.82, 0, 0.46, 0.26, 0.46, hc); break;
    case 'casque': b.box(0, 1.34, 0, 0.62, 0.62, 0.62, hc, { }); b.box(0, 1.3, 0, 0.5, 0.5, 0.5, sk); break;
    case 'couronne': b.box(0, 1.8, 0, 0.5, 0.12, 0.5, hc); for (const x of [-0.18, 0, 0.18]) b.box(x, 1.92, 0, 0.1, 0.14, 0.1, hc); break;
    case 'bonnet': b.box(0, 1.8, 0, 0.48, 0.18, 0.48, hc); break;
    case 'cagoule': b.box(0, 1.4, 0, 0.47, 0.47, 0.47, hc); b.box(0, 1.5, -0.24, 0.4, 0.1, 0.02, sk); break;
    case 'bicorne': b.box(0, 1.8, 0, 0.8, 0.2, 0.4, hc); break;
    case 'antenne': b.box(0, 1.84, 0, 0.06, 0.3, 0.06, hc); b.box(0, 2.12, 0, 0.16, 0.16, 0.16, hc); break;
    case 'drap': b.box(0, 0.1, 0, 0.74, 1.6, 0.5, hc); break;
    case 'poule': b.box(0, 1.84, 0, 0.14, 0.2, 0.3, hc); b.box(0, 1.35, -0.3, 0.16, 0.12, 0.14, 0xf08a2b); break;
    default: break;
  }
  const l = new VB();
  l.box(0, 0, 0, 0.26, 0.62, 0.3, look.bottom);                       // jambe : origine = hanche (haut), pivot réglé par le mesh
  l.box(0, 0, -0.02, 0.28, 0.1, 0.38, 0x23242a);
  g = { body: b.geometry(), leg: l.geometry() };
  g.body.userData.shared = g.leg.userData.shared = true;
  cache.set(k, g);
  return g;
}
