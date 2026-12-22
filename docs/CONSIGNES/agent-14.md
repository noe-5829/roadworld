# Consignes agent 14

**Rôle :** police de Chaos Road et allègement de Chaos Road. Tu écris dans `games/goofy/police/` (reprise à l'agent 3) et, pour l'allègement seulement, dans `games/goofy/world/`, `render/` et la voiture du joueur.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Chaos Road reste sur son monde **v17** (`games/goofy/world/`) : ne le passe pas sur `common/world`.

## Tes tâches, dans l'ordre (la première non faite)
1. **5 étoiles** : aujourd'hui la police plafonne à 4 (seuils `STAR_AT`). Repars de `games/goofy/police/police.js` actuel (il importe `render-1.js` et `world-1.js`) et ajoute la 5e étoile et le Blindé. Modèle d'idées : `docs/requests/police-goofy-agent3-v7-monde-commun.js.txt` (ne le copie pas tel quel : il importe le monde commun et le jeu ne démarre plus).
2. **Escalade** : voiture blanche et bleue → SWAT → BRI → armée ; barrages et hélicoptère.
3. **Allègement** (cible ≤ 150 000 triangles et ≤ 100 appels) : d'abord `git pull` et lis `games/goofy/perf/LISEZMOI.md` (travail de l'agent 9). Reste à faire : fusion ou instanciation des petits décors par tronçon, voiture du joueur plus légère, arbres lointains. Mesure avant/après (`python3 tools/smoke.py pages --only goofy`, p95) et captures.
4. **Niveaux de détail des véhicules** de police et de trafic (avec l'agent 8).
5. **Hauteur de terrain sans effet de bord** dans `games/goofy/world/world-1.js` (`heightAt` actuel écrit dans l'état des biomes) : l'agent 5 en a besoin pour les montagnes lointaines.

Déjà appliqué (lot 81) : arbres lointains éclaircis, buissons sans ombre, ombre de voiture simplifiée (≈ 330 k → 270 k triangles). Noé veut de la fluidité d'abord. Zip : `agent-14_(description)_AAAA-MM-JJ_HHhMM.zip`.
