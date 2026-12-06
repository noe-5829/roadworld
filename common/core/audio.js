// Audio : DÉSACTIVÉ (décision de Noé, 3 décembre 2026 : aucun son dans aucun jeu pour l'instant).
// L'API reste la même pour que les jeux n'aient rien à changer, mais plus rien ne sonne :
// aucun contexte Web Audio n'est créé, aucune erreur n'est levée. Pour remettre le son, restaurer ce fichier depuis l'historique git.
export function createAudio() {
  const silentVoice = { set() {}, stop() {} };
  return {
    get context() { return null; },
    get ready() { return false; },
    unlock() {},
    decode() { return Promise.resolve(null); },
    play() { return false; },
    // Bip d'annonce (contrat 1.0.0) : version muette, comme le reste de l'audio.
    beep() { return false; },
    engine() { return silentVoice; },
    music() { return false; },
    stopMusic() {},
  };
}
