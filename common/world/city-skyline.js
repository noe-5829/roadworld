// Silhouette des villes au-delà du terrain chargé : sans elle, les immeubles surgissaient d'un coup à 500 m quand on arrivait en volant.
// Mêmes volumes que la vue lointaine (cities/goofy.js, env.far), dans UN maillage par ville, gardé derrière le vrai décor : le terrain
// chargé le recouvre dès qu'il est là. Vue d'en haut seulement ; 2 appels de rendu par ville visible.
// L'horizon lointain (common/sky/horizon.js) écrit sa profondeur à ~500 m, devant tout ce qui est plus loin : avant de se dessiner, chaque ville
// efface cette profondeur sur sa propre forme (et nulle part ailleurs), puis se dessine normalement. Le terrain chargé, dessiné après, passe devant.
import { MeshBuilder } from './builder.js';
import { goofyCity } from './cities/goofy.js';
import { S, settlementAt } from './roads.js';

const SHOW = 1750, KEEP = 2600, LOWER = 1.5;       // vue jusqu'à la limite de la caméra (1 800 m) ; abaissée : cachée dans les immeubles détaillés

export function createCitySkyline(ctx, night = { value: 0 }, winColor = new ctx.THREE.Color(1, 1, 1)) {
  const THREE = ctx.THREE;
  const uFog = { value: new THREE.Color(0xbcd6ee) };
  const uCam = { value: new THREE.Vector3() };      // cameraPosition n'est pas fourni par three r128 aux matériaux Lambert
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 6 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHaze = uFog; sh.uniforms.uCam = uCam; sh.uniforms.uNight = night; sh.uniforms.uWin = { value: winColor };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float win;\nvarying float vWin;\nvarying vec3 vCity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = win; vCity = (modelMatrix * vec4(position, 1.0)).xyz;');
    // les fenêtres sont peintes comme celles des vrais immeubles (index.js : sans éclairage, teintées selon l'heure, allumées la nuit),
    // et la brume est ajoutée après l'encodage d'affichage, comme celle de Three : la ville ne change pas d'aspect en se chargeant.
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin;\nvarying vec3 vCity;\nuniform vec3 uHaze;\nuniform vec3 uCam;\nuniform vec3 uWin;\nuniform float uNight;')
      .replace('#include <tonemapping_fragment>', 'if (vWin > 0.5) gl_FragColor.rgb = vColor * uWin;\n#include <tonemapping_fragment>').replace('#include <fog_fragment>', `
      {
        float lit = uNight * step(0.5, vWin) * step(0.9, vColor.r);
        float on = step(0.4, fract(sin(dot(floor(vCity / vec3(3.5, 3.0, 3.5)), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
        gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.1, 0.11, 0.14), vec3(1.0, 0.8, 0.46), on), lit);
        gl_FragColor.rgb *= mix(1.0, 0.16, uNight * step(0.5, vWin) * (1.0 - step(0.9, vColor.r)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, 0.75 * smoothstep(350.0, 1700.0, distance(vCity.xz, uCam.xz)) * (1.0 - 0.7 * lit));
        gl_FragColor.rgb = mix(uHaze, gl_FragColor.rgb, smoothstep(70.0, 150.0, uCam.y));
      }`);
  };
  mat.customProgramCacheKey = () => 'city-skyline';
  // efface la profondeur (celle de l'horizon) sous la ville : ni couleur, profondeur au plus loin, quelle que soit celle déjà là
  const eraser = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); if (gl_Position.z < gl_Position.w) gl_Position.z = gl_Position.w * 0.999999; }',
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthFunc: THREE.AlwaysDepth,
  });
  // dans l'ordre : horizon (-10), effacement (-9.5), villes (-9), puis tout le décor (0)
  function add(geometry) {
    const e = new THREE.Mesh(geometry, eraser), m = new THREE.Mesh(geometry, mat);
    e.renderOrder = -9.5; m.renderOrder = -9; m.name = 'city-skyline';
    ctx.scene.add(e, m);
    return [e, m];
  }
  // un triangle sans surface, toujours dessiné : les programmes sont compilés au chargement, pas en volant (à-coup)
  const keep = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'color']) keep.setAttribute(a, new THREE.BufferAttribute(new Float32Array(9), 3));
  keep.setAttribute('win', new THREE.BufferAttribute(new Uint8Array(3), 1));
  for (const m of add(keep)) m.frustumCulled = false;

  const towns = new Map();                         // clé → { s, meshes }
  let wait = 0, todo = [];

  function build(s) {
    const b = new MeshBuilder(8192), win = new MeshBuilder(4096), x0 = s.x - 400, z0 = s.z - 400;
    goofyCity({ b, win, x0, z0, cell: 800, far: true, boxes: [], circles: [], excl: [], lamps: [], G: null }, s);
    const walls = b.n;
    b.append(win);
    const geometry = b.build(THREE);
    geometry.setAttribute('win', new THREE.BufferAttribute(new Uint8Array(b.n).fill(1, walls), 1));
    b.release(); win.release();
    const meshes = add(geometry);
    for (const m of meshes) { m.position.set(x0, -LOWER, z0); m.updateMatrix(); m.matrixAutoUpdate = false; m.visible = false; }
    return { s, meshes };
  }

  function look(cam) {                             // deux fois par seconde : quelles villes sont à portée ?
    const ci = Math.round(cam.x / S), cj = Math.round(cam.z / S), n = Math.ceil(SHOW / S);
    todo = [];
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const s = settlementAt(i, j);
      if (s && s.kind === 'city' && !towns.has(i + ',' + j) && Math.hypot(s.x - cam.x, s.z - cam.z) < SHOW + 200) todo.push([i + ',' + j, s]);
    }
    for (const [k, t] of towns) if (Math.hypot(t.s.x - cam.x, t.s.z - cam.z) > KEEP) { ctx.scene.remove(...t.meshes); t.meshes[0].geometry.dispose(); towns.delete(k); }
  }

  return {
    update(cam, dt) {
      uCam.value.copy(cam);
      if (ctx.scene.fog) uFog.value.copy(ctx.scene.fog.color);
      if ((wait -= dt) <= 0) { wait = 0.5; look(cam); }
      if (todo.length) { const [k, s] = todo.pop(); towns.set(k, build(s)); }      // une ville par image
      for (const { s, meshes } of towns.values()) {
        // au sol, la brume ferme la vue à 500 m : une ville plus nette que le décor devant elle ferait faux
        const on = cam.y - s.h > 60 && Math.hypot(s.x - cam.x, s.z - cam.z) < SHOW;
        for (const m of meshes) m.visible = on;
      }
    },
  };
}
