// Groupe de modules (10-rendering.js, 11-sky.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { DAY, DAY_PLAN, SKY_START, clamp, ss } from '../world/world-1.js';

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

export const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a5a3c, 0.7);
export const sun = new THREE.DirectionalLight(0xfff2dc, 1.45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 105, bottom: -105, near: 1, far: 620 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;
scene.add(hemi, sun, sun.target);


// ======== render/11-sky.js ========
// ---------- ciel (nuages dessinés dans le shader du dôme : aucun objet supplémentaire) ----------
export const skyGroup = new THREE.Group();
scene.add(skyGroup);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, sunAmt: { value: 1 },
    cloudCol: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 }
  },
  vertexShader: `varying vec3 vDir;
    void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt;
    uniform vec3 cloudCol; uniform float time;
    varying vec3 vDir;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), u.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), u.x), u.y); }
    float fb(vec2 p){ return 0.56 * nn(p) + 0.28 * nn(p * 2.07 + 7.1) + 0.16 * nn(p * 4.3 + 3.3); }
    void main(){
      vec3 d = normalize(vDir);
      float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
      vec3 c = mix(hor, top, t);
      float s = max(dot(d, normalize(sunDir)), 0.0);
      c += sunCol * (pow(s, 6.0) * 0.18 + pow(s, 48.0) * 0.5) * sunAmt;
      c += vec3(1.0, 0.96, 0.85) * smoothstep(0.9994, 0.9998, s) * sunAmt;
      if (d.y > 0.01) {
        vec2 cp = d.xz / (d.y + 0.16) * 1.5 + vec2(time * 0.006, time * 0.002);
        float n = fb(cp);
        float cov = smoothstep(0.52, 0.76, n);
        vec2 sl = normalize(sunDir.xz + 0.0001) * 0.07;
        float lit = clamp((n - fb(cp + sl)) * 5.0 + 0.62, 0.0, 1.0);
        vec3 cc = mix(cloudCol * vec3(0.66, 0.72, 0.86), cloudCol * 1.04, lit);
        c = mix(c, cc, cov * smoothstep(0.01, 0.2, d.y) * 0.96);
      }
      gl_FragColor = vec4(c, 1.0);
    }`
});
const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat);
dome.renderOrder = -10;
skyGroup.add(dome);

const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 16), new THREE.MeshBasicMaterial({ color: 0xe6ecfa, fog: false }));
skyGroup.add(moonMesh);

let starMat;
{
  const n = 800, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    arr[i * 3] = Math.cos(a) * s * 950; arr[i * 3 + 1] = u * 950; arr[i * 3 + 2] = Math.sin(a) * s * 950;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  skyGroup.add(new THREE.Points(g, starMat));
}

// halo atmosphérique du soleil
const haloCanvas = document.createElement('canvas');
haloCanvas.width = haloCanvas.height = 256;
const haloCtx = haloCanvas.getContext('2d');
const haloGrad = haloCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
haloGrad.addColorStop(0, 'rgba(255,244,218,0.9)');
haloGrad.addColorStop(0.12, 'rgba(255,220,170,0.34)');
haloGrad.addColorStop(0.42, 'rgba(255,190,135,0.10)');
haloGrad.addColorStop(1, 'rgba(255,190,135,0)');
haloCtx.fillStyle = haloGrad;
haloCtx.fillRect(0, 0, 256, 256);
const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(haloCanvas), color: 0xffffff, transparent: true,
  depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.42
}));
sunHalo.scale.set(190, 190, 1);
skyGroup.add(sunHalo);

const sunDir = new THREE.Vector3();
export const lightDir = new THREE.Vector3();
const COL = (r, g, b) => new THREE.Color(r, g, b);
const topDay = COL(0.2, 0.45, 0.92);
const horDay = COL(0.72, 0.85, 1.0);
const topDusk = COL(0.13, 0.27, 0.52);
const horDusk = COL(1.0, 0.58, 0.32);
const topNight = COL(0.01, 0.015, 0.05);
const horNight = COL(0.03, 0.05, 0.12);
const sunWhite = COL(1, 1, 1);
const sunOrange = COL(1, 0.62, 0.35);
const cloudNight = COL(0.1, 0.11, 0.18);
const cloudDay = COL(1, 1, 1);
const cloudDusk = COL(1, 0.66, 0.5);
const tmpTop = new THREE.Color();
const tmpHor = new THREE.Color();
const tmpCloud = new THREE.Color();
GS.daylight = 1;

