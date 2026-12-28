// Groupe de modules (30-state.js, vehicle.js) : moins de requêtes au chargement. Voir AGENT.md.
import { migrateProgress } from '../save/migrate.js';
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { camera, scene } from '../render/render-1.js';
import { CH, ROAD_HALF, WATER, clamp, roadOffset, ss, surfaceAt } from '../world/world-1.js';
import { chunks, refreshChunks } from '../world/world-2.js';
import { createVehicle, makeFir, vehicleCollisions, vehicleInfo } from '../../../common/vehicles/index.js';
import { createFx } from '../../../common/fx/index.js';
import { createAirControl, createStuntHud, createStuntTracker } from '../../../common/stunts/index.js';

// ======== player/30-state.js ========
// ================= état =================
// ---- sauvegarde : l'argent, les achats, les compteurs et les œufs de Pâques se retrouvent d'une partie à l'autre (ctx.save, clé « progress ») ----
export const save = { money: GOOFY.START_MONEY, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };   // a : animaux, c : voitures, p : passants, o : policiers
{ const j = host.ctx.save.get('progress', null); if (j && typeof j === 'object') { const m = migrateProgress(j, save); for (const k in save) delete save[k]; Object.assign(save, m); } }      // sauvegarde validée et migrée (save/migrate.js) : une valeur abîmée ne plante plus le jeu
const P = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, nit: 100 };
GS.P = P;
GS.onFoot = false;
GS.gameOver = false;               // à pied (la voiture reste garée) ; voiture détruite ou mort : écran d'attente
GS.started = false;
GS.time = 0;
GS.traveled = 0;
GS.steerVis = 0;
GS.pitchV = 0;
GS.rollV = 0;
GS.camYaw = 0;
GS.camMode = 1;
GS.braking = false;
GS.wheelAng = 0;
GS.cruise = false;
GS.curBiome = -1;
GS.biomeTimer = 0;
GS.flying = false;
GS.dashing = false;
GS.nitOn = false;
GS.nitK = 0;
GS.prevSpdS = 0;
GS.worldOn = true;
P.alt = 0; P.vy = 0; P.ay = 0; P.px = 0; P.pz = 0; P.nitLock = false;
// rayon des chunks selon le palier de performance du noyau (ctx.perf.tier) : 3 sur un PC modeste, 4 sinon
GS.viewR = () => (host.ctx.perf.tier && host.ctx.perf.tier.viewDistance < 400 ? 3 : 4);
export function setR(n) { if (GS.R !== n) { GS.R = n; refreshChunks(true); } }

// Les touches viennent du noyau (ctx.input, actions déclarées dans game.js) : le menu « Commandes » les liste et on peut les changer.
// `keys` garde les noms de la v17 pour le reste du code, mais lit l'état du noyau.
export const keys = {
  get Space() { return host.ctx.input.down('handbrake'); },
  get Tab() { return host.ctx.input.down('nitro'); },
};
export const $ = id => document.getElementById(id);
const vo = { cur: 0, tgt: 0, on: false };
GS.vo = vo;   // décalage de la caméra : la voiture reste centrée à droite du panneau

export function applyCamMode() {
  const inside = GS.camMode === 0 && !GS.onFoot;          // à pied, la vue 0 est « à la première personne » : la caméra n'est plus dans la voiture
  GS.setView(inside);                                   // habitacle du module (pavillon, sapin) ou vue extérieure
}

