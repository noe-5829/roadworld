// Porté de legacy/src/js/81-menu.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { auraGeo, auraMats, makeAnimal } from '../animals/52-animals.js';
import { makeBoss, makeBrainrot, makeGabriel, meteorGeo, meteorMat } from '../bosses/61-entities.js';
import { bleed, clearParticles, flushParticles, puff } from '../fx/51-particles.js';
import { $, save } from '../player/30-state.js';
import { camera, envDay, hemi, renderer, scene, setEnv, sun } from '../render/10-rendering.js';
import { skyGroup, updateSky } from '../render/11-sky.js';
import { makeTrafficCar } from '../traffic/50-traffic.js';
import { BIOME_NAMES } from '../world/00-core.js';
import { chunks, water } from '../world/22-chunks.js';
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
  keep(makeBrainrot().g); keep(makeGabriel().g); keep(makeBoss().g);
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

