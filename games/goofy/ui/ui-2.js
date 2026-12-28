// Groupe de modules (80-display.js, 81-menu.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals, auraGeo, auraMats, makeAnimal } from '../animals/animals.js';
import { ents, makeBoss, makeGabriel, meteorGeo, meteorMat, meteors } from '../bosses/bosses.js';
import { syncCannon } from '../cannon/cannon.js';
import { FOOT_SPRINT, avatar } from '../foot/foot.js';
import { bleed, clearParticles, flushParticles, puff } from '../fx/fx.js';
import { $, save, updateVehicleLook } from '../player/player-1.js';
import { hpFrac, hurtEl } from '../player/player-3.js';
import { heatStars, searching, syncCops } from '../police/police.js';
import { camera, envDay, hemi, lightDir, renderer, scene, setEnv, skyGroup, sun, updateSky } from '../render/render-1.js';
import { makeTrafficCar, traffic, wrecks } from '../traffic/traffic.js';
import { BIOME_NAMES, CH, ROAD_HALF, WATER, clamp, normAngle, roadOffset, surfaceAt, uOrigin } from '../world/world-1.js';
import { chunks, cullChunks, water } from '../world/world-2.js';
import { GOOFY } from '../config.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { installShop } from '../shop/shop.js';

// ======== ui/80-display.js ========
// ================= affichage =================
let bulkOf = null, bulkVal = 0, bulkAt = 0;
/** Mètres de hauteur du véhicule au-delà d'une voiture ordinaire (mesurés sur ses pièces visibles, revus chaque seconde). */
function bulk() {
  const g = GS.veh && GS.veh.group;
  if (!g) return 0;
  if (g === bulkOf && GS.time - bulkAt < 1) return bulkVal;
  bulkOf = g; bulkAt = GS.time;
  const box = new THREE.Box3(), part = new THREE.Box3();
  g.updateMatrixWorld(true);
  g.traverseVisible(o => { if (o.isMesh && !(o.material && o.material.transparent)) box.union(part.setFromObject(o)); });
  bulkVal = box.isEmpty() ? 0 : Math.min(3, Math.max(0, box.max.y - g.position.y - 2));
  return bulkVal;
}

