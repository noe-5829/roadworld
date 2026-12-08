// Feux arrière : deux blocs rouges (plus vifs au freinage, un peu allumés la nuit) et deux feux de recul blancs, avec un halo
// en sprite (pas de lumière dynamique). Placés d'après la boîte englobante du modèle, donc valables pour tous les véhicules.
// Si le véhicule fournit déjà ses feux (userData.taillights), on ne double pas.
export function attachTaillights(ctx, group) {
  const THREE = ctx.THREE;
  if (group.userData && group.userData.taillights) return { update() {} };
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3());
  const w = Math.max(1.2, size.x), y = box.min.y + size.y * 0.52, z = box.max.z + 0.02, sx = w * 0.36;
  const red = new THREE.MeshBasicMaterial({ color: 0x6d1010 }), white = new THREE.MeshBasicMaterial({ color: 0x8a8a86 });
  const lamps = [], halos = [];
  const glow = ctx.loader && ctx.loader.radialGradient ? ctx.loader.radialGradient(64) : null;
  for (const s of [-1, 1]) {
    const L = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, 0.13, 0.06), red); L.position.set(s * sx, y, z); group.add(L); lamps.push(L);
    const Wh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.09, 0.09, 0.06), white); Wh.position.set(s * (sx - w * 0.16), y - 0.02, z); group.add(Wh);
    if (glow) {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff2a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      h.position.set(s * sx, y, z + 0.12); h.scale.setScalar(0.9); group.add(h); halos.push(h);
    }
  }
  const lit = { red: new THREE.Color(0xff3326), dim: new THREE.Color(0x6d1010), run: new THREE.Color(0xb01a14), white: new THREE.Color(0xfbfaf2), off: new THREE.Color(0x8a8a86) };
  return {
    /** braking : frein ou frein à main ; reversing : marche arrière ; night : 0 (jour) … 1 (nuit). */
    update(braking, reversing, night) {
      red.color.copy(braking ? lit.red : night > 0.35 ? lit.run : lit.dim);
      white.color.copy(reversing ? lit.white : lit.off);
      const o = braking ? 0.85 : reversing ? 0.35 : night > 0.35 ? 0.3 : 0, sc = braking ? 1.1 : 0.8;
      for (const h of halos) { h.material.opacity = o; h.material.color.set(reversing && !braking ? 0xfff6e0 : 0xff2a1a); h.scale.setScalar(sc); h.visible = o > 0; }
      for (const l of lamps) l.scale.y = braking ? 1.25 : 1;
    },
  };
}

// Faisceaux des phares : deux cônes lumineux transparents (additifs) qui se voient la nuit, et surtout dans la pluie ou le brouillard.
// Pas de lumière dynamique ici (celle du jeu éclaire la route) : 2 appels de rendu seulement.
let beamTex = null;
export function attachBeams(ctx, group) {
  const THREE = ctx.THREE;
  if (!beamTex) {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);       // v = 1 (pointe, au phare) en haut du canvas : clair → v = 0 (large bout) : transparent
    gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#262626'); gr.addColorStop(1, '#fff');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    beamTex = new THREE.CanvasTexture(cv);
  }
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3());
  const L = 26, R = 4.2, mat = new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0, alphaMap: beamTex, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
  const geo = new THREE.ConeGeometry(R, L, 14, 1, true); geo.translate(0, -L / 2, 0); geo.rotateX(Math.PI / 2);
  const sx = Math.max(1.2, size.x) * 0.3, y = box.min.y + size.y * 0.42, z = box.min.z - 0.05;
  const cones = [-1, 1].map((s) => { const m = new THREE.Mesh(geo, mat); m.position.set(s * sx, y, z); m.rotation.x = 0.04; m.renderOrder = 3; m.frustumCulled = false; group.add(m); return m; });
  return {
    /** night : 0..1 ; haze : 0..1 (pluie, brouillard). */
    update(night, haze) {
      const o = night > 0.4 ? Math.min(1, (night - 0.4) * 2) * (0.05 + 0.16 * haze) : 0;
      mat.opacity = o; for (const c of cones) c.visible = o > 0.004;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
