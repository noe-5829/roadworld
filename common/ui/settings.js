// Écrans « Réglages » et « Commandes » (touches personnalisables). Fonctionnent avec ctx complet (jeu) ou réduit (menu principal :
// seulement { settings, events? } ; sans ctx.save la section sauvegarde disparaît ; sans ctx.input, les commandes sont en lecture seule).
import { h, clear, setText } from './dom.js';
import { icon } from './icons.js';

const QUALITY = [['auto', 'Auto'], ['low', 'Bas'], ['medium', 'Moyen'], ['high', 'Élevé']];
const FPSCAP = [[30, '30'], [60, '60'], [0, 'Libre']];
const ACTION_LABELS = {
  accelerate: 'Accélérer', brake: 'Freiner / reculer', left: 'Gauche', right: 'Droite', handbrake: 'Frein à main', nitro: 'Nitro',
  camera: 'Changer de caméra', interact: 'Interagir / monter, descendre', pause: 'Pause', fire: 'Tirer', jump: 'Sauter', up: 'Monter', down: 'Descendre', map: 'Carte',
};
const KEY_LABELS = { ' ': 'Espace', ArrowUp: 'Haut', ArrowDown: 'Bas', ArrowLeft: 'Gauche', ArrowRight: 'Droite', Escape: 'Échap', Enter: 'Entrée', Shift: 'Maj', Control: 'Ctrl', Alt: 'Alt', Tab: 'Tab', Backspace: 'Retour' };
export const keyLabel = (k) => KEY_LABELS[k] || (k.length === 1 ? k.toUpperCase() : k);

/** Applique « mouvement réduit » à toute la page (classe sur <html>). Appelé au démarrage et à chaque changement. */
export function applyMotion(settings) { document.documentElement.classList.toggle('rw-reduced', !!(settings && settings.get && settings.get('reducedMotion'))); }

function segment(options, current, onPick) {
  const wrap = h('div', { class: 'rw-tabs', attrs: { role: 'group' } });
  const btns = options.map(([v, label]) => {
    const b = h('button', { class: 'rw-tab', attrs: { type: 'button', 'aria-pressed': String(v === current) }, text: label, on: { click: () => { onPick(v); btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } } });
    return b;
  });
  btns.forEach((b) => wrap.appendChild(b));
  return wrap;
}
function row(label, control, extra) { return h('div', { class: 'rw-row' }, h('span', { text: label }), control, extra); }
function slider(min, max, step, value, onInput, fmt) {
  const val = h('span', { class: 'rw-val', text: fmt(value) });
  const input = h('input', { class: 'rw-range', type: 'range', min, max, step, value });
  input.addEventListener('input', () => { const v = parseFloat(input.value); setText(val, fmt(v)); onInput(v); });
  return [input, val];
}
function toggle(value, onChange, label) {
  const c = h('input', { class: 'rw-switch', type: 'checkbox', checked: !!value, attrs: { 'aria-label': label } });
  c.addEventListener('change', () => onChange(c.checked));
  return c;
}
function download(name, text) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const confirmModal = (ctx, o) => (ctx.ui && ctx.ui.modal ? ctx.ui.modal(o) : o.actions.find((a) => a.kind === 'danger').onPress());

