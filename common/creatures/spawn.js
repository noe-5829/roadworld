// Apparition des créatures. Le JEU fournit le contexte (heure, vitesse, recherche, argent, difficulté…), le module
// décide ce qui apparaît et où. Trois niveaux :
//   monsterChance / spiderChance(biome, context)  → { chance, base, factors }       calcul pur, sans THREE
//   planSpawn(biome, context)                    → plan (données : types, positions)  sans THREE
//   spawnForBiome(biome, context)                → plan + vraies créatures (createCreature)
//   createBiomeTracker()                         → détecte l'entrée dans un biome et tire UNE fois par traversée
import { BIOMES, TUNING, resolveBiome } from './biomes.js';
import { META } from './registry.js';
import { createCreature } from './creature.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

/** Petit générateur pseudo-aléatoire reproductible (mulberry32) : createRng(seed) → () => [0,1). */
export function createRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Part de nuit (0 plein jour … 1 pleine nuit) à partir de `hour` (0–24) ou de `daylight` (0–1, ciel de Road World). */
function nightness(c) {
  if (typeof c.daylight === 'number') return clamp(1 - c.daylight, 0, 1);
  const h = num(c.hour, 12);
  return 0.5 + 0.5 * Math.cos((h / 24) * TAU);                  // minuit = 1, midi = 0
}

/**
 * Les facteurs de la chance, tous neutres (=1) quand le jeu ne fournit pas l'information.
 * context : { hour | daylight, speed (m/s), research (0–6), money, difficulty (0…1+), tuning }
 */
function factorsOf(timeBias, c) {
  const T = Object.assign({}, TUNING, c.tuning);
  const time = 1 + T.timeStrength * timeBias * (2 * nightness(c) - 1);
  const speed = 1 + T.speedGain * clamp(Math.abs(num(c.speed, 0)) / T.speedRef, 0, 1.5);
  const research = 1 + T.researchGain * clamp(num(c.research, 0), 0, 6);
  const difficulty = 1 + T.difficultyGain * Math.max(0, num(c.difficulty, 0));
  const money = 1 + T.moneyGain * clamp(Math.log10(1 + Math.max(0, num(c.money, 0))) / Math.log10(1 + T.moneyRef), 0, 1);
  return { factors: { time, speed, research, difficulty, money }, max: T.maxChance };
}
function chanceOf(base, timeBias, c) {
  const { factors, max } = factorsOf(timeBias, c);
  const raw = base * factors.time * factors.speed * factors.research * factors.difficulty * factors.money;
  return { chance: clamp(raw, 0, max), base, factors };
}

/** Chance (0–1) que le monstre du biome apparaisse pendant une traversée. { chance, base, factors, monster, biome } */
export function monsterChance(biome, context) {
  const id = resolveBiome(biome), B = id && BIOMES[id];
  if (!B) return { biome: null, monster: null, chance: 0, base: 0, factors: null };
  return Object.assign({ biome: id, monster: B.monster }, chanceOf(B.base, B.timeBias, context || {}));
}
/** Chance (0–1) que l'araignée géante apparaisse (indépendante du monstre ; préfère la nuit). */
export function spiderChance(biome, context) {
  const id = resolveBiome(biome), B = id && BIOMES[id];
  if (!B) return { biome: null, monster: 'spider', chance: 0, base: 0, factors: null };
  return Object.assign({ biome: id, monster: 'spider' }, chanceOf(B.spiderBase, 0.6, context || {}));
}

/**
 * La règle d'apparition d'un monstre, en une phrase lisible (journal, interface de debug). Elle est toujours la même :
 * UN tirage par traversée de biome, réussi si tirage < chance ; chance = base du biome × heure × vitesse × recherche × difficulté × argent.
 */
export function explainChance(biome, context) {
  const m = monsterChance(biome, context), s = spiderChance(biome, context);
  if (!m.biome) return 'Pas de monstre : biome « ' + biome + ' » non géré.';
  const f = m.factors, pc = (v) => Math.round(v * 100) + ' %';
  return BIOMES[m.biome].label + ' : ' + META[m.monster].name + ' ' + pc(m.chance) + ' = base ' + pc(m.base) + ' × heure ' + f.time.toFixed(2) + ' × vitesse ' + f.speed.toFixed(2) +
    ' × recherche ' + f.research.toFixed(2) + ' × difficulté ' + f.difficulty.toFixed(2) + ' × argent ' + f.money.toFixed(2) + ' (plafond ' + pc(Object.assign({}, TUNING, (context || {}).tuning).maxChance) +
    '). Sinon araignée géante ' + pc(s.chance) + '. Un tirage par traversée du biome.';
}

function weightedPick(list, rng) {
  let sum = 0; for (const e of list) sum += e[1];
  let r = rng() * sum;
  for (const e of list) { r -= e[1]; if (r <= 0) return e; }
  return list[list.length - 1];
}

