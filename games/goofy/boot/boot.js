// Groupe de modules (90-boot.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { animals } from '../animals/animals.js';
import { ents, separateEnts } from '../bosses/bosses.js';
import { CN, missiles } from '../cannon/cannon.js';
import { SHOP } from '../economy/economy-2.js';
import { blood, glow, smoke, splat, updateGoofy } from '../fx/fx.js';
import { LOOK_COP, LOOK_PLAYER, LOOK_SWAT, animatePerson, buildPerson, pedLook, personMat, setPersonLOD } from '../people/people.js';
import { $, applyCamMode, pollInput, save, setMode, setPanels, setR, showHint } from '../player/player-1.js';
import { resetDamage } from '../player/player-2.js';
import { hurtPlayer, killPlayer, paintCar } from '../player/player-3.js';
import { step } from '../player/player-4.js';
import { cops, heatStars, hurtCop, officers, spawnCop } from '../police/police.js';
import { camera, envDay, renderer, scene, setEnv, updateSky } from '../render/render.js';
import { makeTrafficCar, traffic } from '../traffic/traffic.js';
import { THEMES, askWipe, fitKeys, menuSky, refreshStartCard, setWorldVisible, skyBg, syncScene, updateHud, updateViewOffset, warmup } from '../ui/ui-2.js';
import { BW, CH, WATER, biomeAt, heightAt, mulberry32, roadWd, roadX, spawnPoint, surfaceAt } from '../world/world.js';

// ======== boot/90-boot.js ========
// ================= démarrage =================
// La boucle, la pause, la résolution dynamique et le son ne sont plus ici : c'est le noyau (ctx) qui les fait.
// Ce module fournit au jeu : tick(dt) (un pas), beforeRender() (cadrage de l'accueil), puis startGame().
const fwd = { x: 0, z: -1 };
export function tick(dt) {
  pollInput();
  if (GS.started) { step(dt); updateGoofy(dt); GS.tickProgress(dt); separateEnts(); } else GS.time += dt * 0.3;
  if (GS.started) { fwd.x = -Math.sin(GS.P.yaw); fwd.z = -Math.cos(GS.P.yaw); host.world.update(camera.position, fwd, dt, GS.time, GS.daylight); }      // relief, routes, nature, villes : monde commun
  host.world.setWetness && 0;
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
  setTimeout(() => showHint('<kbd>Échap</kbd> : boutique et commandes' + (!GS.carStep && !GS.evo ? ' · <kbd>U</kbd> : améliorer ta voiture moche' : ''), 6500), 2500);
  resetDamage();
  $('start').style.display = 'none'; document.body.classList.add('playing');
  setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, GS.envScale);
  camera.aspect = innerWidth / innerHeight;
  GS.camMode = 1; applyCamMode();
  camera.fov = 64; camera.updateProjectionMatrix();
  GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2);
  GS.vo.cur = 0; GS.vo.tgt = GS.panelPx(); GS.vo.dirty = true;
  host.ctx.ui.hud.mount('goofy'); setPanels(3);                          // par défaut : aucun panneau (juste VIE, vitesse, NITRO et $) ; H les fait revenir
  fitKeys();
}

GS.setMoney(); GS.refreshShop();
if (GS.levOn) paintCar();
{ const sp = spawnPoint(); GS.P.x = sp.x; GS.P.z = sp.z; GS.P.yaw = sp.yaw; GS.camYaw = 0; GS.P.y = Math.max(surfaceAt(sp.x, sp.z), WATER); }
applyCamMode();

export function prepareMenu() {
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