export const kk = {};
export function setMode(m) { // 0 conduite, 1 vol, 2 turbo
  if (veh.kind === 'heli' && (m !== 0 || GS.flying || GS.dashing)) { if (m !== 0) showHint('L’hélico vole déjà : Espace monte, S descend', 1800); m = 0; if (!GS.flying && !GS.dashing) return; }
  else if (m === 0 && veh.kind !== 'heli' && GS.cheat.fly && !GS.onFoot && !GS.gameOver) m = 1;               // triche « vol permanent » : on ne repose plus jamais les roues
  if (m !== 0 && ((GS.CITY.locksMode() && !GS.cheat.fly) || GS.onFoot || GS.gameOver)) return;     // en ville, à pied ou détruit : conduite normale uniquement
  const nf = m === 1, nd = m === 2;
  if (nf === GS.flying && nd === GS.dashing) return;
  if (!nf && GS.flying && !GS.cheat.fly && GS.CITY.locksMode() && (veh.state.alt || 0) > 2) { softLanding = true; showHint('Vol interdit en ville : atterrissage en douceur', 2800); }      // sans ça, la voiture tombait comme une pierre
  GS.flying = nf; GS.dashing = nd; P.vy = 0;
  if (GS.flying) P.ay = surfaceAt(P.x, P.z) + P.alt + 3;
  setR(GS.viewR());                                     // même rayon en vol et en turbo : le budget de rendu (350 appels) l'impose
}

// ----- masquer / afficher le panneau : A, Z et E à peu près en même temps -----
GS.hudOn = true;
let hintT = null;
// Le bandeau d'indice est celui de l'interface commune (ctx.ui.hud, clé « hint ») : texte simple, les <kbd> deviennent [F].
const plainHint = html => String(html).replace(/<kbd>(.*?)<\/kbd>/g, '[$1]').replace(/<[^>]+>/g, '');
export function showHint(html, ms) {
  const hud = host.ctx.ui.hud;
  hud.set('hint', plainHint(html));
  clearTimeout(hintT); hintT = setTimeout(() => hud.set('hint', null), ms || 2600);
}
// H : les deux panneaux (aide + boutique) tournent : les deux → l'aide seule → la boutique seule → aucun.
export function setPanels(mode) {
  GS.panelMode = mode;
  const left = mode === 0 || mode === 1, shop = mode === 0 || mode === 2;
  GS.hudOn = left;
  host.ctx.ui.hud.panel(left);                         // panneau de gauche (aide, compteurs) : celui de l'interface commune
  $('gshop').hidden = !shop;                           // boutique : panneau de Goofy
  vo.tgt = left ? GS.panelPx() : 0;
  host.ctx.ui.hud.set('hint', mode === 3 ? 'H : réafficher les panneaux' : null);
  if (mode === 3) { clearTimeout(hintT); hintT = setTimeout(() => host.ctx.ui.hud.set('hint', null), 2400); }
}
GS.panelMode = 0;

