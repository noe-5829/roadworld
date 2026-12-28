# Pour l’agent 2 : gains mesurés dans Chaos Road (lot 93)

**Annule et remplace la version précédente, qui était fausse** (« 192 $/min sur la route », à 144 km/h supposés, sans les voitures percutées). Ne pas s’en servir.

Mesure : `python3 tools/smoke.py joueur` (un robot suit la route, sans rien acheter ; dessin coupé).

| Style | Durée de jeu | Distance | $/min bruts | $/min après remorquages | Épaves |
|---|---|---|---|---|---|
| tranquille | 221 s | 17.1 km | 2380 | 1652 | 5 |
| fonceur | 220 s | 19.6 km | 2089 | 1643 | 3 |
| tranquille | 220 s | 16.6 km | 2061 | 1473 | 4 |

Répartition des gains bruts (trois parties cumulées) : police 42 %, voitures percutées 35 %, route 16 %, sauts et figures 8 %.

**Conclusion : l’hypothèse de 2 000 $/min tient à peu près** (1 470 à 1 650 $/min nets). Aucun changement de prix demandé.

Un point à vérifier, lu dans le code au lot 98 : `games/goofy/tools/simu-progression.mjs` multiplie **tous** les gains par `rewardK(niveau)`. Le jeu l’applique aux monstres, aux dinosaures et, depuis le lot 97, aux missions ; je ne l’ai pas vu appliqué à la route, aux sauts, aux voitures percutées ni à la police. Le simulateur reste donc probablement optimiste aux niveaux élevés.

Les mesures datent du lot 93, avant les missions du lot 97 : à refaire (`joueur`) avant toute décision.

**Urgence : confort. État : ouverte.**
