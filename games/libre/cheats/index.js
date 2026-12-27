// Menu triche de Libre (Noé, 14 déc.) : changer la météo et l'heure, se balader où on veut. Ouvert par l'entrée discrète des réglages
// (le petit carré en bas à droite). Il n'agit que dans Libre : il passe par le ciel et par la fonction de téléportation que le jeu lui donne.
// Contrat : createCheats(ctx, { sky, teleport(xz), auto() }) → { open(), close(), god } (god : voiture invincible, lue par le jeu à chaque pas).

const WEATHER = [['clear', 'Grand soleil'], ['partly', 'Éclaircies'], ['cloudy', 'Nuageux'], ['overcast', 'Couvert'], ['fog', 'Brouillard'], ['rain', 'Pluie'], ['storm', 'Orage'], ['snow', 'Neige']];
const HOURS = [[6, 'Aube'], [9, 'Matin'], [12, 'Midi'], [15, 'Après-midi'], [18.5, 'Coucher du soleil'], [22, 'Nuit'], [0, 'Minuit']];
/** Endroits de `common/world` (centres de biomes, vérifiés) : le départ, puis un pays par ligne. */
const PLACES = [['Départ', null], ['Désert', [-93, 3199]], ['Jungle', [1600, 0]], ['Neige', [2800, 0]], ['Forêt de taïga', [-12, 400]], ['Marais', [3624, 9320]], ['Terres rouges', [-7174, -3540]]];

export function createCheats(ctx, api) {
  let root = null, msg = null, slider = null, label = null, god = false, back = null;
  const fmtH = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return String(hh).padStart(2, '0') + ' h ' + String(mm === 60 ? 0 : mm).padStart(2, '0'); };
  const say = (t) => { if (msg) msg.textContent = t; };
  function btn(text, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rw-btn rw-btn--small rw-btn--dark'; b.textContent = text; b.style.margin = '0 8px 8px 0';
    b.addEventListener('click', onClick); return b;
  }
  function group(title, buttons) {
    const g = document.createElement('div'); g.style.margin = 'var(--u) 0 0';
    const h = document.createElement('div'); h.textContent = title; h.style.cssText = 'color:var(--rw-yellow);font-size:calc(var(--u) * 1.8);margin-bottom:8px'; g.append(h, ...buttons); return g;
  }
  function build() {
    root = document.createElement('div'); root.className = 'rw-screen'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Menu triche');
    root.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(18,18,14,.7);font-family:var(--rw-font-text)';
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--rw-night);color:var(--rw-paper);border:4px solid var(--rw-ink);box-shadow:8px 8px 0 var(--rw-ink);padding:calc(var(--u) * 2) calc(var(--u) * 2.4);width:min(calc(var(--u) * 86), 94vw);max-height:94vh;overflow:auto';
    const title = document.createElement('div'); title.textContent = 'Triche'; title.style.cssText = 'font-size:calc(var(--u) * 3)';
    const weather = group('Météo', [...WEATHER.map(([k, t]) => btn(t, () => { api.sky().weather.auto(false); api.sky().weather.set(k, { duration: 6 }); say('Météo : ' + t + '.'); })),
      btn('Automatique', () => { api.auto(); say('Météo automatique (selon le pays traversé).'); })]);
    slider = document.createElement('input'); slider.type = 'range'; slider.min = '0'; slider.max = '24'; slider.step = '0.25'; slider.style.cssText = 'width:100%;margin:8px 0 12px;accent-color:var(--rw-yellow)';
    label = document.createElement('div'); label.style.cssText = 'text-align:center;font-size:calc(var(--u) * 2)';
    slider.addEventListener('input', () => { api.sky().setTime(+slider.value % 24); label.textContent = fmtH(+slider.value % 24); });
    const hour = group('Heure', [label, slider, ...HOURS.map(([h, t]) => btn(t, () => { api.sky().setTime(h); slider.value = h; label.textContent = fmtH(h); say('Heure : ' + fmtH(h) + '.'); }))]);
    const places = group('Se balader', PLACES.map(([t, xz]) => btn(t, async () => {
      say('Voyage vers : ' + t + '…'); close(); try { await api.teleport(xz); } catch (e) { console.warn('[libre] triche :', e); }
    })));
    const godB = btn('Voiture invincible : non', () => { god = !god; godB.textContent = 'Voiture invincible : ' + (god ? 'oui' : 'non'); godB.setAttribute('aria-pressed', String(god)); say(god ? 'Plus aucun dégât.' : 'Les dégâts reviennent.'); });
    godB.setAttribute('aria-pressed', 'false');
    places.append(godB);
    msg = document.createElement('div'); msg.style.cssText = 'min-height:1.4em;margin:6px 0;color:var(--rw-money)'; msg.setAttribute('aria-live', 'polite');
    const closeB = btn('Fermer', () => close()); closeB.classList.remove('rw-btn--dark'); closeB.style.margin = '0';
    const head = document.createElement('div'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:16px'; head.append(title, closeB);
    card.append(head, weather, hour, places, msg); root.append(card);
    root.addEventListener('click', (e) => { if (e.target === root) close(); });
    (document.getElementById('rw-ui') || document.body).append(root);   // couche des menus : la manette le voit
  }
  // Échap ferme la triche et revient à la pause, sans reprendre la partie (même quand le focus est resté hors de la boîte).
  function onKey(e) {
    if (e.key !== 'Escape' && e.key !== 'p') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === 'Escape') close();
  }
  function open() {
    if (!root) build();
    const h = api.sky().hour % 24; slider.value = h; label.textContent = fmtH(h); say('');
    back = document.activeElement; addEventListener('keydown', onKey, true);
    root.style.display = 'flex'; root.querySelector('button').focus({ preventScroll: true }); ctx.input && ctx.input.unlockPointer && ctx.input.unlockPointer();
  }
  function close() {
    if (!root || root.style.display === 'none') return;
    root.style.display = 'none'; removeEventListener('keydown', onKey, true);
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  return { open, close, get god() { return god; } };
}
