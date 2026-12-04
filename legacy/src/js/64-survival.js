// ================= survie : points de vie, explosion de la voiture, mort, réparations payantes =================
// Seuls la police, les tirs et les gros chocs contre le décor font mal. Casser des voitures, des passants ou des bêtes ne coûte rien à la voiture.
const HP_BASE = 100, HP_ARMOR = 50, FOOT_HP = 100;
const REPAIR_SHOP = 10, REPAIR_STATION = 5;      // dollars par point de vie : sur place (instantané) ou sous l'auvent d'une station-service
const CRASH_MIN = 18, CRASH_K = 0.7;             // un choc contre le décor n'abîme qu'au-delà de 18 m/s (65 km/h) ; 0,7 PV par m/s en plus
let carHp = HP_BASE + (save.armor ? HP_ARMOR : 0), footHp = FOOT_HP, armorOn = !!save.armor, engineOn = !!save.engine;
let deathT = 0, deathKind = '', hurtFlash = 0, hurtAt = -9, shopDirty = true, carBurnt = false;
const maxCarHp = () => HP_BASE + (armorOn ? HP_ARMOR : 0);
const godMode = () => levOn;                     // Léviathan : indestructible

const overEl = $('over'), hurtEl = $('hurt');
let camBeforeDeath = 1;
// la peinture : rouge, or (Léviathan) ou noircie (épave) ; l'aile de vol a son propre matériau
function paintCar() {
  const burnt = carBurnt, gold = levOn && !burnt;
  for (const m of paintMats) {
    m.color.setHex(burnt ? 0x1a1816 : gold ? 0xffb340 : 0xb91c1c);
    m.metalness = burnt ? 0.15 : gold ? 1 : 0.52;
    m.roughness = burnt ? 0.95 : gold ? 0.17 : 0.19;
    if ('clearcoat' in m) m.clearcoat = burnt ? 0 : 1;
    m.emissive.setHex(gold ? 0x3a2400 : 0x000000);
  }
  car.scale.y = burnt ? 0.9 : 1;
}

// ---- dégâts ----
function hurtPlayer(n, kind) {
  if (gameOver || n <= 0 || godMode()) return false;
  hurtAt = time; shopDirty = true;
  hurtFlash = Math.min(1, hurtFlash + Math.min(0.75, n / 36));
  if (onFoot) { footHp = Math.max(0, footHp - n); if (footHp <= 0) killPlayer(kind); }
  else { carHp = Math.max(0, carHp - n); if (carHp <= 0) killPlayer(kind); }
  return true;
}
function crashHurt(sev) { if (!flying && !dashing && !onFoot && sev > CRASH_MIN) hurtPlayer((sev - CRASH_MIN) * CRASH_K, 'crash'); }
const hpFrac = () => onFoot ? footHp / FOOT_HP : carHp / maxCarHp();

// ---- mort : la voiture explose (ou le piéton s'effondre), l'écran « Voiture détruite » attend Entrée ----
const DEATH_TXT = { ram: ['Percutée par la police', 'Renversé par la police'], shot: ['Criblée de balles', 'Abattu par la police'], crash: ['Écrasée contre le décor', 'Écrasé'], run: ['Écrasée par un véhicule', 'Renversé'], fire: ['Brûlée', 'Brûlé'] };   // [voiture, à pied]
function killPlayer(kind) {
  if (gameOver) return;
  gameOver = true; deathT = 0; deathKind = kind; shopDirty = true;
  if (onFoot) {
    bleed(P.x, P.y + 0.9, P.z, 0.45, P.vx, P.vz);
    footFall();
  } else {
    carBurnt = true; paintCar();
    if (camMode === 0) { camBeforeDeath = 0; camMode = 1; applyCamMode(); }       // pas de vue intérieure dans une épave
    createExplosion(P.x, P.y, P.z, 2.6, false);
    createExplosion(P.x - 1.2, P.y + 0.3, P.z + 1.0, 1.3, true);
    for (let i = 0; i < 9; i++) { const p = pt(smoke, P.x + (Math.random() - 0.5) * 2, P.y + 1 + Math.random(), P.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2, 0.12, 0.12, 0.12); p.gr = 1.6; }
    P.vx *= 0.2; P.vz *= 0.2; nitK = 0; nitOn = false;
    crunch(40);
  }
  overEl.className = 'on' + (onFoot ? ' foot' : '');
  $('ovt').textContent = onFoot ? 'Tu es mort' : 'Voiture détruite';
  $('ovs').textContent = (DEATH_TXT[kind] || ['', ''])[onFoot ? 1 : 0];
  $('ovfl').textContent = onFoot ? 'Frais d’hôpital' : 'Remorquage';
  $('ovf').textContent = fmtMoney(deathFee());
}
const deathFee = () => Math.floor(money * 0.05);
function respawn() {
  if (!gameOver || deathT < 1) return;
  const fee = deathFee();
  money -= fee; setMoney();
  gameOver = false; carBurnt = false; paintCar();
  carHp = maxCarHp(); footHp = FOOT_HP; hurtFlash = 0;
  heatClear();
  if (onFoot) boardCar(true);                       // mort à pied : on repart au volant de la voiture, là où elle était garée
  resetDamage();
  P.vx = P.vz = 0; P.alt = 0; P.vy = 0; P.nit = 100; P.nitLock = false;
  // à l'eau : remorquée sur la route la plus proche ; sinon sur place
  if (surfaceAt(P.x, P.z) < WATER + 1) { const k = Math.round(P.x / ROAD_SP); P.z = Math.round(P.z); P.x = roadX(P.z, k) + 3.3; P.yaw = Math.atan(roadWd(P.z, k)); }
  P.px = P.x; P.pz = P.z;
  if (camBeforeDeath === 0) { camMode = 0; camBeforeDeath = 1; }
  onFoot = false; applyCamMode();
  overEl.className = '';
  showHint('Remorquée · ' + fmtMoney(fee) + ' $', 2600);
}