// Angle du soleil au fil du cycle. Quatre moments clés (début d'aube, plein jour, début de crépuscule, nuit noire) sont reliés
// par une courbe douce (PCHIP) : le soleil ralentit en fin de journée, la nuit tombe en plusieurs minutes, sans à-coup de vitesse.
// Ils correspondent à daylight = 0 -> 1 (aube) et 1 -> 0 (tombée de la nuit) pour k = -0.08 + sin(a).
const SUN_KNOTS = (() => {
  const a0 = Math.asin(-0.07), a1 = Math.asin(0.33), TAU = 2 * Math.PI;
  const t = [0, DAY_PLAN.dawn, DAY_PLAN.dawn + DAY_PLAN.day, DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk];
  const a = [a0, a1, Math.PI - a1, Math.PI - a0];
  const X = [], Y = [];
  for (let c = -1; c <= 2; c++) for (let i = 0; i < 4; i++) { X.push(c * DAY + t[i]); Y.push(c * TAU + a[i]); }
  const n = X.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = X[i + 1] - X[i]; d[i] = (Y[i + 1] - Y[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return { X, Y, h, m };
})();
function sunAngle(tc) {
  const u = ((tc % DAY) + DAY) % DAY, K = SUN_KNOTS;
  let i = 4;                                                     // les 4 premiers points appartiennent au cycle précédent
  while (i < 7 && u >= K.X[i + 1]) i++;
  const s = (u - K.X[i]) / K.h[i], s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * K.Y[i] + (s3 - 2 * s2 + s) * K.h[i] * K.m[i] + (-2 * s3 + 3 * s2) * K.Y[i + 1] + (s3 - s2) * K.h[i] * K.m[i + 1];
}

export function updateSky(t) {
  const a = sunAngle(t + SKY_START);
  const k = -0.08 + Math.sin(a);
  sunDir.set(Math.cos(a) * 0.8, k, 0.55).normalize();
  GS.daylight = ss(-0.15, 0.25, k);
  const dusk = clamp(1 - Math.abs(k) / 0.35, 0, 1);

  tmpTop.copy(topNight).lerp(topDay, GS.daylight).lerp(topDusk, dusk * 0.6);
  tmpHor.copy(horNight).lerp(horDay, GS.daylight).lerp(horDusk, dusk * 0.85);
  const u = skyMat.uniforms;
  u.top.value.copy(tmpTop);
  u.hor.value.copy(tmpHor);
  u.sunDir.value.copy(sunDir);
  u.sunCol.value.copy(sunWhite).lerp(sunOrange, dusk);
  u.sunAmt.value = ss(-0.1, 0.1, k);
  u.time.value = t;
  tmpCloud.copy(cloudNight).lerp(cloudDay, GS.daylight).lerp(cloudDusk, dusk * 0.55);
  u.cloudCol.value.copy(tmpCloud);
  scene.background.copy(tmpHor);
  scene.fog.color.copy(tmpHor);

  hemi.color.copy(tmpTop).lerp(sunWhite, 0.35);
  hemi.intensity = 0.2 + 0.5 * GS.daylight;
  lightDir.copy(sunDir); lightDir.y = Math.max(lightDir.y, 0.25); lightDir.normalize();
  sun.intensity = 1.2 * GS.daylight;
  sun.color.copy(sunWhite).lerp(sunOrange, dusk);
  GS.head.intensity = (1 - GS.daylight) * 3.2;

  moonMesh.position.copy(sunDir).multiplyScalar(-700);
  sunHalo.position.copy(sunDir).multiplyScalar(690);
  sunHalo.material.opacity = 0.18 + GS.daylight * 0.34;
  moonMesh.visible = k < 0.15;
  starMat.opacity = clamp(1 - GS.daylight * 1.3, 0, 1);
  GS.updateWindows(GS.daylight);                 // les fenêtres des maisons s'allument à la tombée de la nuit
  const ei = 0.12 + 0.88 * GS.daylight;       // les reflets suivent la lumière du jour
  if (Math.abs(ei - GS.envScale) > 0.02) { GS.envScale = ei; setEnv(envDay, GS.envScale); }
}
GS.envScale = 1;

