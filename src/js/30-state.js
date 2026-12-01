// ================= état =================
// ---- sauvegarde : l'argent, les achats et les compteurs se retrouvent d'une partie à l'autre (localStorage, sans danger s'il est bloqué) ----
const SAVE_KEY = 'route-infinie-v17';
const save = { money: 100, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };   // a : animaux, c : voitures, p : passants, o : policiers
try { const j = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (j && typeof j === 'object') Object.assign(save, j); } catch (e) {}
const P = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, nit: 100 };
let onFoot = false, gameOver = false;               // à pied (la voiture reste garée) ; voiture détruite ou mort : écran d'attente
let started = false, time = 0, traveled = 0;
let steerVis = 0, pitchV = 0, rollV = 0, camYaw = 0, camMode = 1;
let braking = false, wheelAng = 0, cruise = false;
let curBiome = -1, biomeTimer = 0;
let flying = false, dashing = false, nitOn = false, nitK = 0, prevSpdS = 0;
let worldOn = true;
P.alt = 0; P.vy = 0; P.ay = 0; P.px = 0; P.pz = 0; P.nitLock = false;
function setR(n) { if (R !== n) { R = n; refreshChunks(true); } }

const keys = {};
const $ = id => document.getElementById(id);
const vo = { cur: 0, tgt: 0, on: false };   // décalage de la caméra : la voiture reste centrée à droite du panneau

function applyCamMode() {
  const inside = camMode === 0 && !onFoot;          // à pied, la vue 0 est « à la première personne » : la caméra n'est plus dans la voiture
  if (inside) {
    car.add(camera);
    camera.position.set(-0.4, 1.25, 0.4);
    camera.rotation.set(0, 0, 0);
  } else {
    scene.add(camera);
  }
  interior.visible = inside;
  ext.visible = !inside;
}

const kk = {}; // touches par caractère : indépendant de la disposition du clavier
function setMode(m) { // 0 conduite, 1 vol, 2 turbo
  if (m !== 0 && (CITY.locksMode() || onFoot || gameOver)) return;     // en ville, à pied ou détruit : conduite normale uniquement
  const nf = m === 1, nd = m === 2;
  if (nf === flying && nd === dashing) return;
  flying = nf; dashing = nd; P.vy = 0;
  if (flying) P.ay = surfaceAt(P.x, P.z) + P.alt + 3;
  setR(flying || dashing ? 5 : 4);
}

// ----- masquer / afficher le panneau : A, Z et E à peu près en même temps -----
const CHORD_MS = 650;
const chord = { t: { a: -1e9, z: -1e9, e: -1e9 }, pre: null, last: -1e9 };
let hudOn = true, hintT = null;
function showHint(html, ms) {
  const h = $('hint'); h.innerHTML = html; h.style.opacity = 1;
  clearTimeout(hintT); hintT = setTimeout(() => { h.style.opacity = 0; }, ms || 2600);
}
function setHud(on) {
  hudOn = on;
  $('hud').classList.toggle('off', !on);
  vo.tgt = on ? panelPx() : 0;
  if (!on) showHint('<kbd>A</kbd><kbd>Z</kbd><kbd>E</kbd> pour réafficher le panneau', 2800);
  else $('hint').style.opacity = 0;
}
// renvoie true quand l'accord est complet : on annule alors ce que les trois touches ont déclenché une à une
function chordPress(k, now) {
  const others = ['a', 'z', 'e'].filter(x => x !== k);
  const recent = o => now - chord.t[o] <= CHORD_MS;       // pressée il y a moins de 650 ms
  const active = o => recent(o) || kk[o];                  // …ou encore maintenue enfoncée (ex. Z pendant qu'on roule)
  if (!others.some(recent)) chord.pre = { cruise, flying, dashing };   // état d'avant la première des trois touches
  chord.t[k] = now;
  if (now - chord.last > 900 && others.every(active)) {
    chord.last = now;
    if (chord.pre) { cruise = chord.pre.cruise; setMode(chord.pre.flying ? 1 : chord.pre.dashing ? 2 : 0); }
    setHud(!hudOn);
    return true;
  }
  return false;
}

addEventListener('keydown', e => {
  const key = (e.key || '').toLowerCase();
  if (e.metaKey || e.ctrlKey || e.altKey) return;      // laisse passer Cmd+R, Cmd+Q…
  keys[e.code] = true; kk[key] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (key === 'g') { if (e.shiftKey) clearGabrielImage(); else pickGabriel(); return; }   // image de Gabriel Vatal
  if (!started) { if (e.code === 'Enter' || e.code === 'NumpadEnter') $('play').click(); return; }
  if (gameOver) { if (e.code === 'Enter' || e.code === 'NumpadEnter') respawn(); return; }   // voiture détruite : Entrée pour repartir
  const dm = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (dm) { buyShop(+dm[2] - 1); return; }
  if ((key === 'a' || key === 'z' || key === 'e') && chordPress(key, performance.now())) return;
  if (key === 'a') cruise = !cruise;
  if (key === 's' && !flying && !dashing) cruise = false;
  if (key === 'q') setMode(0);
  if (key === 'e') setMode(1);
  if (key === 'd') setMode(2);
  if (key === 'v') { camMode = (camMode + 1) % 3; applyCamMode(); }
  if (key === 'f') toggleCar();                   // descendre de la voiture / y remonter
  if (key === 'c') callCar();                     // rappeler la voiture (ou en recevoir une neuve)
  if (key === 'h') setHud(!hudOn);
});
addEventListener('keyup', e => { keys[e.code] = false; kk[(e.key || '').toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in kk) kk[k] = false; });

