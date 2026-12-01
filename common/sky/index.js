// STUB v0 — remplacé par la mission 3. L'API ne change pas : voir docs/CONTRACT.md §6.
/**
 * @param {object} ctx
 * @param {{style?:'realistic'|'flat', dayLengthSec?:number, startHour?:number, stars?:boolean, clouds?:boolean, shadows?:boolean}} opts
 */
export function createSky(ctx, opts = {}) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x6a6a50, 0.9);
  const sun = new THREE.DirectionalLight(0xfff2d0, 0.8);
  sun.position.set(60, 100, 40);
  group.add(hemi, sun);
  ctx.scene.add(group);
  ctx.scene.background = new THREE.Color(0x47d6fd);
  let hour = opts.startHour ?? 10;
  return {
    group, sun, hemi,
    sunDir: sun.position.clone().normalize(),
    daylight: 1,                       // 0 (nuit) à 1 (plein jour)
    get hour() { return hour; },
    setTime(h) { hour = h; },
    update(dt) {},
    follow(position) {},               // la lumière et le ciel suivent la caméra (origine flottante)
    dispose() { ctx.scene.remove(group); },
  };
}
