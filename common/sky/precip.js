// Pluie, neige et éclairs.
//  • Pluie = UN objet de traits (1 appel de rendu), neige = UN objet de points (1 appel). Tout se calcule dans le shader : aucune boucle en JavaScript.
//  • Les gouttes sont réparties dans une boîte autour du joueur ; elles semblent fixes dans le monde (parallaxe correcte quand on avance).
//  • L'intensité règle la densité (on cache des gouttes), jamais le nombre de sommets : pas de reconstruction en jeu.
//  • Éclair = un tracé en zigzag visible une fraction de seconde + flash dans le ciel et sur la lumière ; le tonnerre arrive en retard
//    (distance / 343 m/s) via l'événement `sky:thunder`, pour que le son suive.
const RAIN_VERT = /* glsl */`
uniform vec3 uFocus; uniform vec3 uBox; uniform float uTime; uniform float uInt; uniform float uLen; uniform float uSpeed; uniform vec2 uWind;
attribute float aW; attribute float aEnd; varying float vA;
void main() {
  if (aW > uInt) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
  float sp = uSpeed * (0.8 + 0.4 * fract(aW * 97.0));
  vec3 vel = vec3(uWind.x, -sp, uWind.y);
  vec3 o = mod(position * uBox + vel * uTime - uFocus + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec3 wp = uFocus + o - normalize(vel) * uLen * aEnd;
  float d = length(o.xz) / (0.5 * uBox.x);
  vA = (1.0 - smoothstep(0.55, 1.0, d)) * (0.55 + 0.45 * fract(aW * 53.0)) * (1.0 - 0.55 * aEnd);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const SNOW_VERT = /* glsl */`
