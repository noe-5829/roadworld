// Flammes de capot (mission 6) : un objet fixé à la voiture, donc il suit le capot à la perfection, quelle que soit la vitesse.
// Plus de particules lâchées dans le monde, plus de sphère qui grossit : des langues de feu dessinées (texture générée, sans fichier),
// en fusion additive, qui vacillent. Allumées par la survie (GS.hoodFireLevel : 0 éteint … 1 brasier).
import { GS } from '../engine/shared.js';

const TONGUES = 7;
let group = null, tongues = null, light = null;

function flameTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  // silhouette d'une langue : large à la base, pointe recourbée
  g.beginPath(); g.moveTo(64, 250);
  g.bezierCurveTo(8, 230, 14, 150, 52, 112);
  g.bezierCurveTo(46, 150, 62, 150, 74, 100);
  g.bezierCurveTo(92, 66, 70, 36, 82, 4);
  g.bezierCurveTo(118, 56, 124, 120, 120, 170);
  g.bezierCurveTo(118, 226, 96, 244, 64, 250);
  g.closePath();
  const gr = g.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0.0, '#fffbe0'); gr.addColorStop(0.22, '#ffe45a'); gr.addColorStop(0.5, '#ff9a14');
  gr.addColorStop(0.8, '#e83a0a'); gr.addColorStop(1.0, 'rgba(120,10,0,0)');
  g.fillStyle = gr; g.shadowColor = '#ff7a00'; g.shadowBlur = 14; g.fill();
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function createHoodFire(car) {
  group = new THREE.Group();
  group.visible = false;
  const tex = flameTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);        // pivot en bas de la langue
  tongues = [];
  for (let i = 0; i < TONGUES; i++) {
    const t = new THREE.Group();
    const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat);
    b.rotation.y = Math.PI / 2;                                                // deux plans croisés : visible sous tous les angles
    a.renderOrder = b.renderOrder = 5; a.frustumCulled = b.frustumCulled = false;
    t.add(a, b);
    // répartition sur le capot (repère voiture : avant = −z ; le capot va de z = −1,4 à −3,5)
    const u = i / (TONGUES - 1);
    t.position.set((u - 0.5) * 1.5 + (Math.random() - 0.5) * 0.15, 0.8, -1.7 - ((i * 0.618) % 1) * 1.5);
    t.userData = { ph: Math.random() * 6.28, sp: 7 + Math.random() * 6, h: 0.75 + Math.random() * 0.6, w: 0.55 + Math.random() * 0.25 };
    group.add(t); tongues.push(t);
  }
  light = new THREE.PointLight(0xff7a22, 0, 7, 2);
  light.position.set(0, 1.1, -2.4); group.add(light);
  car.add(group);
}

let T = 0;
export function updateHoodFire(dt, level, inside) {
  if (!group) return;
  if (level <= 0.001) { if (group.visible) { group.visible = false; light.intensity = 0; } return; }
  group.visible = true; T += dt;
  const k = inside ? 0.55 : 1;                                                 // vue intérieure : plus basses, pour ne pas boucher le paysage
  for (const t of tongues) {
    const d = t.userData, f = 0.78 + 0.22 * Math.sin(T * d.sp + d.ph) + 0.12 * Math.sin(T * d.sp * 2.3 + d.ph * 1.7);
    const h = d.h * (0.55 + 0.9 * level) * f * k;
    t.scale.set(d.w * (0.7 + 0.5 * level) * k, h, 1);
    t.rotation.z = Math.sin(T * d.sp * 0.6 + d.ph) * 0.18;                      // la langue vacille
    t.rotation.y = d.ph + T * 0.9;                                             // et tourne, pour que les plans croisés ne se voient jamais de chant
  }
  light.intensity = (0.8 + 1.6 * level) * (0.85 + 0.15 * Math.sin(T * 17));
}
