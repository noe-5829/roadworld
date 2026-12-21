// Faune et monstres de biome (module common/creatures) : des animaux apparaissent en entrant dans un biome, et — avec une chance qui dépend du biome,
// de l'heure, de la vitesse, de l'argent et du niveau — un monstre du biome vient vers toi. Plus la difficulté monte, plus il y a de monstres.
// Pas de boss tout seul : l'araignée géante du module n'est jamais tirée au sort ici (elle vient de la boutique, touche 0).
import { GS, host } from '../engine/shared.js';
import { BIOMES, createCreature, createBiomeTracker, isLoaded, loadLibrary, planSpawn, setBiomeAlias } from '../../../common/creatures/index.js';
import { pushCreature, ents } from '../bosses/61-entities.js';
import { ROAD_HALF, WATER, roadOffset, surfaceAt } from '../world/00-core.js';

setBiomeAlias('forest', 'birch'); setBiomeAlias('savanna', 'plains'); setBiomeAlias('snow', 'taiga'); setBiomeAlias('swamp', 'plains'); setBiomeAlias('badlands', 'desert');
// biomes du monde de la v17 (0 Toundra, 1 Taïga, 2 Plaines, 3 Forêt, 4 Jungle, 5 Savane, 6 Désert, 7 Badlands, 8 Marais, 9 Bouleaux) → biomes du module
const MAP = ['taiga', 'taiga', 'plains', 'birch', null, 'plains', 'desert', 'desert', 'plains', 'birch'];
const biomeId = () => {
  const P = GS.P;
  if (GS.CITY.mask(P.x, P.z) > 0.5) return 'city';
  if (surfaceAt(P.x, P.z) > 85) return 'mountain';
  return MAP[GS.curBiome] || null;
};
const tracker = createBiomeTracker({ cooldown: 45, delay: [3, 10] });
const tier = () => (host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 6 ? 0 : host.ctx.perf.tier && host.ctx.perf.tier.maxCars <= 14 ? 1 : 2);
const MAX_ANI = [3, 6, 8];                              // animaux au plus, selon le palier de performance
const animalCount = () => ents.reduce((n, e) => n + (e.kind === 'wildani' ? 1 : 0), 0);
const okSpot = (x, z) => surfaceAt(x, z) > WATER + 1 && Math.abs(roadOffset(x, z)) > ROAD_HALF + 3;      // ni sur la route ni dans l'eau
const ground = (x, z) => Math.max(surfaceAt(x, z), WATER);

function context() {
  return {
    anchor: { x: GS.P.x, z: GS.P.z }, heading: GS.P.yaw, groundAt: ground, accept: okSpot, style: 'lowpoly',
    daylight: GS.daylight, speed: Math.hypot(GS.P.vx, GS.P.vz), money: GS.money, difficulty: (GS.level - 1) / 6,
    dinos: true,                                    // le monstre du biome est un dinosaure de la bibliothèque (même règle de tirage)
  };
}
function spawnAnimals(biome) {
  const room = MAX_ANI[tier()] - animalCount(); if (room <= 0) return;
  const plan = planSpawn(biome, Object.assign(context(), { threat: 'none', animals: true, maxAnimals: room, density: [0.3, 0.5, 0.7][tier()] }));
  for (const a of plan.animals) {
    const cr = createCreature(a.type, { style: 'lowpoly', variant: a.variant }); cr.play(a.anim || 'idle');
    pushCreature('wildani', cr, a.x, a.z, a.yaw, { hp: 1, maxhp: 1, r: Math.max(1, cr.info.radius), spd: cr.info.runSpeed || 8, reward: 20 + 5 * GS.level, name: cr.name });
  }
}
// réglages des dinosaures (vitesse en m/s, points de vie) : le raptor est rapide et fragile, l'apatosaure lent et très solide ; les autres monstres gardent spd 11 / hp 3
const DINO_STATS = { lib_raptor: { spd: 15, hp: 2 }, lib_trex: { spd: 12, hp: 5 }, lib_triceratops: { spd: 10, hp: 5 }, lib_stegosaurus: { spd: 7, hp: 6 }, lib_apatosaurus: { spd: 4.5, hp: 9 } };
function spawnMonsters(plan) {
  const th = plan.threat; if (!th || th.role !== 'monster') return;
  if (th.type.indexOf('lib_') === 0 && !isLoaded(THREE, th.type)) { loadLibrary(THREE, [th.type]).then(() => spawnMonsters(plan)).catch(() => {}); return; }   // modèle chargé à la demande (jamais tout au démarrage)         // jamais l'araignée géante : pas de boss tout seul
  const extra = Math.min(3, Math.floor((GS.level - 1) / 2));                  // la difficulté monte : plus de monstres
  let first = null;
  for (let k = 0; k <= extra; k++) {
    const x = th.x + (Math.random() - 0.5) * 14 * (k ? 1 : 0), z = th.z + (Math.random() - 0.5) * 14 * (k ? 1 : 0);
    const cr = createCreature(th.type, { style: 'lowpoly', variant: th.variant }); cr.play('walk');
    const E = pushCreature('wildmon', cr, x, z, th.yaw, { hp: (DINO_STATS[th.type] || { hp: 3 }).hp, maxhp: (DINO_STATS[th.type] || { hp: 3 }).hp, r: Math.max(2, cr.info.radius * 1.1), spd: (DINO_STATS[th.type] || { spd: 11 }).spd, reward: DINO_STATS[th.type] ? 120 + 30 * DINO_STATS[th.type].hp : 120, name: cr.name });
    if (!first) first = E;
  }
  host.ctx.ui.toast((first ? first.name : 'Un monstre') + (extra ? ' et ' + extra + ' de ses amis' : '') + ' arrive !', { kind: 'bad', duration: 2600 });
}
// déclencheur du joueur : le monstre du biome tout de suite (triche, boutique plus tard)
GS.spawnBiomeMonster = () => {
  const id = biomeId() || 'taiga';
  spawnMonsters(planSpawn(id, Object.assign(context(), { threat: 'monster', animals: false, rng: () => 0.01 })));
};
GS.tickWildlife = dt => {
  const id = biomeId();
  for (const ev of tracker.update(dt, Object.assign(context(), { biome: id }))) {
    if (ev.type === 'enter') { spawnAnimals(ev.biome); const d = BIOMES[ev.biome] && BIOMES[ev.biome].dino; if (d && !isLoaded(THREE, d)) loadLibrary(THREE, [d]).catch(() => {}); }   // préchauffe le dinosaure du biome
    else if (ev.type === 'threat') spawnMonsters(ev.plan);
  }
};
