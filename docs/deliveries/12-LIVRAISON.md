# Livraison — Mission 12 · Cascades (`common/stunts/`)

Base : `main` de `noe-5829/roadworld` au commit **`4012f4c`** (reprise faite après une première version écrite sur `2f12862`, car `main` a avancé : contrat 1.2.0, `common/ui` modifié, décisions de Noé du soir). Lus : `AGENTS.md`, `OWNERS.md`, `docs/DIRECTION.md`, `docs/RETOURS-NOE-6DEC.md`, `common/vehicles/AGENT.md` (+ `docs/CONTRACT.md`, `docs/DESIGN.md`, `common/ui/AGENT.md`, `docs/requests/5-9-argent-et-sauts.md`). **Seul `common/stunts/` a été écrit** ; `games/` et le reste sont intacts. Mode d'emploi complet : `common/stunts/AGENT.md`.

## Fait
1. **Sauts** : décollage, temps en l'air, atterrissage, hauteur, **distance du saut** (à vol d'oiseau), records, choc.
2. **Tricks** : tonneau, vrille (par demi-tour), saut en arrière, saut en avant, **deux roues**, atterrissage parfait ; score, enchaînement, raté si on retombe sur le toit/le nez.
3. **Distance parcourue sur la route** (seulement la route si le monde fournit `surface()`, jamais en marche arrière ni en l'air).
4. **Argent** : plus le saut est long et plus il y a de tricks, plus on gagne ; route ; **réglages `libre`, `goofy`, `arcade`** ; anti-bourrinage (sauts enchaînés, plafond par minute en Arcade, pour « trop facile de gagner de l'argent »).
5. **HUD** : compteur de longueur de saut en direct, étiquettes de palier / record / raté, gain, pastilles de tricks, avec les briques de `common/ui`.
API : `createStuntTracker(vehicle, { groundAt, config, events })` → événements `jump`, `land`, `trick`, `distance` (+ `money`, ajouté pour que le jeu n'ait qu'un branchement). En plus : `createAirControl` (rotation en l'air) et `createStuntHud`. Pas de son, pas de CDN.
**Démo** : `common/stunts/demo/index.html` (`python3 tools/serve.py`, puis `?game=libre|goofy|arcade`, `?auto=all` pour le pilote automatique) ; 6 captures dans `common/stunts/demo/screens/`.

## Réponse à `docs/requests/5-9-argent-et-sauts.md` (Libre)
Libre demandait `stunts.track(vehicleState, dt)` → `{ jump: {length, air, tricks}, money }`. Équivalent livré : `const t = createStuntTracker({ state: vs, group }, { config: 'libre' })` puis `t.update(dt)` à chaque pas (renvoie l'argent versé) ; `t.lastJump` = `{ distance (= length), airTime (= air), tricks, money }`. Le préréglage `libre` reprend les chiffres actuels de Libre (1 $ / 30 m, ≈ 0,6 $/m de saut, saut compté au-delà de 0,7 s), donc la remplacer de `earn` ne change pas l'économie, sauf les tricks et le plafond anti-bourrinage. Libre peut supprimer `earn` et brancher `t.on('money', …)`. Je n'ai pas touché à `games/libre/`.

## Vérifié (et pas vérifié)
- Simulation sous Node avec un faux véhicule (saut simple, salto arrière/avant, tonneau, vrille, deux roues, raté, bosse ignorée, anti-bourrinage, hors route, marche arrière, recentrage d'origine) ; script jetable, non livré (pas de campagne de tests).
- Démo lancée dans Chromium sans GPU (rendu logiciel), avec le vrai module véhicules, sur le `main` à jour, les trois jeux et le pilote automatique : **aucune erreur dans la console** (seuls des avertissements du pilote graphique logiciel). Les captures viennent de là.
- `node tools/check-imports.mjs` : rien dans `common/stunts/` (démo comprise) ; les 3 erreurs affichées sont dans `games/goofy/` (`cheats.html`, `save/v17-import.js`), déjà présentes, pas à moi.
- **Non vérifié** : rendu sur vraie carte graphique, fluidité sur le Mac de Noé, sensation de jeu au clavier (testé par pilote automatique). Montants de Goofy et d'Arcade : **première passe**, à valider avec Noé.

## À savoir (limites rencontrées)
- **La physique des véhicules ne retourne jamais la caisse** (tangage/roulis bornés, lacet amorti en l'air). Sans correction, pas de tricks de rotation. J'ai fourni `createAirControl` (facultatif, visuel seulement, désactivable) : S saut en arrière · Q/D tonneau · Espace+Q/D vrille · Espace+Z saut en avant ; Z seul ne fait rien (on garde l'accélérateur en sautant sans partir en salto). Touches personnalisables via `controls.trick`.
- **Freinage en l'air** : la physique freine aussi sans contact (S freine en l'air). `air.filter(controls)` neutralise les commandes de conduite pendant une cascade.
- Un tour complet demande ≈ 1,2 s (Goofy) à 1,6 s (Libre) en l'air : prévoir des rampes hautes.
- Une réception dure déclenche déjà les dégâts du module véhicules (`state.landed > 8`) : les gros sauts abîment la voiture, comportement existant.

## Demandes ouvertes (je n'écris qu'ici ; à recopier en `docs/requests/` par le chef)
- **12 → 4 (véhicules)** : (a) ne pas freiner ni accélérer quand `!onGround` (ou option), ce qui rendrait `air.filter` inutile ; (b) à terme, vraie rotation en l'air (vitesse angulaire dans `state`) ; (c) `state.rotor` est défini pour tous les véhicules, trompeur (j'utilise `vehicle.kind === 'heli'`).
- **12 → 5 (monde commun)** : `world.surface(x, z)` doit renvoyer `'road'` sur la route et autre chose ailleurs, sinon la distance de route compte tout le sol (réglage `distance.mode`).
- **12 → chef** : (a) ajouter `stunts/stunts.css` au précache (`demo/` est déjà exclu) ; (b) noter dans le contrat §10 les événements `stunts:jump|land|trick|distance|money`, et ajouter `stunts/` à `AGENTS.md` et `common/AGENT.md` (voir `9-chef-contrat-monde.md`) ; (c) chaque jeu branche `tracker.on('money', …)` vers sa sauvegarde et `tracker.update(dt)` après `vehicle.step` (6 lignes d'exemple dans `AGENT.md`).
