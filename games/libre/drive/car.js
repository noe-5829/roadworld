// Voiture du joueur : tout vient de createVehicle (module 4) — physique réaliste, sauts sur les rampes, collisions avec le monde,
// dégâts nets, feux arrière toujours allumés (plus vifs au freinage), vue intérieure avec pavillon. On ajoute seulement :
// les plaques de vitesse, le turbo, les phares de nuit, la réparation automatique (les dégâts restent cosmétiques).
// Aucun son dans Libre (demande de Noé).
import { createVehicle, makeFir } from '../../../common/vehicles/index.js';

export function createCar(ctx, world, fx) {
  let veh = null, view = 'exterior';
  const vworld = world.vehicleWorld();
  fx.ground = (x, z) => world.groundAt(x, z);
  const st = { pitch: 0, roll: 0, air: false, airTime: 0, boost: 0, onPad: false };

  const api = {
    st, night: 0,
    get vehicle() { return veh; },
    get view() { return view; },
    /** Crée (ou remplace) la voiture. spec : { model, color }. */
    spawn(spec, x, z, yaw, keepSpeed = 0) {
      if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); }
      veh = createVehicle(ctx, { model: spec.model, style: 'lowpoly', color: spec.color, physics: 'realistic', detail: 'high', halos: true, world: vworld });
      // voiture plus vive que le préréglage « realistic » brut (trop lente en jeu libre) : réglage propre à Libre, en attendant un préréglage dédié de l'Agent 8
      Object.assign(veh.P, { accel: 30, maxRoad: 68, maxOff: 46, brake: 48, steerRate: 2.0, steerFalloff: 30, latRoad: 8, latOff: 4.2 });
      veh.damageScale = 0.5;                                              // dégâts visibles mais jamais fatals (réparation automatique)
      veh.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      veh.place(x, z, yaw, world.groundAt(x, z));
      veh.state.speed = keepSpeed;
      ctx.scene.add(veh.group);
      // habitacle : construit et préchauffé maintenant (aucune pause à la première vue intérieure), sapin au rétroviseur
      veh.setView('interior'); veh.interior.hang(makeFir(ctx)); ctx.loader.warm(veh.group); veh.setView('exterior'); view = 'exterior';
      st.pitch = 0; st.roll = 0; st.air = false; st.airTime = 0; st.boost = 0;
      return veh;
    },
    /** 'interior' | 'exterior'. */
    setView(v) { if (veh && v !== view) { veh.setView(v); view = v; } },
    /** Position et orientation (monde) des yeux du conducteur. */
    eyePose(pos, quat) { veh.getInteriorPose(pos, quat); },

    /** c : { throttle, steer, brake, handbrake, nitro }. active=false : la voiture reste là, sans conducteur. */
    update(dt, c, active = true) {
      const s = veh.state;
      if (active) {
        veh.step(dt, { throttle: c.throttle, steer: c.steer, brake: c.brake, handbrake: c.handbrake, nitro: false, jump: false });
        if (c.nitro && c.throttle > 0 && s.onGround) s.speed = Math.min(s.speed + 24 * dt, 78);
      } else {
        veh.step(dt, { throttle: 0, steer: 0, brake: 0.6, handbrake: true, nitro: false, jump: false });
      }
      const gy = vworld.groundAt(s.x, s.z);                              // contrôle de sécurité : jamais sous le sol
      if (s.y < gy - 0.25) { s.y = gy; if (s.vy < 0) s.vy = 0; veh.group.position.y = gy; }
      veh.setHeadlights(api.night > 0.45);
      st.onPad = s.onGround && world.padAt(s.x, s.z);
      if (st.onPad) st.boost = 0.7;
      if (st.boost > 0) { st.boost -= dt; if (s.speed > 3) s.speed = Math.min(s.speed + 80 * dt, 88); }
      veh.repair(8 * dt);                                                 // se répare toute seule
      st.air = !s.onGround; st.airTime = st.air ? st.airTime + dt : 0; st.pitch = s.pitch; st.roll = s.roll;
      return s;
    },
    dispose() { if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); } },
  };
  return api;
}
