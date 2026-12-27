// Eau : un seul grand plan qui suit la caméra (1 appel de rendu). Légère houle de couleur, jamais d'allocation par image.
import { SEA } from './shape.js';

export function createWater(ctx) {
  const THREE = ctx.THREE;
  const geo = new THREE.PlaneGeometry(4000, 4000, 1, 1);
  geo.rotateX(-Math.PI / 2);
  // petites vaguelettes : une texture de relief fabriquée en code (aucun fichier), qui glisse sur l'eau et attrape la lumière du soleil
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  { const g = cv.getContext('2d'), im = g.createImageData(N, N), h = new Float32Array(N * N);
    const ph = [[2, 3, 0.4], [3, 2, 1.7], [5, 4, 2.9], [4, 7, 4.1], [8, 5, 0.9], [7, 9, 5.3]];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [a, b, p] of ph) v += Math.sin((x * a + y * b) * 2 * Math.PI / N + p) / (a + b); h[y * N + x] = v; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x], i = (y * N + x) * 4;
      im.data[i] = 128 + dx * 220; im.data[i + 1] = 128 + dy * 220; im.data[i + 2] = 255; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); }
  const nm = new THREE.CanvasTexture(cv); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(160, 160);
  const mat = new THREE.MeshPhongMaterial({ color: new THREE.Color(0x2f86b4).convertSRGBToLinear(), specular: 0xcfe0f0, shininess: 140, transparent: true, opacity: 0.84, depthWrite: false, normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35) });
  // reflets : le ciel (dégradé, soleil, nuages) est peint dans une petite image 256×128 (aucun fichier) que l'eau reflète, plus fort quand on la regarde de loin (Fresnel)
  const RW = 256, RH = 128, rc = document.createElement('canvas'); rc.width = RW; rc.height = RH;
  const refl = new THREE.CanvasTexture(rc); refl.wrapS = THREE.RepeatWrapping; refl.minFilter = THREE.LinearFilter; refl.generateMipmaps = false;
  const U = { uSky: { value: refl }, uAmount: { value: 0 }, uRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSky = U.uSky; sh.uniforms.uAmount = U.uAmount; sh.uniforms.uRefl = U.uRefl; sh.uniforms.uTexMat = U.uTexMat; sh.uniforms.uReflOn = U.uReflOn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uTexMat;\nvarying vec4 vRefl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefl = uTexMat * vec4(position, 1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSky;\nuniform float uAmount;\nuniform sampler2D uRefl;\nuniform float uReflOn;\nvarying vec4 vRefl;').replace('#include <envmap_fragment>', `
      {
        vec3 vd = normalize(vViewPosition);
        vec3 wr = inverseTransformDirection(reflect(-vd, normal), viewMatrix);
        vec2 suv = vec2(atan(wr.z, wr.x) * 0.15915 + 0.5, asin(clamp(wr.y, -1.0, 1.0)) * 0.31831 + 0.5);
        vec3 sky = pow(texture2D(uSky, suv).rgb, vec3(2.2));
        if (uReflOn > 0.0) { vec4 ruv = vRefl; ruv.xy += normal.xy * 0.05 * ruv.w; sky = mix(sky, texture2DProj(uRefl, ruv).rgb, uReflOn); }
        float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(vd, normal), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight, sky, clamp(fres * 1.1, 0.0, 0.85) * uAmount);
      }`);
  };
  mat.customProgramCacheKey = () => 'water-refl';
  const hexs = (c) => '#' + new THREE.Color(c).getHexString();
  /** Peint le ciel reflété. o : { zenith, horizon (couleurs), sunDir (vers le soleil), sunColor, cover (0..1 nuages), amount (0..1 force du reflet : 0 la nuit sans lune) }. */
  function setSky(o) {
    const g = rc.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, RH);
    gr.addColorStop(0, hexs(o.zenith)); gr.addColorStop(0.5, hexs(o.horizon)); gr.addColorStop(0.5001, hexs(new THREE.Color(o.horizon).multiplyScalar(0.55))); gr.addColorStop(1, hexs(new THREE.Color(o.horizon).multiplyScalar(0.4)));
    g.fillStyle = gr; g.fillRect(0, 0, RW, RH);
    const n = Math.round(10 + 30 * (o.cover || 0));
    for (let i = 0; i < n; i++) {                                         // nuages : taches douces dans le ciel
      const x = ((i * 97) % RW), y = 10 + ((i * 53) % 46), w = 14 + (i * 31) % 26, c = g.createRadialGradient(x, y, 1, x, y, w);
      c.addColorStop(0, 'rgba(255,255,255,' + (0.1 + 0.35 * (o.cover || 0)) + ')'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(x - w, y - w, 2 * w, 2 * w);
    }
    const d = o.sunDir;
    if (d && d.y > -0.1) {
      const x = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * RW, y = (1 - (Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI + 0.5)) * RH, r = 16;
      const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, hexs(o.sunColor || 0xffffff)); c.addColorStop(0.18, hexs(o.sunColor || 0xffffff)); c.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    refl.needsUpdate = true; U.uAmount.value = o.amount === undefined ? 1 : o.amount;
  }
  setSky({ zenith: 0x4a86d4, horizon: 0xbcd6ee, sunDir: { x: 0.3, y: 0.7, z: 0.3 }, cover: 0.3, amount: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA - 0.05;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  // vrai miroir (arbres, montagnes, ciel) : la scène est redessinée une fois, vue d'en dessous, dans une petite image (moitié de la vitesse d'image, et seulement quand de l'eau est à l'écran)
  const mir = { on: false, size: 384, rt: null, cam: new THREE.PerspectiveCamera(), frame: 0, busy: false, tm: new THREE.Matrix4() };
  mir.cam.userData.mirror = true;                  // le monde y dessine ses arbres simplifiés (index.js) : image minuscule et ondulée
  const mp = new THREE.Plane(), mq = new THREE.Vector3(), mv = new THREE.Vector4(), mq4 = new THREE.Vector4();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), nrm = new THREE.Vector3(0, 1, 0), rot = new THREE.Matrix4();
  // De l'eau PROCHE est-elle vraiment visible ? Un disque invisible de 250 m (plus large quand on vole), au ras de l'eau : la carte graphique compte si au moins un de ses points
  // passe devant le décor (« requête d'occultation », réponse 1 à 3 images plus tard). Caché HIDDEN fois de suite : plus de miroir. Une flaque
  // aperçue à l'horizon, dans la brume, ne coûte donc plus un second rendu : le ciel peint lui suffit.
  const HIDDEN = 8, NEAR = 250;
  let query = null, pending = false, measuring = false, hidden = 0;
  function probe(gl) {
    if (!gl.createQuery) return;                                                                 // WebGL 1 : miroir toujours calculé
    if (pending) {
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      hidden = gl.getQueryParameter(query, gl.QUERY_RESULT) ? 0 : Math.min(hidden + 1, HIDDEN);
      pending = false;
    }
    query = query || gl.createQuery();
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, query); measuring = true;
  }
  const nearWater = new THREE.Mesh(new THREE.CircleGeometry(NEAR, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  nearWater.renderOrder = 1; nearWater.frustumCulled = false; mesh.add(nearWater);           // après le décor opaque, avant l'eau (transparente)
  nearWater.onBeforeRender = (renderer, scene, camera) => { if (mir.on && !mir.busy && camera !== mir.cam) probe(renderer.getContext()); };
  nearWater.onAfterRender = (renderer) => {
    if (!measuring) return;
    const gl = renderer.getContext(); gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); measuring = false; pending = true;
  };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (!mir.on || mir.busy || camera === mir.cam) return;
    mirror(renderer, scene, camera);
  };
  function mirror(renderer, scene, camera) {
    const gone = hidden >= HIDDEN;                                                          // plus d'eau proche : le reflet s'efface en 10 images, puis plus rien
    if (gone && U.uReflOn.value <= 0) { mir.have = false; return; }
    if (!mir.rt || mir.rt.width !== mir.size) {
      if (mir.rt) mir.rt.dispose();
      mir.rt = new THREE.WebGLRenderTarget(mir.size, Math.round(mir.size / 2), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
      U.uRefl.value = mir.rt.texture;
    }
    const c = mir.cam, wp = v1.setFromMatrixPosition(mesh.matrixWorld), cp = v2.setFromMatrixPosition(camera.matrixWorld);
    U.uReflOn.value = gone ? Math.max(0, U.uReflOn.value - 0.1) : 1;
    if (cp.y < SEA + 0.1) { U.uReflOn.value = 0; return; }                                    // caméra sous l'eau
    mir.frame++;
    if (mir.frame % 2 === 0 && mir.have) { return; }                                              // une image sur deux : on garde le miroir précédent
    // caméra virtuelle : celle du joueur, retournée par rapport au plan de l'eau
    const view = v3.copy(wp).sub(cp); view.reflect(nrm).negate().add(wp);
    rot.extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(cp), tgt = new THREE.Vector3().copy(wp).sub(look).reflect(nrm).negate().add(wp);
    c.position.copy(view); c.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm); c.lookAt(tgt);
    c.far = Math.min(camera.far, 1400); c.near = camera.near; c.fov = camera.fov; c.aspect = camera.aspect; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    // on ne garde que ce qui est au-dessus de l'eau par un plan de coupe OBLIQUE dans la projection (Lengyel, comme Reflector de Three) : surtout pas renderer.clippingPlanes,
    // dont l'état resterait actif pour la suite du rendu principal et ferait disparaître l'eau elle-même une image sur deux (clignotement)
    { const P = c.projectionMatrix, e = P.elements; mp.setFromNormalAndCoplanarPoint(nrm, mq.set(0, SEA - 0.02, 0)).applyMatrix4(c.matrixWorldInverse); mv.set(mp.normal.x, mp.normal.y, mp.normal.z, mp.constant);
      mq4.set((Math.sign(mv.x) + e[8]) / e[0], (Math.sign(mv.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); mv.multiplyScalar(2 / mv.dot(mq4));
      e[2] = mv.x; e[6] = mv.y; e[10] = mv.z + 1 - 0.003; e[14] = mv.w; }
    U.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(mesh.matrixWorld);
    // rendu du miroir : sans l'eau, sans ombres recalculées, en ne gardant que ce qui est au-dessus de l'eau
    const prevRT = renderer.getRenderTarget(), shAuto = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled;
    const skipped = scene.children.filter((o) => o.userData.noMirror && o.visible);          // détails au ras du sol : invisibles dans un reflet
    for (const o of skipped) o.visible = false;
    mir.busy = true; mesh.visible = false; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false;
    renderer.setRenderTarget(mir.rt); renderer.clear(); renderer.render(scene, c);
    renderer.setRenderTarget(prevRT); renderer.shadowMap.autoUpdate = shAuto; renderer.xr.enabled = xr; mesh.visible = true; mir.busy = false; mir.have = true;
    for (const o of skipped) o.visible = true;
  }
  const base = new THREE.Color(0x2f86b4).convertSRGBToLinear(), alt = new THREE.Color(0x3a97bd).convertSRGBToLinear();
  return {
    mesh, setSky,
    /** Miroir réel : on = actif ; size = largeur de l'image (384 conseillé ; 0 = coupé). */
    setReflection(on, size) { mir.on = !!on && size !== 0; if (size) mir.size = size; if (!mir.on) { U.uReflOn.value = 0; } },
    update(cam, t) {
      mesh.position.x = Math.round(cam.x / 64) * 64; mesh.position.z = Math.round(cam.z / 64) * 64;
      mesh.position.y = SEA - 0.05 + Math.sin(t * 0.8) * 0.04;
      nearWater.scale.setScalar(1 + Math.max(0, cam.y - SEA - 10) / 60);                    // de haut, on voit l'eau de plus loin
      nm.offset.set((t * 0.004) % 1, (t * 0.0027) % 1);
      mat.color.copy(base).lerp(alt, 0.5 + 0.5 * Math.sin(t * 0.5));
    },
  };
}
