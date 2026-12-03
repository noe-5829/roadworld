// Préchauffage : compiler les shaders, envoyer géométries et textures au GPU, pour TOUTES les caméras, derrière l'écran de chargement.
// La pause de ~3 s de la v17 au changement de vue venait de matériaux/textures créés au premier affichage de l'autre caméra.
//
//   await warmCameraModes(ctx, [
//     ctx.camera,                                            // vue arrière
//     { camera: camFront },                                  // vue avant
//     { camera: camInterior, enter: () => cockpit.visible = true, leave: () => cockpit.visible = false },  // intérieur
//     { camera: camIso },                                    // isométrique
//   ], [vehicle.group, cockpit]);                           // objets à préparer (déjà dans la scène ou non)
//
// Principe : on dessine la VRAIE scène (mêmes lumières, brouillard, ombres → mêmes programmes shader) dans une cible de 16×16 px,
// une fois par caméra, avec le culling désactivé pour que tout soit envoyé au GPU même hors champ. Rien n'apparaît à l'écran.
const nextTick = () => new Promise((r) => setTimeout(r, 0));

function textures(root, set) {
  root.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) for (const k in m) { const v = m[k]; if (v && v.isTexture) set.add(v); }
    if (o.isMesh && o.material && o.material.uniforms) for (const k in o.material.uniforms) { const v = o.material.uniforms[k].value; if (v && v.isTexture) set.add(v); }
  });
}

/**
 * @param {object} ctx
 * @param {Array<object|{camera:object, enter?:()=>void, leave?:()=>void}>} cameras  caméras à préparer
 * @param {object|object[]} [objects]  objets à préparer (ajoutés temporairement à la scène s'ils n'y sont pas ; rendus visibles le temps du préchauffage, puis remis tels quels)
 * @param {{onProgress?:(p:number)=>void, size?:number, reveal?:boolean}} [opts]  reveal:false pour ne pas forcer la visibilité
 * @returns {Promise<void>} résolue quand tout est prêt ; l'ignorer reste sans danger mais on perd la garantie « zéro pause »
 */
export async function warmCameraModes(ctx, cameras, objects, opts = {}) {
  const THREE = ctx.THREE, r = ctx.renderer, scene = ctx.scene;
  const list = (Array.isArray(objects) ? objects : objects ? [objects] : []).filter(Boolean);
  const views = (cameras && cameras.length ? cameras : [ctx.camera]).map((c) => (c.isCamera ? { camera: c } : c));
  const temp = list.filter((o) => !o.parent);                       // objets pas encore dans la scène
  temp.forEach((o) => scene.add(o));
  // objets cachés (habitacle, pièces d'une autre vue…) : rendus visibles le temps du préchauffage, sinon Three ne les compile pas
  const hidden = [];
  if (opts.reveal !== false) for (const o of list) o.traverse((n) => { if (!n.visible) { hidden.push(n); n.visible = true; } });

  // le culling est coupé pendant la préparation puis rétabli
  const culled = [];
  scene.traverse((o) => { if (o.frustumCulled === true) { culled.push(o); o.frustumCulled = false; } });

  // textures : envoi direct (évite le premier affichage lent)
  if (r.initTexture) { const set = new Set(); textures(scene, set); set.forEach((t) => r.initTexture(t)); }

  const size = opts.size || 16;
  let rt = null;
  try {
    rt = new THREE.WebGLRenderTarget(size, size);
    rt.texture.encoding = r.outputEncoding;                         // même encodage que l'écran → mêmes programmes shader (r128 le met dans la clé du programme)
  } catch (e) { rt = null; }
  const prevTarget = r.getRenderTarget();
  const prevAuto = r.shadowMap.autoUpdate;
  try {
    for (let i = 0; i < views.length; i++) {
      const v = views[i];
      if (v.enter) v.enter();
      try {
        // met à jour les matrices puis dessine (ou, sans cible de rendu, compile seulement)
        scene.updateMatrixWorld(true);
        if (rt) {
          r.shadowMap.needsUpdate = true;                           // compile aussi les matériaux de profondeur des ombres
          r.setRenderTarget(rt);
          r.render(scene, v.camera);
          r.setRenderTarget(prevTarget);
        } else r.compile(scene, v.camera);
      } finally { if (v.leave) v.leave(); }
      if (opts.onProgress) opts.onProgress((i + 1) / views.length);
      await nextTick();                                             // laisse respirer le navigateur entre deux caméras
    }
  } finally {
    r.setRenderTarget(prevTarget);
    r.shadowMap.autoUpdate = prevAuto;
    if (rt) rt.dispose();
    culled.forEach((o) => { o.frustumCulled = true; });
    hidden.forEach((n) => { n.visible = false; });
    temp.forEach((o) => scene.remove(o));
  }
}
