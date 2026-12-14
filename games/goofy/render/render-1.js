// Groupe de modules (10-rendering.js, 11-sky.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { createGoofySky } from '../sky/sky.js';

// ======== render/10-rendering.js ========
const ctx = host.ctx;                                  // le noyau, posé par game.js avant le chargement de ce module
// ================= rendu =================
export const QS = new URLSearchParams(location.search);
// Un seul renderer, celui du noyau (sortie sRGB, ombres, résolution adaptative). Goofy garde sa tonalité de la v17.
export const renderer = ctx.renderer;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.setClearColor(0x0d0f0e, 1);

export const scene = ctx.scene;
scene.background = new THREE.Color(0xb4d6ff);
scene.fog = new THREE.Fog(0xb9d9f5, 140, 720);
export const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1300);
scene.add(camera);
ctx.setCamera(camera);                                 // le noyau dessine avec cette caméra

// cartes d'environnement (reflets sur la carrosserie) peintes sur des canvas : aucune dépendance au GPU
function makeCube(draw) {
  const S = 128, faces = [];
  for (let f = 0; f < 6; f++) { const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d'), f, S); faces.push(c); }
  const t = new THREE.CubeTexture(faces);
  t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
  return t;
}
function vgrad(g, S, stops) { const gr = g.createLinearGradient(0, 0, 0, S); stops.forEach(s => gr.addColorStop(s[0], s[1])); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
// faces : 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
export const envDay = makeCube((g, f, S) => {
  if (f === 2) { vgrad(g, S, [[0, '#5d8fe0'], [1, '#8db7ee']]); return; }
  if (f === 3) { vgrad(g, S, [[0, '#343a2b'], [1, '#232820']]); return; }
  vgrad(g, S, [[0, '#6c9ee6'], [0.46, '#cfe3f6'], [0.5, '#e8f0f6'], [0.52, '#6d7561'], [1, '#2a2f23']]);
  if (f === 0 || f === 4) { const r = g.createRadialGradient(S * 0.72, S * 0.22, 2, S * 0.72, S * 0.22, S * 0.3); r.addColorStop(0, 'rgba(255,250,232,1)'); r.addColorStop(1, 'rgba(255,250,232,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); }
});
export const envStudio = makeCube((g, f, S) => {
  vgrad(g, S, f === 3 ? [[0, '#14171c'], [1, '#0c0e11']] : [[0, '#0b0d11'], [0.55, '#12151a'], [1, '#07080a']]);
  g.fillStyle = 'rgba(255,255,255,.92)';
  const rr = (x, y, w, h) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 6) : g.rect(x, y, w, h); g.fill(); };
  if (f === 2) rr(S * 0.2, S * 0.18, S * 0.6, S * 0.26);            // grande boîte à lumière au plafond
  if (f === 0) rr(S * 0.18, S * 0.12, S * 0.2, S * 0.62);           // bandes latérales
  if (f === 1) rr(S * 0.62, S * 0.12, S * 0.2, S * 0.62);
  if (f === 4) { g.fillStyle = 'rgba(190,215,255,.75)'; rr(S * 0.1, S * 0.3, S * 0.8, S * 0.1); }
  if (f === 5) { g.fillStyle = 'rgba(255,225,190,.65)'; rr(S * 0.1, S * 0.3, S * 0.8, S * 0.1); }
});
const envMats = [];
export function useEnv(m, k) { m.envMap = envDay; m.envMapIntensity = k; m.userData.ei = k; envMats.push(m); return m; }
export function setEnv(tex, scale) { for (const m of envMats) { m.envMap = tex; m.envMapIntensity = m.userData.ei * scale; } }

ctx.events.on('core:resize', () => {                   // le noyau a déjà redimensionné le renderer et la caméra
  if (GS.started) GS.vo.cur = -1;
});

// ciel, soleil, lumière hémisphérique et ombres : le ciel commun (voir sky/sky.js)
const gsky = createGoofySky(ctx, GS);
export const sky = gsky.sky, hemi = gsky.hemi, sun = gsky.sun, skyGroup = gsky.skyGroup, lightDir = gsky.lightDir;


// ======== ciel ========
GS.envScale = 1;
export function updateSky(dt) {
  gsky.tick(dt);
  const ei = 0.12 + 0.88 * GS.daylight;       // les reflets suivent la lumière du jour
  if (Math.abs(ei - GS.envScale) > 0.02) { GS.envScale = ei; setEnv(envDay, GS.envScale); }
}
