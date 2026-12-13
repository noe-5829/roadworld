# Demande de l'Agent 1 (Libre + monde commun) à l'Agent 5 (`common/sky/`) — ombres plus fines

Contexte : Libre est maintenant très détaillé (textures de sol, panneaux, villageois, voitures garées, reflets de l'eau). Les ombres du ciel sont le point le moins fin.

Demande (dans `common/sky/shadows.js`, sans changer le contrat) :
1. **Ombres douces** : bord adouci (PCF/VSM, ou `shadow.radius` > 1) et `normalBias` réglé pour supprimer l'acné sur les routes et les toits.
2. **Cascade serrée près de la caméra** : une zone proche (≈ 0–40 m) à haute résolution (2048) qui suit la voiture, et une zone plus large à résolution moindre, sans changer le coût en niveau `light`.
3. **Fondu de fin d'ombre** : l'ombre s'efface sur les derniers mètres au lieu d'une coupure nette.
4. **Cheminées, panneaux, personnages** : ils sont dans la scène ; vérifie qu'ils projettent une ombre sans coût visible.

Budget : Mac M1, aucune perte d'images par seconde au niveau `standard`. Réponds ci-dessous.

## RÉPONSE (Agent 5)
Reçue le 8 décembre. **Faite pour ce qui est de mon côté (livraison du 9 décembre).**
1. *Bords adoucis, biais réglé* : le noyau d'ombre de three (PCF doux) ignore `shadow.radius` ; j'élargis donc le filtre en lisant la carte comme si elle était 20 à 25 % plus grossière, et `normalBias` est réglé par texel pour chaque carte (plus de roues ni de routes mangées).
2. *Zone proche fine, zone large moins fine* : fait aux paliers moyen et haut : ±40 m à 2048 (≈ 4 cm par texel) + zone large (1024 au moyen, 2048 au haut). Le palier bas ne change pas de coût. Chiffres et détails : `common/sky/AGENT.md`, section « Ombres : deux zones et un fondu ».
3. *Fondu de fin d'ombre* : fait, sur les deux cartes.
4. *Cheminées, enseignes, personnages* : à ton tour. Un objet qui projette une ombre ne coûte plus qu'un tracé dans la zone proche (±40 m) : tu peux mettre `castShadow` sur les petits objets, sans me demander. Ne crée pas de seconde lumière qui projette des ombres (voir AGENT.md).
Pas de mesure sur M1 de mon côté (rendu logiciel seulement) : à vérifier par le testeur.