export function buildSettings(ctx, onBack, openControls) {
  const S = ctx.settings, tell = (t, k) => ctx.ui && ctx.ui.toast && ctx.ui.toast(t, { kind: k });
  const vol = () => ({ master: 0.8, music: 0.5, sfx: 0.8, ...(S.get('volume') || {}) });
  const setVol = (k, v) => S.set('volume', { ...vol(), [k]: v });
  const pct = (v) => Math.round(v * 100) + ' %';

  // deux colonnes : image à gauche ; son, touches et sauvegarde à droite (une seule colonne sur petit écran)
  const colA = h('div', { class: 'rw-col' },
    h('h2', { class: 'rw-section', text: 'Image' }),
    row('Qualité', segment(QUALITY, S.get('quality') || 'auto', (v) => { S.set('quality', v); ctx.perf && ctx.perf.setQuality && ctx.perf.setQuality(v); })),
    row('Images / s max', segment(FPSCAP, S.get('fpsCap') == null ? 60 : S.get('fpsCap'), (v) => S.set('fpsCap', v))),
    row('Résolution', ...slider(0.5, 1, 0.05, S.get('resolutionScale') || 1, (v) => S.set('resolutionScale', v), pct)),
    row('Compteur d\'images/s', toggle(S.get('showFps'), (v) => S.set('showFps', v), 'Afficher les images par seconde')),
    row('Mouvement réduit', toggle(S.get('reducedMotion'), (v) => { S.set('reducedMotion', v); applyMotion(S); }, 'Mouvement réduit')));
  const colB = h('div', { class: 'rw-col' },
    h('h2', { class: 'rw-section', text: 'Son' }),
    row('Général', ...slider(0, 1, 0.05, vol().master, (v) => setVol('master', v), pct)),
    row('Musique', ...slider(0, 1, 0.05, vol().music, (v) => setVol('music', v), pct)),
    row('Bruitages', ...slider(0, 1, 0.05, vol().sfx, (v) => setVol('sfx', v), pct)));

  if (ctx.save) {
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0]; if (!f) return;
      try {
        ctx.save.import(await f.text());
        confirmModal(ctx, { title: 'Sauvegarde importée', body: 'Recharge la page pour reprendre avec cette sauvegarde.', actions: [{ label: 'Recharger', onPress: () => location.reload() }] });
      } catch (e) { tell('Ce fichier n\'est pas une sauvegarde valide.', 'bad'); }
      file.value = '';
    });
    colB.append(h('h2', { class: 'rw-section', text: 'Sauvegarde' }),
      h('div', { class: 'rw-tabs' },
        h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Exporter', on: { click: () => { ctx.save.flush && ctx.save.flush(); download('roadworld-' + ((ctx.game && ctx.game.id) || 'sauvegarde') + '.json', ctx.save.export()); } } }),
        h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Importer', on: { click: () => file.click() } }),
        h('button', { class: 'rw-btn rw-btn--danger rw-btn--small', attrs: { type: 'button' }, text: 'Effacer', on: { click: () => confirmModal(ctx, { title: 'Effacer la partie ?', body: 'Tout ton avancement dans ce jeu sera perdu.', actions: [{ label: 'Garder', kind: 'secondary' }, { label: 'Effacer', kind: 'danger', onPress: () => { ctx.save.clear(); location.reload(); } }] }) } })),
      file);
  }
  const resetBtn = h('button', { class: 'rw-btn rw-btn--danger rw-btn--small', attrs: { type: 'button' }, text: 'Réinitialiser', on: { click: () => confirmModal(ctx, { title: 'Réinitialiser les réglages ?', body: 'Qualité, son et touches reviennent à leur valeur de départ.', actions: [{ label: 'Annuler', kind: 'secondary' }, { label: 'Réinitialiser', kind: 'danger', onPress: () => { S.reset(); applyMotion(S); if (ctx.game && ctx.game.bindings && ctx.input) ctx.input.bind(ctx.game.bindings); onBack && onBack(); } }] }) } });
  const keysBtn = openControls && ctx.input && h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Touches', on: { click: openControls } });
  colB.append(h('div', { class: 'rw-tabs rw-tabs--gap' }, keysBtn, resetBtn));
  const list = h('div', { class: 'rw-scroll rw-cols' }, colA, colB);

  return h('div', { class: 'rw-settings', style: { display: 'contents' } },
    h('h1', { class: 'rw-title', text: 'Réglages' }), list,
    h('div', { class: 'rw-foot' }, h('button', { class: 'rw-btn rw-btn--secondary', attrs: { type: 'button' }, html: icon('back'), on: { click: onBack } }, 'Retour')));
}

