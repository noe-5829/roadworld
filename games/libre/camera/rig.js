// Caméras de Libre : arrière, intérieur, avant (voiture) · orbite (à pied) · libre (mode photo).
// Une seule caméra Three, repositionnée : le changement de vue ne crée rien, donc aucune pause (le préchauffage est fait au chargement).
export const MODES = ['back', 'interior', 'front'];

export function createCameraRig(ctx, world) {
  const THREE = ctx.THREE, cam = ctx.camera;
  cam.near = 0.4; cam.far = 1800; cam.rotation.order = 'YXZ'; cam.updateProjectionMatrix();
  let shakeT = 0;
  const s = { mode: 'back', yawOff: 0, pitchOff: 0, idle: 0, camYaw: 0, footYaw: 0, footElev: 0.3, fov: 62, cockRot: { x: 0, y: 0, z: 0 } };
  const photo = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, on: false };
  const look = new THREE.Vector3(), want = new THREE.Vector3(), eyeQ = new THREE.Quaternion(), headQ = new THREE.Quaternion(), headE = new THREE.Euler(0, 0, 0, 'YXZ');
  const setNear = (n) => { if (cam.near !== n) { cam.near = n; cam.updateProjectionMatrix(); } };
  let first = true;

  const setFov = (f) => { s.fov += (f - s.fov) * 0.1; if (Math.abs(cam.fov - s.fov) > 0.05) { cam.fov = s.fov; cam.updateProjectionMatrix(); } };
  const clampGround = (extra) => { const g = world.groundAt(cam.position.x, cam.position.z) + extra; if (cam.position.y < g) cam.position.y = g; };

  /** Souris (pointeur verrouillé) → décalage de la vue. dx, dy en pixels. */
  function mouse(dx, dy, dt) {
    if (dx || dy) { s.yawOff -= dx * 0.0025; s.pitchOff = Math.max(-0.7, Math.min(0.9, s.pitchOff - dy * 0.0022)); s.idle = 0; }
    else s.idle += dt;
  }

  return {
    s, photo,
    next() { s.mode = MODES[(MODES.indexOf(s.mode) + 1) % MODES.length]; s.yawOff = 0; s.pitchOff = 0; first = true; return s.mode; },
    /** Forward (x, z) de la caméra, pour le chargement des cellules. */
    forward(out) { out.x = -Math.sin(cam.rotation.y); out.z = -Math.cos(cam.rotation.y); return out; },

    /** Voiture : t = { x, y, z, yaw, pitch, roll, speed } ; eye(pos, quat) donne les yeux du conducteur (module véhicules). */
    car(dt, t, mdx, mdy, eye) {
      mouse(mdx, mdy, dt); setNear(s.mode === 'interior' ? 0.05 : 0.4);
      if (s.idle > 1.6 && s.mode !== 'interior') { s.yawOff *= Math.max(0, 1 - dt * 2.5); s.pitchOff *= Math.max(0, 1 - dt * 2.5); }
      const sp = Math.abs(t.speed), k = 1 - Math.exp(-dt * 7);
      let dy = t.yaw + s.yawOff - s.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      s.camYaw = first ? t.yaw + s.yawOff : s.camYaw + dy * (1 - Math.exp(-dt * 5));
      if (s.mode === 'back') {
        const big = t.big || 0;                                               // bus, camion : reculer et monter pour voir la route
        const dist = 8 + big * 2.8 + Math.min(5, sp * 0.07), hgt = 2.9 + big * 1.5 + Math.min(1.2, sp * 0.02) + s.pitchOff * 3;
        want.set(t.x + Math.sin(s.camYaw) * dist, t.y + hgt, t.z + Math.cos(s.camYaw) * dist);
        if (first) cam.position.copy(want); else cam.position.lerp(want, k);
        clampGround(1.0);
        look.set(t.x - Math.sin(s.camYaw) * 7, t.y + 1.5 + s.pitchOff * 4, t.z - Math.cos(s.camYaw) * 7);
        cam.lookAt(look); setFov(62 + Math.min(20, sp * 0.3) + (t.boost ? 6 : 0));
        // vie de la caméra : tremblement léger à grande vitesse (plus fort en boost), petit roulis dans les virages
        shakeT += dt * 38; const sh = Math.max(0, sp - 35) * 0.0009 * (t.boost ? 2 : 1);
        cam.position.y += Math.sin(shakeT) * sh; cam.position.x += Math.cos(shakeT * 0.83) * sh * 0.6;
        cam.rotateZ((t.roll || 0) * 0.35);
      } else if (s.mode === 'front') {
        const big = t.big || 0, d = 8.5 + big * 2.8;
        want.set(t.x - Math.sin(s.camYaw) * d, t.y + 2.6 + big * 1.2, t.z - Math.cos(s.camYaw) * d);
        if (first) cam.position.copy(want); else cam.position.lerp(want, k);
        clampGround(1.0);
        look.set(t.x, t.y + 1.2, t.z); cam.lookAt(look); setFov(64 + Math.min(14, sp * 0.2));
      } else {                                                               // intérieur : yeux du conducteur fournis par le module, on peut tourner la tête
        eye(cam.position, eyeQ);
        headE.set(s.pitchOff, s.yawOff, 0); headQ.setFromEuler(headE);
        cam.quaternion.copy(eyeQ).multiply(headQ);
        setFov(70 + Math.min(8, sp * 0.1));                                  // champ de vision large : on voit bien la route
      }
      first = false;
    },

    /** À pied : t = { x, y, z }. dTurn = rotation clavier (rad), mdx/mdy souris. */
    foot(dt, t, dTurn, mdx, mdy) {
      setNear(0.4);
      s.footYaw += dTurn - mdx * 0.0025; s.footElev = Math.max(-0.1, Math.min(1.2, s.footElev - mdy * 0.0022));
      const c = Math.cos(s.footElev), dist = 5.2;
      want.set(t.x + Math.sin(s.footYaw) * c * dist, t.y + 1.6 + Math.sin(s.footElev) * dist, t.z + Math.cos(s.footYaw) * c * dist);
      if (first) cam.position.copy(want); else cam.position.lerp(want, 1 - Math.exp(-dt * 14));
      clampGround(0.7);
      look.set(t.x, t.y + 1.5, t.z); cam.lookAt(look); setFov(64);
      first = false;
      return s.footYaw;
    },

    /** Mode photo : caméra libre. move = { f, r, u } (−1..1), fast : booléen. */
    free(dt, move, fast, mdx, mdy) {
      setNear(0.4);
      photo.yaw -= mdx * 0.0025; photo.pitch = Math.max(-1.5, Math.min(1.5, photo.pitch - mdy * 0.0022));
      const v = (fast ? 40 : 12) * dt, cy = Math.cos(photo.yaw), sy = Math.sin(photo.yaw);
      photo.x += (-sy * move.f + cy * move.r) * v; photo.z += (-cy * move.f - sy * move.r) * v; photo.y += move.u * v;
      const g = world.groundAt(photo.x, photo.z) + 0.6; if (photo.y < g) photo.y = g;
      cam.position.set(photo.x, photo.y, photo.z); cam.rotation.set(photo.pitch, photo.yaw, 0); setFov(58);
    },
    startPhoto() { photo.x = cam.position.x; photo.y = cam.position.y; photo.z = cam.position.z; photo.yaw = cam.rotation.y; photo.pitch = cam.rotation.x; photo.on = true; },
    endPhoto() { photo.on = false; first = true; },
    /** Place la caméra derrière une position, avant la première image (évite le saut de caméra). */
    snap() { first = true; },
  };
}
