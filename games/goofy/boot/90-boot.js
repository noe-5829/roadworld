// Porté de legacy/src/js/90-boot.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals } from '../animals/52-animals.js';
import { ents } from '../bosses/61-entities.js';
import { CN, missiles } from '../cannon/68-cannon.js';
import { SHOP } from '../economy/62-shop.js';
import { blood, glow, smoke, splat } from '../fx/51-particles.js';
import { LOOK_COP, LOOK_PLAYER, LOOK_SWAT, animatePerson, buildPerson, pedLook, personMat, setPersonLOD } from '../people/43-people.js';
import { $, applyCamMode, keys, kk, save, setMode, setR, showHint } from '../player/30-state.js';
import { resetDamage } from '../player/42-damage.js';
import { hurtPlayer, killPlayer, paintCar } from '../player/64-survival.js';
import { step } from '../player/70-simulation.js';
import { updateGoofy } from '../fx/goofy-stuff.js';
import { cops, heatStars, hurtCop, officers, spawnCop } from '../police/66-police.js';
import { camera, envDay, renderer, scene, setEnv } from '../render/10-rendering.js';
import { updateSky } from '../render/11-sky.js';
import { makeTrafficCar, traffic } from '../traffic/50-traffic.js';
import { fitKeys, syncScene, updateHud, updateViewOffset } from '../ui/80-display.js';
import { updateTreeLod } from '../render/tree-lod.js';
import { THEMES, askWipe, menuSky, refreshStartCard, setWorldVisible, skyBg, warmup } from '../ui/81-menu.js';
import { BW, CH, WATER, biomeAt, heightAt, mulberry32, surfaceAt } from '../world/00-core.js';
import { GEO, leafTint } from '../world/21-models.js';
import { buildChunk, chunks, processChunks, refreshChunks } from '../world/22-chunks.js';
import { K, TPL, signMat, signTex, structMat, winMat, windmillBlades } from '../world/23-structures.js';
import { SITES, genSites, getTpl, roadWd, roadX } from '../world/24-sites.js';
// ================= démarrage =================
// La boucle, la pause, la résolution dynamique et le son ne sont plus ici : c'est le noyau (ctx) qui les fait.
// Ce module fournit au jeu : tick(dt) (un pas), beforeRender() (cadrage de l'accueil), puis startGame().
// Chargement progressif du décor : on construit les chunks à la file, les plus proches et ceux de devant d'abord, tant que le temps de l'image le
// permet (5 ms), au lieu d'un seul par image. Les villes (chunks lourds) apparaissent ainsi sans grands trous.
let sortedFor = null;
function pumpChunks() {
  if (GS.pending.length && sortedFor !== GS.pending) {
    const vx = GS.P.vx, vz = GS.P.vz, sp = Math.hypot(vx, vz) || 1, fx = sp > 3 ? vx / sp : -Math.sin(GS.P.yaw), fz = sp > 3 ? vz / sp : -Math.cos(GS.P.yaw);
    const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
    for (const p of GS.pending) p.k = p.d - 4 * ((p.cx - pcx) * fx + (p.cz - pcz) * fz);        // devant la voiture d'abord
    GS.pending.sort((a, b) => b.k - a.k);
    sortedFor = GS.pending;
  }
  const t0 = performance.now(); let n = 0;
  while (GS.pending.length && n < 8 && (n === 0 || performance.now() - t0 < 5)) { processChunks(1); n++; }
}
export function tick(dt) {
  if (GS.started) { step(dt); updateGoofy(dt); GS.tickProgress(dt); } else GS.time += dt * 0.3;
  if (GS.started) { pumpChunks(); updateTreeLod(dt); }
  refreshChunks(false);
  if (GS.started) updateSky(GS.time); else menuSky();
  syncScene(dt);
  updateViewOffset(dt);
  if (GS.started) updateHud();
}
// À l'accueil, rien n'est dessiné (fond uni violet de la page) ; la scène réapparaît avec « Jouer ».
export function beforeRender() { scene.visible = GS.started; }

function startGame() {
  if (GS.started) return;
  GS.started = true;
  scene.visible = true;
  setR(GS.viewR());
  resetDamage();
  $('start').style.display = 'none'; document.body.classList.add('playing');
  setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, GS.envScale);
  camera.aspect = innerWidth / innerHeight;
  GS.camMode = 1; applyCamMode();
  camera.fov = 64; camera.updateProjectionMatrix();
  GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
  GS.vo.cur = 0; GS.vo.tgt = GS.panelPx(); GS.vo.dirty = true;
  host.ctx.ui.hud.mount('goofy'); GS.hudOn = true; GS.panelMode = 0; $('gshop').hidden = false;
  fitKeys();
}

GS.setMoney(); GS.refreshShop();
if (GS.levOn) paintCar();
GS.P.x = 0; GS.P.z = 0; GS.P.yaw = 0; GS.camYaw = 0;
GS.P.y = Math.max(surfaceAt(0, 0), WATER);
applyCamMode();

export function prepareMenu() {
  refreshChunks(true);
  while (GS.pending.length) processChunks(40);
  GS.applyTheme(2);
  warmup();
  scene.visible = false;
  refreshStartCard();
  $('pgwipe').onclick = askWipe;
  $('settingsbtn').onclick = () => host.ctx.ui.settings.open();
  const btn = $('play');
  btn.disabled = false; btn.textContent = 'Jouer';
  btn.onclick = startGame;
}
export { startGame };