// Commandes classiques : Z / ↑ avancer, S / ↓ reculer-freiner, Q / ← gauche, D / → droite (en voiture comme à pied).
// Touches spéciales de Goofy : A croisière, Tab nitro, Espace drift/monter, E vol (re-appuie : retour), R turbo (re-appuie : retour), X conduite normale.
let fromFlight = 0;                                        // > 0 : on redescend d'un vol (cascades suspendues)
let softLanding = false;                                    // le vol vient d'être coupé par une ville : descente limitée à 7 m/s
// Z Q S D conduisent. Les flèches font les figures en l'air ; au sol (ou à pied) elles ne servent qu'en secours, comme Z Q S D.
const arrowsDrive = () => GS.onFoot || GS.flying || GS.dashing || !!(veh && veh.state && veh.state.onGround);
GS.isFwd = () => host.ctx.input.down('accelerate') || (arrowsDrive() && host.ctx.input.down('trickUp'));
GS.isBack = () => host.ctx.input.down('brake') || (arrowsDrive() && host.ctx.input.down('trickDown'));
GS.isLeft = () => host.ctx.input.down('left') || (arrowsDrive() && host.ctx.input.down('trickLeft'));
GS.isRight = () => host.ctx.input.down('right') || (arrowsDrive() && host.ctx.input.down('trickRight'));
// Actions à pression unique (une fois par image, appelée par la boucle de jeu) : modes, boutique, garage, vue, descendre, rappeler…
export function pollInput() {
  const inp = host.ctx.input;
  if (host.ctx.paused || GS.modalOpen) return;           // menu pause / réglages / triches ouverts : les touches du jeu sont gelées
  if (!GS.started) { if (inp.pressed('confirm')) $('play').click(); return; }
  if (GS.gameOver) { if (inp.pressed('confirm')) GS.respawn(); return; }       // voiture détruite : Entrée pour repartir
  for (let i = 0; i < 10; i++) if (inp.pressed('shop' + i)) { GS.buyShop((i + 9) % 10); return; }          // 1…9 puis 0 = dixième article
  if (GS.cheat.fly && !GS.flying && !GS.onFoot && veh.kind !== 'heli') setMode(1);
  if (inp.pressed('cruise')) GS.cruise = !GS.cruise;
  if (inp.pressed('brake') && !GS.flying && !GS.dashing) GS.cruise = false;
  if (inp.pressed('normal')) setMode(0);
  if (inp.pressed('fly')) setMode(GS.flying ? 0 : 1);
  if (inp.pressed('turbo')) setMode(GS.dashing ? 0 : 2);
  if (inp.pressed('garage')) GS.toggleGarage();
  if (inp.pressed('upgrade')) GS.buyUpgrade();           // voiture améliorée d'une étape
  if (inp.pressed('view')) { GS.camMode = (GS.camMode + 1) % 3; applyCamMode(); }
  if (inp.pressed('dismount')) { if (veh.kind === 'heli' && !GS.onFoot) landHeli(); GS.toggleCar(); }           // descendre de la voiture / y remonter
  if (inp.pressed('recall')) GS.callCar();               // rappeler la voiture (ou en recevoir une neuve)
}

host.ctx.events.on('perf:quality', () => setR(GS.viewR()));

// ======== player/vehicle.js ========
const ctx = host.ctx;
// Ma voiture évolue : une verte moche au début, la rouge d'origine ensuite, la jaune après beaucoup d'heures de jeu et d'améliorations.
export const OWN = [
  { nom: 'Verte moche', model: 'compact', color: 0x6f8f3c },
  { nom: 'Rouge', model: 'sport', color: 0xb91c1c },
  { nom: 'Jaune', model: 'sport', color: 0xf2c21b },
];
GS.evo = Math.max(0, Math.min(2, save.evo || 0));
function vehicleInfoSafe(id) { try { vehicleInfo(id); return id; } catch (e) { return null; } }
export const PLAYER_MODEL = save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo');
const realModel = id => (id === 'evo' ? OWN[GS.evo].model : id);
export const RED = 0xb91c1c, GOLD = 0xffb340;

let ORX = 0, ORZ = 0;                                   // origine courante : scène = monde − origine
export const origin = () => [ORX, ORZ];

// ---- le monde, tel que le véhicule le voit ----
const world = {
  groundAt: (x, z) => Math.max(surfaceAt(x + ORX, z + ORZ), WATER),
  surface: (x, z) => {
    const X = x + ORX, Z = z + ORZ;
    if (surfaceAt(X, Z) < WATER) return 'water';
    return Math.abs(roadOffset(X, Z)) < ROAD_HALF + 1.5 ? 'road' : 'dirt';
  },
  // arbres, rochers, bâtiments, train : cylindres verticaux (tronc au sol, houppier en l'air) — mêmes règles que la v17
  blocked(x, z, r, alt) {
    const X = x + ORX, Z = z + ORZ, pcx = Math.floor(X / CH), pcz = Math.floor(Z / CH), air = alt > 1.5;
    let best = null, bd = 1e9;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
      if (!c) continue;
      for (const t of c.solids) {
        if (t.air && !air) continue;                    // parties hautes (réservoir, panneau) : on passe dessous au sol
        let rad = t.r;
        if (air) {
          if (alt > t.ct) continue;
          if (alt + 1.3 > t.cb && t.cr > rad) rad = t.cr;
        }
        const ex = X - t.x, ez = Z - t.z, rr = rad + r, d2 = ex * ex + ez * ez;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 0.001;
        if (d - rr < bd) { bd = d - rr; best = { nx: ex / d, nz: ez / d }; }
      }
    }
    return best || false;
  },
};

