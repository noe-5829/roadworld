// Lumières de nuit : lampadaires et phares du trafic, SANS aucune lumière dynamique.
// Chaque lampadaire est un halo doux (toujours face à la caméra) + une flaque de lumière chaude posée sur le sol ; chaque voiture du trafic a une
// grande flaque ovale devant elle et un petit halo à l'avant. Tout est instancié : 2 appels de rendu pour tous les lampadaires, 2 pour toutes les voitures.
// Elles s'allument et s'éteignent avec le ciel (`update(night)`, night = 1 − sky.daylight), s'effacent avec la distance et avec le brouillard.
//
//   const lamps = createStreetLights(ctx);                      // une fois
//   lamps.set(clé, [x, ySol, z, x, ySol, z, …]);                // quand une cellule de la ville est construite ; lamps.drop(clé) quand elle est retirée
//   lamps.update(1 - sky.daylight, camera.position);            // à chaque pas
//   const cars = createCarLights(ctx);  cars.update(night, [{ x, y, z, yaw }, …]);   // yaw : cap de la voiture (0 = vers −Z, comme tous les véhicules)
export function createStreetLights(ctx, o = {}) {
  const THREE = ctx.THREE, max = o.max ?? 192, height = o.height ?? 6.2, radius = o.radius ?? 5.5, range = o.range ?? 150;
  const cells = new Map();
  const color = new THREE.Color(o.color ?? 0xffd49a);
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); aPos.setUsage(THREE.DynamicDrawUsage);
  const shared = { uNight: { value: 0 }, uColor: { value: color }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 }, uRange: { value: range }, uHeight: { value: height }, uRadius: { value: radius } };
  const fogFn = `uniform float uFogNear; uniform float uFogFar; uniform float uRange; uniform float uNight; uniform vec3 uColor;
    float lightFade(float dist) { return (1.0 - smoothstep(uRange * 0.55, uRange, dist)) * (1.0 - smoothstep(uFogNear, uFogFar, dist)) * smoothstep(0.30, 0.70, uNight); }`;
  // ----- halo : un carré face à la caméra, centré sur la lampe
  const glowGeo = new THREE.InstancedBufferGeometry();
  glowGeo.index = new THREE.PlaneGeometry(2, 2).index; glowGeo.setAttribute('position', new THREE.PlaneGeometry(2, 2).getAttribute('position'));
  glowGeo.setAttribute('aPos', aPos);
  const glow = new THREE.Mesh(glowGeo, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aPos; uniform float uHeight; varying vec2 vUv; varying float vDist;
      void main() { vec4 mv = viewMatrix * vec4(aPos + vec3(0.0, uHeight, 0.0), 1.0); vDist = -mv.z; vUv = position.xy; mv.xy += position.xy * (0.8 + 0.10 * vDist); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${fogFn} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv); float g = exp(-d * d * 4.5) + 0.22 * exp(-d * 2.2); float edge = 1.0 - smoothstep(0.45, 1.0, d); gl_FragColor = vec4(uColor, min(1.0, g * 0.85) * edge * edge * lightFade(vDist)); }`,
  }));
  // ----- flaque de lumière sur le sol, juste sous le lampadaire
  const poolGeo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
  poolGeo.index = quad.index; poolGeo.setAttribute('position', quad.getAttribute('position')); poolGeo.setAttribute('aPos', aPos);
  const pool = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec3 aPos; uniform float uRadius; varying vec2 vUv; varying float vDist;
      void main() { vec3 p = aPos + vec3(position.x * uRadius, 0.08, position.z * uRadius); vec4 mv = viewMatrix * vec4(p, 1.0); vDist = -mv.z; vUv = position.xz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${fogFn} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv); float g = (1.0 - smoothstep(0.0, 1.0, d)); gl_FragColor = vec4(uColor, g * g * 0.42 * lightFade(vDist)); }`,
  }));
  for (const m of [glow, pool]) { m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.geometry.instanceCount = 0; ctx.scene.add(m); }
  let dirty = true, lastX = 1e9, lastZ = 1e9;
  const tmp = [];
  function rebuild(cx, cz) {
    tmp.length = 0;
    const r2 = range * range;
    for (const arr of cells.values()) for (let i = 0; i < arr.length; i += 3) { const dx = arr[i] - cx, dz = arr[i + 2] - cz, d = dx * dx + dz * dz; if (d < r2) tmp.push(d, arr[i], arr[i + 1], arr[i + 2]); }
    const n = tmp.length / 4, idx = []; for (let i = 0; i < n; i++) idx.push(i);
    idx.sort((a, b) => tmp[a * 4] - tmp[b * 4]);                                  // les plus proches d'abord : si on dépasse `max`, on garde les proches
    const m = Math.min(n, max), a = aPos.array;
    for (let k = 0; k < m; k++) { const t = idx[k] * 4; a[k * 3] = tmp[t + 1]; a[k * 3 + 1] = tmp[t + 2]; a[k * 3 + 2] = tmp[t + 3]; }
    aPos.needsUpdate = true; glow.geometry.instanceCount = pool.geometry.instanceCount = m;
  }
  return {
    glow, pool,
    /** Lampadaires d'une cellule : [x, ySol, z, …] (remplace ceux de la même clé). */
    set(key, positions) { cells.set(key, Float32Array.from(positions)); dirty = true; },
    drop(key) { if (cells.delete(key)) dirty = true; },
    /** night 0..1 ; camPos : position de la caméra (pour ne garder que les lampadaires proches). */
    update(night, camPos) {
      shared.uNight.value = night;
      const f = ctx.scene.fog; if (f) { shared.uFogNear.value = f.near ?? 1e5; shared.uFogFar.value = f.far ?? 2e5; }
      const on = night > 0.28 && cells.size > 0;
      glow.visible = pool.visible = on;
      if (!on) return;
      if (dirty || Math.abs(camPos.x - lastX) + Math.abs(camPos.z - lastZ) > 14) { dirty = false; lastX = camPos.x; lastZ = camPos.z; rebuild(camPos.x, camPos.z); }
    },
    dispose() { for (const m of [glow, pool]) { ctx.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } cells.clear(); },
  };
}

