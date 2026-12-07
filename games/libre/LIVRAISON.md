# Livraison — Libre : tâches de la liste (train, surface, animaux, cascades, boutique)

## Fait
1. **Train = décor.** Plus de gares, plus de montée à bord. Il roule en navette sur la ligne à côté de la route et garde sa collision pour les voitures.
2. **`world.surface(x, z)`** (dans `common/world/`) : renvoie `'road'` sur les routes et dans les villes, sinon `'water'`, `'snow'`, `'sand'` ou `'grass'`. Même réponse que `vehicleWorld().surface`.
3. **Créatures.** Les animaux de `common/creatures/` remplacent mes animaux au sol (renards, lièvres, cerfs, vaches, chiens en ville…, choisis selon le biome). **Aucun monstre, aucune araignée.** Les oiseaux restent les miens.
4. **Cascades.** `common/stunts/` est branché (argent de route, sauts, tricks, affichage). Réponse écrite dans `docs/requests/5-9-argent-et-sauts.md`.
5. **Boutique (touche B)** : pneus neige, suspension, moteur, boost, 3 niveaux chacun (prix 100 à 1 100 $). Payée avec l'argent gagné en roulant et en sautant. Niveaux sauvegardés. Vérifié à l'écran : achats, solde et sauvegarde corrects.

## À savoir
- Pas testé à l'écran : un vrai saut de rampe, et les animaux de près (je n'ai vu que des renards et des lièvres au loin, rendu logiciel).
- Effets de la boutique réglés « au jugé » (ex. moteur +12 % d'accélération par niveau) : à ajuster en jouant.
- Le train s'arrête brièvement aux bouts de son tronçon avant de repartir en sens inverse.
- `tools/check-imports.mjs` : sans erreur.
