// Conduite : on s'appuie sur createVehicle (physique, roues, dégâts) et on y ajoute ce que le monde exige — suivi du relief,
// sauts (rampes, crêtes), collisions avec tout ce qui est construit, plaques de vitesse, eau (la voiture flotte lentement).
// Les dégâts sont purement cosmétiques : la voiture se répare toute seule. Aucun son dans Libre (demande de Noé).
import { createVehicle } from '../../../common/vehicles/index.js';
import { roadFeatures } from '../world/roads.js';
import { attachTaillights } from './lights.js';
import { CELL, SEA } from '../world/index.js';

const G = 14;                                  // gravité ressentie (m/s²) : un peu forte pour des sauts nets
const _v = { x: 0, z: 0 };

export function createCar(ctx, world, fx) {
  const THREE = ctx.THREE;
  let veh = null, lights = null;
  const st = { vy: 0, vyPrev: 0, air: false, airTime: 0, pitch: 0, roll: 0, boost: 0, floating: false, impact: 0, onPad: false };
  const lastHit = { t: -9 };

  function padAt(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const p of roadFeatures(cx + a, cz + b, CELL).pads) {
        const fx_ = -Math.sin(p.yaw), fz_ = -Math.cos(p.yaw), dx = x - p.x, dz = z - p.z;
        if (Math.abs(dx * fx_ + dz * fz_) < 4 && Math.abs(-dx * fz_ + dz * fx_) < 3) return true;
      }
    }
    return false;
  }

  const api = {
    st, night: 0,
    get vehicle() { return veh; },
    /** Crée (ou remplace) la voiture à la position donnée. spec : { model, color }. */
    spawn(spec, x, z, yaw, keepSpeed = 0) {
      if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); }
      veh = createVehicle(ctx, { model: spec.model, style: 'lowpoly', color: spec.color, physics: 'realistic', hp: 100 });
      veh.world = { groundAt: (px, pz) => world.groundAt(px, pz), blocked: (px, pz, r) => { const o = world.push(px, pz, world.groundAt(px, pz), r); return o.hit; } };
      const s = veh.state; s.x = x; s.z = z; s.yaw = yaw; s.speed = keepSpeed; s.y = world.groundAt(x, z);
      veh.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      veh.group.rotation.order = 'YXZ';
      lights = attachTaillights(ctx, veh.group);
      veh.group.position.set(s.x, s.y, s.z); veh.group.rotation.set(0, yaw, 0);
      ctx.scene.add(veh.group);
      st.vy = 0; st.vyPrev = 0; st.air = false; st.pitch = 0; st.roll = 0; st.boost = 0;
      return veh;
    },

    /** c : { throttle, steer, brake, handbrake, nitro }. active=false : la voiture reste là, sans conducteur. */
    update(dt, c, active = true) {
      const s = veh.state, grp = veh.group;
      if (active) {
        veh.step(dt, c);
        if (c.nitro && c.throttle > 0 && !st.air) s.speed = Math.min(s.speed + 24 * dt, 78);
      } else {
        veh.step(dt, { throttle: 0, steer: 0, brake: 0.6, handbrake: true, nitro: false });
        s.speed *= 0.97;
      }
      const braking = active && (c.brake > 0.1 || c.handbrake || (c.throttle < 0 && s.speed > 1));
      const reversing = active && (s.speed < -0.5 || (c.throttle < 0 && s.speed < 0.5));
      lights.update(braking, reversing, api.night);
      // plaque de vitesse
      st.onPad = !st.air && padAt(s.x, s.z);
      if (st.onPad) st.boost = 0.7;
      if (st.boost > 0) { st.boost -= dt; if (s.speed > 3) s.speed = Math.min(s.speed + 80 * dt, 88); }
      // pente : on ralentit en montée
      if (!st.air) s.speed -= 9.8 * Math.sin(st.pitch) * dt * 0.7;
      const fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);

      // collisions : deux disques (avant, arrière)
      let hit = false, nx = 0, nz = 0;
      for (const off of [1.35, -1.35]) {
        const o = world.push(s.x + fx_ * off, s.z + fz_ * off, s.y, 1.0);
        if (o.hit) { s.x += o.x - (s.x + fx_ * off); s.z += o.z - (s.z + fz_ * off); hit = true; nx = o.nx; nz = o.nz; }
      }
      if (hit) {
        const into = -(fx_ * s.speed * nx + fz_ * s.speed * nz);        // vitesse qui entre dans l'obstacle
        if (into > 0) {
          const imp = into; s.speed *= Math.max(0.2, 1 - 0.1 - imp * 0.025);
          if (imp > 3 && ctx.time.now - lastHit.t > 0.25) {
            lastHit.t = ctx.time.now; st.impact = imp;
            const p = new THREE.Vector3(s.x + fx_ * 1.4 * Math.sign(s.speed || 1), s.y + 0.6, s.z + fz_ * 1.4 * Math.sign(s.speed || 1));
            veh.damage({ point: p, normal: new THREE.Vector3(nx, 0, nz), impulse: imp });
            if (fx && fx.sparks) fx.sparks(p, new THREE.Vector3(nx, 0.3, nz), Math.min(14, 3 + imp * 0.4));
            ctx.events.emit('libre:bump', { impact: imp });
          }
        }
      }
      veh.repair(6 * dt);                                                 // se répare toute seule

      // sol, sauts, eau
      let g = world.groundAt(s.x, s.z, s.y);
      st.floating = false;
      if (g < SEA - 0.7) { g = SEA - 0.2; st.floating = true; }
      if (!st.air) {
        const vyG = (g - s.y) / dt;
        if (!st.floating && vyG < st.vyPrev - G * dt * 1.25 - 0.1 && Math.abs(s.speed) > 5) { st.air = true; st.vy = st.vyPrev; st.airTime = 0; }
        else { s.y = g; st.vyPrev += (vyG - st.vyPrev) * 0.6; if (st.floating) { const m = 9; if (s.speed > m) s.speed += (m - s.speed) * 2 * dt; if (s.speed < -4) s.speed += (-4 - s.speed) * 2 * dt; } }
      }
      if (st.air) {
        st.vy -= G * dt; s.y += st.vy * dt; st.airTime += dt;
        if (s.y <= g) {
          const hard = -st.vy;
          s.y = g; st.air = false; st.vyPrev = 0; st.vy = 0;
          if (hard > 7) { st.impact = hard; ctx.events.emit('libre:land', { impact: hard, air: st.airTime }); if (fx && fx.sparks) fx.sparks(grp.position, new THREE.Vector3(0, 1, 0), 6); }
        }
      }
      if (st.airTime > 0 && !st.air && st.airTime > 1.2) { ctx.events.emit('libre:jump', { air: st.airTime }); }
      if (!st.air) st.airTime = 0;

      // assiette : suit le relief au sol, se cabre doucement en l'air
      let tp, tr;
      if (st.air) { tp = Math.atan2(st.vy, Math.max(8, Math.abs(s.speed))) * 0.7; tr = 0; }
      else {
        const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), y = s.y + 0.5;
        const hf = world.groundAt(s.x + fx_ * 1.8, s.z + fz_ * 1.8, y), hb = world.groundAt(s.x - fx_ * 1.8, s.z - fz_ * 1.8, y);
        const hr = world.groundAt(s.x + rx * 0.9, s.z + rz * 0.9, y), hl = world.groundAt(s.x - rx * 0.9, s.z - rz * 0.9, y);
        tp = Math.atan2(hf - hb, 3.6); tr = Math.atan2(hr - hl, 1.8);
        if (st.floating) { tp = Math.sin(ctx.time.now * 1.3) * 0.03; tr = Math.sin(ctx.time.now * 1.7) * 0.04; }
      }
      const k = Math.min(1, dt * (st.air ? 4 : 10));
      st.pitch += (tp - st.pitch) * k; st.roll += (tr - st.roll) * k;
      grp.position.set(s.x, s.y, s.z); grp.rotation.set(st.pitch, s.yaw, st.roll);

      return s;
    },
    dispose() { if (veh) { ctx.scene.remove(veh.group); veh.dispose && veh.dispose(); } },
  };
  return api;
}
