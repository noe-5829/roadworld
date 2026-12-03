// ================= démarrage =================
let last = performance.now(), curPR = MAX_PR, fpsAcc = 0, fpsN = 0, playT = 0;
function adaptRes(raw) {                          // résolution dynamique : ne fait que baisser, jamais de va-et-vient
  if (!started || QS.has('fixedpr')) return;
  playT += raw;
  if (playT < 3 || raw > 0.15) return;
  fpsAcc += raw; fpsN++;
  if (fpsN < 70) return;
  const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0;
  if (avg > 0.0235 && curPR > 0.8) { curPR = Math.max(0.8, curPR - 0.15); renderer.setPixelRatio(curPR); renderer.setSize(innerWidth, innerHeight); }
}
function draw() {
  if (started) { renderer.render(scene, camera); return; }
  const r = screenRect(), y = innerHeight - r.y - r.h;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.setClearColor(0x0d0f0e, 1);            // (un fond en texture ne remet pas la couleur d'effacement)
  renderer.clear();                               // fond de la page
  renderer.setScissorTest(true);
  renderer.setViewport(r.x, y, r.w, r.h); renderer.setScissor(r.x, y, r.w, r.h);
  camera.aspect = r.w / r.h; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
// Rien ne tourne en arrière-plan : onglet caché ou fenêtre sans le focus -> simulation, rendu et son à l'arrêt.
let paused = false, menuTick = 0;
function setPaused(p) {
  if (p === paused) return;
  paused = p;
  if (actx) { try { p ? actx.suspend() : actx.resume(); } catch (e) {} }
  if (started) { if (p) showHint('En pause · reviens dans la fenêtre pour reprendre', 600000); else $('hint').style.opacity = 0; }
  last = performance.now();
}
const shouldPause = () => document.hidden || !document.hasFocus();
document.addEventListener('visibilitychange', () => setPaused(shouldPause()));
addEventListener('blur', () => setPaused(true));
addEventListener('focus', () => setPaused(shouldPause()));
function frame(now) {
  if (paused) { requestAnimationFrame(frame); return; }
  if (!started && (menuTick ^= 1)) { requestAnimationFrame(frame); return; }   // accueil : 30 images/s suffisent (batterie)
  const raw = (now - last) / 1000, dt = Math.min(0.033, raw); last = now;
  if (started) step(dt); else time += dt * 0.3;
  processChunks(started ? (flying || dashing ? 2 : 1) : 0);
  refreshChunks(false);
  if (started) updateSky(time); else menuSky();
  syncScene(dt);
  updateViewOffset(dt);
  if (started) updateHud(); else updateMenu(dt);
  adaptRes(raw);
  draw();
  requestAnimationFrame(frame);
}

function startGame() {
  if (started) return;
  started = true;
  resetDamage();
  $('start').style.display = 'none'; document.body.classList.add('playing');
  setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, envScale);
  stage.visible = false;
  camera.aspect = innerWidth / innerHeight;
  camMode = 1; applyCamMode();
  camera.fov = 64; camera.updateProjectionMatrix();
  applyTheme(curBiome >= 0 ? curBiome : 2);
  vo.cur = 0; vo.tgt = panelPx(); vo.dirty = true;
  hudOn = true; requestAnimationFrame(() => $('hud').classList.remove('off'));
  fitKeys();
  startAudio();
}

setMoney(); refreshShop();
// « Nouvelle partie » : n'apparaît que s'il y a une progression à effacer ; deux clics à trois secondes d'écart pour confirmer
{
  const ng = $('newgame'); let ngT = -9e9;
  if (hasProgress()) ng.hidden = false;
  ng.onclick = () => {
    const now = performance.now();
    if (now - ngT < 3000) { wiping = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); return; }
    ngT = now; ng.textContent = 'Tout effacer ? Clique encore';
    setTimeout(() => { if (performance.now() - ngT >= 2990) ng.textContent = 'Nouvelle partie'; }, 3000);
  };
}
$('akills').textContent = animalsKilled; $('kills').textContent = carsDestroyed; $('pkills').textContent = CITY.pedKills(); $('ckills').textContent = copsKilled;
if (levOn) paintCar();
P.x = 0; P.z = 0; P.yaw = 0; camYaw = 0;
P.y = Math.max(surfaceAt(0, 0), WATER);
applyCamMode();
window.__rd = { People: { buildPerson, animatePerson, setPersonLOD, pedLook, LOOK_PLAYER, LOOK_COP, LOOK_SWAT, personMat }, V17: { spawnCop, setHeat: n => { heat = n; lastCrime = time; }, copsKilled: () => copsKilled, hurtCop, kk, keys, cruise: () => cruise, hp: () => carHp, maxHp: maxCarHp, footHp: () => footHp, heat: () => heat, stars: heatStars, over: () => gameOver, onFoot: () => onFoot, PK, cops, officers, hurt: hurtPlayer, kill: killPlayer, respawn, toggleCar, callCar, repairCost, armor: () => armorOn, engine: () => engineOn, cannon: () => cannonOn, lev: () => levOn, save, heatAdd, deathT: () => deathT, cn: CN, missiles, buyCannon, buyLeviathan, mk: makeTrafficCar }, rebuild: () => { refreshChunks(true); while (pending.length) processChunks(40); }, S: { TPL, getTpl, genSites, chunkBlockers, bakeChunkStructures, structMat, winMat, signMat, signTex, K, SITES, windmillBlades, roadX, roadWd, updateWindows, surfaceAt, heightAt }, dents, carCrash, resetDamage, dentA, dentB, gab: () => [!!gabTex, gabFaces.length, gabAspect], GEO, leafTint, mulberry32, THEMES, pools: { fire, glow, smoke, blood, splat }, buildChunk, biome: (x, z) => { biomeAt(x, z); return Array.from(BW); }, car, setWings: k => { wingK = k; updateWings(0, k > 0.5); }, setTime: v => { time = v; }, P, traffic, animals, chunks, ents, renderer, scene, camera, getState: () => ({ cruise, started, curBiome, traveled, hudOn, flying, dashing, money, camMode }), frame, step, setMenuView, setMode, buyShop, addMoney, SHOP, keys, kk, setMoneyTo: v => { money = v; setMoney(); }, settings: () => ({ cruise, flying, dashing, hudOn, camMode, nitOn, money }) };

setTimeout(() => {
  refreshChunks(true);
  while (pending.length) processChunks(40);
  const tabs = $('tabs');
  MENU_VIEWS.forEach((n, i) => {
    const b = document.createElement('button'); b.textContent = n;
    b.onclick = () => { menu.auto = false; setMenuView(i); };
    tabs.appendChild(b);
  });
  applyTheme(2); setMenuView(0);
  warmup();
  const btn = $('play');
  btn.disabled = false; btn.textContent = 'Jouer';
  btn.onclick = startGame;
  requestAnimationFrame(t => { last = t; frame(t); });
}, 60);
