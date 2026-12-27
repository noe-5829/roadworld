// Blessures visibles : ralentissement, boiterie, barre de vie des gros monstres. Réglages ici.

/** 0 = en forme (plus de 50 % de vie) … 1 = à l'agonie. */
export const woundLevel = (hp, maxHp) => (maxHp > 0 ? Math.max(0, Math.min(1, (0.5 - hp / maxHp) / 0.4)) : 0);
/** Facteur de vitesse d'un blessé (1 → 0,6). */
export const woundSpeed = (hp, maxHp) => 1 - 0.4 * woundLevel(hp, maxHp);

/** Barre de vie flottante : deux sprites (fond, jauge alignée à gauche), toujours face à la caméra. */
export function makeHpBar(THREE, width) {
  const mk = (color, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, depthWrite: false, fog: false, transparent: true, toneMapped: false })); s.renderOrder = order; return s; };
  const g = new THREE.Group(), bg = mk(0x14100e, 998), fg = mk(0xe23b2e, 999), h = width * 0.085;
  bg.scale.set(width * 1.05, h * 1.5, 1); fg.scale.set(width, h, 1); g.add(bg, fg);
  // un jeu en sortie sRGB éclaircirait les couleurs : on les repasse en linéaire selon le moteur de rendu qui dessine
  let hex = 0xe23b2e;
  const paint = (s, get) => { s.onBeforeRender = (renderer) => { s.material.color.setHex(get()); if (renderer.outputEncoding === THREE.sRGBEncoding) s.material.color.convertSRGBToLinear(); }; };
  paint(bg, () => 0x14100e); paint(fg, () => hex);
  return {
    group: g,
    set(ratio) { const r = Math.max(0.001, Math.min(1, ratio)); fg.scale.x = width * r; fg.center.set(0.5 / r, 0.5); hex = r > 0.5 ? 0x6fcf4a : r > 0.25 ? 0xf0b030 : 0xe23b2e; },
    dispose() { bg.material.dispose(); fg.material.dispose(); },
  };
}