// ---- effets et véhicule ----
export const fx = createFx(ctx);
const collisions = vehicleCollisions(ctx);
fx.ground = world.groundAt;
// ---- la voiture du joueur : n'importe quel modèle du catalogue (concession : touche K) ----
export let veh = null, dims = null;
let P0 = null, head = null, headTarget = null, cabinLight = null, boost = [], wingsRig = [], modelId = null;
export const modelColor = id => (id === 'evo' ? OWN[GS.evo].color : vehicleInfo(id).color);
GS.carAttachments = [];                                  // objets accrochés à la voiture (canon, prise d'air) : f(véhicule) les repose sur le nouveau modèle

function makeVehicle(id) {
  const v = createVehicle(ctx, { model: realModel(id), style: 'lowpoly', physics: 'goofy', detail: 'normal', halos: true, color: modelColor(id), world });
  v.world = world;
  v.invulnerable = true;                                 // les points de vie sont ceux du jeu (GS.carHp) ; le module ne fait que la tôle et les flammes
  v.interior.hang(makeFir(ctx));                         // sapin au rétroviseur intérieur : le module le fait pendre et balancer
  // habitacle trop sombre sous nos lumières (plafond et tableau de bord presque noirs) : on éclaircit ses couleurs, sans toucher au module
  v.interior.group.traverse(o => {
    const c = o.isMesh && o.geometry.attributes.color;
    if (!c) return;
    for (let i = 0; i < c.array.length; i++) c.array[i] = Math.min(1, c.array[i] * 3.2 + 0.05);
    c.needsUpdate = true;
  });
  return v;
}
// lumières posées sur la voiture : lumière de cabine (vue intérieure) et projecteur de nuit. Le nombre de lumières ne change jamais (pas de recompilation).
function placeLights() {
  if (!cabinLight) {
    cabinLight = new THREE.PointLight(0xfff0dc, 0, 5.5, 1.1);
    head = new THREE.SpotLight(0xffe8bf, 0, 190, 0.48, 0.52); GS.head = head;
    headTarget = new THREE.Object3D(); headTarget.position.set(0, 0, -30); head.target = headTarget;
  }
  cabinLight.position.set(0, dims.height * 0.5, (dims.zFront + dims.zBack) * 0.5 + 0.1);   // bas dans la cabine : le plafond reçoit la lumière de face
  head.position.set(0, 0.9, dims.zFront + 0.6);
  veh.group.add(cabinLight, head, headTarget);
}
// flammes du nitro (cônes bleus à l'arrière) et ailes rétractables du Bolide X (rangées dans les flancs, elles sortent en mode vol)
function placeExtras() {
  boost = [];
  for (const sx of [-1, 1]) {
    const fg = new THREE.ConeGeometry(0.16, 1, 10); fg.rotateX(Math.PI / 2); fg.translate(0, 0, 0.5);
    const f = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    f.position.set(sx * dims.width * 0.27, dims.height * 0.36, dims.zBack - 0.1); f.visible = false; veh.group.add(f); boost.push(f);
  }
  wingsRig = [];
  const L = 1.75;
  const mainShape = new THREE.Shape(); mainShape.moveTo(0, -0.42); mainShape.lineTo(L, 0.18); mainShape.lineTo(L, 0.62); mainShape.lineTo(0, 0.5); mainShape.closePath();
  const tipShape = new THREE.Shape(); tipShape.moveTo(0, 0); tipShape.lineTo(0.78, 0.3); tipShape.lineTo(0.78, 0.5); tipShape.lineTo(0, 0.44); tipShape.closePath();
  const mk = (shape, depth, sx, mat) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    g.rotateX(Math.PI / 2); g.translate(0, depth / 2, 0);
    if (sx < 0) g.scale(-1, 1, 1);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  };
  const wingMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  const wy = dims.height * 0.52, wz = (dims.zBack + dims.zFront) * 0.5 + 0.8;
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * dims.width * 0.25, wy, wz);
    pivot.add(mk(mainShape, 0.05, sx, wingMat));
    const tip = new THREE.Group(); tip.position.set(sx * L, 0, 0.14);
    tip.add(mk(tipShape, 0.04, sx, tipMat));
    pivot.add(tip); pivot.visible = false; veh.group.add(pivot);
    wingsRig.push({ pivot, tip, sx, wy });
  }
}
// cascades : longueur des sauts, figures en l'air, route parcourue (module common/stunts) ; l'argent passe par GS.stuntMoney (economy/progress.js)
export const stunt = { tracker: null, air: null, hud: null };
function bindStunts(v) {
  for (const k of ['hud', 'air', 'tracker']) { const o = stunt[k], end = o && (o.dispose || o.destroy); if (end) end.call(o); }      // le HUD a destroy(), le reste dispose()
  stunt.tracker = createStuntTracker(v, { config: 'goofy', events: ctx.events });
  stunt.air = createAirControl(v, { config: 'goofy' });
  stunt.hud = createStuntHud(ctx, stunt.tracker, { keys: { back: '↓ ou S', front: '↑ ou Espace+Z', roll: '← → ou Q/D', spin: 'Espace + ← →' } });      // l'aide en l'air cite aussi les flèches
  stunt.tracker.on('money', e => GS.stuntMoney && GS.stuntMoney(e.amount, e.source));
  stunt.tracker.on('land', e => GS.stuntLand && GS.stuntLand(e));
  if (GS.applyStreak) GS.applyStreak();                    // la série de cascades suit d'une voiture à l'autre
}
// flammes et ailes sont créées pour chaque voiture : on les libère avec elle (sinon elles s'accumulent à chaque changement)
function dropExtras(old) {
  const free = (root, mats) => root && root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (mats && o.material) o.material.dispose(); });
  for (const f of boost) { old.group.remove(f); free(f, true); }
  for (const w of wingsRig) { old.group.remove(w.pivot); free(w.pivot, true); }
}
GS.carIsHeli = () => !!veh && veh.kind === 'heli';
// F dans l'hélico : près du sol et presque à l'arrêt, on le pose (sinon toggleCar demande de se poser, ce que l'hélico ne sait pas faire seul)
function landHeli() {
  const s = veh.state;
  if ((s.alt || 0) > 4 || Math.hypot(s.vx, s.vz) > 7 || surfaceAt(s.x, s.z) < WATER + 0.6) return;
  s.y -= s.alt || 0; s.alt = 0; s.vy = 0; s.targetAlt = 0; GS.P.alt = 0; GS.P.y = s.y; GS.P.vy = 0;
}
function adopt(v, id) {
  veh = v; dims = v.dims; modelId = id; P0 = { ...v.P };
  GS.veh = v; GS.car = v.group;
  GS.carModel = id; GS.carLife = vehicleInfo(realModel(id)).stats.life || 3;
  placeLights(); placeExtras(); bindStunts(v);
  for (const f of GS.carAttachments) f(v);
}
adopt(makeVehicle(PLAYER_MODEL), PLAYER_MODEL);

