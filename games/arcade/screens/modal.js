// ui.modal + rappel quand la fenêtre est fermée AUTREMENT que par un bouton (Échap). Sans lui, la partie restait figée après la carte.
export function openModal(ui, opts, onDismiss) {
  let acted = false;
  const actions = opts.actions.map((a) => ({ ...a, onPress: () => { acted = true; a.onPress && a.onPress(); } }));
  const d = ui.modal({ ...opts, actions, dismissable: true });
  const watch = new MutationObserver(() => {
    if (d.el.isConnected) return;
    watch.disconnect(); if (!acted && onDismiss) onDismiss();
  });
  watch.observe(d.el.parentNode, { childList: true });
  return d;
}
