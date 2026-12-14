// Remplace les arbres, buissons, rochers et cactus construits en code par les modèles GLB « nature » (quand ils sont chargés).
// Même forme que vegetation/templates.js : T[espèce] = [3 variantes] avec r (rayon de collision) et h (hauteur).
const MAP = {
  oak: ['oak', 'oakDark', 'tree'], birch: ['treeTall', 'treeThin', 'simple'], pine: ['pineA', 'pineB', 'pineC'],
  snowpine: ['pineRound', 'pineRoundB', 'pineSmall'], acacia: ['plateau', 'treeFat', 'tree'], jungle: ['treeDark', 'oakDark', 'treeFat'],
  palm: ['palm', 'palmTall', 'palm'], cactus: ['cactus', 'cactusShort', 'cactus'], bush: ['bush', 'bushLarge', 'bushDetailed'],
  drybush: ['grass', 'bushSmall', 'grass'], rock: ['rockL_a', 'rockL_b', 'rockT_a'],
};
const TRUNK = { oak: 0.5, birch: 0.4, pine: 0.4, snowpine: 0.4, acacia: 0.5, jungle: 0.5, palm: 0.35, cactus: 0.5, bush: 0, drybush: 0, rock: 1 };

/** Modifie T en place ; une espèce dont les modèles manquent garde sa version en code. */
export function applyNature(T, models) {
  for (const [sp, names] of Object.entries(MAP)) {
    const list = names.map((n) => models.get(n));
    if (list.some((t) => !t)) continue;
    T[sp] = list.map((t) => ({ ...t, r: sp === 'rock' ? Math.min(t.w, t.d) * 0.35 : TRUNK[sp], h: t.h }));
  }
}

// ----- végétation de Goofy (vegetation/goofy.js) : remplacée par les modèles de la bibliothèque de Noé (lib_<espèce>_<n>) -----
const LIB_KINDS = ['oak', 'birch', 'pine', 'jungle', 'acacia', 'palm', 'cactus', 'willow', 'bush', 'rock'];
const VILLAGE = ['house1', 'house2', 'house3', 'house4', 'inn', 'smith', 'mill', 'well', 'stand', 'hay', 'barrel', 'crate', 'cart'].map((n) => 'lib_v_' + n);
const SNOW = [0.82, 0.9, 0.92];
/** Pin enneigé = le pin de la bibliothèque dont le haut est blanchi (pas de modèle enneigé aussi léger dans les packs). */
function snowy(t) {
  const col = new Float32Array(t.col.length);
  for (let i = 0; i < t.n; i++) {
    const f = Math.min(1, Math.max(0, t.pos[i * 3 + 1] / Math.max(0.01, t.h) * 1.5 - 0.35)), k = 0.2 + 0.5 * f;     // 0,2 en bas → 0,7 en haut
    for (let c = 0; c < 3; c++) col[i * 3 + c] = t.col[i * 3 + c] * (1 - k) + SNOW[c] * k;
  }
  return { ...t, col };
}
/** Feuillage des arbres stylisés : couleurs pâles (moyenne de textures) → verts plus saturés et plus profonds, comme le reste du monde. Troncs et roches intacts. */
function grade(t) {
  const col = new Float32Array(t.col);
  for (let i = 0; i < t.n; i++) {
    const r = col[i * 3], g = col[i * 3 + 1], b = col[i * 3 + 2];
    if (!(g > r * 1.05 && g >= b * 1.1)) continue;
    const l = 0.3 * r + 0.55 * g + 0.15 * b;
    col[i * 3] = Math.max(0, l + (r - l) * 1.7) * 0.62; col[i * 3 + 1] = Math.max(0, l + (g - l) * 1.7) * 0.66; col[i * 3 + 2] = Math.max(0, l + (b - l) * 1.7) * 0.6;
  }
  return { ...t, col };
}
/** Remplace en place G[espèce] par les modèles de la bibliothèque (G[espèce].alt = les 3 variantes, choisies par position dans goofy.js). Une espèce incomplète garde sa version en code. */
export function applyLibrary(G, models) {
  const out = [];
  for (const n of VILLAGE) {                                                                // village médiéval : couleurs sombres → éclaircies une seule fois (gamma), pour rester lisibles de loin
    const t = models.has(n) ? models.get(n) : null;
    if (!t || t.lifted) continue;
    const col = new Float32Array(t.col.length);
    for (let i = 0; i < col.length; i++) col[i] = Math.min(1, 1.5 * Math.pow(t.col[i], 0.6));
    t.col = col; t.lifted = true;
  }
  for (const sp of LIB_KINDS) {
    const list = []; for (let i = 0; models.has('lib_' + sp + '_' + i); i++) list.push(models.get('lib_' + sp + '_' + i));
    if (!list.length || !G[sp]) continue;
    const base = G[sp].orig || G[sp];
    const alt = list.map((t) => ({ ...(sp === 'rock' || sp === 'cactus' || sp === 'palm' ? t : grade(t)), r: base.r, h: t.h, lib: true }));
    G[sp] = { ...alt[0], alt, orig: base };
    if (sp === 'pine') {
      const sa = alt.map((t) => ({ ...snowy(t), lib: true }));
      G.snowpine = { ...sa[0], alt: sa, orig: G.snowpine.orig || G.snowpine };
    }
    out.push(sp);
  }
  return out;
}
