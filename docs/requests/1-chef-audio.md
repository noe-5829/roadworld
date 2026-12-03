# ctx.audio : audio procédural minimal (nouveau §12 du contrat)
De : mission 1 (Socle)   Vers : chef
Urgence : confort (le son est la priorité la plus basse de Noé)
État : faite (le chef, 4 décembre)

## Contexte
La mission demande un `ctx.audio` sans dépendance à des fichiers, créé au premier geste du joueur. Le contrat n'en parle pas.

## Besoin (API souhaitée)
Nouveau paragraphe `ctx.audio` dans `CONTRACT.md` :
- `play(id, {volume, rate, bus, intensity, delay}) → boolean` : sons procéduraux `'click'`, `'coin'`, `'impact'` (plus `intensity` ≈ vitesse du choc en m/s) ou id d'une ressource `audio` du chargeur. `false` sans erreur si le son ne part pas (pas encore de geste, trop de voix, id inconnu).
- `beep(freq, dur, {type, volume, bus, delay})` ; `engine({volume}) → { set(vitesse01, gaz01), stop() }` (utilisable tout de suite : démarre au premier geste) ; `music(id, {volume, fade})` / `stopMusic(fade)` ; `unlock()` ; `decode(arrayBuffer)` (sans geste) ; `ready`, `context`.
- Le contexte Web Audio n'est **jamais** créé avant un vrai geste du joueur (clic, touche autre qu'Échap ou qu'une touche de modification) : aucun avertissement du navigateur. Bus `master` / `music` / `sfx` liés à `settings.volume`. Suspendu quand l'onglet est caché ; moteurs coupés en pause (`game:pause`) ; 24 voix au plus.

RÉPONSE : Fait : le son est désactivé par décision de Noé (3 décembre) ; l'API reste, muette. Voir CONTRACT-CHANGELOG.
