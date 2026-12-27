// Groupe de modules (62-shop.js, wildlife.js) : moins de requêtes au chargement. Voir AGENT.md.
import { DINO_REWARD, EQUIP_PRICE } from './prices.js';
import { GS, host } from '../engine/shared.js';
import { adoptPlan, ents, pushCreature, spawnBoss, spawnChaos, spawnGabriel, spawnMeteors } from '../bosses/bosses.js';
import { $ } from '../player/player-1.js';
import { TUNING, BIOMES, createBiomeTracker, createCreature, isLoaded, loadLibrary, planSpawn, setBiomeAlias } from '../../../common/creatures/index.js';
import { ROAD_HALF, WATER, roadOffset, surfaceAt } from '../world/world-1.js';

// ======== economy/62-shop.js ========
// (les fonctions des fichiers chargés plus tard sont appelées à l'achat, pas lues au chargement : d'où les « () => »)
// ================= boutique : triée par prix, touche 1 = réparer, puis les articles du moins cher au plus cher =================
// « Réparer » est un service : son prix suit les dégâts (10 $ par point de vie). Les équipements achetés restent (✓) et sont sauvegardés.
export const SHOP = [
  { n: 'Réparer', cost: () => GS.repairCost(), pay: (...a) => GS.buyRepair(...a) },
  { n: 'Gabriel Vatal', cost: 300, fn: spawnGabriel },
  { n: 'Pluie de météores', cost: 400, fn: spawnMeteors },
  { n: 'Boss', cost: 500, fn: spawnBoss },
  { n: 'Chaos total', cost: 600, fn: spawnChaos },
  { n: 'Blindage', cost: EQUIP_PRICE.armor, fn: () => GS.buyArmor(), own: () => GS.armorOn },
  { n: 'Moteur renforcé', cost: EQUIP_PRICE.engine, fn: () => GS.buyEngine(), own: () => GS.engineOn },
  { n: 'Canon automatique', cost: EQUIP_PRICE.cannon, fn: () => GS.buyCannon(), own: () => GS.cannonOn },
  { n: 'Bolide X', cost: EQUIP_PRICE.lev, gate: () => GS.bolideGate(), fn: () => GS.buyBolide(), own: () => GS.levOn },
  { n: 'Araignée géante', cost: 800, fn: () => GS.spawnSpider() }
];
const costOf = it => typeof it.cost === 'function' ? it.cost() : it.cost;
function shopPrice(c) {                    // prix courts : la colonne reste étroite (100 k$, 1 M$)
  if (c >= 1e6) return (c / 1e6) + ' M$';
  if (c >= 1e4) return (c / 1e3) + ' k$';
  return GS.fmtMoney(c) + ' $';
}
const shopRows = [];
const shopPEl = [];
const shopCls = [];
const shopTxt = [];
{
  const box = $('shop');
  SHOP.forEach((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<kbd>' + ((i + 1) % 10) + '</kbd><span class="p"></span><span class="n">' + it.n + '</span>';
    box.appendChild(li); shopRows.push(li); shopPEl.push(li.children[1]);
  });
}
function refreshShop() {                 // n'écrit dans la page que si l'état d'une ligne change
  GS.shopDirty = false;
  for (let i = 0; i < SHOP.length; i++) {
    const it = SHOP[i], own = it.own ? it.own() : false, c = costOf(it);
    let txt, cls;
    if (own) { txt = '✓'; cls = 'own'; }
    else if (it.gate && it.gate()) { txt = '5 h'; cls = 'no'; }                       // pas encore en vente
    else if (it.pay) { txt = c > 0 ? shopPrice(c) : '—'; cls = c > 0 && GS.money >= GS.REPAIR_SHOP ? 'ok' : 'no'; }
    else { txt = shopPrice(c); cls = GS.money >= c ? 'ok' : 'no'; }
    if (shopCls[i] !== cls) { shopCls[i] = cls; const r = shopRows[i]; r.classList.toggle('ok', cls === 'ok'); r.classList.toggle('no', cls === 'no'); r.classList.toggle('own', cls === 'own'); }
    if (shopTxt[i] !== txt) { shopTxt[i] = txt; shopPEl[i].textContent = txt; }
  }
}
GS.refreshShop = refreshShop;
export function shopMsg(t, bad) {
  host.ctx.ui.toast(t, { kind: bad ? 'bad' : 'good', duration: 1500 });
}
function flashRow(i, cls) { const r = shopRows[i]; r.classList.remove('hit', 'deny'); void r.offsetWidth; r.classList.add(cls); }
function buyShop(i) {
  const s = SHOP[i];
  if (!s || !GS.started || GS.gameOver) return;
  if (s.pay) { flashRow(i, s.pay() ? 'hit' : 'deny'); GS.saveSoon(); return; }     // l'article règle lui-même son paiement
  if (s.own && s.own()) { shopMsg('Déjà installé', false); flashRow(i, 'deny'); return; }
  if (s.gate) { const g = s.gate(); if (g) { shopMsg(s.n + ' : ' + g, true); flashRow(i, 'deny'); return; } }          // pas encore en vente : rien n'est débité
  const c = costOf(s);
  if (GS.money < c) { shopMsg('Il manque ' + GS.fmtMoney(c - GS.money) + ' $', true); flashRow(i, 'deny'); return; }
  GS.money -= c; GS.setMoney();
  s.fn(); shopMsg(s.n, false); flashRow(i, 'hit'); GS.saveSoon();
}
GS.buyShop = buyShop;

