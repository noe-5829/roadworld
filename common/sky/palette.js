// Palettes du ciel selon la hauteur du soleil s = sin(angle) (−1 nadir … +1 zénith).
// Couleurs écrites en « sRGB d'écran » (ce qu'on voit). Voir createPalette pour la conversion vers l'espace de travail.
// Jamais de violet : les roses restent poudrés, l'orangé domine à l'horizon.

/** Vrai si le rendu encode en sRGB à la sortie (Three r128 traite les hex bruts comme linéaires : on convertit alors nous-mêmes). */
export function isSrgbOut(ctx) {
  return !!(ctx.renderer && ctx.THREE && ctx.renderer.outputEncoding === ctx.THREE.sRGBEncoding);
}

// [s, zénith, horizon, soleil, nuage éclairé, nuage ombré]
const KEYS_HEX = [
  [-0.32, 0x03060f, 0x0b1528, 0xff7a3a, 0x1a2238, 0x0d1220],   // nuit
  [-0.12, 0x12254a, 0x7a4f44, 0xff7a3a, 0x8a6a60, 0x3a4660],   // crépuscule avancé
  [ 0.00, 0x2a558f, 0xf0975a, 0xff8a45, 0xffb98c, 0x7d8aa8],   // soleil à l'horizon
  [ 0.12, 0x3a72bd, 0xf5c68f, 0xffb36b, 0xffe2c4, 0x8798b8],   // heure dorée
  [ 0.35, 0x2f6ed0, 0xaed3f2, 0xffe6c0, 0xffffff, 0x8fa6c8],   // matin / après-midi
  [ 0.70, 0x2766cf, 0xa8d2f5, 0xfff4dc, 0xffffff, 0x91a8cc],   // plein jour
];

/** Version « aplats » (Arcade) : couleurs plus franches, moins de dégradé. */
const KEYS_FLAT_HEX = [
  [-0.32, 0x0a1230, 0x16254f, 0xffd36b, 0x2a3a66, 0x182548],
  [-0.12, 0x1b3566, 0xc66a4a, 0xff9a3c, 0xc98a6c, 0x4a5a86],
  [ 0.00, 0x3f78c8, 0xf6a05a, 0xff9a3c, 0xffc79a, 0x8aa2d0],
  [ 0.12, 0x47a3f0, 0xfbd08e, 0xffc24a, 0xfff0d6, 0xa6c0e6],
  [ 0.35, 0x47c3fd, 0xbfeafe, 0xffe27a, 0xffffff, 0xb4d6f2],
  [ 0.70, 0x3fbcf8, 0xbfeafe, 0xffe27a, 0xffffff, 0xb4d6f2],
];

export const GLOW_HEX = 0xff9650;   // halo d'horizon au coucher / lever
export const BELT_HEX = 0xdc9a94;   // bande rose poudré du côté opposé au soleil
export const MOON_HEX = 0xe9eefb;
export const MOONLIGHT_HEX = 0x8fa8e0;

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Échantillonneur sans allocation à l'usage. Toutes les couleurs de `out`, glow, belt, moon… sont en espace d'AFFICHAGE (tel qu'on les voit) :
 * le shader du ciel compose dans cet espace (les halos s'additionnent comme à l'œil) puis décode si le rendu encode en sRGB.
 * `work(couleur, cible)` convertit vers l'espace de travail de Three pour tout le reste (fond, brouillard, lumières, matériaux).
 */
export function createPalette(ctx, flat) {
  const THREE = ctx.THREE;
  const keys = (flat ? KEYS_FLAT_HEX : KEYS_HEX).map((k) => ({ s: k[0], c: k.slice(1).map((h) => new THREE.Color(h)) }));
  const out = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), cloudLit: new THREE.Color(), cloudShade: new THREE.Color() };
  const names = ['top', 'hor', 'sun', 'cloudLit', 'cloudShade'];
  const api = {
    out,
    srgb: isSrgbOut(ctx),
    glow: new THREE.Color(GLOW_HEX), belt: new THREE.Color(BELT_HEX), moon: new THREE.Color(MOON_HEX), moonLight: new THREE.Color(MOONLIGHT_HEX),
    /** Couleur d'affichage → espace de travail (copie dans `target`, qui est renvoyée). */
    work(c, target) { target.copy(c); if (api.srgb) target.convertSRGBToLinear(); return target; },
    /** Remplit `out` pour la hauteur de soleil s. */
    sample(s) {
      let i = 0;
      while (i < keys.length - 2 && s >= keys[i + 1].s) i++;
      const a = keys[i], b = keys[i + 1];
      const t = smooth(Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))));
      for (let k = 0; k < names.length; k++) out[names[k]].copy(a.c[k]).lerp(b.c[k], t);
      return out;
    },
  };
  return api;
}