/**
 * Décide ce qui apparaît (sans rien construire). context :
 *   anchor {x,z} (le joueur) · heading (yaw du joueur, comme group.rotation.y) ou forward {x,z} · rng · groundAt(x,z) · accept(x,z)
 *   hour|daylight · speed · research · money · difficulty (facteurs de la chance) · tuning
 *   density 0–1 (nombre d'animaux ; défaut 0,5) · maxAnimals · animals:false · threat:'auto'|'none'|'monster'|'spider'
 *   maxThreats (défaut 1) : nombre maximal de menaces simultanées ; avec difficulty, 1 + ⌊difficulty × TUNING.extraThreats⌋ sans dépasser maxThreats (plan.threats ; plan.threat = la première)
 *   spiders:false (Goofy : l'araignée ne sort jamais du tirage au sort, seulement du joueur) · monsters:false (Libre : jamais de menace) · dinos:true (Goofy : le monstre du biome est un dinosaure, BIOMES[x].dino ; même règle de tirage) · force:true (debug : impose threat:'monster'|'spider', marqué « forcé »)
 *   animalRange [45,110] · threatRange [70,120] : distances d'apparition autour du joueur (m)
 * @returns {{ biome, label, entries, animals, threat, chances }}
 */
export function planSpawn(biome, context) {
  const c = context || {}, id = resolveBiome(biome), B = id && BIOMES[id];
  const plan = { biome: id, label: B ? B.label : null, entries: [], animals: [], threat: null, threats: [], chances: { monster: null, spider: null } };
  if (!B) return plan;
  const rng = c.rng || Math.random, ax = c.anchor ? c.anchor.x : 0, az = c.anchor ? c.anchor.z : 0;
  let fwd = null;                                                   // angle « devant le joueur » (repère mathématique x,z)
  if (typeof c.heading === 'number') fwd = Math.atan2(-Math.cos(c.heading), -Math.sin(c.heading));
  else if (c.forward) fwd = Math.atan2(c.forward.z, c.forward.x);
  const ground = (x, z) => (c.groundAt ? c.groundAt(x, z) : 0);
  const place = (dmin, dmax, cone) => {
    for (let i = 0; i < 12; i++) {
      const a = fwd === null ? rng() * TAU : fwd + (rng() - 0.5) * cone, d = lerp(dmin, dmax, rng());
      const x = ax + Math.cos(a) * d, z = az + Math.sin(a) * d;
      if (!c.accept || c.accept(x, z)) return { x, z };
    }
    return null;
  };
  const ar = c.animalRange || [45, 110], tr = c.threatRange || [70, 120];   // distances (m) au joueur
  const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);                // l'avant du modèle est −Z

  // faune : des groupes (troupeau, meute, volée) devant le joueur
  if (c.animals !== false) {
    const max = c.maxAnimals !== undefined ? c.maxAnimals : Math.round(2 + 8 * clamp(num(c.density, 0.5), 0, 1));
    let count = 0, guard = 0, hid = 0;
    while (count < max && guard++ < 12) {
      const sp = weightedPick(B.animals, rng), type = sp[0], size = Math.min(max - count, sp[2][0] + Math.floor(rng() * (sp[2][1] - sp[2][0] + 1)));
      const at = place(ar[0], ar[1], 2.2); if (!at) break;
      const yaw = rng() * TAU, base = Math.floor(rng() * META[type].variants);
      for (let k = 0; k < size; k++) {
        const x = at.x + (rng() - 0.5) * 5, z = at.z + (rng() - 0.5) * 5;
        plan.animals.push({ role: 'animal', herd: hid, type, variant: rng() < 0.7 ? base : Math.floor(rng() * META[type].variants), x, y: ground(x, z), z, yaw: yaw + (rng() - 0.5) * 0.6, anim: rng() < 0.6 ? 'walk' : 'idle' });
        count++;
      }
      hid++;
    }
  }

  // menace : le monstre du biome, sinon l'araignée géante (jamais les deux)
  // RÈGLE : une menace n'apparaît que par un tirage réussi (tirage < chance). Forcer exige `force: true` (outil de debug, marqué « forcé »)
  // ou la décision déjà prise par le tracker. `monsters: false` (Libre) coupe toute menace.
  let mode = c.monsters === false ? 'none' : (c.threat || 'auto');
  if ((mode === 'monster' || mode === 'spider') && !c.force && !c.decided) mode = 'auto';
  if (mode !== 'none') {
    const m = monsterChance(id, c), s = spiderChance(id, c);
    plan.chances.monster = m; plan.chances.spider = s;
    let kind = null, roll = rng();
    if (mode === 'monster' || mode === 'spider') kind = mode;
    else if (roll < m.chance) kind = 'monster';
    else if (c.spiders !== false && rng() < s.chance) kind = 'spider';           // spiders:false : l'araignée ne vient que du joueur (boss)
    if (kind) {                                                   // plusieurs menaces si le jeu l'autorise (maxThreats) et selon la difficulté
      const extra = Object.assign({}, TUNING, c.tuning).extraThreats;
      const n = Math.max(1, Math.min(num(c.maxThreats, 1), 1 + Math.floor(Math.max(0, num(c.difficulty, 0)) * extra)));
      for (let k = 0; k < n; k++) {
        const at = place(tr[0], tr[1], 1.4); if (!at) break;
        const type = kind === 'monster' ? (c.dinos && B.dino ? B.dino : B.monster) : 'spider';   // dinos:true : le monstre du biome est un dinosaure de la bibliothèque (le jeu doit avoir fait loadLibrary(THREE, [type]) avant de construire)
        const t = { role: kind, type, variant: Math.floor(rng() * META[type].variants), x: at.x, y: ground(at.x, at.z), z: at.z, yaw: faceYaw(ax - at.x, az - at.z), anim: 'walk', chance: kind === 'monster' ? m.chance : s.chance, roll, reason: c.force ? 'forcé' : c.decided ? 'tracker' : 'tirage', rule: explainChance(id, c) };
        if (kind === 'monster') t.rare = c.rare === true || (c.rare !== false && rng() < TUNING.rareChance);   // alpha (c.rare force ou interdit)
        plan.threats.push(t); if (!plan.threat) plan.threat = t;
      }
    }
  }
  plan.entries = plan.animals.concat(plan.threats);
  return plan;
}