// ======== economy/wildlife.js ========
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
    pushCreature('wildani', cr, a.x, a.z, a.yaw, { hp: 1, maxhp: 1, r: Math.max(1.8, cr.info.radius * 1.5), spd: Math.min(cr.info.runSpeed || 8, 6), reward: 20 + 5 * GS.level, name: cr.name });
  }
}
// réglages des dinosaures (vitesse en m/s, points de vie) : le raptor est rapide et fragile, l'apatosaure lent et très solide ; les autres monstres gardent spd 11 / hp 3
const DINO_STATS = { lib_raptor: { spd: 15, hp: 2 }, lib_trex: { spd: 12, hp: 5 }, lib_triceratops: { spd: 10, hp: 5 }, lib_stegosaurus: { spd: 7, hp: 6 }, lib_apatosaurus: { spd: 4.5, hp: 9 } };
function spawnMonsters(plan) {
  const th = plan.threat; if (!th || (th.role !== 'monster' && th.role !== 'spider')) return;
  if (th.role === 'spider') {                                                  // araignée géante tirée au sort (aucun monstre sorti) : elle n'apparaissait jamais, ce rôle était ignoré
    if (adoptPlan(plan).length) host.ctx.ui.toast('Une araignée géante arrive !', { kind: 'bad', duration: 2600 });
    return;
  }
  if (th.type.indexOf('lib_') === 0 && !isLoaded(THREE, th.type)) { loadLibrary(THREE, [th.type]).then(() => spawnMonsters(plan)).catch(() => {}); return; }   // modèle chargé à la demande (jamais tout au démarrage)         // jamais l'araignée géante : pas de boss tout seul
  const extra = th.rare ? 0 : Math.min(3, Math.floor((GS.level - 1) / 2));     // la difficulté monte : plus de monstres ; un alpha vient seul
  let first = null;
  for (let k = 0; k <= extra; k++) {
    const x = th.x + (Math.random() - 0.5) * 14 * (k ? 1 : 0), z = th.z + (Math.random() - 0.5) * 14 * (k ? 1 : 0);
    const cr = createCreature(th.type, { style: 'lowpoly', variant: th.variant }); cr.play('walk');
    const E = pushCreature('wildmon', cr, x, z, th.yaw, { hp: (DINO_STATS[th.type] || { hp: 3 }).hp, maxhp: (DINO_STATS[th.type] || { hp: 3 }).hp, r: Math.max(2, cr.info.radius * 1.1), spd: (DINO_STATS[th.type] || { spd: 11 }).spd, reward: DINO_STATS[th.type] ? 120 + 30 * DINO_STATS[th.type].hp : 120, name: cr.name, rare: th.rare });
    if (!first) first = E;
  }
  host.ctx.ui.toast((th.rare ? 'Rencontre rare : ' : '') + (first ? first.name : 'Un monstre') + (extra ? ' et ' + extra + ' de ses amis' : '') + ' arrive !', { kind: 'bad', duration: 2600 });
}
// déclencheur du joueur : le monstre du biome tout de suite (triche, boutique plus tard)
GS.spawnBiomeMonster = () => {
  const id = biomeId() || 'taiga';
  spawnMonsters(planSpawn(id, Object.assign(context(), { threat: 'monster', animals: false, rng: () => 0.01 })));
};
// Dinosaures : nom et récompense affichés au-dessus de chacun, quel que soit le chemin d'apparition (bosses/ paie sinon 120 $ à tous).
const dinoTags = {};                                            // une texture par espèce, partagée
function dinoTag(text) {
  if (!dinoTags[text]) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 80;
    const c = cv.getContext('2d'); c.font = 'bold 38px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText(text).width; if (tw > 470) c.font = 'bold ' + Math.floor(38 * 470 / tw) + 'px system-ui, sans-serif';   // nom long (alpha) : police réduite pour tenir
    c.fillStyle = 'rgba(20,16,30,.85)'; const w = Math.min(508, c.measureText(text).width + 36); c.fillRect(256 - w / 2, 10, w, 60); c.fillStyle = '#ffd166'; c.fillText(text, 256, 42);
    dinoTags[text] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });
  }
  const s = new THREE.Sprite(dinoTags[text]); s.scale.set(12, 1.875, 1); return s;
}
function tagDinos() {
  for (const E of ents) {
    if (E.dinoTag !== undefined || !E.cr || !DINO_REWARD[E.cr.id]) continue;
    const alpha = !!(E.th && E.th.rare);                                     // rencontre rare : garde son nom et sa récompense multipliée
    E.reward = Math.round(DINO_REWARD[E.cr.id] * (GS.rewardK || 1) * (alpha ? TUNING.rareReward : 1)); E.name = E.cr.name + (alpha ? ' alpha' : '');
    E.dinoTag = dinoTag(E.name + ' · ' + E.reward.toLocaleString('fr-FR') + ' $');
    E.dinoTag.position.set(0, E.cr.info.height + 1.2, 0); E.cr.group.add(E.dinoTag);
  }
}
GS.tickWildlife = dt => {
  tagDinos();
  const id = biomeId();
  for (const ev of tracker.update(dt, Object.assign(context(), { biome: id }))) {
    if (ev.type === 'enter') { spawnAnimals(ev.biome); const d = BIOMES[ev.biome] && BIOMES[ev.biome].dino; if (d && !isLoaded(THREE, d)) loadLibrary(THREE, [d]).catch(() => {}); }   // préchauffe le dinosaure du biome
    else if (ev.type === 'threat') spawnMonsters(ev.plan);
  }
};