uniform vec3 uFocus; uniform vec3 uBox; uniform float uTime; uniform float uInt; uniform vec2 uWind; uniform float uSize; uniform float uScale; uniform float uOrtho;
attribute float aW; varying float vA;
void main() {
  if (aW > uInt) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  float ph = aW * 6283.0;
  vec3 vel = vec3(uWind.x, -(1.0 + 0.8 * fract(aW * 61.0)), uWind.y);
  vec3 q = position * uBox + vel * uTime;
  q.x += sin(uTime * (0.5 + fract(aW * 13.0)) + ph) * 0.7; q.z += cos(uTime * (0.4 + fract(aW * 29.0)) + ph) * 0.7;
  vec3 o = mod(q - uFocus + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec4 mv = viewMatrix * vec4(uFocus + o, 1.0);
  gl_PointSize = clamp(uSize * uScale / (uOrtho > 0.5 ? 1.0 : max(-mv.z, 1.0)), 2.2, 14.0);
  vA = (1.0 - smoothstep(0.55, 1.0, length(o.xz) / (0.5 * uBox.x))) * (0.6 + 0.4 * fract(aW * 41.0));
  gl_Position = projectionMatrix * mv;
}`;
const FRAG_LINE = /* glsl */`uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main() {
  gl_FragColor = vec4(uColor, vA * uAlpha);
  #include <encodings_fragment>
}`;
const FRAG_POINT = /* glsl */`uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.15, r) * vA * uAlpha;
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor, a);
  #include <encodings_fragment>
}`;

const MAX_RAIN = 9000, MAX_SNOW = 7000, BOLT_STEPS = 16;
const TIER = { low: { r: 24, rain: 2500, snow: 2500 }, medium: { r: 32, rain: 5500, snow: 4500 }, high: { r: 40, rain: 9000, snow: 7000 } };

export function createPrecip(ctx, { flat = false, emit = () => {}, rnd = Math.random } = {}) {
  const THREE = ctx.THREE;
  const group = new THREE.Group(); group.name = 'sky-precip';
  const H = 30;
  const V3 = () => new THREE.Vector3();
  const mk = (vert, frag, extra, blending) => new THREE.ShaderMaterial({
    uniforms: { uFocus: { value: V3() }, uBox: { value: new THREE.Vector3(64, H, 64) }, uTime: { value: 0 }, uInt: { value: 0 }, uWind: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Color(1, 1, 1) }, uAlpha: { value: 0.4 }, ...extra },
    vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, depthTest: true, fog: false, blending,
  });
  const seeds = (n) => { const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };

  // ---- pluie : chaque goutte = 2 sommets (tête, queue)
  const rg = new THREE.BufferGeometry(), rs = seeds(MAX_RAIN), rpos = new Float32Array(MAX_RAIN * 6), raw = new Float32Array(MAX_RAIN * 2), rend = new Float32Array(MAX_RAIN * 2);
  for (let i = 0; i < MAX_RAIN; i++) {
    const w = Math.random();
    for (let k = 0; k < 2; k++) { const j = i * 2 + k; rpos[j * 3] = rs[i * 3]; rpos[j * 3 + 1] = rs[i * 3 + 1]; rpos[j * 3 + 2] = rs[i * 3 + 2]; raw[j] = w; rend[j] = k; }
  }
  rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3)); rg.setAttribute('aW', new THREE.BufferAttribute(raw, 1)); rg.setAttribute('aEnd', new THREE.BufferAttribute(rend, 1));
  const rainMat = mk(RAIN_VERT, FRAG_LINE, { uLen: { value: 0.9 }, uSpeed: { value: 11 } }, THREE.NormalBlending);
  const rain = new THREE.LineSegments(rg, rainMat); rain.frustumCulled = false; rain.visible = false; rain.name = 'sky-rain'; rain.renderOrder = 5;

  // ---- neige : 1 point par flocon
  const sg = new THREE.BufferGeometry(), sw = new Float32Array(MAX_SNOW);
  for (let i = 0; i < MAX_SNOW; i++) sw[i] = Math.random();
  sg.setAttribute('position', new THREE.BufferAttribute(seeds(MAX_SNOW), 3)); sg.setAttribute('aW', new THREE.BufferAttribute(sw, 1));
  const snowMat = mk(SNOW_VERT, FRAG_POINT, { uSize: { value: 0.14 }, uScale: { value: 900 }, uOrtho: { value: 0 } }, THREE.NormalBlending);
  const snow = new THREE.Points(sg, snowMat); snow.frustumCulled = false; snow.visible = false; snow.name = 'sky-snow'; snow.renderOrder = 5;
  snow.onBeforeRender = (renderer, scene, camera) => {
    const p = camera.projectionMatrix.elements;
    snowMat.uniforms.uScale.value = p[5] * 0.5 * renderer.domElement.height;
    snowMat.uniforms.uOrtho.value = camera.isOrthographicCamera ? 1 : 0;
  };
  group.add(rain, snow);

  // ---- éclair : tracé en zigzag (3 traits très proches pour qu'il se voie de loin) + 2 branches
  const SEG = BOLT_STEPS + 12, bpos = new Float32Array(3 * SEG * 2 * 3);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const boltMat = new THREE.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const bolt = new THREE.LineSegments(bg, boltMat); bolt.frustumCulled = false; bolt.visible = false; bolt.name = 'sky-bolt'; bolt.renderOrder = 6;
  group.add(bolt);
  function buildBolt(bx, bz, gy) {
    const path = [];                                         // [x,y,z]
    let x = bx, z = bz; const top = gy + 230 + rnd() * 70, step = (top - gy) / BOLT_STEPS;
    for (let i = 0; i <= BOLT_STEPS; i++) { path.push([x, top - i * step, z]); x += (rnd() - 0.5) * 22; z += (rnd() - 0.5) * 22; }
    const segs = [];
    for (let i = 0; i < BOLT_STEPS; i++) segs.push(path[i], path[i + 1]);
    for (let b = 0; b < 2; b++) {                            // branches
      let [px, py, pz] = path[3 + ((rnd() * 8) | 0)]; const dx = (rnd() - 0.5) * 30, dz = (rnd() - 0.5) * 30;
      for (let i = 0; i < 6; i++) { const nx = px + dx * 0.5 + (rnd() - 0.5) * 12, ny = py - step * 0.8, nz = pz + dz * 0.5 + (rnd() - 0.5) * 12; segs.push([px, py, pz], [nx, ny, nz]); px = nx; py = ny; pz = nz; }
    }
    let o = 0;
    for (let c = 0; c < 3; c++) { const off = c === 0 ? 0 : c === 1 ? 0.35 : -0.35;
      for (let i = 0; i < SEG * 2; i++) { const s = segs[i] || segs[segs.length - 1]; bpos[o++] = s[0] + off; bpos[o++] = s[1]; bpos[o++] = s[2] + off; } }
    bg.attributes.position.needsUpdate = true;
  }

  // ---- foudre : planification, flash, tonnerre en retard
  const PULSES = [[0, 1], [0.09, 0.55], [0.21, 0.85]];
  let nextIn = 6, fl = -1, flAmp = 1, flash = 0;
  const thunder = [];                                         // { t, dist, k } (au plus quelques-uns)
  const fx = { x: 0, y: 0, z: 0 };
  let camYaw = 0, time = 0, tierName = 'medium', lastCfg = null;

  function strike(dist, intensity) {
    const d = dist ?? 160 + rnd() * 760;
    // azimut = atan2(x, z) du vecteur joueur → éclair (même convention que la direction de la caméra) ; souvent dans le champ de la caméra
    const az = rnd() < 0.55 ? camYaw + (rnd() - 0.5) * 1.4 : rnd() * Math.PI * 2;
    buildBolt(fx.x + Math.sin(az) * d, fx.z + Math.cos(az) * d, fx.y);
    fl = 0; flAmp = intensity ?? (1 - 0.5 * (d - 160) / 760);
    if (thunder.length < 6) thunder.push({ t: Math.min(6, d / 343), dist: d, k: flAmp, az });
    emit('sky:lightning', { distance: d, intensity: flAmp, azimuth: az });
  }

  return {
    group, rain, snow, bolt,
    get flash() { return flash; },
    strike,
    /** Tier de qualité : nombre de gouttes/flocons et taille de la boîte. */
    setQuality(name) {
      tierName = TIER[name] ? name : 'medium';
      const t = TIER[tierName], f = flat ? 1.6 : 1;
      rg.setDrawRange(0, Math.min(MAX_RAIN, Math.round(t.rain * f)) * 2);
      sg.setDrawRange(0, Math.min(MAX_SNOW, Math.round(t.snow * f)));
      const r = t.r * (flat ? 1.5 : 1), box = rainMat.uniforms.uBox.value; box.set(r * 2, H, r * 2);
      snowMat.uniforms.uBox.value.copy(box);
    },
    /**
     * @param {number} dt
     * @param {{rain:number,snow:number,wind:number,lightning:number}} W  paramètres actuels de la météo
     * @param {{x:number,y:number,z:number}} focus  joueur (scène)
     * @param {object} camera
     * @param {{color:THREE.Color, light:number}} look  couleur de travail des traits et luminosité ambiante 0..1
     */
    update(dt, W, focus, camera, look) {
      time += dt; fx.x = focus.x; fx.y = focus.y; fx.z = focus.z;
      const e = camera.matrixWorld.elements; camYaw = Math.atan2(-e[8], -e[10]);
      const tm = time % 1000;
      rain.visible = W.rain > 0.02; snow.visible = W.snow > 0.02;
      const cx = fx.x, cy = fx.y + H / 2 - 2, cz = fx.z;
      const wa = 0.6, wr = W.wind * 6;                         // direction du vent fixe, force selon la météo
      if (rain.visible) {
        const u = rainMat.uniforms; u.uFocus.value.set(cx, cy, cz); u.uTime.value = tm; u.uInt.value = W.rain;
        u.uWind.value.set(Math.cos(wa) * wr, Math.sin(wa) * wr); u.uColor.value.copy(look.color); u.uAlpha.value = (0.16 + 0.30 * W.rain) * (0.7 + 0.3 * look.light);
      }
      if (snow.visible) {
        const u = snowMat.uniforms; u.uFocus.value.set(cx, cy, cz); u.uTime.value = tm; u.uInt.value = W.snow;
        u.uWind.value.set(Math.cos(wa) * wr * 0.5, Math.sin(wa) * wr * 0.5); u.uColor.value.copy(look.color).lerp(look.white, 0.5); u.uAlpha.value = 0.85 * (0.45 + 0.55 * look.light);
      }
      // foudre
      if (W.lightning > 0.05 && W.rain > 0.3) {
        nextIn -= dt;
        if (nextIn <= 0) { strike(); nextIn = (4 + rnd() * 14) / W.lightning; }
      }
      flash = 0;
      if (fl >= 0) {
        fl += dt;
        for (let i = 0; i < PULSES.length; i++) { const d = fl - PULSES[i][0]; if (d >= 0) flash += PULSES[i][1] * Math.exp(-d / 0.06); }
        flash = Math.min(1, flash * flAmp);
        bolt.visible = fl < 0.16; boltMat.opacity = Math.min(1, flash * 1.3);
        if (fl > 0.7) { fl = -1; bolt.visible = false; }
      }
      for (let i = thunder.length - 1; i >= 0; i--) {
        thunder[i].t -= dt;
        if (thunder[i].t <= 0) { emit('sky:thunder', { distance: thunder[i].dist, intensity: thunder[i].k, azimuth: thunder[i].az }); thunder.splice(i, 1); }
      }
    },
    dispose() { rg.dispose(); sg.dispose(); bg.dispose(); rainMat.dispose(); snowMat.dispose(); boltMat.dispose(); },
  };
}
