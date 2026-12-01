// STUB v0 — remplacé par la mission 4. L'API ne change pas : voir docs/CONTRACT.md §8.
/**
 * @param {object} ctx
 * @param {{model?:string, style?:'lowpoly'|'voxel', color?:number, physics?:'arcade'|'realistic'|'goofy', hp?:number}} spec
 */
export function createVehicle(ctx, spec = {}) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4), new THREE.MeshLambertMaterial({ color: spec.color ?? 0xac1f1d }));
  body.position.y = 0.6;
  group.add(body);
  const v = {
    group,
    state: { x: 0, z: 0, y: 0, yaw: 0, speed: 0 },   // yaw 0 = vers −Z
    hp: spec.hp ?? 100, maxHp: spec.hp ?? 100,
    /** controls : { throttle:-1..1, steer:-1..1, brake:0..1, handbrake:boolean, nitro:boolean } */
    step(dt, controls) {
      const s = v.state;
      s.speed += (controls.throttle * 30 - s.speed * 0.5) * dt;
      s.yaw -= controls.steer * dt * Math.min(1.5, Math.abs(s.speed) * 0.1);
      s.x += -Math.sin(s.yaw) * s.speed * dt;
      s.z += -Math.cos(s.yaw) * s.speed * dt;
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.yaw;
    },
    damage(info) {},                    // { point:Vector3, normal:Vector3, impulse:number }
    repair(amount) { v.hp = Math.min(v.maxHp, v.hp + amount); },
    explode() {},
    dispose() { group.parent && group.parent.remove(group); },
  };
  return v;
}
