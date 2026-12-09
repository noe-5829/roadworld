# Livraison — Agent 9 (cascades + rendu), vague C, lot 1

Base : `main` au commit `48192ec`. Écrit : `common/stunts/`, `common/render/`, `docs/PERFORMANCE.md` (seuls dossiers de la fiche `docs/TRAVAIL/agent-9-cascades-rendu.md`).

## MESSAGE POUR LE CHEF
1. **Régénérer le précache** (`python3 chef/build_root.py`) : `common/render/index.js` importe maintenant `inspect.js` et `rig.js` (vérifié sur une copie : ce sont les deux seuls fichiers à ajouter, rien à retirer). Sans cela le rendu ne charge pas hors connexion.
2. **Trois changements qui ne sont pas dans mes dossiers** (correctifs prêts et testés, dans `common/stunts/demo/patches/`, exclus du précache) :
   - **Agent 8 (véhicules)** : `loi-de-vol-physics.patch` + `DEMANDE-9-8-loi-de-vol.md` (copie 1 et 2). C'est la cause des collines « collées au sol » (voir plus bas).
   - **Agent 7 (créatures)** : `creatures-pieces-rigides.patch` + `DEMANDE-9-7-…md`. **Blocage d'architecture : `OWNERS.md` n'autorise pas `render` aux créatures** ; il faut soit ajouter `render` à leurs dépendances (une ligne), soit que chaque jeu appelle `batchRigidMeshes`. **C'est la condition pour tenir « Goofy ≤ 350 appels avec les créatures ».**
   - **Agent 2 (Goofy)** : ≈ 150 des 224 appels de Goofy viennent de `games/goofy/world/22-chunks.js` (un mesh instancié par chunk et par type d'objet). Pistes dans `docs/PERFORMANCE.md`.
3. **Décisions de gameplay à prendre** (je ne les prends pas) : la **gravité** (24 aujourd'hui : une colline ne décolle guère qu'au-dessus de 140 km/h ; 14 : la moitié des trajets décolle à 108 km/h ; elle allonge aussi toutes les rampes), le débattement de suspension, le seuil des dégâts d'atterrissage. Tableau dans `common/stunts/AGENT.md`.
4. **Exception à valider** : le banc `demo/patches/banc/banc.mjs` lit des fichiers internes de `vehicles` et `world` (imports dynamiques, script de développement hors précache). `tools/check-imports.mjs` ne signale rien dans mes dossiers.
5. **Batterie / palier d'économie** : le noyau plafonne déjà à 60 i/s, suspend le rendu onglet caché et baisse la résolution au-delà de 20 ms ; il manque un palier « économie » quand l'ordinateur sur batterie est faible (`navigator.getBattery`, absent de Safari et Firefox). Demande pour `common/core/perf.js` : non écrite en fichier de demande (hors de mes dossiers), à créer si vous la voulez.

## Fiche de travail : état
| # | Tâche | État |
|---|---|---|
| 1 | Sauter plus facilement des collines ; sauts qui ne marchent pas : trouver pourquoi | **Cause trouvée et mesurée, correctif prêt, non appliqué** (fichier de l'Agent 8) |
| 2 | Une seule loi de vol/adhérence (avec agents 1, 2) | **Loi définie et validée** (`AGENT.md` § Loi de vol), à adopter par l'Agent 8 ; les agents 1 et 2 n'ont rien à changer chez eux |
| 3 | Argent des sauts petit, en coin, jamais plein écran | **Fait** : `createStuntHud` affiche par défaut un petit bloc en haut à droite sous le compteur d'argent (Libre en profite sans rien changer). Non coordonné avec l'agent interface |
| 4 | Optimisation M1 | **Partiel** : outils de diagnostic et de fusion livrés et mesurés ; Goofy/Libre dépendent des correctifs ci-dessus ; **aucune mesure sur M1** |
| 5 | Aide au placement de rampes | **Déjà livrée et fusionnée** (v1.1 : `planRamp`, `createRampGuide`, vue de profil) |

## 1 et 2 · Pourquoi les collines ne décollaient jamais
La voiture quittait le sol seulement si `vy > 2` **et** si la trajectoire balistique dépassait le sol de 0,08 m **en un seul pas de 1/60 s** ; `vy` étant recalé sur la pente à chaque pas, l'écart ne s'accumule jamais (il faudrait ≈ 10 g). Mesuré sur le **vrai terrain** (30 trajets de 700 m, `banc.mjs reel`) : **0 décollage à 90, 144 et 198 km/h** ; rampes douces sans décollage à 20–35 m/s ; 21 à 28 sautillements sur des bosses de 4 cm (« envolé sans raison ») ; choc d'atterrissage mesuré en absolu.
**Loi proposée** : carrosserie balistique + roues sur le sol + débattement de suspension `travel` (0,12 m) qui s'accumule ; vitesse du sol sur ±0,4 m ; choc relatif au sol. **Avec le correctif** : rampes inchangées (mêmes distances dans le vrai moteur : Goofy 47/137/99 m et combo ×1,75, Libre 60 m, Arcade 144 m ; le jeu Libre charge sans erreur) ; rampes douces qui décollent ; sur terrain réel 1,0 vol/km à 144 km/h et 5,2 vols/km à 198 km/h (jusqu'à 67 m). Deux défauts de ma première version trouvés par le banc et corrigés : décollage *avant* une rupture de pente (regard trop loin devant → sautillement) et vitesse du sol estimée sur une fenêtre de temps qui englobait la falaise (−37 m/s à l'arête d'une rampe).

## 3 · Affichage de l'argent
`position: 'corner'` par défaut (petit : compteur de saut, gain, combo, pastilles de tricks, alignés à droite) ; `position: 'top'` garde l'ancienne présentation. Captures régénérées (8) dans `common/stunts/demo/screens/`. Mon panneau de démo a été déplacé en bas à droite.

## 4 · Optimisation : ce qui est livré et mesuré (`tools/smoke.py`, navigateur sans GPU)
- `common/render/inspect.js` : **profileur d'appels** par groupe, passes principale et ombres (estimation = `renderer.info` ; avec ombres = p95 de `smoke.py`).
- `common/render/rig.js` : `batchRigidMeshes`, **fusion des pièces rigides animées en un SkinnedMesh** (1 appel au lieu de 7, ombres comprises). Exactitude : erreur de position ≤ 2,3·10⁻⁷ m sur 19 créatures animées. **Démo des créatures 277 → 45 appels** ; avec le correctif des créatures appliqué sur une copie : Libre 73 → 60, Goofy 223 → 191 (un seul loup à l'écran), triangles identiques, 0 erreur.
- Mesure finale de **mon livrable seul** (sans les correctifs proposés) : Libre 65 appels, Goofy 221, Arcade 142, **0 erreur** sur les trois.
- **Non atteint / non démontré** : « Goofy ≤ 350 avec les créatures » est atteignable mais **uniquement si le correctif des créatures est adopté** ; je n'ai pas pu faire apparaître 14 créatures dans Goofy, le chiffre (≈ 210 avec fusion contre ≈ 350+ sans) est une estimation à partir des coûts mesurés (12 appels par créature, 42 pour un loup). « Libre au maximum sans lag » : au palier maximal Libre fait 160–186 appels et **1,3 à 1,5 M de triangles en roulant (budget 1,2 M)** ; `smoke.py` ne rend que 10 à 17 images par phase sans GPU, donc indicatif ; sur M1 le goulot est plutôt le temps CPU que les triangles, **à mesurer sur le Mac de Noé** avant de modifier quoi que ce soit.
- Non fait : niveaux de détail et chargement par morceaux supplémentaires (le streamer en fait déjà), instanciation du monde de Goofy (fichiers de l'Agent 2).

## Vérifications
Simulations Node sur le vrai `physics.js` et le vrai terrain ; navigateur sans GPU pour la démo, `smoke.py`, et le chargement du vrai jeu Libre avec le correctif ; `check-imports` (rien dans mes dossiers) ; `git apply --check` des deux correctifs sur `main`.

## Pas vérifié
Sensation de jeu, fps et batterie sur M1 (aucune mesure de temps fiable ici), jeux Goofy/Arcade avec le correctif de physique (seules les démos et Libre l'ont reçu), accord de l'agent interface pour l'affichage.
