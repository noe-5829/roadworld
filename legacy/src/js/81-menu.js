// ================= thèmes de l'interface par biome =================
// [peinture/accent, asphalte du panneau, asphalte foncé]
const THEMES = [   // [accent (blanc nacré / gris route, légèrement teinté par le biome), asphalte, asphalte foncé]
  ['#e4ebf0', '#1b1e21', '#121416'], ['#e2e9e6', '#1b1f1e', '#121514'], ['#ebe8dd', '#1e1f1d', '#141513'], ['#e6e9df', '#1c1f1d', '#131513'],
  ['#e3ebe4', '#1a1f1d', '#111514'], ['#f0e6cf', '#211f1a', '#171510'], ['#f2e4c4', '#221f1b', '#181510'], ['#efdccf', '#221e1b', '#171310'],
  ['#e3e7dc', '#1d1f1b', '#131512'], ['#ece9de', '#1e1f1d', '#141513'],
  ['#dde0e2', '#1b1d20', '#121315']      // 10 : ville (béton et bitume, un peu plus froid)
];
function applyTheme(b) {
  if (CITY.inside()) b = 10;
  const t = THEMES[b] || THEMES[2], st = document.documentElement.style;
  st.setProperty('--ac', t[0]); st.setProperty('--as', t[1]); st.setProperty('--as2', t[2]);
  $('biome').textContent = b === 10 ? 'Ville' : (BIOME_NAMES[b] || '');
}

// ================= écran d'accueil : un petit studio photo =================
const skyBg = scene.background;                   // couleur de ciel utilisée en jeu
const stage = new THREE.Group();
function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(s => gr.addColorStop(s[0], s[1]));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
{
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(165,182,212,.55)'], [0.4, 'rgba(100,116,146,.2)'], [1, 'rgba(60,70,90,0)']]), transparent: true, depthWrite: false, fog: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.01; stage.add(pool);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 9.4), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.9)'], [0.5, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, fog: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.02; stage.add(shade);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.8, 0.1, 64), useEnv(new THREE.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.55, metalness: 0.2 }), 0.25));
  plinth.position.y = -0.09; stage.add(plinth);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.74, 0.035, 8, 96), new THREE.MeshBasicMaterial({ color: 0x9a6a0c }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; stage.add(ring);
  car.add(stage);
}
const bgTex = (() => {
  const c = document.createElement('canvas'); c.width = 8; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#0d1015'); gr.addColorStop(0.55, '#1f2530'); gr.addColorStop(0.62, '#262d39'); gr.addColorStop(1, '#10131a');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 512);
  return new THREE.CanvasTexture(c);
})();

const MENU_VIEWS = ['Face', 'Profil', 'Arrière', 'Intérieur'];
const menu = { i: 0, t: 0, clock: 0, auto: true };
function setWorldVisible(v) { worldOn = v; skyGroup.visible = v; water.visible = v; }
function menuSky() {
  hemi.color.set(0x8296bd); hemi.groundColor.set(0x1b1d22); hemi.intensity = 0.55;
  sun.color.set(0xfff0dc); sun.intensity = 1.6; head.intensity = 0;
}
function setMenuView(i) {
  menu.i = i; menu.t = 0;
  interior.visible = i === 3; ext.visible = i !== 3;
  if (i === 3) { car.add(camera); camera.position.set(-0.4, 1.25, 0.4); camera.rotation.set(0, 0, 0); drawCluster(0, 100, false, money); }
  else scene.add(camera);
  camera.fov = i === 3 ? 74 : 30; camera.updateProjectionMatrix();
  Array.from($('tabs').children).forEach((b, k) => b.classList.toggle('on', k === i));
}
function updateMenu(dt) {
  menu.t += dt; menu.clock += dt;
  const cp = car.position;
  sun.position.set(cp.x - 7, cp.y + 8, cp.z - 9); sun.target.position.copy(cp);
  if (menu.auto && menu.t > 6) setMenuView((menu.i + 1) % 4);
  if (menu.i === 3) { camera.rotation.y = Math.sin(menu.clock * 0.4) * 0.3; camera.rotation.x = -0.1; return; }
  const base = [Math.PI + 0.62, Math.PI / 2 + 0.18, 0.62][menu.i];
  const a = base + Math.sin(menu.clock * 0.35) * 0.16, r = [9.4, 8.8, 9.4][menu.i], h = [2.1, 1.2, 2.1][menu.i];
  camera.position.set(cp.x + Math.sin(a) * r, cp.y + h, cp.z + Math.cos(a) * r);
  camera.lookAt(cp.x, cp.y + 0.62, cp.z);
}
function screenRect() {
  const r = $('screen').getBoundingClientRect(), b = 12;
  return { x: Math.round(r.left + b), y: Math.round(r.top + b), w: Math.max(2, Math.round(r.width - 2 * b)), h: Math.max(2, Math.round(r.height - 2 * b)) };
}

// ================= préchauffage : tout est compilé et envoyé au GPU avant le premier « Jouer » =================
function warmup() {
  const tmp = [];
  const keep = o => { o.position.set(0, -500, 0); scene.add(o); tmp.push(o); return o; };
  for (const t of ['hatch', 'taxi', 'sport', 'pickup', 'van', 'ambulance', 'bus', 'truck']) keep(makeTrafficCar(t, 0xc0392b).g);
  const an = makeAnimal('deer'); keep(an.g);
  const au = new THREE.Mesh(auraGeo, auraMats[1]); an.g.add(au);
  keep(makeBrainrot().g); keep(makeGabriel().g); keep(makeBoss().g);
  const met = new THREE.Mesh(meteorGeo, meteorMat); scene.add(met); keep(met);
  createExplosion(0, -500, 0, 1, false); bleed(0, -500, 0, 0.3, 0, 0); puff(0, -500, 0);
  // tout visible, rien ne doit être éliminé pendant ce rendu
  worldOn = true; setWorldVisible(true);
  scene.background = skyBg; setEnv(envDay, 1); updateSky(0);
  interior.visible = true; ext.visible = true; stage.visible = true;
  for (const c of chunks.values()) { c.group.visible = true; for (const o of c.group.children) { o.frustumCulled = false; o.visible = true; if (o.isInstancedMesh) o.castShadow = true; } }
  flushParticles(0, 0);
  renderer.compile(scene, camera);
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2); renderer.setViewport(0, 0, 2, 2);
  renderer.render(scene, camera);
  // état « accueil »
  setWorldVisible(false); scene.background = bgTex; setEnv(envStudio, 1); menuSky();
  renderer.render(scene, camera);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  for (const c of chunks.values()) for (const o of c.group.children) if (!o.isInstancedMesh) o.frustumCulled = true;
  for (const o of tmp) { scene.remove(o); }
  clearParticles(); flushParticles(0, 0);
  interior.visible = menu.i === 3; ext.visible = menu.i !== 3;   // l'habitacle ne doit pas rester visible sur les vues extérieures
}

