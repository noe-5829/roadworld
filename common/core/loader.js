// Chargeur de ressources par manifeste. Chaque module déclare ses ressources (id « module/nom ») et les enregistre.
// Types : 'texture' | 'json' | 'gltf' (GLTFLoader doit être dans vendor/three/GLTFLoader.js, voir mission 1).
export function createLoader(renderer) {
  const THREE = window.THREE;
  const registry = new Map();
  const promises = new Map();
  const values = new Map();
  const tex = new THREE.TextureLoader();

  function start(id) {
    const e = registry.get(id);
    if (!e) return Promise.reject(new Error('ressource inconnue : ' + id));
    let p;
    if (e.type === 'texture') p = new Promise((res, rej) => tex.load(e.url, res, undefined, rej));
    else if (e.type === 'json') p = fetch(e.url).then((r) => r.json());
    else if (e.type === 'gltf') {
      if (!THREE.GLTFLoader) return Promise.reject(new Error('GLTFLoader absent (vendor/three/GLTFLoader.js)'));
      p = new Promise((res, rej) => new THREE.GLTFLoader().load(e.url, res, undefined, rej));
    } else return Promise.reject(new Error('type de ressource inconnu : ' + e.type));
    return p.then((v) => { values.set(id, v); return v; });
  }

  const api = {
    /** @param {Object<string,{type:string,url:string}>} manifest  @param {string} baseUrl  URL de référence des chemins relatifs */
    register(manifest, baseUrl = location.href) {
      for (const [id, e] of Object.entries(manifest)) registry.set(id, { ...e, url: new URL(e.url, baseUrl).href });
    },
    async load(ids, onProgress) {
      let n = 0;
      for (const id of ids) {
        if (!promises.has(id)) promises.set(id, start(id));
        await promises.get(id);
        if (onProgress) onProgress(++n / ids.length, id);
      }
    },
    get: (id) => values.get(id),
    texture: (id) => values.get(id),
    /** Copie indépendante de la scène d'un modèle glTF déjà chargé. */
    gltf(id) { const v = values.get(id); return v ? v.scene.clone(true) : null; },
    /** Compile les shaders et envoie les textures au GPU AVANT que l'objet ne soit vu (évite les à-coups). */
    warm(object3D, camera) {
      if (!renderer || !object3D) return;
      const scene = new THREE.Scene();
      scene.add(object3D);
      renderer.compile(scene, camera);
      scene.remove(object3D);
    },
  };
  return api;
}
