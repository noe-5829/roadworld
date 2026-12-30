// Météo visible sur le monde : sol mouillé (plus sombre, reflet du ciel en rasant), flaques sur les surfaces plates, neige qui blanchit
// ce qui regarde vers le haut. On se greffe sur les matériaux du décor SANS toucher à common/world : seulement quand il pleut ou neige pour la
// première fois. Sans pluie, neige ni nuages, le matériau retrouve exactement son shader d'origine (aucun coût). Aucun appel de rendu en plus.
// Le décor est reconnu à ses matériaux (Phong, couleurs de sommets, opaque, sans reflet spéculaire) : voitures, eau, feux et vitres ne sont pas touchés.
//
// Il porte aussi les ombres des nuages (palier medium et high, de jour, ciel à éclaircies).
//   const s = createSurface(ctx);   à chaque image : s.update(dt, pluie, neige, couleurDuCiel, ombre, couvertureNuageuse, vent);   s.wet, s.snow
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

const V_DECL = 'varying vec3 vRwPos;\nvarying float vRwUp;\n';
const V_CODE = `{
  vec4 rwP = vec4(transformed, 1.0); vec3 rwN = objectNormal;
  #ifdef USE_INSTANCING
    rwP = instanceMatrix * rwP; rwN = mat3(instanceMatrix) * rwN;
  #endif
  vRwPos = (modelMatrix * rwP).xyz; vRwUp = normalize(mat3(modelMatrix) * rwN).y;
}`;
const F_DECL = `varying vec3 vRwPos;
varying float vRwUp;
uniform float uRwWet;
uniform float uRwDim;
uniform float uRwShade;
uniform float uRwCover;
uniform vec2 uRwDrift;
uniform float uRwSnow;
uniform vec3 uRwSky;
uniform sampler2D uRwTex;
// bruit lu dans une texture 64×64 répétée (une lecture au lieu de quatre sinus)
float rwNoise(vec2 p) { return texture2D(uRwTex, p / 64.0).r; }
`;
// neige (couleur linéaire) : elle gagne d'abord les endroits « froids » du bruit, puis tout ; sur le bitume (sombre) elle reste en traces
const F_COLOR = `{
  float rwUp = smoothstep(0.45, 0.85, vRwUp);
#ifdef RW_FULL
  if (uRwSnow > 0.001) {
    float n = rwNoise(vRwPos.xz * 0.23) * 0.65 + rwNoise(vRwPos.xz * 1.1) * 0.35;
    float road = 1.0 - smoothstep(0.02, 0.09, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)));
    float k = smoothstep(n - 0.25, n + 0.25, uRwSnow * 1.5 - 0.25) * rwUp * (1.0 - 0.7 * road);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), k);
  }
  diffuseColor.rgb *= 1.0 - uRwDim * uRwWet * rwUp * (1.0 - uRwSnow);
#endif
  if (uRwShade > 0.001) {                                                            // ombres des nuages : grandes taches qui glissent avec le vent
    vec2 q = vRwPos.xz * 0.0065 + uRwDrift;
    float n = rwNoise(q) * 0.72 + rwNoise(q * 2.7) * 0.28;
    diffuseColor.rgb *= 1.0 - uRwShade * smoothstep(0.73 - 0.55 * uRwCover, 0.83 - 0.55 * uRwCover, n);
  }
}
`;
// reflet du ciel (après l'encodage sRGB, comme la brume : les couleurs sont donc en espace d'affichage)
const F_SHINE = `#ifdef RW_FULL
if (uRwWet > 0.001) {
  vec3 rwV = normalize(cameraPosition - vRwPos);
  float rwUp = smoothstep(0.8, 0.95, vRwUp);
  float fres = pow(1.0 - clamp(rwV.y, 0.0, 1.0), 4.0);
  float puddle = smoothstep(0.52, 0.62, rwNoise(vRwPos.xz * 0.21)) * smoothstep(0.985, 0.999, vRwUp);
  float road = 1.0 - smoothstep(0.012, 0.06, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)));   // bitume (sombre) : luisant et flaques ; herbe et terre : à peine
  float k = uRwWet * rwUp * (1.0 - uRwSnow) * (mix(0.03, 0.10, road) + mix(0.25, 0.62, road) * fres + puddle * mix(0.16, 0.45, road));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uRwSky, clamp(k, 0.0, 0.85));
}
#endif
`;

