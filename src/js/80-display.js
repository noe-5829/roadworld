// ================= affichage =================
function syncScene(dt) {
  const ox = Math.round(P.x / 1000) * 1000, oz = Math.round(P.z / 1000) * 1000;
  uOrigin.value.set(ox, oz);
  for (const c of chunks.values()) c.group.position.set(c.cx * CH - ox, 0, c.cz * CH - oz);
  // au volant la voiture suit P ; à pied elle reste garée en PK. Ciel, eau, ombres et caméra suivent toujours le joueur.
  const B = onFoot ? PK : P, px_ = P.x - ox, pz_ = P.z - oz;
  car.position.set(B.x - ox, B.y, B.z - oz);
  car.rotation.set(onFoot ? PK.pitch : pitchV, B.yaw, onFoot ? PK.roll : rollV);
  skyGroup.position.set(px_, P.y, pz_);
  water.position.set(px_, WATER, pz_);
  if (onFoot) { avatar.g.position.set(px_, P.y, pz_); avatar.g.rotation.y = P.yaw; avatar.g.visible = camMode !== 0; } else avatar.g.visible = false;

  for (const T of traffic) { T.g.position.set(T.x - ox, T.y, T.z - oz); T.g.rotation.set(T.pitch, T.yaw, 0); }
  if (gabFaces.length) { const lum = 0.32 + 0.68 * daylight; for (const f of gabFaces) f.material.color.setScalar(lum); }   // l'image s'assombrit la nuit comme le reste
  for (const w of wrecks) { w.g.position.set(w.x - ox, w.y, w.z - oz); w.g.rotation.set(w.rx, w.ry, w.rz); w.g.visible = true; }
  for (const a of animals) {
    a.g.position.set(a.x - ox, a.y, a.z - oz); a.g.rotation.y = a.yaw;
    const dx = a.x - P.x, dz = a.z - P.z, d2 = dx * dx + dz * dz, near = d2 < 95 * 95;
    if (near !== a.legsOn) { a.legsOn = near; for (const l of a.legs) l.pv.visible = near; }   // pas de pattes à dessiner de loin
    a.body.castShadow = d2 < 105 * 105;
    a.g.visible = d2 < 640 * 640;
  }
  for (const E of ents) { E.g.position.set(E.x - ox, E.y + E.hop, E.z - oz); E.g.rotation.y = E.yaw; E.g.rotation.z = E.kind === 'brain' ? Math.sin(E.ph * 9) * 0.15 : 0; }
  for (const q of meteors) q.m.position.set(q.x - ox, q.y, q.z - oz);
  syncCops(ox, oz);
  syncCannon(ox, oz);
  flushParticles(ox, oz);

  sun.position.set(px_ + lightDir.x * 250, P.y + lightDir.y * 250, pz_ + lightDir.z * 250);
  sun.target.position.set(px_, P.y, pz_);

  for (const w of wheels) {
    w.spin.rotation.x = wheelAng;
    if (w.front) w.pivot.rotation.y = steerVis * 0.45;
  }
  steerWheel.rotation.z = -steerVis * 1.3;
  updateWings(dt, flying);
  nitK += ((nitOn ? 1 : 0) - nitK) * Math.min(1, dt * 5);
  const showFl = nitOn && camMode !== 0;
  for (const f of flames) { f.visible = showFl; if (showFl) f.scale.set(1, 1, 1.2 + Math.random() * 1.5); }
  // sapins : balancent avec la voiture et diffusent leur parfum
  const spdNow = Math.hypot(P.vx, P.vz), accS = clamp((spdNow - prevSpdS) / Math.max(dt, 0.001), -40, 40); prevSpdS = spdNow;
  sapinPivots.forEach((p, i) => {
    p.rotation.z = Math.sin(time * 1.7 + i * 1.3) * 0.04 + steerVis * 0.25 - rollV * 0.6;
    p.rotation.x = clamp(-pitchV * 0.5 + accS * 0.006, -0.5, 0.5) + Math.sin(time * 2.1 + i) * 0.03;
  });
  if (camMode === 0 || !started) for (const w of wisps) {
    const age = (time * 0.5 + w.o) % 1;
    w.sp.position.set(w.pv.position.x + Math.sin(age * 8 + w.o * 20) * 0.03 * age, w.pv.position.y - 0.1 + age * 0.14, w.pv.position.z + Math.cos(age * 7 + w.o * 9) * 0.03 * age);
    w.sp.scale.setScalar(0.02 + age * 0.07);
    w.sp.material.opacity = 0.55 * Math.sin(age * Math.PI);
  }
  const night = 1 - daylight;
  const tl = braking ? 1 : 0.35 + night * 0.35;
  tailMat.color.setRGB(tl, tl * 0.08, tl * 0.08);
  revMat.color.setHex(reversing && !gameOver ? 0xfff6e0 : 0x35302c);

  const spd = Math.hypot(P.vx, P.vz);
  if (gameOver) camYaw += dt * 0.3;                                  // à la mort la caméra tourne lentement autour de l'épave
  else camYaw += normAngle(P.yaw - camYaw) * Math.min(1, dt * 4);

  if (!started) {
    // caméra pilotée par l'écran d'accueil
  } else if (onFoot) {
    const cfx = -Math.sin(camYaw), cfz = -Math.cos(camYaw), run = Math.min(spd / FOOT_SPRINT, 1);
    if (camMode === 0) {                                              // première personne : à hauteur d'yeux, légère foulée
      camera.position.set(P.x - ox, P.y + 1.66 + Math.sin(avatar.ph) * 0.03 * Math.min(1, spd / 6), P.z - oz);
      camera.rotation.set(0, P.yaw, 0);
    } else {
      let cwx, cwz, cwy, tx, ty, tz;
      if (camMode === 1) { cwx = P.x - cfx * 4.6; cwz = P.z - cfz * 4.6; cwy = Math.max(P.y + 2.1, surfaceAt(cwx, cwz) + 1.1); tx = P.x + cfx * 2.6; ty = P.y + 1.35; tz = P.z + cfz * 2.6; }
      else { cwx = P.x + cfx * 4.4; cwz = P.z + cfz * 4.4; cwy = Math.max(P.y + 1.7, surfaceAt(cwx, cwz) + 1.1); tx = P.x; ty = P.y + 1.2; tz = P.z; }
      camera.position.set(cwx - ox, cwy, cwz - oz);
      camera.lookAt(tx - ox, ty, tz - oz);
    }
    const fov = 66 + run * 7;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else if (camMode === 0) {
    const onRoad = Math.abs(roadOffset(P.x, P.z)) < ROAD_HALF + 1.5;
    const shake = (onRoad ? 0.004 : 0.02) * Math.min(spd, 40) / 40;
    camera.position.set(-0.4 + (Math.random() - .5) * shake, 1.25 + (Math.random() - .5) * shake, 0.4);
    const fov = 74 + Math.min(spd, 80) * 0.2 + (dashing ? 8 : 0) + nitK * 6;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else {
    const cfx = -Math.sin(camYaw), cfz = -Math.cos(camYaw);
    let cwx, cwz, cwy, tx, ty, tz;
    if (camMode === 1) {
      const dist = 8.2 + spd * 0.035 + Math.min(P.alt, 200) * 0.05 + (dashing ? 5 : 0), hgt = 2.9 + spd * 0.01 + Math.min(P.alt, 200) * 0.04;
      cwx = P.x - cfx * dist; cwz = P.z - cfz * dist;
      cwy = Math.max(P.y + hgt, surfaceAt(cwx, cwz) + 1.3);
      tx = P.x + cfx * 4; ty = P.y + 1.1; tz = P.z + cfz * 4;
    } else {
      const dist = 7.5 + spd * 0.02;
      cwx = P.x + cfx * dist; cwz = P.z + cfz * dist;
      cwy = Math.max(P.y + 2.2, surfaceAt(cwx, cwz) + 1.3);
      tx = P.x; ty = P.y + 0.9; tz = P.z;
    }
    camera.position.set(cwx - ox, cwy, cwz - oz);
    camera.lookAt(tx - ox, ty, tz - oz);
    const fov = 64 + Math.min(spd, 80) * 0.2 + (dashing ? 26 : 0) + (flying ? 6 : 0) + nitK * 9;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  car.updateMatrixWorld(true);
  cullChunks(ox, oz);
}

// ----- décalage de la vue : la voiture reste centrée dans la zone libre à droite du panneau -----
function panelPx() { const p = $('panel'); return p ? p.offsetWidth : 0; }
// les touches qui ne tiennent pas au-dessus du compteur de vitesse sont masquées (les moins utiles en dernier) ; la liste complète est sur l'écran d'accueil
function fitKeys() {
  const sec = document.querySelector('#panel .keys'), dr = $('drive');
  if (!sec || !dr || !dr.offsetHeight) return;
  const rows = [...sec.querySelectorAll('.r')];
  sec.style.display = ''; for (const r of rows) r.style.display = '';
  const lim = dr.getBoundingClientRect().top - 8;
  let n = rows.length;
  while (n > 0 && rows[n - 1].getBoundingClientRect().bottom > lim) { rows[--n].style.display = 'none'; }
  if (n < 3) sec.style.display = 'none';
}
addEventListener('resize', fitKeys);
function updateViewOffset(dt) {
  if (!started) return;
  if (vo.cur < 0) vo.cur = vo.tgt;
  const d = vo.tgt - vo.cur;
  if (Math.abs(d) < 0.4) { if (d !== 0) { vo.cur = vo.tgt; vo.dirty = true; } }
  else { vo.cur += d * (1 - Math.exp(-dt * 9)); vo.dirty = true; }
  if (!vo.dirty) return;
  vo.dirty = false;
  if (Math.abs(vo.cur) < 0.4) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth, innerHeight, -vo.cur / 2, 0, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}

// ----- panneau de jeu : on n'écrit dans la page que lorsqu'une valeur change -----
const HUD = { spd: $('spd'), nit: $('nit'), mode: $('mode'), segs: [] };
{
  const box = HUD.nit.querySelector('.b');
  for (let i = 0; i < 20; i++) { const s = document.createElement('i'); box.appendChild(s); HUD.segs.push(s); }
}
// barre de vie (voiture ou, à pied, le joueur) et étoiles de recherche
const HPUI = { box: $('hp'), lbl: $('hpl'), segs: [], wanted: $('wanted'), stars: [] };
{
  const b = HPUI.box.querySelector('.b');
  for (let i = 0; i < 10; i++) { const sg = document.createElement('i'); b.appendChild(sg); HPUI.segs.push(sg); }
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.900 6.200 6.800.8-5 4.700 1.300 6.700-6-3.400-6 3.400 1.300-6.700-5-4.700 6.800-.8z"/></svg>';
  HPUI.wanted.innerHTML = STAR.repeat(4); HPUI.stars = Array.from(HPUI.wanted.children);
}
let lastHpLit = -1, lastHpCls = '', lastHpLbl = '', lastStars = -1, lastHurtOp = -1;
let lastKmh = -1, lastLit = -1, lastNitCls = '', lastModeTxt = '';
function updateHud() {
  const spdH = Math.hypot(P.vx, P.vz), kmh = Math.round(spdH * 3.6);
  if (kmh !== lastKmh) { lastKmh = kmh; HUD.spd.textContent = kmh; }
  const lit = Math.round(P.nit / 5);
  if (lit !== lastLit) { lastLit = lit; for (let i = 0; i < 20; i++) HUD.segs[i].classList.toggle('on', i < lit); }
  const cls = 'nit' + (P.nitLock ? ' lock' : '') + (nitOn ? ' use' : '');
  if (cls !== lastNitCls) { lastNitCls = cls; HUD.nit.className = cls; }
  const md = (onFoot ? 'À pied' : flying ? 'Vol' : dashing ? 'Turbo' : 'Conduite') + (cruise ? ' · auto' : '');
  if (md !== lastModeTxt) { lastModeTxt = md; HUD.mode.textContent = md; }
  const hf = hpFrac(), hlit = hf <= 0 ? 0 : Math.max(1, Math.ceil(hf * 10 - 1e-6));
  if (hlit !== lastHpLit) { lastHpLit = hlit; for (let i = 0; i < 10; i++) HPUI.segs[i].classList.toggle('on', i < hlit); }
  const hcls = 'hp' + (hf < 0.25 ? ' low' : hf < 0.55 ? ' mid' : '');
  if (hcls !== lastHpCls) { lastHpCls = hcls; HPUI.box.className = hcls; }
  const hl = onFoot ? 'Vie' : 'Voiture';
  if (hl !== lastHpLbl) { lastHpLbl = hl; HPUI.lbl.textContent = hl; }
  const sc = heatStars();
  if (sc !== lastStars) { lastStars = sc; HPUI.wanted.classList.toggle('on', sc > 0); for (let i = 0; i < 4; i++) HPUI.stars[i].classList.toggle('lit', i < sc); }
  const hop = Math.min(0.9, hurtFlash + (hf < 0.25 && !gameOver ? 0.15 + 0.1 * Math.sin(time * 7) : 0));
  if (Math.abs(hop - lastHurtOp) > 0.02) { lastHurtOp = hop; hurtEl.style.opacity = hop.toFixed(2); }
  if (shopDirty) refreshShop();
  if (camMode === 0 && !onFoot && (clT = (clT + 1) % 3) === 0) drawCluster(spdH * 3.6, P.nit, P.nitLock, money);
}