export function syncScene(dt) {
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000;
  uOrigin.value.set(ox, oz);
  for (const c of chunks.values()) c.group.position.set(c.cx * CH - ox, 0, c.cz * CH - oz);
  // au volant la voiture suit P ; à pied elle reste garée en PK. Ciel, eau, ombres et caméra suivent toujours le joueur.
  const B = GS.onFoot ? GS.PK : GS.P, px_ = GS.P.x - ox, pz_ = GS.P.z - oz;
  if (GS.onFoot || !GS.started) {                        // garée (à pied) ou en vitrine : on la pose ; au volant, c'est le véhicule qui se place lui-même
    GS.car.position.set(B.x - ox, B.y, B.z - oz);
    GS.car.rotation.set(GS.onFoot ? GS.PK.pitch : GS.pitchV, B.yaw, GS.onFoot ? GS.PK.roll : GS.rollV);
  }
  skyGroup.position.set(px_, GS.P.y, pz_);
  water.position.set(px_, WATER, pz_);
  if (GS.onFoot) { avatar.g.position.set(px_, GS.P.y, pz_); avatar.g.rotation.y = GS.P.yaw; avatar.g.visible = GS.camMode !== 0; } else avatar.g.visible = false;

  for (const T of traffic) { T.g.position.set(T.x - ox, T.y, T.z - oz); T.g.rotation.set(T.pitch, T.yaw, 0); }
  if (GS.gabFaces.length) { const lum = 0.32 + 0.68 * GS.daylight; for (const f of GS.gabFaces) f.material.color.setScalar(lum); }   // l'image s'assombrit la nuit comme le reste
  for (const w of wrecks) { w.g.position.set(w.x - ox, w.y, w.z - oz); w.g.rotation.set(w.rx, w.ry, w.rz); w.g.visible = true; }
  for (const a of animals) {
    a.g.position.set(a.x - ox, a.y, a.z - oz); a.g.rotation.y = a.yaw;
    const dx = a.x - GS.P.x, dz = a.z - GS.P.z, d2 = dx * dx + dz * dz, near = d2 < 95 * 95;
    if (near !== a.legsOn) { a.legsOn = near; for (const l of a.legs) l.pv.visible = near; }   // pas de pattes à dessiner de loin
    a.body.castShadow = d2 < 105 * 105;
    a.g.visible = d2 < 640 * 640;
  }
  for (const E of ents) { E.g.position.set(E.x - ox, E.y + E.hop, E.z - oz); E.g.rotation.y = E.yaw; E.g.rotation.z = E.kind === 'brain' ? Math.sin(E.ph * 9) * 0.15 : 0; }
  for (const q of meteors) q.m.position.set(q.x - ox, q.y, q.z - oz);
  syncCops(ox, oz);
  syncCannon(ox, oz);
  flushParticles(ox, oz);

  sun.position.set(px_ + lightDir.x * 250, GS.P.y + lightDir.y * 250, pz_ + lightDir.z * 250);
  sun.target.position.set(px_, GS.P.y, pz_);

  updateVehicleLook(dt);                                 // flammes du nitro, ailes, phares (le reste — roues, volant, sapin, feux — est fait par le module)

  const spd = Math.hypot(GS.P.vx, GS.P.vz);
  if (GS.gameOver) GS.camYaw += dt * 0.3;                                  // à la mort la caméra tourne lentement autour de l'épave
  else GS.camYaw += normAngle(GS.P.yaw - GS.camYaw) * Math.min(1, dt * 4);

  if (!GS.started) {
    // caméra pilotée par l'écran d'accueil
  } else if (GS.onFoot) {
    const cfx = -Math.sin(GS.camYaw), cfz = -Math.cos(GS.camYaw), run = Math.min(spd / FOOT_SPRINT, 1);
    if (GS.camMode === 0) {                                              // première personne : à hauteur d'yeux, légère foulée
      camera.position.set(GS.P.x - ox, GS.P.y + 1.66 + Math.sin(avatar.ph) * 0.03 * Math.min(1, spd / 6), GS.P.z - oz);
      camera.rotation.set(0, GS.P.yaw, 0);
    } else {
      let cwx, cwz, cwy, tx, ty, tz;
      if (GS.camMode === 1) { cwx = GS.P.x - cfx * 4.6; cwz = GS.P.z - cfz * 4.6; cwy = Math.max(GS.P.y + 2.1, surfaceAt(cwx, cwz) + 1.1); tx = GS.P.x + cfx * 2.6; ty = GS.P.y + 1.35; tz = GS.P.z + cfz * 2.6; }
      else { cwx = GS.P.x + cfx * 4.4; cwz = GS.P.z + cfz * 4.4; cwy = Math.max(GS.P.y + 1.7, surfaceAt(cwx, cwz) + 1.1); tx = GS.P.x; ty = GS.P.y + 1.2; tz = GS.P.z; }
      camera.position.set(cwx - ox, cwy, cwz - oz);
      camera.lookAt(tx - ox, ty, tz - oz);
    }
    const fov = 66 + run * 7;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else if (GS.camMode === 0) {
    const onRoad = Math.abs(roadOffset(GS.P.x, GS.P.z)) < ROAD_HALF + 1.5;
    const shake = (onRoad ? 0.004 : 0.02) * Math.min(spd, 40) / 40;
    camera.position.set((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0);   // la caméra est fixée aux yeux du conducteur (ancre du module)
    camera.rotation.set(-0.09, 0, 0);                                    // regard un peu plus bas : moins de plafond, plus de route
    const fov = 74 + Math.min(spd, 80) * 0.2 + (GS.dashing ? 8 : 0) + GS.nitK * 6;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else {
    const cfx = -Math.sin(GS.camYaw), cfz = -Math.cos(GS.camYaw);
    let cwx, cwz, cwy, tx, ty, tz;
    if (GS.camMode === 1) {
      const big = bulk();                                                       // bus, camions… : la caméra recule et monte, sinon ils cachent la route
      const dist = 8.2 + big * 2.8 + spd * 0.035 + Math.min(GS.P.alt, 200) * 0.05 + (GS.dashing ? 5 : 0), hgt = 2.9 + big * 1.5 + spd * 0.01 + Math.min(GS.P.alt, 200) * 0.04;
      cwx = GS.P.x - cfx * dist; cwz = GS.P.z - cfz * dist;
      cwy = Math.max(GS.P.y + hgt, surfaceAt(cwx, cwz) + 1.3);
      tx = GS.P.x + cfx * 4; ty = GS.P.y + 1.1; tz = GS.P.z + cfz * 4;
    } else {
      const big = bulk(), dist = 7.5 + big * 2.8 + spd * 0.02;
      cwx = GS.P.x + cfx * dist; cwz = GS.P.z + cfz * dist;
      cwy = Math.max(GS.P.y + 2.2 + big * 1.2, surfaceAt(cwx, cwz) + 1.3);
      tx = GS.P.x; ty = GS.P.y + 0.9; tz = GS.P.z;
    }
    camera.position.set(cwx - ox, cwy, cwz - oz);
    camera.lookAt(tx - ox, ty, tz - oz);
    const fov = 64 + Math.min(spd, 80) * 0.2 + (GS.dashing ? 26 : 0) + (GS.flying ? 6 : 0) + GS.nitK * 9;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  GS.car.updateMatrixWorld(true);
  cullChunks(ox, oz);
}

// ----- décalage de la vue : la voiture reste centrée dans la zone libre à droite du panneau -----
function panelPx() { const p = document.querySelector('.g-panel'); return p && p.offsetParent !== null ? p.offsetWidth : 0; }
GS.panelPx = panelPx;
// les touches qui ne tiennent pas au-dessus du compteur de vitesse sont masquées (les moins utiles en dernier) ; la liste complète est sur l'écran d'accueil
export function fitKeys() {
  const sec = document.querySelector('#panel .keys'), dr = $('drive');
  if (!sec || !dr || !dr.offsetHeight) return;
  const rows = [...sec.querySelectorAll('.r')];
  sec.style.display = ''; for (const r of rows) r.style.display = '';
  const lim = dr.getBoundingClientRect().top - 8;
  let n = rows.length;
  while (n > 0 && rows[n - 1].getBoundingClientRect().bottom > lim) { rows[--n].style.display = 'none'; }
  if (n < 3) sec.style.display = 'none';
}
addEventListener('resize', fitKeys);
export function updateViewOffset(dt) {
  if (!GS.started) return;
  if (GS.vo.cur < 0) GS.vo.cur = GS.vo.tgt;
  const d = GS.vo.tgt - GS.vo.cur;
  if (Math.abs(d) < 0.4) { if (d !== 0) { GS.vo.cur = GS.vo.tgt; GS.vo.dirty = true; } }
  else { GS.vo.cur += d * (1 - Math.exp(-dt * 9)); GS.vo.dirty = true; }
  if (!GS.vo.dirty) return;
  GS.vo.dirty = false;
  if (Math.abs(GS.vo.cur) < 0.4) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth, innerHeight, -GS.vo.cur / 2, 0, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}

// ----- HUD : interface commune (ctx.ui.hud, thème Goofy). hud.set() n'écrit dans la page que si la valeur change : on l'appelle à chaque image -----
let lastBiome = '', lastMode = '';
const HELP = [
  { keys: ['Z', 'Q', 'S', 'D'], label: 'Conduire' }, { keys: ['A'], label: 'Croisière' }, { keys: ['Tab'], label: 'Nitro' },
  { keys: ['Espace'], label: 'Drift · monter' }, { keys: ['F', 'C'], label: 'Descendre · rappeler' },
  { keys: ['E', 'R', 'X'], label: 'Vol · turbo · normal' }, { keys: ['K'], label: 'Voitures' }, { keys: ['U'], label: 'Améliorer' },
{ keys: ['V'], label: 'Changer de vue' }, { keys: ['H'], label: 'Panneaux' },
];
let lastEggs = '';
let lastHurtOp = -1;
let lastKmh = -1;
let lastLit = -1;
let lastNitCls = '';
let lastModeTxt = '';
export function updateHud() {
  installShop();                                     // boutique et commandes dans le menu Échap (une seule fois)
  { const gs = host.ctx.getShop; if (gs && !gs.wrapped) { const w = () => ({ ...gs(), garage: GS.garage() }); w.wrapped = true; host.ctx.getShop = w; } }      // garage (demande 12) ajouté sans toucher shop/shop.js (agent 6)
  const hud = host.ctx.ui.hud;
  const spdH = Math.hypot(GS.P.vx, GS.P.vz);
  hud.set('speed', GS.onFoot ? null : Math.round(spdH * 3.6));      // à pied : ni compteur ni nitro (demande de l'agent 6)
  hud.set('nitro', GS.P.nit / 100);
  hud.set('cash', GS.money);
  const md = (GS.onFoot ? 'À pied' : GS.flying ? 'Vol' : GS.dashing ? 'Turbo' : 'Conduite') + (GS.cruise ? ' · auto' : '');
  if (md !== lastMode || GS.biomeName !== lastBiome) { lastMode = md; lastBiome = GS.biomeName; hud.set('biome', { name: GS.biomeName || '', mode: md, tint: GS.biomeTint }); }
  hud.set('counters', { animals: GS.animalsKilled, cars: GS.carsDestroyed, people: GS.CITY.pedKills(), police: GS.copsKilled });
  const eg = (GS.levelTxt || '') + '|' + (GS.eggsTxt || '');
  if (eg !== lastEggs) { lastEggs = eg; hud.set('help', [{ keys: ['★'], label: GS.levelTxt || '' }].concat(HELP, [{ keys: ['?'], label: 'Œufs de Pâques ' + (GS.eggsTxt || '') }])); }
  const hf = hpFrac();
  hud.set('health', hf);
  hud.set('wanted', { level: heatStars(), searching: searching() });
  const hop = Math.min(0.9, GS.hurtFlash + (hf < 0.25 && !GS.gameOver ? 0.15 + 0.1 * Math.sin(GS.time * 7) : 0));
  if (Math.abs(hop - lastHurtOp) > 0.02) { lastHurtOp = hop; hurtEl.style.opacity = hop.toFixed(2); }
  if (GS.shopDirty) GS.refreshShop();
}


// ======== ui/81-menu.js ========
// ================= thèmes de l'interface par biome =================
// [peinture/accent, asphalte du panneau, asphalte foncé]
export const THEMES = [   // [accent (blanc nacré / gris route, légèrement teinté par le biome), asphalte, asphalte foncé]
  ['#e4ebf0', '#1b1e21', '#121416'], ['#e2e9e6', '#1b1f1e', '#121514'], ['#ebe8dd', '#1e1f1d', '#141513'], ['#e6e9df', '#1c1f1d', '#131513'],
  ['#e3ebe4', '#1a1f1d', '#111514'], ['#f0e6cf', '#211f1a', '#171510'], ['#f2e4c4', '#221f1b', '#181510'], ['#efdccf', '#221e1b', '#171310'],
  ['#e3e7dc', '#1d1f1b', '#131512'], ['#ece9de', '#1e1f1d', '#141513'],
  ['#dde0e2', '#1b1d20', '#121315']      // 10 : ville (béton et bitume, un peu plus froid)
];
function applyTheme(b) {
  if (GS.CITY.inside()) b = 10;
  const t = THEMES[b] || THEMES[2];
  GS.biomeName = b === 10 ? 'Ville' : (BIOME_NAMES[b] || '');
  GS.biomeTint = t[1];                                  // fond du panneau de gauche (HUD commun : biome.tint) : l'asphalte du biome, sombre
}
GS.applyTheme = applyTheme;

// ================= écran d'accueil =================
// Un fond uni violet, le titre, « Jouer », « Réglages » et la carte « Ta progression ». Plus de studio photo : la scène 3D n'est pas dessinée
// tant que la partie n'a pas commencé (scene.visible = false), ce qui économise aussi le rendu.
export const skyBg = scene.background;                   // couleur de ciel utilisée en jeu
export function setWorldVisible(v) { GS.worldOn = v; skyGroup.visible = v; water.visible = v; }
export function menuSky() {
  hemi.color.set(0x8296bd); hemi.groundColor.set(0x1b1d22); hemi.intensity = 0.55;
  sun.color.set(0xfff0dc); sun.intensity = 1.6; GS.head.intensity = 0;
}
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
// Carte « Ta progression » : argent, record de saut, voitures débloquées, biomes visités, monstres vaincus. Sauvegarde vide : « Nouvelle partie ».
export function refreshStartCard() {
  const s = save, card = $('pgcard');
  const fresh = !s.points && !(s.cars && s.cars.length > 0) && !s.mk && !(s.biomes && s.biomes.length > 1) && (s.money === undefined || s.money <= GOOFY.START_MONEY) && !s.bestJump;
  $('pgfresh').hidden = !fresh; $('pgrows').hidden = fresh; $('pgwipe').hidden = fresh;
  if (fresh) return;
  const total = listVehicles().length;
  $('pg-money').textContent = fmt(s.money === undefined ? GOOFY.START_MONEY : s.money) + ' $';
  $('pg-jump').textContent = fmt(s.bestJump || 0) + ' m';
  $('pg-cars').textContent = ((s.cars ? s.cars.length : 0) + 1) + ' / ' + (total + 1);
  $('pg-biomes').textContent = (s.biomes ? s.biomes.length : 0) + ' / ' + BIOME_NAMES.length;
  $('pg-monsters').textContent = fmt(s.mk || 0);
  $('pg-level').textContent = 'Niveau ' + GS.levelOf(s.points || 0) + ' · ' + fmt(s.points || 0) + ' pts';
}
// « Effacer la partie » : tout est réinitialisé (progression, voitures, triches, image de Gabriel) après confirmation
export function askWipe() {
  host.ctx.ui.modal({
    title: 'Effacer la partie ?', body: 'Argent, points, voitures, record et triches : tout repart de zéro. Impossible d’annuler.',
    actions: [{ label: 'Annuler', kind: 'secondary' }, { label: 'Tout effacer', kind: 'danger', onPress: () => { GS.wiping = true; host.ctx.save.clear(); host.ctx.save.flush(); location.reload(); } }],
  });
}

// ================= préchauffage : tout est compilé et envoyé au GPU avant le premier « Jouer » =================
export function warmup() {
  const tmp = [];
  const keep = o => { o.position.set(0, -500, 0); scene.add(o); tmp.push(o); return o; };
  for (const t of ['hatch', 'taxi', 'sport', 'pickup', 'van', 'ambulance', 'bus', 'truck']) keep(makeTrafficCar(t, 0xc0392b).g);
  const an = makeAnimal('deer'); keep(an.g);
  const au = new THREE.Mesh(auraGeo, auraMats[1]); an.g.add(au);
  keep(makeGabriel().g); keep(makeBoss().g);
  const met = new THREE.Mesh(meteorGeo, meteorMat); scene.add(met); keep(met);
  GS.createExplosion(0, -500, 0, 1, false); bleed(0, -500, 0, 0.3, 0, 0); puff(0, -500, 0);
  // tout visible, rien ne doit être éliminé pendant ce rendu
  GS.worldOn = true; setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, 1); updateSky(0);
  for (const c of chunks.values()) { c.group.visible = true; for (const o of c.group.children) { o.frustumCulled = false; o.visible = true; if (o.isInstancedMesh) o.castShadow = true; } }
  flushParticles(0, 0);
  renderer.compile(scene, camera);
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2); renderer.setViewport(0, 0, 2, 2);
  renderer.render(scene, camera);
  // état « accueil » : rien n'est dessiné
  setWorldVisible(false); menuSky();
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  for (const c of chunks.values()) for (const o of c.group.children) if (!o.isInstancedMesh) o.frustumCulled = true;
  for (const o of tmp) { scene.remove(o); }
  clearParticles(); flushParticles(0, 0);
  GS.setView(false);                                    // l'habitacle ne doit pas rester visible
}

