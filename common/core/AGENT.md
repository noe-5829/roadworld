# Mission 1 — SOCLE (noyau, dépôt, ressources, outils)

**Tu es l'agent 1 sur 7.** Tu possèdes : `common/core/`, `vendor/`, `tools/`, `assets/audio/`. Tu n'écris nulle part ailleurs. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACT.md`, `docs/PERFORMANCE.md`, `docs/COLLAB.md`.

## But
Transformer le noyau v0 (déjà fonctionnel, ~350 lignes) en un noyau **solide, durable et économe** sur lequel s'appuient les 6 autres missions. Ta qualité conditionne celle de tout le monde : **ne casse jamais l'API v0** (noms et signatures du contrat) ; tu peux seulement l'enrichir.

## Livrables
1. **Démarrage robuste** (`boot.js`) : message clair si WebGL est indisponible ; perte/restauration de contexte WebGL gérée ; erreurs affichées lisiblement (déjà un bandeau v0) ; paramètres d'URL `?debug`, `?quality=low|medium|high`, `?fps=1` ; pause automatique quand la fenêtre perd le focus **et** rendu suspendu quand l'onglet est caché.
2. **Gestion des couleurs décidée une fois pour toutes** : choisis (et documente dans `docs/ARCHITECTURE.md` via une demande au chef) l'encodage de sortie (sRGB) et la règle pour les couleurs hexadécimales de Three r128, avec une fonction utilitaire `color(hex)` exportée par le noyau. Les autres missions s'y conformeront.
3. **Boucle à pas fixe** peaufinée : `update` à 1/60, rattrapage borné, `render(alpha)` d'interpolation, **plafond d'images** réglable (`settings.fpsCap` : 30 / 60 / illimité ; défaut 60 — gros gain de batterie sur écrans 120 Hz).
4. **Origine flottante** `ctx.origin` : `update(x, z)` (recentrage tous les 1000 m), `toScene(x,z)`, `toWorld(x,z)`, événement `world:rebase {dx,dz}` ; reprend la logique v17 (`ox/oz`). Documente comment un jeu décale ses objets.
5. **Entrées** : rebinding persistant (`settings.keybinds`), prise en charge AZERTY/QWERTY, verrouillage du pointeur (`input.lockPointer()`), manette optionnelle (lecture seule, actions standard). Écran des touches : fournis `input.describe()` (liste lisible des actions et touches) pour la mission 2.
6. **Sauvegarde** : migrations, garde-fou de quota, `export()`/`import()`, **sauvegarde de secours** (une copie précédente) ; réglages communs avec valeurs par défaut sûres.
7. **Chargeur** (`loader`) : ajoute `vendor/three/GLTFLoader.js` **pour r128** (télécharge `examples/js/loaders/GLTFLoader.js` de three@0.128.0 depuis jsdelivr/unpkg ; si le réseau est coupé, écris une demande au chef) ; types `gltf`, `texture`, `json`, `audio` ; progression ; messages d'erreur utiles ; **`warm()`** réel (compile + envoie au GPU) ; cache et libération (`dispose`) ; centralise les textures partagées.
8. **Performances** (`perf`) : les paliers `low/medium/high` (ajuste les valeurs), résolution adaptative (baisse vite, remonte lentement), `schedule()` à budget, incrustation **F3** (FPS, ms, appels, triangles, mémoire GPU estimée) ; détection simple du GPU intégré pour choisir le palier initial.
9. **Audio minimal** `ctx.audio` (priorité basse) : contexte Web Audio créé au premier geste, `master/music/sfx` liés aux réglages, `play(id)`, `beep(freq, dur)`, quelques sons **procéduraux** inspirés de `legacy` `41-audio.js` (moteur, impact, clic, pièce) ; **aucune** dépendance à des fichiers pour que ça marche. Pause audio quand l'onglet est caché.
10. **Outils** (`tools/`) : `serve.py` finalisé (déjà là) ; `check-imports.mjs` (vérifie : imports entre dossiers uniquement via `index.js`, pas de `localStorage` hors du noyau, fichiers > 600 lignes signalés, `THREE` seule globale) ; `check-licenses.mjs` (chaque fichier de `assets/` est couvert par `SOURCES-ET-LICENCES.md`) ; `README` des outils. Exécutables avec Node, sans dépendance.
11. **Documentation** : `common/core/AGENT.md` (ce fichier, mis à jour : état, API ajoutée, pièges), et une **demande au chef** (`docs/requests/1-chef-*.md`) pour chaque ajout à intégrer au contrat.

## Dépend de
Rien. Tout le monde dépend de toi : livre d'abord (ordre 1→11 ci-dessus = ordre de priorité) un noyau v1 **compatible v0** puis améliore.

## Entrées fournies (`inputs/`)
`legacy-v17/` : `30-state.js`, `31-tools.js`, `41-audio.js`, `60-economy.js` (sauvegarde), `90-boot.js`, `10-rendering.js`, `70-simulation.js` (boucle) — **références à lire, pas à copier** ; `vendor/` déjà présent.

## Pièges
- Ne mets **rien** de spécifique à un jeu dans le noyau.
- Aucun accès DOM/`localStorage` en dehors des modules prévus ; aucun appel réseau à l'exécution.
- Le noyau est lu par les 6 autres : API stable, noms clairs, commentaires en français.

## Fini quand
La page `games/_template/index.html` se charge sans erreur, pause/reprise, F3, sauvegarde, plafond d'images et chargement GLB fonctionnent ; `AGENT.md` à jour ; `LIVRAISON.md` écrit.
