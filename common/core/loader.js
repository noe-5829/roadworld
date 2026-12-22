// Chargeur de ressources par manifeste. Chaque module déclare ses ressources (id « module/nom ») et les enregistre :
//   ctx.loader.register({ 'vehicles/sedan': { type: 'gltf', url: './sedan.glb' } }, import.meta.url);
// Types : 'gltf' | 'texture' | 'json' | 'audio'.
//   - texture : sRGB par défaut ; { data: true } pour une texture de données (normales, rugosité…) restée linéaire.
//   - audio   : décodé en AudioBuffer (ctx.audio.play(id) le joue).
//   - gltf    : GLTFLoader (r128) est chargé à la demande depuis vendor/three/GLTFLoader.js (aucune balise <script> à ajouter).
// Cache : une ressource n'est chargée qu'une fois. dispose(id) libère la mémoire GPU : ne l'appelle que lorsque plus aucune
// copie (loader.gltf(id)) n'est affichée, car les copies PARTAGENT géométries, matériaux et textures avec l'original.
const GLTF_URL = new URL('../../vendor/three/GLTFLoader.js', import.meta.url).href;
const MESHOPT_URL = new URL('../../vendor/meshopt/meshopt_decoder.js', import.meta.url).href;   // décodeur des .glb compressés (EXT_meshopt_compression)
const loadScript = (url) => new Promise((res) => { if (window.MeshoptDecoder) return res(); const s = document.createElement('script'); s.src = url; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
const newGLTFLoader = (THREE) => { const l = new THREE.GLTFLoader(); if (window.MeshoptDecoder) l.setMeshoptDecoder(window.MeshoptDecoder); return l; };
const CONCURRENCY = 4;

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {{getScene?:()=>THREE.Scene, getCamera?:()=>THREE.Camera, schedule?:(fn:Function,priority?:number)=>any, decodeAudio?:(buf:ArrayBuffer)=>Promise<AudioBuffer>}} [deps]
 */
export function createLoader(renderer, deps = {}) {
  const THREE = window.THREE;

  // Partage des images (demande docs/requests/10-socle-chargeur-textures.md) : une seule requête par URL d'image.
  // Les modèles d'une même famille référencent le même colormap.png : sans ce partage, chacun en redemande une copie,
  // en parallèle, et le cache ne sert pas. Patch unique de THREE.ImageLoader et THREE.ImageBitmapLoader (utilisés par
  // GLTFLoader et TextureLoader selon le navigateur). Une image terminée reste en mémoire : une image 512 px ≈ 1 Mo décodé,
  // quelques URL seulement. Un échec n'est pas gardé : il sera retenté.
  if (THREE && !THREE.__rwImageShare) {
    THREE.__rwImageShare = true;
    const images = new Map();                              // URL -> promesse de l'image (en cours ou terminée)
    for (const C of [THREE.ImageLoader, THREE.ImageBitmapLoader]) {
      if (!C || !C.prototype || typeof C.prototype.load !== 'function') continue;
      const orig = C.prototype.load;
      C.prototype.load = function (url, onLoad, onProgress, onError) {
        let p = images.get(url);
        if (!p) {
          p = new Promise((res, rej) => orig.call(this, url, res, undefined, rej));
          images.set(url, p);
          p.catch(() => images.delete(url));
        }
        p.then((img) => onLoad && onLoad(img), (e) => onError && onError(e));
        return null;
      };
    }
  }
  const registry = new Map();
  const promises = new Map();
  const values = new Map();
  const shared = new Map();                      // textures et objets partagés (clé libre)
  const texLoader = new THREE.TextureLoader();
  let gltfLoaderPromise = null;
  const maxAniso = renderer && renderer.capabilities ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;

  const describe = (e) => (e && e.message) || (e && e.type) || String(e);

  /** Charge vendor/three/GLTFLoader.js (script classique qui ajoute THREE.GLTFLoader) une seule fois. */
  function ensureGLTFLoader() {
    if (THREE.GLTFLoader && window.MeshoptDecoder) return Promise.resolve();
    if (!gltfLoaderPromise) {
      gltfLoaderPromise = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = GLTF_URL;
        s.onload = () => (THREE.GLTFLoader ? loadScript(MESHOPT_URL).then(res) : rej(new Error('GLTFLoader chargé mais THREE.GLTFLoader absent (mauvaise version ? il faut celui de three r128)')));
        s.onerror = () => rej(new Error('GLTFLoader introuvable : le fichier vendor/three/GLTFLoader.js manque (voir docs/requests/1-chef-gltfloader.md)'));
        document.head.appendChild(s);
      });
      gltfLoaderPromise.catch(() => { gltfLoaderPromise = null; });
    }
    return gltfLoaderPromise;
  }

  const fetchOk = (url, what) => fetch(url).then((r) => {
    if (!r.ok) throw new Error(what + ' introuvable (HTTP ' + r.status + ')');
    return r;
  });

  function start(id) {
    const e = registry.get(id);
    if (!e) return Promise.reject(new Error('ressource inconnue : « ' + id + ' » (pas enregistrée avec loader.register)'));
    let p;
    switch (e.type) {
      case 'texture':
        p = new Promise((res, rej) => texLoader.load(e.url, (t) => {
          try {                                     // une exception ici resterait muette et le chargement ne finirait jamais : on la transforme en échec
            if (!e.data) t.encoding = THREE.sRGBEncoding;
            t.anisotropy = maxAniso;
            t.name = id;                            // visible dans les outils de développement
            res(t);
          } catch (err) { rej(err); }
        }, undefined, () => rej(new Error('texture introuvable ou illisible'))));
        break;
      case 'json': p = fetchOk(e.url, 'fichier JSON').then((r) => r.json()); break;
      case 'audio':
        if (!deps.decodeAudio) { p = Promise.reject(new Error('audio indisponible')); break; }
        p = fetchOk(e.url, 'son').then((r) => r.arrayBuffer()).then((b) => deps.decodeAudio(b));
        break;
      case 'gltf':
        p = ensureGLTFLoader().then(() => new Promise((res, rej) => newGLTFLoader(THREE).load(e.url, res, undefined,
          (err) => rej(new Error('modèle introuvable ou illisible' + (err && err.message ? ' : ' + err.message : ''))))));
        break;
      default: return Promise.reject(new Error('type de ressource inconnu : « ' + e.type + ' »'));
    }
    return p.then((v) => { values.set(id, v); return v; },
      (err) => { throw new Error('Impossible de charger « ' + id + ' » (' + e.url + ') : ' + describe(err)); });
  }

  // Libère un objet Three (géométries, matériaux, textures) en évitant les doubles libérations.
  function disposeObject(root) {
    const seen = new Set();
    root.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (seen.has(m)) continue; seen.add(m);
        for (const k in m) { const v = m[k]; if (v && v.isTexture && !seen.has(v)) { seen.add(v); v.dispose(); } }
        m.dispose();
      }
    });
  }

  const api = {
    /** @param {Object<string,{type:string,url:string,data?:boolean}>} manifest  @param {string} baseUrl  URL de référence des chemins relatifs */
    register(manifest, baseUrl = location.href) {
      for (const [id, e] of Object.entries(manifest)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
    },
    has: (id) => registry.has(id),

    /**
     * Charge des ressources (4 à la fois). onProgress(p 0..1, id) après chacune.
     * Si certaines échouent, toutes les autres sont quand même chargées puis une Error liste les échecs (en français).
     */
    async load(ids, onProgress) {
      const list = [...new Set(ids)];
      let n = 0, next = 0; const errors = [];
      const worker = async () => {
        while (next < list.length) {
          const id = list[next++];
          if (!promises.has(id)) promises.set(id, start(id));
          try { await promises.get(id); } catch (e) { promises.delete(id); errors.push(e.message); }
          if (onProgress) onProgress(++n / list.length, id);
        }
      };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, list.length) }, worker));
      if (errors.length) throw new Error(errors.join('\n'));
    },
    get: (id) => values.get(id),
    texture: (id) => values.get(id),
    json: (id) => values.get(id),
    /** Copie indépendante de la scène d'un modèle glTF déjà chargé (géométries et matériaux partagés). */
    gltf(id) { const v = values.get(id); return v ? v.scene.clone(true) : null; },
    /** Animations (THREE.AnimationClip[]) d'un modèle glTF chargé. */
    animations(id) { const v = values.get(id); return v ? v.animations : []; },

    /**
     * Préchauffe un objet AVANT qu'on le voie : compile ses shaders (ceux de l'écran ET ceux des ombres), envoie ses textures
     * et géométries au GPU. L'objet est dessiné une fois dans un carré de 2×2 pixels, SEUL (le reste de la scène est masqué
     * un instant), avec les lumières et le brouillard de la vraie scène : ce sont donc exactement les mêmes shaders que le
     * vrai rendu (un dessin dans une cible hors écran en compilerait d'autres). Tout est remis en l'état dans la foulée.
     * Les enfants masqués de l'objet (niveaux de détail, flammes, états de dégâts) sont aussi préchauffés.
     * Coût : une mise à jour des matrices de la scène + un dessin minuscule → à faire au chargement ou en tâche de fond.
     * @param {THREE.Object3D} object3D  @param {THREE.Camera} [camera] (défaut : ctx.camera)
     * @param {{scene?:THREE.Scene, shadows?:boolean}} [o]  shadows:false = ne pas préchauffer les shaders d'ombre
     */
    warm(object3D, camera, o = {}) {
      const scene = o.scene || (deps.getScene && deps.getScene());
      const cam = camera || (deps.getCamera && deps.getCamera());
      if (!renderer || !object3D || !scene || !cam) return;

      // 1. L'objet doit être dans la scène (pour ses lumières) ; on l'y met un instant s'il n'y est pas.
      let inScene = false;
      for (let p = object3D; p; p = p.parent) if (p === scene) { inScene = true; break; }
      const oldParent = inScene ? null : object3D.parent;
      const oldIndex = oldParent ? oldParent.children.indexOf(object3D) : -1;
      if (!inScene) scene.add(object3D);

      // 2. On masque tout ce qui se dessine ailleurs ; on force à visible l'objet et ses ancêtres, sans culling.
      const mine = new Set(); object3D.traverse((m) => mine.add(m));
      const touched = [];                                       // [objet, ancienne visibilité]
      const culled = [];
      scene.traverse((m) => {
        const drawable = m.isMesh || m.isLine || m.isPoints || m.isSprite;
        if (mine.has(m)) { if (!m.visible) { touched.push(m, false); m.visible = true; } if (m.frustumCulled) { culled.push(m); m.frustumCulled = false; } }
        else if (drawable && m.visible) { touched.push(m, true); m.visible = false; }
      });
      for (let p = object3D.parent; p && p !== scene; p = p.parent) if (!p.visible) { touched.push(p, false); p.visible = true; }

      // 3. Dessin 2×2 pixels sur la cible courante (écran), puis tout est restauré.
      const vp = shared.get('rw:warm-vp') || shared.set('rw:warm-vp', [new THREE.Vector4(), new THREE.Vector4()]).get('rw:warm-vp');
      renderer.getViewport(vp[0]); renderer.getScissor(vp[1]);
      const scissorTest = renderer.getScissorTest();
      const shadowMap = renderer.shadowMap;
      const prevShadowUpdate = shadowMap.needsUpdate;
      try {
        object3D.updateMatrixWorld(true);
        renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2); renderer.setViewport(0, 0, 2, 2);
        if (o.shadows !== false && shadowMap.enabled && !shadowMap.autoUpdate) shadowMap.needsUpdate = true;
        renderer.render(scene, cam);
      } finally {
        renderer.setViewport(vp[0].x, vp[0].y, vp[0].z, vp[0].w);
        renderer.setScissor(vp[1].x, vp[1].y, vp[1].z, vp[1].w);
        renderer.setScissorTest(scissorTest);
        if (!shadowMap.autoUpdate) shadowMap.needsUpdate = prevShadowUpdate;
        for (let i = touched.length - 2; i >= 0; i -= 2) touched[i].visible = touched[i + 1];
        for (const m of culled) m.frustumCulled = true;
        if (!inScene) {
          scene.remove(object3D);
          if (oldParent) { oldParent.add(object3D); const k = oldParent.children.indexOf(object3D); if (oldIndex >= 0 && k !== oldIndex) { oldParent.children.splice(k, 1); oldParent.children.splice(oldIndex, 0, object3D); } }
        }
      }
    },
    /** Préchauffe plusieurs objets, un par image (budget perf.schedule). Promesse résolue à la fin ; onProgress(0..1). */
    warmMany(objects, camera, onProgress) {
      return new Promise((resolve) => {
        const list = objects.slice(); const total = list.length || 1;
        if (!list.length) return resolve();
        const step = () => {
          const o = list.shift();
          try { api.warm(o, camera); } catch (e) { console.warn('[roadworld] préchauffage ignoré :', e); }
          if (onProgress) onProgress(1 - list.length / total);
          if (!list.length) resolve(); else if (deps.schedule) deps.schedule(step, 5); else setTimeout(step, 0);
        };
        if (deps.schedule) deps.schedule(step, 5); else setTimeout(step, 0);
      });
    },

    /** Objet partagé par clé (textures, matériaux, géométries communes) : créé une fois par factory(), jamais en double. */
    shared(key, factory) { if (!shared.has(key)) shared.set(key, factory()); return shared.get(key); },
    /** Texture de halo : disque à dégradé radial blanc → transparent (pour sprites de flammes, phares, lueurs). Partagée. */
    radialGradient(size = 64) {
      return api.shared('rw:radial:' + size, () => {
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d'), r = size / 2;
        const grad = g.createRadialGradient(r, r, 0, r, r, r);
        grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.4, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad; g.fillRect(0, 0, size, size);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
      });
    },

    /** Libère une ressource (GPU compris) et la retire du cache : elle sera rechargée au prochain load(). */
    dispose(id) {
      const v = values.get(id);
      if (v) {
        if (v.isTexture) v.dispose(); else if (v.scene) disposeObject(v.scene);
      }
      values.delete(id); promises.delete(id);
    },
    /** Libère tout (changement de monde). */
    disposeAll() {
      for (const id of [...values.keys()]) api.dispose(id);
      for (const v of shared.values()) if (v && v.dispose) v.dispose();
      shared.clear();
    },
    /** Libère géométries, matériaux et textures d'un objet Three qui a les SIENS. Ne l'appelle pas sur une copie loader.gltf(id) : elle partage les siens avec le cache. */
    disposeObject,
    /** Ids chargés et nombre d'objets partagés (diagnostic). */
    stats: () => ({ loaded: values.size, shared: shared.size }),
  };
  return api;
}
