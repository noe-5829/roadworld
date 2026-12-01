// STUB v0 — remplacé par la mission 4. L'API ne change pas : voir docs/CONTRACT.md §8.
/**
 * @param {object} ctx
 * @param {{look?:'civil'|'cop'|'swat'|'player'|string, style?:'lowpoly'|'voxel', color?:number}} spec
 */
export function createPerson(ctx, spec = {}) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.4), new THREE.MeshLambertMaterial({ color: spec.color ?? 0x3366aa }));
  m.position.y = 0.85;
  group.add(m);
  return {
    group,
    /** anim : 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'shoot' | 'dead' */
    play(anim, opts) {},
    update(dt) {},
    dispose() { group.parent && group.parent.remove(group); },
  };
}
