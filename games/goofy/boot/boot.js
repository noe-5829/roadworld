// Groupe de modules (90-boot.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals } from '../animals/animals.js';
import { ents, separateEnts } from '../bosses/bosses.js';
import { CN, missiles } from '../cannon/cannon.js';
import { SHOP } from '../economy/economy-2.js';
import { blood, glow, smoke, splat, updateGoofy } from '../fx/fx.js';
import { LOOK_COP, LOOK_PLAYER, LOOK_SWAT, animatePerson, buildPerson, pedLook, personMat, setPersonLOD } from '../people/people.js';
import { $, applyCamMode, pollInput, save, setMode, setR, showHint } from '../player/player-1.js';
import { resetDamage } from '../player/player-2.js';
import { hurtPlayer, killPlayer, paintCar } from '../player/player-3.js';
import { step } from '../player/player-4.js';
import { cops, heatStars, hurtCop, officers, spawnCop } from '../police/police.js';
import { camera, envDay, renderer, scene, setEnv, updateSky } from '../render/render-1.js';
import { makeTrafficCar, traffic } from '../traffic/traffic.js';
import { THEMES, askWipe, fitKeys, menuSky, refreshStartCard, setWorldVisible, skyBg, syncScene, updateHud, updateViewOffset, warmup } from '../ui/ui-2.js';
import { updateTreeLod } from '../render/render-2.js';
import { BW, CH, GEO, WATER, biomeAt, heightAt, leafTint, mulberry32, surfaceAt } from '../world/world-1.js';
import { buildChunk, chunks, processChunks, refreshChunks } from '../world/world-2.js';
import { K, TPL, signMat, signTex, structMat, winMat, windmillBlades } from '../world/world-3.js';
import { SITES, genSites, getTpl, roadWd, roadX } from '../world/world-4.js';

// ======== boot/90-boot.js ========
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
  pollInput();
  if (GS.started) { step(dt); updateGoofy(dt); GS.tickProgress(dt); separateEnts(); } else GS.time += dt * 0.3;
  if (GS.started) { pumpChunks(); updateTreeLod(dt); }
  refreshChunks(false);
  if (GS.started) updateSky(dt); else menuSky();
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
  if (!GS.carStep && !GS.evo) setTimeout(() => showHint('Ta voiture est moche ? <kbd>U</kbd> ou la boutique pour l’améliorer', 6000), 2500);
  resetDamage();
  $('start').style.display = 'none'; document.body.classList.add('playing');
  setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, GS.envScale);
  camera.aspect = innerWidth / innerHeight;
  GS.camMode = 1; applyCamMode();
  camera.fov = 64; camera.updateProjectionMatrix();
  GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
  GS.vo.cur = 0; GS.vo.tgt = GS.panelPx(); GS.vo.dirty = true;
  host.ctx.ui.hud.mount('goofy'); GS.hudOn = false; GS.panelMode = 3; $('gshop').hidden = true;   // aucun panneau au départ (demande de Noé) : H les ramène
  host.ctx.ui.hud.panel(false); GS.vo.cur = 0; GS.vo.tgt = 0; GS.vo.dirty = true;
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