/** Normalise ctx.input.describe() (tableau ou objet) ; sinon retombe sur ctx.input.bindings(). */
function describe(ctx) {
  const inp = ctx.input; if (!inp) return [];
  let d = inp.describe ? inp.describe() : inp.bindings ? inp.bindings() : {};
  if (Array.isArray(d)) return d.map((r) => ({ action: r.action || r.id, label: r.label, keys: r.keys || [] }));
  return Object.entries(d).map(([action, v]) => ({ action, label: v && v.label, keys: Array.isArray(v) ? v : (v && v.keys) || [] }));
}

export function buildControls(ctx, onBack) {
  const list = h('div', { class: 'rw-scroll' });
  let listening = null;
  const gameId = ctx.game && ctx.game.id;

  const stop = () => { if (listening) { removeEventListener('keydown', listening.fn, true); listening = null; } };
  function save(action, keys) {
    ctx.input.rebind && ctx.input.rebind(action, keys);
    if (ctx.settings && gameId) { const all = { ...(ctx.settings.get('keybinds') || {}) }; all[gameId] = { ...(all[gameId] || {}), [action]: keys }; ctx.settings.set('keybinds', all); }
  }
  function render() {
    stop(); clear(list);
    const rows = describe(ctx);
    if (!rows.length) list.appendChild(h('p', { class: 'rw-note', text: 'Aucune commande déclarée par ce jeu.' }));
    const editable = !!(ctx.input && ctx.input.rebind);
    for (const r of rows) {
      const keys = h('div', { class: 'rw-keys' });
      r.keys.forEach((k) => keys.appendChild(h('kbd', { text: keyLabel(k) })));
      if (!r.keys.length) keys.appendChild(h('span', { class: 'rw-note', text: '—' }));
      const edit = editable && h('button', { class: 'rw-tab', attrs: { type: 'button' }, text: 'Changer', on: { click: () => listen(r, keys, edit) } });
      list.appendChild(h('div', { class: 'rw-row' }, h('span', { text: r.label || ACTION_LABELS[r.action] || r.action }), keys, edit));
    }
    if (editable) list.appendChild(h('p', { class: 'rw-note', text: 'Clique sur « Changer » puis appuie sur la nouvelle touche. Échap annule.' }));
  }
  function listen(r, keysEl, btn) {
    stop(); render();   // referme une édition en cours (les nœuds sont recréés : on cherche à nouveau la ligne)
    const idx = describe(ctx).findIndex((x) => x.action === r.action);
    const rowEl = list.children[idx], k = rowEl.querySelector('.rw-keys');
    k.textContent = ''; k.appendChild(h('kbd', { class: 'is-listening', text: 'Appuie sur une touche…' }));
    const fn = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { render(); return; }
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key) && e.key !== 'Shift') return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const other = describe(ctx).find((x) => x.action !== r.action && x.keys.includes(key));
      save(r.action, [key]);
      render();
      if (other && ctx.ui) ctx.ui.toast('Cette touche sert aussi à : ' + (other.label || ACTION_LABELS[other.action] || other.action), { kind: 'bad' });
    };
    listening = { fn }; addEventListener('keydown', fn, true);
  }
  render();
  const reset = ctx.game && ctx.game.bindings && ctx.input && ctx.input.bind && h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Touches par défaut', on: { click: () => {
    ctx.input.bind(ctx.game.bindings);
    const all = { ...(ctx.settings.get('keybinds') || {}) }; delete all[gameId]; ctx.settings.set('keybinds', all);
    render();
  } } });
  return h('div', { class: 'rw-controls', style: { display: 'contents' } },
    h('h1', { class: 'rw-title', text: 'Commandes' }), list,
    h('div', { class: 'rw-foot' }, h('button', { class: 'rw-btn rw-btn--secondary', attrs: { type: 'button' }, html: icon('back'), on: { click: () => { stop(); onBack(); } } }, 'Retour'), reset));
}