/**
 * planSpawn + construction des créatures. Chaque entrée reçoit `.creature` ; `plan.creatures` liste tout.
 * Options en plus : style ('lowpoly'|'voxel') · THREE (ou ctx.THREE) · parent (Object3D où ajouter les groupes) · scale · shadows ·
 * crowds (createCrowdSet : les animaux deviennent des instances, quelques appels de rendu pour tous ; le jeu appelle crowds.update).
 */
export function spawnForBiome(biome, context) {
  const c = context || {}, plan = planSpawn(biome, c);
  plan.creatures = [];
  if (!plan.entries.length) return plan;
  const THREE = c.THREE || (c.ctx && c.ctx.THREE);
  for (const e of plan.entries) {
    // animaux : en foule instanciée si le jeu fournit `crowds` (createCrowdSet), sinon créatures individuelles ; menaces : toujours individuelles
    let cr = e.role === 'animal' && c.crowds ? c.crowds.acquire(e.type, e.variant) : null;
    if (!cr) {
      if (e.role === 'animal' && c.crowds) continue;                 // foule pleine : on n'en rajoute pas
      cr = createCreature(e.type, { THREE, style: c.style, variant: e.variant, scale: c.scale, shadows: c.shadows });
      if (c.parent) c.parent.add(cr.group);
    }
    cr.group.position.set(e.x, e.y, e.z); cr.group.rotation.y = e.yaw;
    cr.play(e.anim);
    e.creature = cr; plan.creatures.push(cr);
  }
  return plan;
}

/**
 * Suit les traversées de biomes. À chaque pas : tracker.update(dt, { biome, hour, speed, research, … }) → événements
 *   { type: 'enter', biome }                          le joueur vient d'entrer dans un biome géré
 *   { type: 'threat', biome, kind, plan }             c'est le moment : plan.threat dit quoi faire apparaître
 * Un tirage par traversée (avec un délai aléatoire avant l'apparition), un temps de repos entre deux menaces.
 * Options : cooldown (s, défaut 90) · delay [min, max] (s, défaut [4, 14]) · rng.
 */
export function createBiomeTracker(options) {
  const o = Object.assign({ cooldown: 90, delay: [4, 14] }, options);
  let current = null, pending = null, since = Infinity;
  return {
    get biome() { return current; },
    update(dt, context) {
      const c = context || {}, id = resolveBiome(c.biome), events = [], rng = c.rng || o.rng || Math.random;
      since += dt;
      if (id !== current) {
        current = id; pending = null;
        if (id) {
          events.push({ type: 'enter', biome: id });
          if (since >= o.cooldown) {
            const due = lerp(o.delay[0], o.delay[1], rng());
            if (rng() < monsterChance(id, c).chance) pending = { kind: 'monster', due };
            else if (c.spiders !== false && rng() < spiderChance(id, c).chance) pending = { kind: 'spider', due };
          }
        }
      }
      if (pending) {
        pending.due -= dt;
        if (pending.due <= 0) {
          events.push({ type: 'threat', biome: id, kind: pending.kind, plan: planSpawn(id, Object.assign({}, c, { animals: false, threat: pending.kind, decided: true })) });
          since = 0; pending = null;
        }
      }
      return events;
    },
    reset() { current = null; pending = null; since = Infinity; },
  };
}
