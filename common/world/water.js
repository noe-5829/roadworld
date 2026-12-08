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
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA - 0.05;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const base = new THREE.Color(0x2f86b4).convertSRGBToLinear(), alt = new THREE.Color(0x3a97bd).convertSRGBToLinear();
  return {
    mesh,
    update(cam, t) {
      mesh.position.x = Math.round(cam.x / 64) * 64; mesh.position.z = Math.round(cam.z / 64) * 64;
      mesh.position.y = SEA - 0.05 + Math.sin(t * 0.8) * 0.04;
      nm.offset.set((t * 0.004) % 1, (t * 0.0027) % 1);
      mat.color.copy(base).lerp(alt, 0.5 + 0.5 * Math.sin(t * 0.5));
    },
  };
}
