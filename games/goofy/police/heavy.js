// Gros moyens : l'hélicoptère (4 étoiles et plus) et le canon du char (5 étoiles).
import { GS } from '../engine/shared.js';
import { glow } from '../fx/fx.js';
import { hurtPlayer } from '../player/player-3.js';
import { scene } from '../render/render-1.js';
import { WATER, clamp, surfaceAt } from '../world/world-1.js';

// ---------- hélicoptère ----------
export function heliStep(c, dt, stars, addTracer) {
  const P = GS.P, away = c.leave || GS.gameOver || stars < 4;
  const dx = P.x - c.x, dz = P.z - c.z, dist = Math.hypot(dx, dz);
  c.dist = dist;
  c.orbit += dt * 0.32;
  const tx = away ? c.x - dx : P.x + P.vx * 0.7 + Math.cos(c.orbit) * 30;
  const tz = away ? c.z - dz : P.z + P.vz * 0.7 + Math.sin(c.orbit) * 30;
  const ex = tx - c.x, ez = tz - c.z, ed = Math.hypot(ex, ez) || 1;
  const want = Math.min(c.T.v, ed * 1.4), k = Math.min(1, dt * 1.6);
  c.vx += (ex / ed * want - c.vx) * k; c.vz += (ez / ed * want - c.vz) * k;
  c.x += c.vx * dt; c.z += c.vz * dt; c.v = Math.hypot(c.vx, c.vz);
  const ty = away ? c.y + 30 : Math.max(Math.max(surfaceAt(c.x, c.z), WATER) + 20, P.y + 13);
  c.y += clamp(ty - c.y, -14 * dt, 18 * dt);
  const face = Math.atan2(-dx, -dz);
  let d = (face - c.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  c.yaw += d * Math.min(1, dt * 3);
  c.pitch = -Math.min(0.25, c.v / 250);
  for (const p of c.car.pieces) { if (p.name === 'rotor') p.pivot.rotation.y += dt * 38; else p.pivot.rotation.x += dt * 45; }
  c.car.g.visible = dist < 640;
  // rafales de trois balles
  c.shoot -= dt;
  if (!away && dist < 85 && c.shoot <= 0) {
    c.shoot = 2.4 + Math.random(); c.burst = 3; c.burstT = 0;
  }
  if (c.burst > 0 && !GS.gameOver && (c.burstT -= dt) <= 0) {
    c.burst--; c.burstT = 0.14;
    const hit = Math.random() < clamp(0.42 - Math.hypot(P.vx, P.vz) * 0.006, 0.12, 0.42), sp = hit ? 0.3 : 3;
    addTracer(c.x, c.y + 0.8, c.z, P.x + (Math.random() - 0.5) * sp, P.y + 0.8, P.z + (Math.random() - 0.5) * sp);
    GS.pt(glow, c.x, c.y + 0.8, c.z, 0, 0, 0, 0.5, 0.07, 1, 0.85, 0.4).k = 2;
    if (hit) hurtPlayer(GS.onFoot ? 4 : 3, 'shot');
  }
  return away && dist > 480;
}

// ---------- canon du char : un cercle rouge annonce l'obus, il faut en sortir ----------
const RADIUS = 6.5;
const ringMat = new THREE.MeshBasicMaterial({ color: 0xe0241b, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
const ringGeo = new THREE.RingGeometry(RADIUS - 0.7, RADIUS, 32); ringGeo.rotateX(-Math.PI / 2);
const ring = new THREE.Mesh(ringGeo, ringMat); ring.visible = false; scene.add(ring);
const shell = { t: 0, x: 0, y: 0, z: 0, owner: null };

export function tankStep(c, dt, away) {
  const P = GS.P, dx = P.x - c.x, dz = P.z - c.z, dist = Math.hypot(dx, dz);
  const turret = c.car.pieces.find(p => p.name === 'turret');
  if (turret) turret.pivot.rotation.y = Math.atan2(-dx, -dz) - c.yaw;
  c.shoot -= dt;
  if (!away && !shell.owner && c.shoot <= 0 && dist < 90 && dist > 9) {
    c.shoot = 5.5; shell.owner = c; shell.t = 1.3;
    shell.x = P.x + P.vx * 0.55; shell.z = P.z + P.vz * 0.55; shell.y = Math.max(surfaceAt(shell.x, shell.z), WATER);
  }
}
export function shellStep(dt) {
  if (!shell.owner) return;
  if (shell.owner.dead || GS.gameOver) { shell.owner = null; return; }
  if ((shell.t -= dt) > 0) return;
  GS.createExplosion(shell.x, shell.y, shell.z, 1.4, true);
  if (Math.hypot(GS.P.x - shell.x, GS.P.z - shell.z) < RADIUS && GS.P.alt < 4) hurtPlayer(GS.onFoot ? 30 : 20, 'shot');
  shell.owner = null;
}
export function syncShell(ox, oz) {
  ring.visible = !!shell.owner;
  if (shell.owner) { ring.position.set(shell.x - ox, shell.y + 0.15, shell.z - oz); ringMat.opacity = 0.45 + 0.45 * (Math.floor(shell.t * 8) & 1); }
}
