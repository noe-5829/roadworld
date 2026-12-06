// Petite scène à part (second rendu) : un véhicule ou un personnage qui tourne, pour le garage, les fiches et l'écran-titre.
import { createVehicle } from '../../../common/vehicles/index.js';
import { materials } from '../gfx/voxel.js';
import { personGeo } from '../gfx/people.js';

export function createStage(ctx) {
  const THREE = ctx.THREE, canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 440; canvas.className = 'ar-stage';
  let r;
  try { r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'low-power' }); } catch (e) { r = null; }
  if (r) { r.setClearColor(0x000000, 0); r.setPixelRatio(1); r.outputEncoding = THREE.sRGBEncoding; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 640 / 440, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa5b5, 0.95)); const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(-6, 10, 8); scene.add(sun);
  const holder = new THREE.Group(); scene.add(holder);
  let cur = null, spin = 0.6, curKey = '', mv = null;
  const mats = () => materials();
  function clear() { while (holder.children.length) holder.remove(holder.children[0]); }
  function fit(size) { const d = size * 2.05; cam.position.set(d * 0.6, d * 0.52, d * 0.85); cam.lookAt(0, size * 0.18, 0); }
  const api = {
    canvas, ok: !!r,
    showVehicle(model, paint) {
      const k = 'v' + model + paint; if (k === curKey) return; curKey = k; clear();
      if (mv) { mv.dispose(); mv = null; }
      mv = createVehicle(ctx, { model, style: 'voxel', color: paint, detail: 'normal', halos: false, parent: false });
      mv.group.rotation.set(0, 0, 0); holder.add(mv.group);
      const d = mv.dims; fit(Math.max(d.length, d.width * 1.4, d.height * 1.6)); cur = mv.group;
    },
    showPerson(look) {
      const k = 'p' + JSON.stringify(look); if (k === curKey) return; curKey = k; clear();
      const g = personGeo(look), body = new THREE.Mesh(g.body, mats().solid); holder.add(body);
      for (const s of [-1, 1]) { const l = new THREE.Mesh(g.leg, mats().solid); l.position.set(s * 0.17, 0, 0); body.add(l); }
      body.position.y = 0.62; body.children.forEach((l) => (l.position.y = 0)); body.position.y = 0.0; body.children.forEach((l) => (l.position.y = 0));
      fit(2.4); cur = body;
    },
    render(dt) { if (!r || !cur) return; cur.rotation.y += dt * spin; r.render(scene, cam); },
    /** Une vignette 2D figée (pour les carrousels). */
    thumb(model, paint, w = 160, h = 110) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      if (!r) return c;
      const prevKey = curKey, prevRot = cur ? cur.rotation.y : 0; curKey = ''; api.showVehicle(model, paint); cur.rotation.y = 0.9;
      r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); r.render(scene, cam);
      c.getContext('2d').drawImage(canvas, 0, 0, w, h);
      r.setSize(640, 440, false); cam.aspect = 640 / 440; cam.updateProjectionMatrix(); curKey = ''; void prevKey; if (cur) cur.rotation.y = prevRot;
      return c;
    },
    /** Rangée de véhicules pour l'écran-titre (dessinée sur un canvas 2D donné). */
    row(target, list) {
      if (!r) return;
      const w = target.width, h = target.height, g = target.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h);
      const n = list.length, cw = w / n;
      list.forEach((it, i) => { const t = api.thumb(it.model, it.paint, 192, 132); g.drawImage(t, i * cw - cw * 0.2, h * 0.1, cw * 1.4, cw * 1.4 * 132 / 192); });
    },
    dispose() { if (r) r.dispose(); },
  };
  return api;
}
