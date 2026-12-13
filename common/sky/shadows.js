// Ombres : UNE seule lumière éclaire (le soleil, puis la lune la nuit : la même lumière, pour ne jamais recompiler les matériaux),
// mais DEUX cartes d'ombre aux paliers moyen et haut : une zone PROCHE très fine (≈ 40 m autour du joueur, 2048) et une zone LARGE (60 à 130 m).
// La carte proche est portée par une seconde lumière à intensité zéro (`rig.near`) : elle ne sert qu'à fabriquer sa carte d'ombre ; le calcul
// d'ombre des matériaux (patch de three, une seule fois pour tout le jeu, voir `installShadowShader`) lit les deux cartes et les fond ensemble.
// Dans les deux cas l'ombre S'EFFACE sur les derniers mètres de sa carte au lieu de se couper net.
// La caméra d'ombre suit le joueur par PAS d'un texel dans le repère de la lumière → l'ombre ne scintille pas quand on avance.
// Option « 1 image sur 2 » : les cartes d'ombre ne sont redessinées qu'une image sur deux (et les caméras d'ombre ne bougent qu'à ce moment-là).
// Palier bas : une seule carte (comme avant), avec le fondu de fin d'ombre.
const NEAR_EXTENT = 40;
const patched = new WeakSet();

/** Remplace, dans le shader standard de three, le calcul d'ombre de la lumière directionnelle 0 : fondu de fin de carte + carte proche (lumière 1). */
function installShadowShader(THREE) {
  if (patched.has(THREE)) return;
  patched.add(THREE);
  const C = THREE.ShaderChunk;
  const re = /directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
  if (!re.test(C.lights_fragment_begin) || !C.shadowmap_pars_fragment.includes('float getShadow')) return;      // version de three inattendue : on ne touche à rien
  const original = C.lights_fragment_begin.match(re)[0];
  C.lights_fragment_begin = C.lights_fragment_begin.replace(re, `
#if UNROLLED_LOOP_INDEX == 0
	{
		float sh = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize * 0.8, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
		sh = mix( 1.0, sh, 1.0 - smoothstep( 0.80, 1.0, skyShadowEdge( vDirectionalShadowCoord[ 0 ] ) ) );
		#if NUM_DIR_LIGHT_SHADOWS >= 2
		float wn = 1.0 - smoothstep( 0.72, 0.94, skyShadowEdge( vDirectionalShadowCoord[ 1 ] ) );
		if ( wn > 0.0 ) sh = mix( sh, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize * 0.75, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), wn );
		#endif
		directLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? sh : 1.0;
	}
#elif UNROLLED_LOOP_INDEX == 1 && NUM_DIR_LIGHT_SHADOWS >= 2
	// carte proche : sa lumière est à zéro, tout passe par la lumière 0
#else
	${original}
#endif
`);
  const end = C.shadowmap_pars_fragment.lastIndexOf('#endif');
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, end)
    + '\tfloat skyShadowEdge( vec4 c ) { vec2 p = abs( c.xy / c.w * 2.0 - 1.0 ); return max( p.x, p.y ); }\n' + C.shadowmap_pars_fragment.slice(end);
}

