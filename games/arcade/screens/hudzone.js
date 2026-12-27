// Bloc du HUD en haut à gauche (mini-carte, cases, légende des touches) : les étiquettes et les repères se posent dessous, jamais dessus.
export function belowHud(x, y, halfW, halfH) {
  let right = 0, bottom = 0;
  for (const sel of ['.ar-slotcap', '.ar-boost']) {
    const n = document.querySelector(sel); if (!n) continue;
    const r = n.getBoundingClientRect(); if (r.width) { right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom); }
  }
  return x - halfW < right && y - halfH < bottom ? bottom + halfH + 6 : y;
}
