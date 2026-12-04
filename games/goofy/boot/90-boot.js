// Porté de legacy/src/js/90-boot.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals } from '../animals/52-animals.js';
import { ents } from '../bosses/61-entities.js';
import { CN, missiles } from '../cannon/68-cannon.js';
import { hasProgress } from '../economy/60-economy.js';
import { SHOP } from '../economy/62-shop.js';
import { blood, glow, smoke, splat } from '../fx/51-particles.js';
import { LOOK_COP, LOOK_PLAYER, LOOK_SWAT, animatePerson, buildPerson, pedLook, personMat, setPersonLOD } from '../people/43-people.js';
import { $, applyCamMode, keys, kk, save, setMode, showHint } from '../player/30-state.js';
import { updateWings } from '../player/40-player-car.js';
import { resetDamage } from '../player/42-damage.js';
import { hurtPlayer, killPlayer, paintCar } from '../player/64-survival.js';
import { step } from '../player/70-simulation.js';
import { updateGoofy } from '../fx/goofy-stuff.js';
import { applyCheatsOnce } from '../save/cheats.js';
import { cops, heatStars, hurtCop, officers, spawnCop } from '../police/66-police.js';
import { camera, envDay, renderer, scene, setEnv } from '../render/10-rendering.js';
import { updateSky } from '../render/11-sky.js';
import { makeTrafficCar, traffic } from '../traffic/50-traffic.js';
import { fitKeys, syncScene, updateHud, updateViewOffset } from '../ui/80-display.js';
import { MENU_VIEWS, THEMES, menu, menuSky, screenRect, setMenuView, setWorldVisible, skyBg, stage, updateMenu, warmup } from '../ui/81-menu.js';
import { BW, WATER, biomeAt, heightAt, mulberry32, surfaceAt } from '../world/00-core.js';
import { GEO, leafTint } from '../world/21-models.js';
import { buildChunk, chunks, processChunks, refreshChunks } from '../world/22-chunks.js';
import { K, TPL, signMat, signTex, structMat, winMat, windmillBlades } from '../world/23-structures.js';
import { SITES, genSites, getTpl, roadWd, roadX } from '../world/24-sites.js';
// ================= démarrage =================
// La boucle, la pause, la résolution dynamique et le son ne sont plus ici : c'est le noyau (ctx) qui les fait.
// Ce module fournit au jeu : tick(dt) (un pas), beforeRender() (cadrage de l'accueil), puis startGame().
export function tick(dt) {
  if (GS.started) { step(dt); updateGoofy(dt); } else GS.time += dt * 0.3;
  processChunks(GS.started ? (GS.flying || GS.dashing ? 2 : 1) : 0);
  refreshChunks(false);
  if (GS.started) updateSky(GS.time); else menuSky();
  syncScene(dt);
  updateViewOffset(dt);
  if (GS.started) updateHud(); else updateMenu(dt);
}
// À l'accueil, la scène est dessinée dans le cadre « écran » de la page : le noyau dessine ensuite avec ce cadrage.
export function beforeRender() {
  if (GS.started) return;
  const r = screenRect(), y = innerHeight - r.y - r.h;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.setClearColor(0x0d0f0e, 1);            // (un fond en texture ne remet pas la couleur d'effacement)
  renderer.clear();
  renderer.setScissorTest(true);
  renderer.setViewport(r.x, y, r.w, r.h); renderer.setScissor(r.x, y, r.w, r.h);
  camera.aspect = r.w / r.h; camera.updateProjectionMatrix();
}

function startGame() {
  if (GS.started) return;
  GS.started = true;
  applyCheatsOnce();
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  resetDamage();
  $('start').style.display = 'none'; document.body.classList.add('playing');
  setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, GS.envScale);
  stage.visible = false;
  camera.aspect = innerWidth / innerHeight;
  GS.camMode = 1; applyCamMode();
  camera.fov = 64; camera.updateProjectionMatrix();
  GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
  GS.vo.cur = 0; GS.vo.tgt = GS.panelPx(); GS.vo.dirty = true;
  host.ctx.ui.hud.mount('goofy'); GS.hudOn = true; $('gshop').hidden = false;
  fitKeys();
}

GS.setMoney(); GS.refreshShop();
// « Nouvelle partie » : n'apparaît que s'il y a une progression à effacer ; deux clics à trois secondes d'écart pour confirmer
{
  const ng = $('newgame'); let ngT = -9e9;
  if (hasProgress()) ng.hidden = false;
  ng.onclick = () => {
    const now = performance.now();
    if (now - ngT < 3000) { GS.wiping = true; host.ctx.save.set('progress', {}); host.ctx.save.flush(); location.reload(); return; }
    ngT = now; ng.textContent = 'Tout effacer ? Clique encore';
    setTimeout(() => { if (performance.now() - ngT >= 2990) ng.textContent = 'Nouvelle partie'; }, 3000);
  };
}
if (GS.levOn) paintCar();
GS.P.x = 0; GS.P.z = 0; GS.P.yaw = 0; GS.camYaw = 0;
GS.P.y = Math.max(surfaceAt(0, 0), WATER);
applyCamMode();

export function prepareMenu() {
  refreshChunks(true);
  while (GS.pending.length) processChunks(40);
  const tabs = $('tabs');
  MENU_VIEWS.forEach((n, i) => {
    const b = document.createElement('button'); b.textContent = n;
    b.onclick = () => { menu.auto = false; setMenuView(i); };
    tabs.appendChild(b);
  });
  GS.applyTheme(2); setMenuView(0);
  warmup();
  const btn = $('play');
  btn.disabled = false; btn.textContent = 'Jouer';
  btn.onclick = startGame;
}
export { startGame };
