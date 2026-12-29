// Validation et migration de la sauvegarde de progression de Chaos Road (clé « progress » de ctx.save).
// Pur JavaScript, sans DOM ni import du jeu : on peut le tester avec `node games/goofy/tools/test-save.mjs`.
//   migrateProgress(brut, défauts) → objet propre, toujours utilisable, avec save.v = SAVE_VERSION
// Règle : une valeur invalide (mauvais type, NaN, hors limites) revient à sa valeur par défaut au lieu de planter le jeu ;
//         une clé inconnue est gardée telle quelle (un autre module ou une version future peut l'utiliser).
// Pour ajouter une migration : incrémente SAVE_VERSION et ajoute un `if (v < N) { ... }` dans MIGRATIONS ci-dessous.
export const SAVE_VERSION = 2;

const num = (x, d, lo, hi) => { const n = typeof x === 'number' ? x : (typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const int = (x, d, lo, hi) => Math.round(num(x, d, lo, hi));
const bool = (x, d) => typeof x === 'boolean' ? x : (x === 1 || x === 0 ? !!x : d);
const strs = x => Array.isArray(x) ? [...new Set(x.filter(s => typeof s === 'string' && s.length > 0 && s.length < 60))] : [];

const STEP_MAX = 8;                                        // = STEP_MAX d'economy-3.js
const MAX_MONEY = 1e12;

const MIGRATIONS = [
  // v0 → v1 : l'échelle d'amélioration était unique (save.step) ; elle est maintenant par voiture (save.carLv)
  (s) => { if (s.step) { if (!s.carLv || typeof s.carLv !== 'object' || Array.isArray(s.carLv)) s.carLv = {}; if (!(Number(s.carLv.evo) > 0)) s.carLv.evo = s.step; } delete s.step; },
  // v1 → v2 : save.stunts (records de figures et série) apparaît ; rien à convertir, il est créé vide
  (s) => { if (!s.stunts || typeof s.stunts !== 'object') s.stunts = {}; },
];

export function migrateProgress(raw, defaults = {}) {
  const s = { ...defaults };
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  Object.assign(s, src);
  const v = int(src.v, 0, 0, 1e6);
  for (let i = Math.min(v, SAVE_VERSION); i < SAVE_VERSION; i++) MIGRATIONS[i](s);
  // ---- validation champ par champ ----
  s.money = num(s.money, defaults.money ?? 100, 0, MAX_MONEY);
  s.points = num(s.points, 0, 0, MAX_MONEY);
  s.playT = num(s.playT, 0, 0, 1e9);
  for (const k of ['armor', 'engine', 'cannon', 'lev']) s[k] = bool(s[k], false);
  for (const k of ['a', 'c', 'p', 'o', 'mk']) if (k in s || k in defaults) s[k] = int(s[k], 0, 0, 1e9);
  s.evo = int(s.evo, 0, 0, 2);
  s.bestJump = int(s.bestJump, 0, 0, 1e6);
  s.cars = strs(s.cars);
  s.car = typeof s.car === 'string' && s.car.length < 60 ? s.car : 'evo';
  const lv = {}; if (s.carLv && typeof s.carLv === 'object' && !Array.isArray(s.carLv)) for (const id of Object.keys(s.carLv)) lv[id] = int(s.carLv[id], 0, 0, STEP_MAX);
  s.carLv = lv;
  s.biomes = Array.isArray(s.biomes) ? [...new Set(s.biomes.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < 10))] : [];
  s.eggs = Array.isArray(s.eggs) ? [...new Set(s.eggs.filter(e => typeof e === 'string' || Number.isFinite(e)))].slice(0, 500) : [];
  const st = s.stunts && typeof s.stunts === 'object' && !Array.isArray(s.stunts) ? s.stunts : {};
  s.stunts = { jumps: int(st.jumps, 0, 0, 1e9), bails: int(st.bails, 0, 0, 1e9), bestTrick: int(st.bestTrick, 0, 0, 1e9), bestAir: num(st.bestAir, 0, 0, 1e4), bestHeight: int(st.bestHeight, 0, 0, 1e5), bestStreak: int(st.bestStreak, 0, 0, 1000) };
  const wp = s.weapons && typeof s.weapons === 'object' && !Array.isArray(s.weapons) ? s.weapons : {}, owned = strs(wp.owned);
  s.weapons = { owned, cur: owned.includes(wp.cur) ? wp.cur : (wp.cur === '' ? '' : owned[0] || '') };     // '' = arme rangée
  // mesure des gains (economy/gains.js) : nombres positifs seulement
  const gn = s.gains && typeof s.gains === 'object' ? s.gains : {}, pos = x => num(x, 0, 0, MAX_MONEY);
  s.gains = { sec: pos(gn.sec), total: pos(gn.total), lv: {}, src: {} };
  if (gn.lv && typeof gn.lv === 'object') for (const k of Object.keys(gn.lv).slice(0, 20)) if (Array.isArray(gn.lv[k])) s.gains.lv[k] = [pos(gn.lv[k][0]), pos(gn.lv[k][1])];
  if (gn.src && typeof gn.src === 'object') for (const k of Object.keys(gn.src).slice(0, 31)) s.gains.src[k] = pos(gn.src[k]);
  s.cheated = bool(s.cheated, false);
  // conseils déjà vus (economy/tips.js)
  const seen = {}; if (s.tips && typeof s.tips === 'object') for (const k of Object.keys(s.tips).slice(0, 40)) if (s.tips[k] === true) seen[k] = true;
  s.tips = seen;
  s.missions = { done: int(s.missions && s.missions.done, 0, 0, 1e9) };      // missions réussies
  s.jailDue = int(s.jailDue, 0, 0, 1e9);                       // caution due (page rechargée en cellule)
  s.v = SAVE_VERSION;
  return s;
}
