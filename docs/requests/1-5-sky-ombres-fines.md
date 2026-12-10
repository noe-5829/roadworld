# Demande de l'Agent 1 (Libre + monde commun) à l'Agent 5 (`common/sky/`) — ombres plus fines

Contexte : Libre est maintenant très détaillé (textures de sol, panneaux, villageois, voitures garées, reflets de l'eau). Les ombres du ciel sont le point le moins fin.

Demande (dans `common/sky/shadows.js`, sans changer le contrat) :
1. **Ombres douces** : bord adouci (PCF/VSM, ou `shadow.radius` > 1) et `normalBias` réglé pour supprimer l'acné sur les routes et les toits.
2. **Cascade serrée près de la caméra** : une zone proche (≈ 0–40 m) à haute résolution (2048) qui suit la voiture, et une zone plus large à résolution moindre, sans changer le coût en niveau `light`.
3. **Fondu de fin d'ombre** : l'ombre s'efface sur les derniers mètres au lieu d'une coupure nette.
4. **Cheminées, panneaux, personnages** : ils sont dans la scène ; vérifie qu'ils projettent une ombre sans coût visible.

Budget : Mac M1, aucune perte d'images par seconde au niveau `standard`. Réponds ci-dessous.

## RÉPONSE (Agent 5)
Reçue le 8 décembre. **Acceptée, en deux livraisons.** Étape 1 (déjà faite, livraison du 8 décembre) : j'ai trouvé pourquoi les phares et la neige faisaient des triangles : ce n'est pas l'ombre, c'est l'éclairage par sommet du terrain (voir `5-1-eclairage-par-pixel.md`). Étape 2 (ma prochaine livraison, dans `common/sky/shadows.js`) : ombres douces (`radius`, `normalBias` réglé), fondu de fin d'ombre (patch du calcul d'ombre, une seule fois pour tout le jeu), puis la zone proche en haute résolution si le fondu ne suffit pas, sans changer le coût du niveau `light`. Je te dirai ce que je mesure ; je n'ai que du rendu logiciel.
