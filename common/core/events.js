// Bus d'événements minimal. Noms : « domaine:verbe » (voir docs/CONTRACT.md, tableau des événements).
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
      if (set) for (const fn of [...set]) fn(payload);
    },
  };
  return bus;
}
