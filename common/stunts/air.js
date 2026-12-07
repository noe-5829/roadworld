// Aide de pilotage en l'air (facultative) : la physique des véhicules ne retourne jamais la caisse (tangage et roulis suivent le sol
// et la trajectoire, bornés), donc sans cette aide seuls les sauts « à plat » existent. Ici le joueur fait tourner la caisse en l'air.
// C'est purement visuel (la trajectoire ne change pas) : on compose une rotation « de cascade » avec l'orientation que vehicle.step vient de poser.
//   en l'air :  S / ↓ = saut en arrière (nez qui monte) · Q D / ← → = tonneau · Espace (frein à main) + Q D = vrille · Espace + Z / ↑ = saut en avant
//   (Z seul ne fait RIEN : on garde le pied sur l'accélérateur en sautant sans partir en salto ; un petit braquage est ignoré : zone morte)
//   Un jeu qui veut d'autres touches passe controls.trick = { pitch, roll, yaw } (−1..1 ; pitch > 0 = nez qui monte ; roll > 0 = roule à droite ; yaw > 0 = vrille à droite).
// À la réception : si la caisse est inclinée de côté (deux roues) elle reste ainsi un instant puis se redresse ; sur le toit ou le nez
// (raté), elle reste un instant puis se redresse (le jeu décide des dégâts avec l'événement `land` du tracker : clean = false).
// Ordre dans la boucle du jeu : vehicle.step(dt, air.filter(controls)) → air.update(dt, controls) → tracker.update(dt).
// air.filter : la physique des véhicules freine/accélère aussi en l'air (S = freinage, donc un saut en arrière raccourcirait le saut) :
// en cascade, filter() neutralise accélérateur, frein, frein à main et braquage envoyés au véhicule (voir LIVRAISON.md, demande à la mission 4).
import { resolveConfig } from './config.js';
import * as Q from './quat.js';

const DEG = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * @param {object} vehicle  véhicule de common/vehicles
 * @param {object} [opts]
 * @param {string|object} [opts.config]  même réglage que le tracker (on lit la section `air` et `landing`)
 */
export function createAirControl(vehicle, opts = {}) {
  const cfg = resolveConfig(opts.config), A = cfg.air, L = cfg.landing;
  let enabled = A.enabled, phase = 'ground', timer = 0, hold = 0;
  const tilt = Q.identity(), dq = Q.identity(), base = Q.identity(), comp = Q.identity(), ax = { upY: 1, rightY: 0, fwdY: 0 };
  const w = { x: 0, y: 0, z: 0 };       // vitesses de rotation actuelles (repère du véhicule, rad/s)

  const apply = (g) => { Q.copy(g.quaternion, base); Q.mul(base, tilt, comp); g.quaternion.set(comp.x, comp.y, comp.z, comp.w); };
  const isIdentity = () => Math.abs(tilt.w) > 0.99999;

  function update(dt, controls = {}) {
    const g = vehicle.group, s = vehicle.state;
    if (!g || !g.quaternion || !s) return;
    const suspended = s.flying || vehicle.kind === 'heli' || vehicle.destroyed;
    const air = !s.onGround && !suspended;
    if (air && enabled) {
      if (phase !== 'air') { phase = 'air'; Q.copy(Q.identity(), tilt); w.x = w.y = w.z = 0; }
      // commandes → vitesses voulues (repère du véhicule) : nez qui monte = +X ; roule à droite = −Z ; vrille à droite = −Y
      let pitch, roll, yaw;
      const T = controls.trick;
      if (T) { pitch = clamp(T.pitch || 0, -1, 1); roll = clamp(T.roll || 0, -1, 1); yaw = clamp(T.yaw || 0, -1, 1); }
      else {
        const spin = !!controls.handbrake, thr = controls.throttle || 0, st = Math.abs(controls.steer || 0) < A.steerDeadzone ? 0 : clamp(controls.steer, -1, 1);
        pitch = thr < -0.5 || (controls.brake || 0) > 0.5 ? 1 : (spin && thr > 0.5 ? -1 : 0);
        roll = spin ? 0 : st; yaw = spin ? st : 0;
      }
      const tx = pitch * A.pitchRate, ty = -yaw * A.yawRate, tz = -roll * A.rollRate;
      const k = Math.min(1, A.response * dt);
      w.x += (tx - w.x) * k; w.y += (ty - w.y) * k; w.z += (tz - w.z) * k;
      Q.fromRotVec(w.x * dt, w.y * dt, w.z * dt, dq); Q.mul(tilt, dq, tilt); Q.normalize(tilt);
      apply(g);
      return;
    }
    if (phase === 'air') {
      // première image au sol : on garde l'inclinaison telle quelle (le tracker la lit pour juger la réception), on décide de la suite
      phase = 'landed'; timer = 0; w.x = w.y = w.z = 0;
      apply(g); Q.axes(g.quaternion, ax);
      const tiltDeg = Math.acos(clamp(ax.upY, -1, 1)) * DEG, lean = Math.abs(Math.asin(clamp(ax.rightY, -1, 1))) * DEG;
      hold = tiltDeg > L.bailTilt ? A.bailHold : (lean >= L.twoWheelsMin && lean <= L.twoWheelsMax && ax.upY > 0.1 ? A.holdTwoWheels : 0);
      return;
    }
    if (phase === 'landed') {
      timer += dt;
      if (timer > hold) Q.easeToIdentity(tilt, Math.min(1, dt / Math.max(0.016, A.recover) * 3));
      if (isIdentity()) { Q.copy(Q.identity(), tilt); phase = 'ground'; } else apply(g);
      return;
    }
    if (!isIdentity()) { Q.copy(Q.identity(), tilt); }   // vol activé, épave, désactivation en cours de saut : on repart de zéro
  }

  const out = {};
  /** Commandes à donner à vehicle.step : identiques, sauf en l'air (aide active) où les commandes de conduite sont mises à zéro. */
  function filter(controls = {}) {
    const s = vehicle.state;
    if (!enabled || !s || s.onGround || s.flying || vehicle.kind === 'heli') return controls;
    return Object.assign(out, controls, { throttle: 0, brake: 0, steer: 0, handbrake: false });
  }

  return {
    update, filter,
    /** Active/désactive l'aide (désactivée : la caisse ne tourne plus qu'avec la physique du module véhicules). */
    setEnabled(on) { enabled = !!on; if (!enabled) { Q.copy(Q.identity(), tilt); phase = 'ground'; } },
    /** Après une téléportation ou une réparation : remet la caisse droite. */
    reset() { Q.copy(Q.identity(), tilt); w.x = w.y = w.z = 0; phase = 'ground'; },
    get active() { return phase !== 'ground'; },
  };
}
