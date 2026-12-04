// Tenues : civils (12 variantes), policier, GIGN/SWAT, joueur. Couleurs d'écran (hex).
import { lighten } from './geo.js';
const SHIRT = [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x8e44ad, 0xe67e22, 0x16a085, 0x34495e, 0xe26858, 0x61b15b, 0x57b8f5];
const PANTS = [0x1f2a44, 0x3b3b3b, 0x5b4a3a, 0x2c3e50, 0x6b6f76, 0x7a6a52];
const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xd9a574];
const HAIR = [0x2b1d0e, 0x6b4423, 0xd4a64a, 0x111111, 0xb8472a, 0x8a8a8a];
const STYLE = ['short', 'long', 'short', 'bald', 'short', 'long', 'short', 'short', 'long', 'short', 'bald', 'short'];
export const CIVIL_VARIANTS = 12;

export function civilLook(v) {
  v = ((v | 0) % CIVIL_VARIANTS + CIVIL_VARIANTS) % CIVIL_VARIANTS;
  const o = { skin: SKIN[(v * 5 + 1) % 6], hair: HAIR[(v * 7 + 2) % 6], hairStyle: STYLE[v], top: SHIRT[v], sleeves: v % 3 === 0 ? 'long' : 'short', pants: PANTS[(v * 5) % 6], shoes: v % 2 ? 0xf0f0f0 : 0x2b2b2b };
  if (v % 4 === 1) { o.hat = 'cap'; o.hatColor = SHIRT[(v + 5) % 12]; }
  if (v % 5 === 2) o.bag = [0x333a44, 0x6b3b2a, 0x2c5d4a][v % 3];
  return o;
}
export const LOOKS = {
  player: { skin: 0xe0ac69, hair: 0x2b1d0e, hairStyle: 'short', top: 0xb91c1c, sleeves: 'long', pants: 0x2b3a55, shoes: 0xf0f0f0, hat: 'cap', hatColor: 0x16181b, collar: 0x16181b },
  cop: { skin: 0xe8b88a, hair: 0x2b1d0e, hairStyle: 'short', top: 0x1d2b4a, sleeves: 'long', pants: 0x152033, shoes: 0x0e0f12, hat: 'kepi', hatColor: 0x16213a, vest: 0x0f1218, patch: 0xdfe3e8, belt: 0x0d0d0d, collar: 0x16213a, weapon: 'pistol' },
  swat: { skin: 0xd9a574, hair: 0x2b1d0e, hairStyle: 'none', top: 0x15171a, sleeves: 'long', pants: 0x15171a, shoes: 0x0a0a0b, hat: 'helmet', hatColor: 0x23262b, vest: 0x2a2d33, patch: 0xdfe3e8, belt: 0x0d0d0d, weapon: 'rifle' },
};
/** Résout { look, variant, color } en tenue. `color` remplace le haut. */
export function resolveLook(spec) {
  const name = spec.look || 'civil';
  let o;
  if (LOOKS[name]) o = { ...LOOKS[name] };
  else o = civilLook(spec.variant !== undefined ? spec.variant : (Math.random() * CIVIL_VARIANTS) | 0);
  if (spec.color !== undefined) { o.top = spec.color; if (o.collar) o.collar = lighten(spec.color, 0.7); }
  return o;
}
