#!/usr/bin/env python3
"""Dessine à plat le décor de l'accueil (menu/icon/decor/*.png) à partir de modèles 3D de assets/ (Quaternius, CC0).

Vue orthographique, trois tons par couleur, contour encre comme les vignettes du menu. Les .glb ne sont lus qu'ici :
la page charge seulement les petits PNG. Besoin de Playwright et de Pillow.  Lancer :  python3 menu/icon/make_decor.py"""
import base64, functools, http.server, io, pathlib, shutil, threading

from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'menu' / 'icon' / 'decor'
INK = (18, 18, 14, 255)
# nom : (modèle sous assets/, rotation autour de la verticale en degrés, hauteur du PNG en pixels)
SPRITES = {
    'arbre-1': ('bibliotheque/nature-simple/Tree1.glb', 0, 300),
    'arbre-2': ('bibliotheque/nature-simple/Tree3.glb', 0, 300),
    'buisson': ('bibliotheque/nature-simple/Bush1.glb', 0, 120),
    'rocher': ('bibliotheque/nature-simple/Rock1.glb', 0, 110),
    'grange': ('bibliotheque/ferme-batiments/Barn.glb', 35, 280),
    'silo': ('bibliotheque/ferme-batiments/Silo.glb', 0, 340),
    'voiture-1': ('models/vehicles-quaternius/SUV.glb', 90, 150),
    'voiture-2': ('models/vehicles-quaternius/NormalCar1.glb', 90, 140),
}

PAGE = """<!doctype html><meta charset="utf-8"><body style="margin:0">
<script src="/vendor/three/three.min.js"></script><script src="/vendor/three/GLTFLoader.js"></script>
<script src="/vendor/meshopt/meshopt_decoder.js"></script>
<script>
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputEncoding = THREE.sRGBEncoding;
window.draw = async (url, turn, height) => {
  const loader = new THREE.GLTFLoader();
  if (window.MeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const flat = (m) => new THREE.MeshLambertMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors });
    o.material = Array.isArray(o.material) ? o.material.map(flat) : flat(o.material);
    o.geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    o.geometry.computeVertexNormals();   // une normale par face : aplats nets
  });
  const scene = new THREE.Scene(), pivot = new THREE.Group();
  pivot.rotation.y = turn * Math.PI / 180; pivot.add(model); scene.add(pivot);
  scene.add(new THREE.AmbientLight(0xffffff, .62));
  const sun = new THREE.DirectionalLight(0xffffff, .42); sun.position.set(-.5, 1, .8); scene.add(sun);
  // caméra de face, très légèrement plongeante
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1000);
  const tilt = 8 * Math.PI / 180;
  const box = new THREE.Box3().setFromObject(pivot), c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3()).length();
  cam.position.set(c.x, c.y + Math.sin(tilt) * d * 2, c.z + Math.cos(tilt) * d * 2); cam.lookAt(c); cam.updateMatrixWorld();
  const view = new THREE.Box3();
  for (let i = 0; i < 8; i++) view.expandByPoint(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse));
  cam.left = view.min.x; cam.right = view.max.x; cam.top = view.max.y; cam.bottom = view.min.y; cam.updateProjectionMatrix();
  const h = height * 2, w = Math.round(h * (view.max.x - view.min.x) / (view.max.y - view.min.y));
  renderer.setSize(w, h); renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
};
</script>"""


def outline(img, width):
    """Contour encre autour de la silhouette, puis réduction de moitié (bords lissés)."""
    pad = width + 2
    big = Image.new('RGBA', (img.width + pad * 2, img.height + pad * 2))
    big.paste(img, (pad, pad))
    mask = big.getchannel('A').point(lambda a: 255 if a > 100 else 0).filter(ImageFilter.MaxFilter(width * 2 + 1))
    base = Image.new('RGBA', big.size, (0, 0, 0, 0))
    base.paste(INK, (0, 0), mask)
    base.alpha_composite(big)
    base = base.crop(base.getbbox())
    return base.resize((base.width // 2, base.height // 2), Image.LANCZOS)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    OUT.mkdir(exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as p:
        options = {'args': ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']}
        chrome = shutil.which('google-chrome')
        if chrome:
            options['executable_path'] = chrome
        browser = p.chromium.launch(**options)
        page = browser.new_page()
        page.route('**/__decor__', lambda route: route.fulfill(body=PAGE, content_type='text/html'))
        page.goto(base + '/__decor__')
        for name, (model, turn, height) in SPRITES.items():
            data = page.evaluate('([u, t, h]) => draw(u, t, h)', ['/assets/' + model, turn, height])
            img = Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
            out = outline(img, 6)
            out.save(OUT / f'{name}.png', optimize=True)
            print(f'{name}.png  {out.width}x{out.height}')
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    main()
