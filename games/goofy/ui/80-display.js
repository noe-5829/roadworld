// Porté de legacy/src/js/80-display.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals } from '../animals/52-animals.js';
import { ents, meteors } from '../bosses/61-entities.js';
import { syncCannon } from '../cannon/68-cannon.js';
import { FOOT_SPRINT, avatar } from '../foot/67-foot.js';
import { flushParticles } from '../fx/51-particles.js';
import { $ } from '../player/30-state.js';
import { flames, revMat, sapinPivots, steerWheel, tailMat, updateWings, wheels } from '../player/40-player-car.js';
import { hpFrac, hurtEl } from '../player/64-survival.js';
import { heatStars, syncCops } from '../police/66-police.js';
import { camera, sun } from '../render/10-rendering.js';
import { lightDir, skyGroup } from '../render/11-sky.js';
import { traffic, wrecks } from '../traffic/50-traffic.js';
import { CH, ROAD_HALF, WATER, clamp, normAngle, roadOffset, surfaceAt } from '../world/00-core.js';
import { uOrigin } from '../world/20-terrain-shader.js';
import { chunks, cullChunks, water } from '../world/22-chunks.js';
// ================= affichage =================
export function syncScene(dt) {
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000;
  uOrigin.value.set(ox, oz);
  for (const c of chunks.values()) c.group.position.set(c.cx * CH - ox, 0, c.cz * CH - oz);
  // au volant la voiture suit P ; à pied elle reste garée en PK. Ciel, eau, ombres et caméra suivent toujours le joueur.
  const B = GS.onFoot ? GS.PK : GS.P, px_ = GS.P.x - ox, pz_ = GS.P.z - oz;
  GS.car.position.set(B.x - ox, B.y, B.z - oz);
  GS.car.rotation.set(GS.onFoot ? GS.PK.pitch : GS.pitchV, B.yaw, GS.onFoot ? GS.PK.roll : GS.rollV);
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

  for (const w of wheels) {
    w.spin.rotation.x = GS.wheelAng;
    if (w.front) w.pivot.rotation.y = GS.steerVis * 0.45;
  }
  steerWheel.rotation.z = -GS.steerVis * 1.3;
  updateWings(dt, GS.flying);
  GS.nitK += ((GS.nitOn ? 1 : 0) - GS.nitK) * Math.min(1, dt * 5);
  const showFl = GS.nitOn && GS.camMode !== 0;
  for (const f of flames) { f.visible = showFl; if (showFl) f.scale.set(1, 1, 1.2 + Math.random() * 1.5); }
  // le sapin se balance avec la voiture (virages, freinage, relief)
  const spdNow = Math.hypot(GS.P.vx, GS.P.vz), accS = clamp((spdNow - GS.prevSpdS) / Math.max(dt, 0.001), -40, 40); GS.prevSpdS = spdNow;
  sapinPivots.forEach((p, i) => {
    p.rotation.z = Math.sin(GS.time * 1.7 + i * 1.3) * 0.04 + GS.steerVis * 0.5 - GS.rollV * 0.6;
    p.rotation.x = clamp(-GS.pitchV * 0.5 + accS * 0.006, -0.5, 0.5) + Math.sin(GS.time * 2.1 + i) * 0.03;
  });
  const night = 1 - GS.daylight;
  const tl = GS.braking ? 1 : 0.35 + night * 0.35;
  tailMat.color.setRGB(tl, tl * 0.08, tl * 0.08);
  revMat.color.setHex(GS.reversing && !GS.gameOver ? 0xfff6e0 : 0x35302c);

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
    camera.position.set(-0.4 + (Math.random() - .5) * shake, 1.25 + (Math.random() - .5) * shake, 0.4);
    const fov = 74 + Math.min(spd, 80) * 0.2 + (GS.dashing ? 8 : 0) + GS.nitK * 6;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else {
    const cfx = -Math.sin(GS.camYaw), cfz = -Math.cos(GS.camYaw);
    let cwx, cwz, cwy, tx, ty, tz;
    if (GS.camMode === 1) {
      const dist = 8.2 + spd * 0.035 + Math.min(GS.P.alt, 200) * 0.05 + (GS.dashing ? 5 : 0), hgt = 2.9 + spd * 0.01 + Math.min(GS.P.alt, 200) * 0.04;
      cwx = GS.P.x - cfx * dist; cwz = GS.P.z - cfz * dist;
      cwy = Math.max(GS.P.y + hgt, surfaceAt(cwx, cwz) + 1.3);
      tx = GS.P.x + cfx * 4; ty = GS.P.y + 1.1; tz = GS.P.z + cfz * 4;
    } else {
      const dist = 7.5 + spd * 0.02;
      cwx = GS.P.x + cfx * dist; cwz = GS.P.z + cfz * dist;
      cwy = Math.max(GS.P.y + 2.2, surfaceAt(cwx, cwz) + 1.3);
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
  { keys: ['Z'], label: 'Avancer · A : croisière' }, { keys: ['←', '→'], label: 'Tourner' }, { keys: ['Tab'], label: 'Nitro' },
  { keys: ['S'], label: 'Frein · recul' }, { keys: ['Espace'], label: 'Drift · monter' }, { keys: ['F', 'C'], label: 'Descendre · rappeler' },
  { keys: ['Q', 'E', 'D'], label: 'Normal · vol · turbo' }, { keys: ['V'], label: 'Changer de vue' }, { keys: ['G'], label: 'Faire apparaître un truc' },
];
let lastEggs = '';
let lastHurtOp = -1;
let lastKmh = -1;
let lastLit = -1;
let lastNitCls = '';
let lastModeTxt = '';
export function updateHud() {
  const hud = host.ctx.ui.hud;
  const spdH = Math.hypot(GS.P.vx, GS.P.vz);
  hud.set('speed', Math.round(spdH * 3.6));
  hud.set('nitro', GS.P.nit / 100);
  hud.set('cash', GS.money);
  const md = (GS.onFoot ? 'À pied' : GS.flying ? 'Vol' : GS.dashing ? 'Turbo' : 'Conduite') + (GS.cruise ? ' · auto' : '');
  if (md !== lastMode || GS.biomeName !== lastBiome) { lastMode = md; lastBiome = GS.biomeName; hud.set('biome', { name: GS.biomeName || '', mode: md, tint: GS.biomeTint }); }
  hud.set('counters', { animals: GS.animalsKilled, cars: GS.carsDestroyed, people: GS.CITY.pedKills(), police: GS.copsKilled });
  const eg = GS.eggsTxt || '';
  if (eg !== lastEggs) { lastEggs = eg; hud.set('help', HELP.concat([{ keys: ['★'], label: 'Œufs de Pâques ' + eg }])); }
  const hf = hpFrac();
  hud.set('health', hf);
  hud.set('wanted', heatStars());
  const hop = Math.min(0.9, GS.hurtFlash + (hf < 0.25 && !GS.gameOver ? 0.15 + 0.1 * Math.sin(GS.time * 7) : 0));
  if (Math.abs(hop - lastHurtOp) > 0.02) { lastHurtOp = hop; hurtEl.style.opacity = hop.toFixed(2); }
  if (GS.shopDirty) GS.refreshShop();
}

