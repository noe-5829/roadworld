// Direction de la caméra : « cette entité vaut-elle la peine d'être simulée / mise à jour ? »
// Devant la caméra (cône du champ + marge latérale), plus un petit rayon tout autour (derrière aussi : bruit, collisions proches).
// Lit toujours la caméra ACTIVE (ctx.camera, qui change avec ctx.setCamera) ; calcul de la base mis en cache par pas de simulation.
// Caméra de dessus (isométrique) : la zone pertinente est un disque autour du point regardé, de la taille de l'écran + marge.
/**
 * @param {object} ctx
 * @param {{sideMargin?:number, backRadius?:number, fovPad?:number, groundY?:number}} opts
 *   sideMargin : marge latérale en m (12) · backRadius : rayon de sécurité autour de la caméra, en m (22) ·
 *   fovPad : multiplicateur du demi-champ (1,25 : on simule un peu au-delà de l'écran) · groundY : hauteur du sol pour les vues de dessus (0)
 */
export function createRelevance(ctx, opts = {}) {
  const sideMargin = opts.sideMargin ?? 12, backRadius = opts.backRadius ?? 22, fovPad = opts.fovPad ?? 1.25, groundY = opts.groundY ?? 0;
  const st = { key: NaN, cam: null, cx: 0, cy: 0, cz: 0, fx: 0, fz: -1, sx: 1, sz: 0, tanH: 1, top: false, fx0: 0, fz0: 0, half: 0 };
  const defaultRadius = () => ((ctx.perf && ctx.perf.tier && ctx.perf.tier.viewDistance) || 500) * 0.5;

  function refresh() {
    const cam = ctx.camera, now = ctx.time ? ctx.time.now : 0;
    if (cam === st.cam && now === st.key) return;
    st.cam = cam; st.key = now;
    cam.updateWorldMatrix(true, false);                             // la position posée pendant update() n'est pas encore dans matrixWorld
    const e = cam.matrixWorld.elements;
    st.cx = e[12]; st.cy = e[13]; st.cz = e[14];
    const fx = -e[8], fy = -e[9], fz = -e[10];                     // avant = −Z de la caméra
    const hl = Math.hypot(fx, fz);
    // vue de dessus : l'avant horizontal est presque nul → disque autour du point visé sur le sol
    st.top = fy < -0.75 || hl < 0.3;
    const p = cam.projectionMatrix.elements;
    st.tanH = cam.isOrthographicCamera ? 0 : Math.min(3, (1 / p[0]) * fovPad);   // demi-champ horizontal (tangente) élargi
    if (st.top) {
      const t = fy < -0.05 ? Math.min(600, (st.cy - groundY) / -fy) : 0;
      st.fx0 = st.cx + fx * t; st.fz0 = st.cz + fz * t;           // point visé au sol
      if (cam.isOrthographicCamera) st.half = 0.5 * Math.hypot(cam.right - cam.left, cam.top - cam.bottom) / (cam.zoom || 1);
      else st.half = t * Math.hypot(1 / p[0], 1 / p[5]) * fovPad;   // demi-diagonale de l'écran projetée au sol
    } else {
      st.fx = fx / hl; st.fz = fz / hl;
      st.sx = -st.fz; st.sz = st.fx;                               // axe latéral (droite)
    }
  }

  const rel = {
    /** @param {{x:number,z:number}} position  @param {number} [radius] distance maximale d'intérêt, en m (défaut : moitié de la distance de vue) */
    isRelevant(position, radius) { return rel.isRelevantXZ(position.x, position.z, radius); },
    /** Variante sans objet (aucune allocation) pour les boucles chaudes. */
    isRelevantXZ(x, z, radius = defaultRadius()) {
      refresh();
      if (st.top) { const dx = x - st.fx0, dz = z - st.fz0, r = st.half + Math.min(radius, 80) * 0.25 + backRadius; return dx * dx + dz * dz <= r * r; }
      const dx = x - st.cx, dz = z - st.cz;
      const d2 = dx * dx + dz * dz;
      if (d2 <= backRadius * backRadius) return true;              // tout près : toujours
      if (d2 > radius * radius) return false;                      // trop loin : jamais
      const along = dx * st.fx + dz * st.fz;
      if (along <= -sideMargin) return false;                      // derrière
      const side = Math.abs(dx * st.sx + dz * st.sz);
      return side <= sideMargin + Math.max(along, 0) * st.tanH;
    },
    /** Facteur 0..1 utile pour réduire la fréquence de mise à jour des entités peu pertinentes (1 = devant, 0 = hors zone). */
    weight(position, radius = defaultRadius()) {
      refresh();
      const dx = position.x - st.cx, dz = position.z - st.cz, d = Math.sqrt(dx * dx + dz * dz);
      if (d >= radius) return 0;
      return (1 - d / radius) * (rel.isRelevantXZ(position.x, position.z, radius) ? 1 : 0.25);
    },
  };
  return rel;
}
