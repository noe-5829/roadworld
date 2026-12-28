// Écrans « Réglages » et « Commandes » (touches personnalisables). Fonctionnent avec ctx complet (jeu) ou réduit (menu principal :
// seulement { settings, events? } ; sans ctx.save la section sauvegarde disparaît ; sans ctx.input, les commandes sont en lecture seule).
import { h, clear, setText } from './dom.js';
import { icon } from './icons.js';

const QUALITY = [['auto', 'Auto'], ['low', 'Bas'], ['medium', 'Moyen'], ['high', 'Élevé']];
const FPSCAP = [[30, '30'], [60, '60'], [0, 'Libre']];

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
  const pct = (v) => Math.round(v * 100) + ' %';

  // deux colonnes : image à gauche ; touches et sauvegarde à droite (une seule colonne sur petit écran)
  const colA = h('div', { class: 'rw-col' },
    h('h2', { class: 'rw-section', text: 'Image' }),
    row('Qualité', segment(QUALITY, S.get('quality') || 'auto', (v) => { S.set('quality', v); ctx.perf && ctx.perf.setQuality && ctx.perf.setQuality(v); })),
    row('Images max', segment(FPSCAP, S.get('fpsCap') == null ? 60 : S.get('fpsCap'), (v) => S.set('fpsCap', v))),
    row('Résolution', ...slider(0.5, 1, 0.05, S.get('resolutionScale') || 1, (v) => S.set('resolutionScale', v), pct)),
    row('Compteur FPS', toggle(S.get('showFps'), (v) => S.set('showFps', v), 'Afficher les images par seconde')),
    row('Plein écran', h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Plein écran', on: { click: () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) { /* refusé par le navigateur */ } } } })),
    row('Mouvement réduit', toggle(S.get('reducedMotion'), (v) => { S.set('reducedMotion', v); applyMotion(S); }, 'Mouvement réduit')));
  const colB = h('div', { class: 'rw-col' });

  if (ctx.save) {
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    // Import robuste : taille limitée, JSON valide, réponse de ctx.save vérifiée, confirmation avant de remplacer la partie.
    const IMPORT_MAX = 2 * 1024 * 1024;
    const fail = (body) => ctx.ui && ctx.ui.modal ? ctx.ui.modal({ tone: 'bad', title: 'Sauvegarde impossible', body, actions: [{ label: 'Fermer', kind: 'primary' }] }) : tell(body, 'bad');
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0]; file.value = ''; if (!f) return;
      if (f.size > IMPORT_MAX) return fail('Ce fichier fait plus de 2 Mo : ce n’est pas une sauvegarde de Road World.');
      let text, data;
      try { text = await f.text(); data = JSON.parse(text); }
      catch (e) { return fail('Ce fichier n’est pas un JSON lisible. Choisis le fichier exporté depuis les réglages.'); }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('Ce fichier ne contient pas une sauvegarde de Road World.');
      confirmModal(ctx, { title: 'Remplacer ta partie ?', body: 'La partie en cours sera remplacée par la sauvegarde importée.', actions: [
        { label: 'Annuler', kind: 'secondary' },
        { label: 'Importer', kind: 'danger', onPress: () => {
          let ok = false;
          try { ok = ctx.save.import(text) !== false; } catch (e) { ok = false; }
          if (!ok) return fail('La sauvegarde n’a pas pu être importée. Ta partie actuelle n’a pas été modifiée.');
          confirmModal(ctx, { title: 'Sauvegarde importée', body: 'Recharge la page pour reprendre avec cette sauvegarde.', actions: [{ label: 'Recharger', onPress: () => location.reload() }] });
        } },
      ] });
    });
    colB.append(h('h2', { class: 'rw-section', text: 'Sauvegarde' }),
      h('div', { class: 'rw-tabs' },
        h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Exporter', on: { click: () => { try { ctx.save.flush && ctx.save.flush(); download('roadworld-' + ((ctx.game && ctx.game.id) || 'sauvegarde') + '.json', ctx.save.export()); tell('Sauvegarde exportée.', 'good'); } catch (e) { fail('L’export a échoué. Ta partie n’a pas été modifiée.'); } } } }),
        h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Importer', on: { click: () => file.click() } }),
        h('button', { class: 'rw-btn rw-btn--danger rw-btn--small', attrs: { type: 'button' }, text: 'Effacer', on: { click: () => confirmModal(ctx, { title: 'Effacer la partie ?', body: 'Tout ton avancement dans ce jeu sera perdu.', actions: [{ label: 'Garder', kind: 'secondary' }, { label: 'Effacer', kind: 'danger', onPress: () => { try { ctx.save.clear(); } catch (e) { return fail('L’effacement a échoué : le stockage du navigateur est indisponible. Ta partie n’a pas été effacée.'); } location.reload(); } }] }) } })),
      file);
  }
  const resetBtn = h('button', { class: 'rw-btn rw-btn--danger rw-btn--small', attrs: { type: 'button' }, text: 'Réinitialiser', on: { click: () => confirmModal(ctx, { title: 'Réinitialiser les réglages ?', body: 'Qualité, affichage et touches reviennent à leur valeur de départ.', actions: [{ label: 'Annuler', kind: 'secondary' }, { label: 'Réinitialiser', kind: 'danger', onPress: () => { S.reset(); applyMotion(S); if (ctx.input && ctx.input.resetBindings) ctx.input.resetBindings(); onBack && onBack(); } }] }) } });
  const keysBtn = openControls && ctx.input && h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Touches', on: { click: openControls } });
  // En jeu, « Réinitialiser » va à droite : la liste des réglages garde toute la hauteur. Au menu (pas de sauvegarde), il reste en pied.
  if (keysBtn) colB.append(h('div', { class: 'rw-tabs rw-tabs--gap' }, keysBtn));
  if (ctx.save) colB.append(h('div', { class: 'rw-tabs rw-tabs--gap-reset' }, resetBtn));
  const list = h('div', { class: 'rw-scroll rw-cols' }, colA, colB);

  return h('div', { class: 'rw-settings', style: { display: 'contents' } },
    h('h1', { class: 'rw-title', text: 'Réglages' }), list,
    h('div', { class: 'rw-foot' }, h('button', { class: 'rw-btn rw-btn--secondary', attrs: { type: 'button' }, html: icon('back'), on: { click: onBack } }, 'Retour'),
      ...(ctx.save ? [] : [resetBtn]),
      ...(ctx.hiddenSettingsEntries || []).map((e) => h('button', { class: 'rw-hidden-entry', attrs: { type: 'button', 'aria-label': e.label || 'Entrée discrète' }, on: { click: () => e.onOpen && e.onOpen() } }))));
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

  const stop = () => { if (listening) { removeEventListener('keydown', listening.fn, true); listening = null; } };
  // Le noyau mémorise la réassignation (callback onRebind de boot.js) : l'interface ne l'écrit pas une seconde fois.
  function save(action, keys) { ctx.input.rebind && ctx.input.rebind(action, keys); }
  // Touches brutes (event.key) des autres actions : pour repérer un conflit.
  const rawBindings = () => (ctx.input && ctx.input.bindings ? ctx.input.bindings() : {});
  function render() {
    stop(); clear(list);
    const rows = describe(ctx);
    if (!rows.length) list.appendChild(h('p', { class: 'rw-note', text: 'Aucune commande déclarée par ce jeu.' }));
    const editable = !!(ctx.input && ctx.input.rebind);
    for (const r of rows) {
      const keys = h('div', { class: 'rw-keys' });
      r.keys.forEach((k) => keys.appendChild(h('kbd', { text: k })));
      if (!r.keys.length) keys.appendChild(h('span', { class: 'rw-note', text: '—' }));
      const edit = editable && h('button', { class: 'rw-tab', attrs: { type: 'button' }, text: 'Changer', on: { click: () => listen(r, keys, edit) } });
      list.appendChild(h('div', { class: 'rw-row' }, h('span', { text: r.label || r.action }), keys, edit));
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
      const hit = Object.keys(rawBindings()).find((a) => a !== r.action && (rawBindings()[a] || []).includes(key));
      const other = hit && (describe(ctx).find((x) => x.action === hit) || { action: hit, label: hit });
      save(r.action, [key]);
      render();
      if (other && ctx.ui) ctx.ui.toast('Cette touche sert aussi à : ' + (other.label || other.action), { kind: 'bad' });
    };
    listening = { fn }; addEventListener('keydown', fn, true);
  }
  render();
  // « Touches par défaut » : le noyau rétablit ses touches et avertit les réglages (onRebind avec null) : rien à faire ici.
  const reset = ctx.input && ctx.input.resetBindings && h('button', { class: 'rw-btn rw-btn--secondary rw-btn--small', attrs: { type: 'button' }, text: 'Touches par défaut', on: { click: () => { ctx.input.resetBindings(); render(); } } });
  return h('div', { class: 'rw-controls', style: { display: 'contents' } },
    h('h1', { class: 'rw-title', text: 'Commandes' }), list,
    h('div', { class: 'rw-foot' }, h('button', { class: 'rw-btn rw-btn--secondary', attrs: { type: 'button' }, html: icon('back'), on: { click: () => { stop(); onBack(); } } }, 'Retour'), reset));
}
