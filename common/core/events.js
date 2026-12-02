// Bus d'événements minimal. Noms : « domaine:verbe » (voir docs/CONTRACT.md, tableau des événements).
// Un écouteur qui lève une erreur n'empêche ni les autres écouteurs ni l'émetteur : l'erreur est remontée au bandeau d'erreurs.
const report = (e) => { if (typeof reportError === 'function') reportError(e); else setTimeout(() => { throw e; }); };

export function createEventBus() {
  const map = new Map();
  const bus = {
    on(name, fn) {
      let set = map.get(name);
      if (!set) map.set(name, (set = new Set()));
      set.add(fn);
      return () => bus.off(name, fn);
    },
    off(name, fn) { const set = map.get(name); if (set) set.delete(fn); },
    emit(name, payload) {
      const set = map.get(name);
      if (!set || !set.size) return;
      for (const fn of [...set]) { try { fn(payload); } catch (e) { report(e); } }
    },
  };
  return bus;
}