// « ma voiture » vient d'évoluer (ou de changer de couleur) : on la reconstruit si c'est elle qu'on conduit
export function refreshOwn() { if (modelId === 'evo') swapModel('evo', true); }

// changement de voiture : le nouveau modèle prend la place, la vitesse et le cap de l'ancien
export function swapModel(id, force) {
  if (id === modelId && !force) return;
  const old = veh, s = old.state, inside = old.view === 'interior';
  const nv = makeVehicle(id);
  nv.reset({ x: s.x, y: s.y, z: s.z, yaw: s.yaw });
  nv.state.vx = s.vx; nv.state.vz = s.vz; nv.state.vy = s.vy;
  const hpRatio = clamp(GS.carHp / GS.maxCarHp(), 0, 1);
  old.group.remove(cabinLight, head, headTarget);
  dropExtras(old);
  old.dispose();
  adopt(nv, id);
  GS.carHp = Math.max(1, hpRatio * GS.maxCarHp()); lastHp = hpRatio;
  setView(inside); paintCar();
  if (nv.kind === 'heli') setMode(0);
}

GS.wingK = 0;
export function updateWings(dt, open) {
  const to = open ? 1 : 0, step = dt * 0.8;
  GS.wingK += clamp(to - GS.wingK, -step, step);
  const vis = GS.wingK > 0.01;
  for (const w of wingsRig) {
    w.pivot.visible = vis;
    if (!vis) continue;
    const e1 = ss(0, 0.62, GS.wingK), e2 = ss(0.5, 1, GS.wingK);
    w.pivot.rotation.y = w.sx * (Math.PI / 2 * (1 - e1) - 0.3 * e1);
    w.tip.rotation.z = w.sx * (Math.PI * (1 - e2) + 0.2 * e2);
    w.pivot.position.y = w.wy + 0.02 * e1;
  }
}

