// Petite scène à part : un véhicule ou un personnage qui tourne, pour le garage, les fiches et l'écran-titre.
// Un seul rendu GPU supplémentaire pour toute la page (release() le garde : en recréer un à chaque ouverture faisait fuir la mémoire,
// docs/requests/12-arcade-garage-rendu-fuite.md). Vignettes figées en canvas 2D : aucun rendu en continu hors de ces écrans.
import { createVehicle } from '../../../common/vehicles/index.js';
import { materials } from '../gfx/voxel.js';
import { personGeo } from '../gfx/people.js';

export function createStage(ctx) {
  const THREE = ctx.THREE;
  let canvas = null, r = null;                       // créés au premier ensure(), puis réutilisés
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 640 / 440, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa5b5, 0.95)); const sun = new THREE.DirectionalLight(0xffffff, 0.95); sun.position.set(-6, 10, 8); scene.add(sun);
  const holder = new THREE.Group(); scene.add(holder);
  let cur = null, spin = 0.6, curKey = '', mv = null;
  const mats = () => materials();
  function clear() { while (holder.children.length) holder.remove(holder.children[0]); }
  /** Cadre la caméra sur un objet de dimensions (l, w, h) : distance d'après la diagonale, vue trois quarts. */
  function fit(l, w, h, aspect, tight) {
    cam.aspect = aspect; cam.updateProjectionMatrix();
    const diag = Math.hypot(l, w), d = tight ? Math.max(diag * 1.12, h * 2.3) : Math.max(diag * (aspect > 1.6 ? 1.75 : 1.5), h * 3.2);
    cam.position.set(d * 0.55, d * 0.42 + h * 0.2, d * 0.8); cam.lookAt(0, h * 0.38, 0);
  }
  /** Cadre un personnage sur sa taille réelle (chapeau compris) : il remplit la hauteur de l'image. */
  function frame(obj, aspect) {
    const box = new THREE.Box3().setFromObject(obj), h = box.max.y - box.min.y, mid = (box.max.y + box.min.y) / 2;
    cam.aspect = aspect; cam.updateProjectionMatrix();
    const d = (h * 0.62) / Math.tan((cam.fov * Math.PI) / 360);
    cam.position.set(d * 0.45, mid + d * 0.2, d * 0.87); cam.lookAt(0, mid, 0);
  }
  const api = {
    get canvas() { return canvas; },
    /** Crée le rendu supplémentaire si besoin (renvoie false sans GPU). */
    ensure() {
      if (r) return true;
      canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 440; canvas.className = 'ar-stage';
      try { r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { r = null; return false; }
      r.setClearColor(0x000000, 0); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(640, 440, false); r.outputEncoding = THREE.sRGBEncoding; return true;
    },
    /** Vide la scène (le rendu est conservé, les vignettes déjà dessinées restent). */
    release() { if (!r) return; if (mv) { mv.dispose(); mv = null; } clear(); cur = null; curKey = ''; },
    showVehicle(model, paint) {
      const k = 'v' + model + paint; if (k === curKey) return; curKey = k; clear();
      if (mv) { mv.dispose(); mv = null; }
      mv = createVehicle(ctx, { model, style: 'voxel', color: paint, detail: 'normal', halos: false, parent: false });
      mv.group.rotation.set(0, 0, 0); holder.add(mv.group);
      const d = mv.dims; fit(d.length, d.width, d.height, 640 / 440); cur = mv.group;
    },
    showPerson(look) {
      const k = 'p' + JSON.stringify(look); if (k === curKey) return; curKey = k; clear();
      if (mv) { mv.dispose(); mv = null; }
      const g = personGeo(look), body = new THREE.Mesh(g.body, mats().solid); holder.add(body);
      for (const s of [-1, 1]) { const l = new THREE.Mesh(g.leg, mats().solid); l.position.set(s * 0.17, 0.62, 0); l.geometry = g.leg; body.add(l); }
      cur = body; frame(body, 640 / 440);
    },
    render(dt) { if (!r || !cur) return; cur.rotation.y += dt * spin; r.render(scene, cam); },
    /** Vignette 2D figée (carrousel du garage : cadre 2:1). */
    thumb(model, paint, w = 256, h = 128) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      if (!api.ensure()) return c;
      const prev = curKey, rot = cur ? cur.rotation.y : 0; curKey = '';
      api.showVehicle(model, paint); cur.rotation.y = 0.78; const d = mv.dims; fit(d.length, d.width, d.height, w / h, true);
      r.setPixelRatio(1); r.setSize(w, h, false); r.render(scene, cam);
      c.getContext('2d').drawImage(canvas, 0, 0, w, h);
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(640, 440, false); fit(d.length, d.width, d.height, 640 / 440); curKey = ''; void prev; void rot;   // la scène contient la vignette : le prochain show() doit recharger
      return c;
    },
    /** Vignette 2D figée d'un personnage (grille de choix). */
    personThumb(look, w = 128, h = 128) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      if (!api.ensure()) return c;
      curKey = ''; api.showPerson(look); cur.rotation.y = 0.5; frame(cur, w / h);
      r.setPixelRatio(1); r.setSize(w, h, false); r.render(scene, cam);
      c.getContext('2d').drawImage(canvas, 0, 0, w, h);
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.setSize(640, 440, false); curKey = '';
      return c;
    },
    /** Rangée de véhicules pour l'écran-titre (dessinée sur un canvas 2D donné). */
    row(target, list) {
      const w = target.width, h = target.height, g = target.getContext('2d'); g.imageSmoothingEnabled = true; g.clearRect(0, 0, w, h);
      const n = list.length, cw = w / n;
      list.forEach((it, i) => { const t = api.thumb(it.model, it.paint, 256, 128); g.drawImage(t, i * cw - cw * 0.25, h * 0.05, cw * 1.5, cw * 0.75); });
    },
    dispose() { api.release(); },
  };
  return api;
}