// ---- fumée et flammes selon l'état de la caisse ----
let fireT = 0;
function updateCarFire(dt) {
  const B = onFoot ? PK : P;
  const f = carHp / maxCarHp();
  if (!carBurnt && f > 0.4) return;
  fireT -= dt;
  if (fireT > 0) return;
  const fx = -Math.sin(B.yaw), fz = -Math.cos(B.yaw);
  if (carBurnt) {                                    // épave : flammes et colonne de fumée noire
    fireT = 0.06;
    pt(fire, B.x + fx * 0.4 + (Math.random() - 0.5), B.y + 0.9, B.z + fz * 0.4 + (Math.random() - 0.5), (Math.random() - 0.5) * 2, 2 + Math.random() * 4, (Math.random() - 0.5) * 2, 0.3 + Math.random() * 0.35, 0.5 + Math.random() * 0.4, 1, 0.45 + Math.random() * 0.2, 0.1);
    const p = pt(smoke, B.x + fx * 0.4, B.y + 1.2, B.z + fz * 0.4, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.7, 2.6, 0.1, 0.1, 0.1); p.gr = 1.4; return;
  }
  fireT = f < 0.2 ? 0.05 : 0.11;
  const sp = onFoot ? 0 : 0.5;
  const p = pt(smoke, B.x + fx * 1.3, B.y + 1.0, B.z + fz * 1.3, P.vx * sp, 1.8 + Math.random(), P.vz * sp, 0.3, 1.5, 0.18, 0.18, 0.19); p.gr = 2.6; p.k = 1;
  if (f < 0.2) pt(fire, B.x + fx * 1.3 + (Math.random() - 0.5) * 0.6, B.y + 0.95, B.z + fz * 1.3 + (Math.random() - 0.5) * 0.6, P.vx * sp, 1.5 + Math.random() * 2, P.vz * sp, 0.12 + Math.random() * 0.14, 0.35, 1, 0.5, 0.12);
}

// ---- boutique : réparer, blindage ----
function repairCost() { return Math.max(0, Math.ceil(maxCarHp() - carHp)) * REPAIR_SHOP; }
function buyRepair() {
  const miss = Math.ceil(maxCarHp() - carHp);
  if (miss <= 0) { shopMsg('La voiture est en parfait état', false); return false; }
  const pts = Math.min(miss, Math.floor(money / REPAIR_SHOP));
  if (pts <= 0) { shopMsg('Il manque ' + fmtMoney(REPAIR_SHOP - money) + ' $', true); return false; }
  money -= pts * REPAIR_SHOP; setMoney();
  carHp = Math.min(maxCarHp(), carHp + pts); shopDirty = true;
  if (carHp >= maxCarHp()) resetDamage();                    // plus de bosses non plus
  const B = onFoot ? PK : P;
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; pt(fire, B.x + Math.cos(a) * 1.4, B.y + 0.8, B.z + Math.sin(a) * 1.4, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.35, 0.75, 0.9, 1); }
  wrench();
  shopMsg(pts >= miss ? 'Voiture réparée · −' + fmtMoney(pts * REPAIR_SHOP) + ' $' : 'Réparation partielle · +' + pts + ' PV', false);
  return true;
}
// moteur renforcé : une prise d'air sur le capot ; +12 % de vitesse de pointe et +25 % d'accélération au sol
const scoop = new THREE.Mesh(mergeGeos([xform(plain(new THREE.BoxGeometry(0.5, 0.11, 0.66)), 0, 0.055, 0), xform(plain(new THREE.BoxGeometry(0.4, 0.06, 0.04)), 0, 0.075, -0.34)]),
  new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.4, metalness: 0.7 }));
scoop.position.set(0, 0.86, -1.1); scoop.castShadow = true; scoop.visible = engineOn; car.add(scoop);
function buyEngine() { engineOn = true; scoop.visible = true; shopDirty = true; saveSoon(); shopMsg('Moteur renforcé · plus nerveux', false); }
function buyArmor() {
  armorOn = true; carHp = Math.min(maxCarHp(), carHp + HP_ARMOR); shopDirty = true; saveSoon();
  shopMsg('Blindage monté · ' + maxCarHp() + ' PV', false);
}

// ---- étape par image : récupération des dégâts, effets ----
function updateSurvival(dt) {
  if (hurtFlash > 0) hurtFlash = Math.max(0, hurtFlash - dt * 1.6);
  if (gameOver) deathT += dt;
  else if (onFoot && footHp < FOOT_HP && time - hurtAt > 7 && heat <= 0) { footHp = Math.min(FOOT_HP, footHp + 6 * dt); shopDirty = true; }
  updateCarFire(dt);
}
