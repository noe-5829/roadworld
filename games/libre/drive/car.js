// Voiture du joueur : tout vient de createVehicle (module 4) — physique réaliste, sauts sur les rampes, collisions avec le monde,
// dégâts nets, feux arrière toujours allumés (plus vifs au freinage), vue intérieure avec pavillon. On ajoute seulement :
// les plaques de vitesse, le turbo, les phares de nuit (la réparation se paie : voir game.js).
// Aucun son dans Libre (demande de Noé).
import { createSkids } from './skids.js';
import { createVehicle, makeFir } from '../../../common/vehicles/index.js';
import { createHeadlightBeams } from '../../../common/sky/index.js';
import { createRealism } from './realism.js';
import { createStuntTracker, createAirControl, createStuntHud } from '../../../common/stunts/index.js';   // argent, sauts, tricks : module partagé (Agent 9)

const PEDAL_MIN = 0.25, PEDAL_TIME = 2.5;                              // part de puissance au premier contact, secondes pour arriver au maximum

export function createCar(ctx, world, fx) {
  let veh = null, view = 'exterior', tracker = null, air = null, stuntHud = null;
  const moneyListeners = [];
  const up = { tires: 0, susp: 0, engine: 0, boost: 0 };   // niveaux des améliorations (voir upgrades.js)
  let baseP = null, beams = null;
  const real = createRealism();
  const vworld = world.vehicleWorld();
  fx.ground = (x, z) => world.groundAt(x, z);
  fx.tireMark = () => {};                                             // les tampons plats de common/fx sont remplacés par les rubans de skids.js
  const skids = createSkids(ctx, (x, z) => world.terrainAt(x, z), (x, z) => world.terrainAt(x, z));
  let flyOn = false;
  let pedal = PEDAL_MIN;                                            // accélérateur progressif : un appui court avance doucement, un appui long pousse de plus en plus
  const st = { pitch: 0, roll: 0, air: false, airTime: 0, boost: 0, onPad: false };

  const api = {
    st, night: 0, skids,
    get stunts() { return tracker; },
    get realism() { return real; },
    /** Mouillé du sol, 0..1 (donné par le ciel). */
    wet: 0, haze: 0,
    upgrades: up,
    /** Applique les niveaux d'amélioration à la voiture actuelle (appelé à la création et à chaque achat). */
    applyUpgrades() {
      if (!veh || !baseP) return;
      const P = veh.P;
      P.latOff = baseP.latOff * (1 + 0.35 * up.tires); P.maxOff = baseP.maxOff * (1 + 0.18 * up.tires);
      P.accel = baseP.accel * (1 + 0.12 * up.engine); P.maxRoad = baseP.maxRoad * (1 + 0.06 * up.engine);
      P.restitution = baseP.restitution * (1 - 0.2 * up.susp);
      veh.damageScale = 1 / (1 + 0.5 * up.susp);
      real.base(P);
      if (tracker) { const L = tracker.config.landing; L.perfectImpact = 8 + 3 * up.susp; L.perfectTilt = 10 + 4 * up.susp; L.bailTilt = 80 + 3 * up.susp; }
    },
    /** fn({ amount, source, total }) à chaque versement d'argent (route, saut, trick). */
    onMoney(fn) { moneyListeners.push(fn); },
    setStuntsVisible(on) { if (stuntHud) stuntHud.setVisible(on); },
    get vehicle() { return veh; },
    get view() { return view; },
    /** Crée (ou remplace) la voiture. spec : { model, color }. */
    spawn(spec, x, z, yaw, keepSpeed = 0) {
      if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); }
      if (beams) beams.dispose();
      if (stuntHud) stuntHud.destroy(); if (tracker) tracker.dispose();
      veh = createVehicle(ctx, { model: spec.model, style: 'lowpoly', color: spec.color, physics: 'realistic', detail: 'normal', halos: true, world: vworld, breakdown: true });
      // Demande de Noé (21 et 22 déc.) : moins vite, facile à doser, comme dans Chaos Road (≈ 135 km/h sur route), Tab pour pousser fort.
      Object.assign(veh.P, { accel: 13, maxRoad: 38, maxOff: 30, brake: 36, steerRate: 2.0, steerFalloff: 30, latRoad: 8, latOff: 4.2 });
      Reflect.set(globalThis, '__rw', { veh });                           // outil de test (console) : __rw.veh.P.maxRoad *= 4 ; ne sert pas au jeu
      baseP = { accel: veh.P.accel, maxRoad: veh.P.maxRoad, maxOff: veh.P.maxOff, latOff: veh.P.latOff, restitution: veh.P.restitution };
      veh.damageScale = 1;                                                // les chocs comptent : la voiture peut casser
      veh.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      beams = createHeadlightBeams(ctx, veh.group);
      veh.place(x, z, yaw, world.groundAt(x, z));
      veh.state.speed = keepSpeed;
      ctx.scene.add(veh.group);
      // habitacle : construit et préchauffé maintenant (aucune pause à la première vue intérieure), sapin au rétroviseur
      veh.setView('interior'); veh.interior.hang(makeFir(ctx)); ctx.loader.warm(veh.group); veh.setView('exterior'); view = 'exterior';
      st.pitch = 0; st.roll = 0; st.air = false; st.airTime = 0; st.boost = 0; pedal = PEDAL_MIN;
      tracker = createStuntTracker(veh, { config: 'libre', events: ctx.events });
      air = createAirControl(veh, { config: 'libre' });
      stuntHud = createStuntHud(ctx, tracker);
      tracker.on('money', (e) => moneyListeners.forEach((f) => f(e)));
      api.applyUpgrades();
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
        const ctl = { throttle: c.throttle, steer: c.steer, brake: c.brake, handbrake: c.handbrake, nitro: false, jump: false };
        if (!!c.fly !== flyOn) { flyOn = !!c.fly; veh.P.fly = true; tracker.reset(); }        // le vol (E) : la physique de common/vehicles le gère ; aucune cascade ni argent en vol
        real.prepare(veh, world, api.wet);
        pedal = c.throttle > 0 ? Math.min(1, pedal + (1 - PEDAL_MIN) * dt / PEDAL_TIME) : PEDAL_MIN;
        if (flyOn || s.flying) { veh.step(dt, { ...ctl, fly: flyOn, lift: c.lift, nitro: !!c.nitro }); }
        else {
          // turbo (Tab, Maj, ou plaque de vitesse) : vitesse maximale et poussée relevées le temps du pas, puis rendues
          const boost = (c.nitro && c.throttle > 0) || st.boost > 0, P = veh.P, v0 = P.maxRoad, o0 = P.maxOff, a0 = P.accel;
          if (boost) { const k = 1.85 + 0.12 * up.boost; P.maxRoad *= k; P.maxOff *= k; P.accel *= 3.2; }
          // usure : sous 75 % de santé, la voiture perd progressivement de la vitesse et de la reprise
          const wear = 0.55 + 0.45 * Math.min(1, veh.hp / veh.maxHp / 0.75); P.maxRoad *= wear; P.maxOff *= wear; P.accel *= wear;
          const d = air.filter(ctl);
          veh.step(dt, d.throttle > 0 ? { ...d, throttle: boost ? 1 : d.throttle * pedal } : d);
          P.maxRoad = v0; P.maxOff = o0; P.accel = a0;
          air.update(dt, ctl);
        }
      } else {
        veh.step(dt, { throttle: 0, steer: 0, brake: 0.6, handbrake: true, nitro: false, jump: false });
      }
      const gy = vworld.groundAt(s.x, s.z);                              // contrôle de sécurité : jamais sous le sol
      if (s.y < gy - 0.25) { s.y = gy; if (s.vy < 0) s.vy = 0; veh.group.position.y = gy; }
      real.visual(dt, veh, up.susp);
      skids.update(dt, veh, api.wet, api.night);
      veh.setHeadlights(api.night > 0.45);
      if (beams) beams.update(api.night, api.haze);
      st.onPad = s.onGround && world.padAt(s.x, s.z);
      if (st.onPad) st.boost = 0.7 + 0.2 * up.boost;
      if (st.boost > 0) st.boost -= dt;
      if (active && !flyOn && !s.flying) tracker.update(dt);
      st.air = !s.onGround; st.airTime = st.air ? st.airTime + dt : 0; st.pitch = s.pitch; st.roll = s.roll;
      return s;
    },
    dispose() { skids.dispose(); if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); } },
  };
  return api;
}
