# Performance — l'optimisation qui ne se voit pas

Noé : « il faut un maximum d'optimisation qui ne se voit pas au gameplay, qui consomme moins de batterie et de performance, sans perdre d'expérience de jeu ». Les vrais studios ont des équipes ; nous, nous sommes des IA qui écrivent du JavaScript dans un navigateur : **donc chaque choix d'architecture doit être économe dès le départ**.

## Cibles
- **60 images/s à 1080p** sur MacBook Air M1 et sur PC portable à carte graphique intégrée (Intel Iris/UHD, AMD Vega). Jamais de pause visible (> 50 ms) en jeu.
- Batterie raisonnable : rendu **suspendu** quand l'onglet est caché, résolution adaptative, pas de travail inutile.
- Budget par image (palier `high`) : **≤ 350 appels de rendu**, **≤ 1,2 M de triangles visibles**, **≤ 3 ms** de travaux planifiés, **0 allocation** dans les boucles chaudes (pas de `new Vector3()` par image).
- Mémoire : textures ≤ 1024² (sauf ciel), un véhicule ≤ 20 000 triangles, ≤ 2 matériaux.
- Chargement : écran de chargement avec progression ; tout ce qui sera vu est **préparé avant** (pas de bégaiement au premier affichage).

## Techniques obligatoires
1. **Visibilité par direction de caméra** (mission 3) : on ne construit/montre que ce qui est devant (avec une marge latérale et un petit rayon derrière). Les zones derrière la caméra sont en « veille » (retirées de la scène), pas détruites. Changement de caméra (vue arrière/avant) : **aucune pause** — voir préchauffage.
2. **Préchauffage** (`loader.warm`, `warmCameraModes`) : compiler shaders, envoyer textures/géométries au GPU, **derrière l'écran de chargement** et en tâche de fond, y compris pour les objets de l'autre caméra. Interdit : créer un matériau ou charger une texture au moment où le joueur change de vue.
3. **Distance** : les entités lointaines (monstres, trafic, piétons, arbres) ne sont ni chargées ni simulées. Rayon d'activation lu dans `ctx.perf.tier`. Seuls le ciel, le soleil et le relief très lointain restent (peu coûteux).
4. **LOD** : version simplifiée au-delà de X mètres ; arbres lointains = billboards ou instances très légères.
5. **Instanciation** (`InstancedMesh`) pour tout ce qui se répète (arbres, lampadaires, bâtiments modulaires, débris) ; **fusion de géométries** statiques par zone ; matériaux et géométries **partagés**.
6. **Pools d'objets** (particules, balles, débris, piétons) : aucune création/destruction en boucle.
7. **Travaux lourds découpés** via `ctx.perf.schedule` (génération de terrain, construction de villes) : ≤ 3 ms/image.
8. **Ombres** : une seule lumière qui ombre, carte 1024–2048, distance limitée, ombres qui suivent la caméra par pas (pas de scintillement) ; mises à jour 1 image sur 2 si besoin.
9. **Résolution adaptative** (noyau) : baisse vite, remonte lentement ; plafonner `pixelRatio` (≤ 1,5).
10. **DOM** : on n'écrit dans le DOM que si la valeur change ; pas de `innerHTML` dans une boucle ; animations CSS sur `transform`/`opacity` seulement.
11. **Pas de physique/IA hors zone**, pas de `raycast` sur toute la scène, pas de recherche linéaire sur des milliers d'objets (grille spatiale).
12. **Particules** : budgets par palier (`tier.particles`), sprites groupés, pas de lumières dynamiques (halos = sprites).
13. **Audio** : minimal et léger (le son est la priorité la plus basse de Noé).

## Mesure (sans campagne de tests)
Touche **F3** : incrustation FPS / ms / appels / triangles (fournie par le noyau, `settings.showFps`). Chaque mission note dans son `AGENT.md` sa consommation attendue (appels, triangles) pour que le chef vérifie à vue.

## Anti-patterns connus (déjà vus dans la v17)
- Une pause de ~3 s au passage en vue arrière → matériaux/textures créés au premier affichage.
- Un grand « glow » additif plein écran qui se dilate → utiliser des sprites à dégradé radial.
- Un `setHex` par image sur un matériau partagé sans besoin.