// peinture : rouge, or (Bolide X) ; l'épave noircit toute seule (module)
export function paintCar() { veh.setColor(GS.levOn && !GS.carBurnt ? GOLD : modelColor(modelId)); }

// ---- vue : intérieure (avec pavillon, sapin) ou extérieure ----
export function setView(inside) {
  veh.setView(inside ? 'interior' : 'exterior');
  if (inside) {
    veh.interior.eyeAnchor.add(camera);
    camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    camera.near = 0.05;
  } else {
    scene.add(camera);
    camera.near = 0.1;
  }
  camera.updateProjectionMatrix();
  cabinShadows();
}
// vue intérieure : la tôle ne fait plus d'ombre sur l'habitacle (sinon le plafond et le tableau de bord restent noirs)
// l'ombre du véhicule est gérée par common/vehicles (boîte d'ombre, coupée en vue intérieure)
function cabinShadows() {
  cabinLight.intensity = veh.view === 'interior' ? 3.2 : 0;
}


GS.setView = setView;

// ---- un pas de conduite ----
let lastHp = 1;
function mirrorHp() {
  const want = clamp(GS.carHp / GS.maxCarHp(), 0, 1);
  if (want <= 0) { if (!veh.destroyed) veh.explode(1); lastHp = 0; return; }
  if (veh.destroyed) { lastHp = 0; return; }
  if (want > lastHp + 1e-4) { veh.repair((want - lastHp) * veh.maxHp); if (want >= 0.999) veh.fix('all'); }          // réparation : la tôle se redresse
  else if (Math.abs(want - lastHp) > 1e-4) {                                  // dégâts du jeu : les flammes se déclenchent à 40 %
    veh.hp = want * veh.maxHp;
    if (veh._R && veh._R.refreshHealth) veh._R.refreshHealth();               // (le module n'a pas de réglage public des PV : voir LIVRAISON.md)
  }
  lastHp = want;
}
export function driveStep(dt) {
  const P = GS.P, s = veh.state, dead = GS.gameOver;
  const ox = Math.round(P.x / 1000) * 1000, oz = Math.round(P.z / 1000) * 1000;
  if (ox !== ORX || oz !== ORZ) {                                              // origine flottante : le monde est recalé
    const dx = ox - ORX, dz = oz - ORZ; ORX = ox; ORZ = oz;
    ctx.events.emit('world:rebase', { dx, dz }); veh.rebase(dx, dz);
  }
  mirrorHp();
  // ce que les autres systèmes ont pu changer (poussée d'un autre véhicule, d'un mur, d'un boss) entre dans le véhicule
  s.x = P.x - ORX; s.z = P.z - ORZ; s.yaw = P.yaw; s.vx = P.vx; s.vz = P.vz;
  if (GS.cheat.nitro) { s.nitro = 100; s.nitroLock = false; } else { s.nitro = P.nit; s.nitroLock = !!P.nitLock; }      // la nitro se vide pour tout le monde (seule la triche la rend infinie)

  // commandes
  const L = GS.isLeft(), Rr = GS.isRight();
  let thr = dead ? 0 : ((GS.isFwd() || GS.cruise || GS.dashing) ? 1 : 0);
  if (!dead && GS.isBack() && !GS.flying && !GS.dashing) thr = -1;
  GS.engThr = thr;
  const st = dead ? 0 : (L ? 1 : 0) - (Rr ? 1 : 0);                            // + = gauche
  GS.steerVis += (st - GS.steerVis) * Math.min(1, dt * 7);
  const ctl = {
    throttle: thr, steer: -st, brake: 0,
    handbrake: !dead && !!keys.Space && !GS.flying && !GS.dashing,
    nitro: !dead && !!(keys.Tab || keys.ShiftLeft || keys.ShiftRight),
    fly: GS.flying, dash: GS.dashing && !dead,
    lift: (keys.Space ? 1 : 0) - (GS.isBack() ? 1 : 0),
  };
  {                                                       // figures en l'air : les flèches s'ajoutent à Z Q S D (S = salto arrière, Q/D = tonneau, Espace + Q/D = vrille, Espace + Z = salto avant)
    const ia = host.ctx.input, au = ia.down('trickUp'), ad = ia.down('trickDown'), al = ia.down('trickLeft'), ar = ia.down('trickRight');
    if ((au || ad || al || ar) && !veh.state.onGround && !GS.flying && !GS.dashing && !GS.onFoot && !dead) {
      const spin = ctl.handbrake, thr = ctl.throttle, sd = ctl.steer;
      const pitch = (thr < -0.5 ? 1 : (spin && thr > 0.5 ? -1 : 0)) + (ad ? 1 : 0) - (au ? 1 : 0), side = (spin ? 0 : sd) + (spin ? 0 : (ar ? 1 : 0) - (al ? 1 : 0)), yaw = (spin ? sd + (ar ? 1 : 0) - (al ? 1 : 0) : 0);
      ctl.trick = { pitch: Math.max(-1, Math.min(1, pitch)), roll: Math.max(-1, Math.min(1, side)), yaw: Math.max(-1, Math.min(1, yaw)) };
    }
  }

  // réglages de la physique : Bolide X, moteur renforcé, triche de vitesse maximale
  const Pv = veh.P;
  const stp = GS.carStep || 0;                                               // améliorations par étapes (touche U)
  Pv.kSpeed = P0.kSpeed * (GS.levOn ? 1.2 : 1) * (GS.engineOn ? 1.12 : 1) * (1 + 0.035 * stp);
  Pv.kAccel = P0.kAccel * (GS.engineOn ? 1.25 : 1) * (1 + 0.06 * stp);
  if (GS.cheat.vmax) {
    Pv.maxRoad = Pv.maxOff = GS.cheat.vmax / 3.6 / Pv.kSpeed;
    const k = Math.max(1, GS.cheat.vmax / 3.6 / 60); Pv.accel = P0.accel * k; Pv.nitroAccel = P0.nitroAccel * k;
  } else { Pv.maxRoad = P0.maxRoad; Pv.maxOff = P0.maxOff; Pv.accel = P0.accel; Pv.nitroAccel = P0.nitroAccel; }

  // hélicoptère : boost (Maj / Tab) = vitesse de pointe ×2,4 ; il vide la jauge de nitro (−24 /s) et elle se recharge (+14 /s) quand on lâche
  if (veh.kind === 'heli' && !dead) {
    if (ctl.throttle < 0) { ctl.throttle = 0; const k = Math.exp(-1.6 * dt); s.vx *= k; s.vz *= k; }      // S = descendre et freiner (avant : descendre en reculant à toute allure)
    const want = !!ctl.nitro && !s.nitroLock && s.nitro > 0, inf = GS.cheat.nitro;
    s.nitroOn = want; if (want) { Pv.kSpeed *= 2.4; if (!(ctl.throttle < 0)) { s.vx -= Math.sin(s.yaw) * 30 * dt; s.vz -= Math.cos(s.yaw) * 30 * dt; } }      // + une poussée pour que le boost se sente tout de suite
    if (!inf) { s.nitro = Math.max(0, Math.min(100, s.nitro + (want ? -24 : 14) * dt)); if (s.nitro <= 0) s.nitroLock = true; else if (s.nitro > 30) s.nitroLock = false; }
  }

  // le turbo passe par-dessus les arbres et les bâtiments (règle de la v17)
  const fx_ = -Math.sin(P.yaw), fz_ = -Math.cos(P.yaw);
  const need = GS.dashing && !dead ? GS.obstacleClearance(fx_, fz_, surfaceAt(P.x, P.z)) : 0;

  P.px = P.x; P.pz = P.z;
  veh.step(dt, stunt.air.filter(ctl));
  if (softLanding) { if (veh.state.onGround || GS.flying) softLanding = false; else veh.state.vy = Math.max(veh.state.vy, -7); }
  stunt.air.update(dt, ctl);
  // Après un vol ou un turbo, la chute n'est pas une cascade (sinon : voler, couper, encaisser, à l'infini). On reprend une fois posé depuis 0,6 s.
  if (GS.flying || GS.dashing) fromFlight = 0.6; else if (fromFlight > 0) fromFlight = veh.state.onGround ? fromFlight - dt : 0.6;
  if (fromFlight > 0) stunt.tracker.reset(); else stunt.tracker.update(dt);
  collisions.update(dt);                                  // chocs entre véhicules du module
  if (veh.view === 'interior') cabinShadows();

  if (need > s.alt && s.dashing) { s.y += (need - s.alt) * Math.min(1, dt * 6); s.alt = need; }
  P.x = s.x + ORX; P.z = s.z + ORZ; P.yaw = s.yaw; P.vx = s.vx; P.vz = s.vz;
  P.y = s.y; P.vy = s.vy; P.alt = s.alt; P.ay = s.y;
  P.nit = s.nitro; P.nitLock = s.nitroLock;
  GS.nitOn = s.nitroOn; GS.braking = s.braking; GS.reversing = s.reversing;
  GS.pitchV = s.pitch; GS.rollV = s.roll; GS.wheelAng = s.wheelAng;
}

// remise à neuf (nouvelle partie, remorquage) : tôle, vitres, peinture, flammes
export function resetVehicle() {
  veh.reset({ x: GS.P.x - ORX, z: GS.P.z - ORZ, y: GS.P.y, yaw: GS.P.yaw });
  stunt.tracker.reset();
  lastHp = 1;
}

// flammes du nitro, ailes, phares : à chaque image
export function updateVehicleLook(dt) {
  GS.nitK += ((GS.nitOn ? 1 : 0) - GS.nitK) * Math.min(1, dt * 5);
  const showFl = GS.nitOn && GS.camMode !== 0;
  for (const f of boost) { f.visible = showFl; if (showFl) f.scale.set(1, 1, 1.2 + Math.random() * 1.5); }
  updateWings(dt, GS.flying);
  veh.setHeadlights(GS.daylight < 0.55);
}

// la voiture garée (à pied) est posée à la main ; au volant, c'est le véhicule qui se place
export function parkAt(x, y, z, yaw, pitch, roll) {
  veh.group.position.set(x - ORX, y, z - ORZ); veh.group.rotation.set(pitch || 0, yaw, roll || 0);
}
