// Jeu d'exemple : un sol, une voiture qu'on conduit (Z / flèches), un ciel complet avec cycle jour/nuit et météo.
// Copie ce dossier pour démarrer un jeu.
// Essais rapides : M = météo suivante · T = avancer de 2 h · ?style=flat (aplats Arcade) · ?hour=18 · ?weather=storm · ?debug (panneau de réglage)
import { defineGame } from '../../common/core/index.js';
import { createSky, attachSkyDebug } from '../../common/sky/index.js';
import { createVehicle } from '../../common/vehicles/index.js';

const Q = new URLSearchParams(location.search);
let ctx, sky, car, dbg;

export default defineGame({
  id: 'template',
  title: 'Modèle',
  saveSchema: 1,
  bindings: {
    accelerate: ['z', 'w', 'ArrowUp'], brake: ['s', 'ArrowDown'],
    left: ['q', 'a', 'ArrowLeft'], right: ['d', 'ArrowRight'],
    weather: ['m'], time: ['t'],
    pause: ['Escape', 'p'],
  },
  init(c) {
    ctx = c;
    const THREE = ctx.THREE;
    const flat = Q.get('style') === 'flat';
    sky = createSky(ctx, {
      style: flat ? 'flat' : 'realistic',
      startHour: +(Q.get('hour') || 10),
      weather: Q.get('weather') || 'partly',
      weatherAuto: Q.get('auto') === '1',                      // ?auto=1 : la météo change toute seule
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ color: 0x61b15b }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;                               // le sol reçoit les ombres
    ctx.scene.add(ground);
    car = createVehicle(ctx, { color: 0xac1f1d });
    car.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });   // la voiture projette son ombre
    ctx.scene.add(car.group);
    if (Q.has('debug')) dbg = attachSkyDebug(ctx, sky);        // heure, vitesse du temps, météo, ombres
    ctx.save.update('launches', (n) => n + 1, 0);
  },
  update(dt) {
    const i = ctx.input;
    car.step(dt, { throttle: i.down('accelerate') ? 1 : i.down('brake') ? -0.6 : 0, steer: i.axis('left', 'right'), brake: 0, handbrake: false, nitro: false });
    const s = car.state;
    // caméra derrière la voiture, qui regarde un peu au-dessus de l'horizon pour qu'on voie le ciel
    ctx.camera.position.set(s.x + Math.sin(s.yaw) * 9, 5, s.z + Math.cos(s.yaw) * 9);
    ctx.camera.lookAt(s.x - Math.sin(s.yaw) * 30, 5, s.z - Math.cos(s.yaw) * 30);
    if (i.pressed('weather')) {                                // M : météo suivante, en 8 s
      const names = sky.weather.names;
      sky.weather.set(names[(names.indexOf(sky.weather.target) + 1) % names.length], { duration: 8 });
    }
    if (i.pressed('time')) sky.setTime(sky.hour + 2);          // T : +2 h
    sky.update(dt);
    sky.follow(car.group.position);                            // la lumière, les ombres et la pluie suivent la voiture
    if (dbg) dbg.update();
  },
});