/** Phares du trafic : une flaque ovale devant chaque voiture + un petit halo à l'avant. */
export function createCarLights(ctx, o = {}) {
  const THREE = ctx.THREE, max = o.max ?? 24;
  const aCar = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); aCar.setUsage(THREE.DynamicDrawUsage);   // x, y (sol), z, cap
  const U = { uNight: { value: 0 }, uColor: { value: new THREE.Color(o.color ?? 0xfff0d2) }, uFogNear: { value: 1e5 }, uFogFar: { value: 2e5 } };
  const head = `uniform float uNight; uniform float uFogNear; uniform float uFogFar; uniform vec3 uColor;
    float carFade(float dist) { return (1.0 - smoothstep(90.0, 150.0, dist)) * (1.0 - smoothstep(uFogNear, uFogFar, dist)) * smoothstep(0.35, 0.75, uNight); }`;
  const quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
  const geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.getAttribute('position')); geo.setAttribute('aCar', aCar);
  const pool = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 aCar; varying vec2 vUv; varying float vDist;
      void main() {
        float c = cos(aCar.w), s = sin(aCar.w);
        vec2 q = vec2(position.x * 3.6, position.z * 9.0 - 9.5);              // largeur 7 m, longueur 18 m, centrée 9,5 m devant (avant = −Z)
        vec3 p = vec3(aCar.x + q.x * c + q.y * s, aCar.y + 0.08, aCar.z - q.x * s + q.y * c);
        vec4 mv = viewMatrix * vec4(p, 1.0); vDist = -mv.z; vUv = position.xz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `${head} varying vec2 vUv; varying float vDist;
      void main() { float d = length(vUv * vec2(1.0, 1.0)); float g = 1.0 - smoothstep(0.0, 1.0, d); float front = 0.55 + 0.45 * smoothstep(1.0, -1.0, vUv.y); gl_FragColor = vec4(uColor, g * g * 0.40 * front * carFade(vDist)); }`,
  }));
  pool.frustumCulled = false; pool.renderOrder = 4; pool.visible = false; pool.geometry.instanceCount = 0; ctx.scene.add(pool);
  return {
    pool,
    /** cars : [{ x, y, z, yaw }, …] (les `max` premières). */
    update(night, cars) {
      U.uNight.value = night;
      const f = ctx.scene.fog; if (f) { U.uFogNear.value = f.near ?? 1e5; U.uFogFar.value = f.far ?? 2e5; }
      const n = night > 0.3 ? Math.min(cars.length, max) : 0;
      pool.visible = n > 0; pool.geometry.instanceCount = n;
      if (!n) return;
      const a = aCar.array;
      for (let i = 0; i < n; i++) { const c = cars[i]; a[i * 4] = c.x; a[i * 4 + 1] = c.y; a[i * 4 + 2] = c.z; a[i * 4 + 3] = c.yaw || 0; }
      aCar.needsUpdate = true;
    },
    dispose() { ctx.scene.remove(pool); geo.dispose(); pool.material.dispose(); },
  };
}