export function createSurface(ctx) {
  const THREE = ctx.THREE;
  const uniforms = { uRwWet: { value: 0 }, uRwDim: { value: 0.38 }, uRwSnow: { value: 0 }, uRwSky: { value: new THREE.Color() }, uRwShade: { value: 0 }, uRwCover: { value: 0 }, uRwDrift: { value: new THREE.Vector2() } };
  const done = new WeakSet(), patched = [], undo = [];
  let mode = '';                                                            // '' : shader d'origine · 'shade' : ombres de nuages seules · 'full' : pluie, neige et ombres
  // texture de bruit (graine fixe)
  const N = 64, px = new Uint8Array(N * N * 4);
  for (let i = 0, h = 12345; i < N * N; i++) { h = (h * 1103515245 + 12345) & 0x7fffffff; const v = (h >>> 16) & 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  uniforms.uRwTex = { value: tex };
  let wet = 0, snow = 0, started = false, timer = 0, forced = null;

  const isScenery = (m) => !!(m && m.isMeshPhongMaterial && m.vertexColors && !m.transparent && m.specular && m.specular.getHex() === 0);

  function patch(m) {
    done.add(m); patched.push(m);
    const own = [Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), m.customProgramCacheKey];
    const before = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey.call(m) : '';
    m.onBeforeCompile = function (sh, renderer) {
      if (before) before.call(this, sh, renderer);
      if (!mode) return;                                                   // beau temps sans nuages : strictement le shader d'origine, aucun coût
      const v = sh.vertexShader, f = sh.fragmentShader;
      // tout ou rien : un shader qui n'a pas les points d'accroche reste intact
      if (!(v.includes('#include <common>') && v.includes('#include <fog_vertex>') && v.includes('#include <beginnormal_vertex>') && f.includes('#include <common>') && f.includes('#include <specularmap_fragment>') && f.includes('#include <fog_fragment>'))) return;
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = v.replace('#include <common>', '#include <common>\n' + V_DECL).replace('#include <fog_vertex>', '#include <fog_vertex>\n' + V_CODE);
      sh.fragmentShader = (mode === 'full' ? '#define RW_FULL\n' : '') + f.replace('#include <common>', '#include <common>\n' + F_DECL)
        .replace('#include <specularmap_fragment>', F_COLOR + '#include <specularmap_fragment>').replace('#include <fog_fragment>', F_SHINE + '#include <fog_fragment>');
    };
    m.customProgramCacheKey = () => key + '|rw:' + mode;
    m.needsUpdate = true;
    undo.push(() => {                                                       // remet le matériau exactement comme avant la greffe
      if (own[0]) m.onBeforeCompile = before; else delete m.onBeforeCompile;
      if (own[1]) m.customProgramCacheKey = own[2]; else delete m.customProgramCacheKey;
      m.needsUpdate = true;
    });
  }
  function scan() {
    ctx.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (Array.isArray(m)) { for (const x of m) if (isScenery(x) && !done.has(x)) patch(x); }
      else if (isScenery(m) && !done.has(m)) patch(m);
    });
  }

  return {
    /** Défait la greffe et libère la texture de bruit. */
    dispose() { mode = ''; for (const u of undo) u(); undo.length = 0; patched.length = 0; tex.dispose(); },
    get wet() { return wet; },
    get snow() { return snow; },
    /** Force l'état (essais, captures) ; set(null) rend la main à la météo. */
    set(w, s) { forced = w == null ? null : [clamp01(w), clamp01(s || 0)]; started = false; },
    /** dt en secondes ; rain, snowing : intensités de la météo ; sky : couleur du ciel à l'horizon, en espace d'affichage. */
    update(dt, rain, snowing, sky, shade = 0, cover = 0, wind = 0, light = 1) {
      uniforms.uRwDim.value = 0.06 + 0.32 * clamp01(light);                  // de nuit, le sol mouillé ne s'assombrit presque pas (on doit voir la route)
      const tw = forced ? forced[0] : clamp01(rain * 1.3), ts = forced ? forced[1] : clamp01(snowing * 1.3);
      if (!started || forced) { wet = tw; snow = ts; started = true; }
      else {
        wet += tw > wet ? Math.min(tw - wet, dt / 8) : -Math.min(wet - tw, dt / 45);      // mouillé en quelques secondes, sèche en 45 s
        snow += ts > snow ? Math.min(ts - snow, dt / 40) : -Math.min(snow - ts, dt / 60);   // la neige tient puis fond
      }
      // réglage graphique bas : pas de sol mouillé (≈ 7 % d'une image, pour un effet discret) → sous la pluie, shader d'origine ; la neige reste
      const low = !!(ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance <= 300), shown = low ? 0 : wet;
      uniforms.uRwShade.value = shade; uniforms.uRwCover.value = cover;
      uniforms.uRwDrift.value.x = (uniforms.uRwDrift.value.x + dt * wind * 0.11) % 289; uniforms.uRwDrift.value.y = (uniforms.uRwDrift.value.y + dt * wind * 0.04) % 289;
      uniforms.uRwWet.value = shown; uniforms.uRwSnow.value = snow; uniforms.uRwSky.value.copy(sky);
      // variante à compiler (avec une marge pour ne pas osciller entre deux)
      const on = (v, was) => v > (was ? 0.002 : 0.01);
      const next = on(shown, mode === 'full') || on(snow, mode === 'full') ? 'full' : on(shade, mode !== '') ? 'shade' : '';
      if (next !== mode) { mode = next; for (const m of patched) m.needsUpdate = true; timer = 0; }
      if (mode && (timer -= dt) <= 0) { timer = 1; scan(); }
    },
  };
}
