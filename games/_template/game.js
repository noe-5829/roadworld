// Jeu d'exemple : un sol, une voiture qu'on conduit (Z / flèches), le ciel. Copie ce dossier pour démarrer un jeu.
import { defineGame } from '../../common/core/index.js';
import { createSky } from '../../common/sky/index.js';
import { createVehicle } from '../../common/vehicles/index.js';

let ctx, sky, car;

export default defineGame({
  id: 'template',
  title: 'Modèle',
  saveSchema: 1,
  bindings: {
    accelerate: ['z', 'w', 'ArrowUp'], brake: ['s', 'ArrowDown'],
    left: ['q', 'a', 'ArrowLeft'], right: ['d', 'ArrowRight'],
    pause: ['Escape', 'p'],
  },
  init(c) {
    ctx = c;
    const THREE = ctx.THREE;
    sky = createSky(ctx, { style: 'flat' });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ color: 0x61b15b }));
    ground.rotation.x = -Math.PI / 2;
    ctx.scene.add(ground);
    car = createVehicle(ctx, { color: 0xac1f1d });
    ctx.scene.add(car.group);
    ctx.save.update('launches', (n) => n + 1, 0);
  },
  update(dt) {
    const i = ctx.input;
    car.step(dt, { throttle: i.down('accelerate') ? 1 : i.down('brake') ? -0.6 : 0, steer: i.axis('left', 'right'), brake: 0, handbrake: false, nitro: false });
    const s = car.state;
    ctx.camera.position.set(s.x + Math.sin(s.yaw) * 9, 5, s.z + Math.cos(s.yaw) * 9);
    ctx.camera.lookAt(s.x, 1, s.z);
    sky.update(dt);
  },
});