export function createShadowRig(ctx, sun, { flat = false, enabled = true, halfRate = false } = {}) {
  const THREE = ctx.THREE;
  const r = ctx.renderer;
  installShadowShader(THREE);
  const near = new THREE.DirectionalLight(0xffffff, 0);                  // lumière à zéro : elle ne fait que sa carte d'ombre (zone proche)
  near.shadow.camera.near = 1; near.castShadow = false;
  const rig = { enabled, halfRate, extent: 0, size: 0, near, cascade: false, nearSize: 0, lights: [near, near.target] };
  const right = new THREE.Vector3(), up = new THREE.Vector3(), snapped = new THREE.Vector3(), dir = new THREE.Vector3(), snappedN = new THREE.Vector3();
  const focus = new THREE.Vector3(), pending = new THREE.Vector3();
  let frame = 0, prevAuto = r.shadowMap.autoUpdate, prevEnabled = r.shadowMap.enabled, prevType = r.shadowMap.type;

  if (enabled) {
    r.shadowMap.enabled = true;
    r.shadowMap.type = flat ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;       // aplats nets pour Arcade, bords doux sinon
    sun.castShadow = true;
    sun.shadow.camera.near = 1;
  }

  /** Redimensionne selon le palier (appelé à la création et à chaque perf:quality). */
  rig.configure = (tier) => {
    if (!enabled) return;
    const extent = tier.shadowDistance || 80;
    const cascade = !flat && extent >= 80;                                   // paliers moyen et haut : deux cartes ; palier bas et style plat : une seule
    const size = Math.min(2048, Math.max(1024, tier.shadowMapSize || 1024)) / (cascade && extent < 110 ? 2 : 1);   // zone large moins fine au palier moyen : la zone proche compense
    const cam = sun.shadow.camera;
    cam.left = -extent; cam.right = extent; cam.top = extent; cam.bottom = -extent;
    cam.far = extent * 4.5;
    cam.updateProjectionMatrix();
    if (size !== rig.size) {
      rig.size = size;
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }   // recréée au prochain rendu
    }
    rig.extent = extent;
    const texel = (2 * extent) / size;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = texel * 1.6;                                           // évite l'acné sans décoller les ombres
    sun.shadow.radius = flat ? 1 : 1.6;
    // zone proche : 2048 sur ±40 m (≈ 4 cm par texel)
    rig.cascade = cascade;
    near.castShadow = cascade;
    const nc = near.shadow.camera;
    nc.left = -NEAR_EXTENT; nc.right = NEAR_EXTENT; nc.top = NEAR_EXTENT; nc.bottom = -NEAR_EXTENT; nc.far = NEAR_EXTENT * 4.5; nc.updateProjectionMatrix();
    if (cascade && rig.nearSize !== 2048) {
      rig.nearSize = 2048; near.shadow.mapSize.set(2048, 2048);
      if (near.shadow.map) { near.shadow.map.dispose(); near.shadow.map = null; }
    }
    near.shadow.bias = -0.0002;
    near.shadow.normalBias = (2 * NEAR_EXTENT) / 2048 * 1.8;
  };

  /** À appeler à chaque pas : fixe la position à suivre (en coordonnées de la scène) et la direction de la lumière. */
  rig.set = (x, y, z, lightDir) => { pending.set(x, y, z); dir.copy(lightDir); };

  /** Applique réellement le suivi (une image sur deux si halfRate) ; renvoie true si la carte d'ombre doit être redessinée. */
  rig.apply = () => {
    if (!enabled) return false;
    frame++;
    const refresh = !rig.halfRate || (frame & 1) === 0;
    r.shadowMap.autoUpdate = !rig.halfRate;
    if (rig.halfRate) r.shadowMap.needsUpdate = refresh;
    if (!refresh) return false;
    focus.copy(pending);
    // repère de la lumière : right/up perpendiculaires à la direction
    if (Math.abs(dir.y) > 0.98) right.set(1, 0, 0); else right.set(0, 1, 0).cross(dir).normalize();
    up.copy(dir).cross(right);                                     // dir × right (déjà unitaire)
    const texel = (2 * rig.extent) / rig.size;
    const x = Math.round(focus.dot(right) / texel) * texel;
    const y = Math.round(focus.dot(up) / texel) * texel;
    const d = focus.dot(dir);
    snapped.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(dir, d);
    sun.target.position.copy(snapped);
    sun.position.copy(snapped).addScaledVector(dir, rig.extent * 2.2);
    if (rig.cascade) {                                                  // carte proche : même direction, mêmes règles (pas d'un texel)
      const tn = (2 * NEAR_EXTENT) / rig.nearSize;
      const xn = Math.round(focus.dot(right) / tn) * tn, yn = Math.round(focus.dot(up) / tn) * tn;
      snappedN.set(0, 0, 0).addScaledVector(right, xn).addScaledVector(up, yn).addScaledVector(dir, d);
      near.target.position.copy(snappedN);
      near.position.copy(snappedN).addScaledVector(dir, NEAR_EXTENT * 2.2);
    }
    return true;
  };

  rig.dispose = () => {
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    if (near.shadow.map) { near.shadow.map.dispose(); near.shadow.map = null; }
    near.castShadow = false;
    r.shadowMap.autoUpdate = prevAuto; r.shadowMap.enabled = prevEnabled; r.shadowMap.type = prevType;
  };
  return rig;
}
