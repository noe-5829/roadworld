# Consignes agent 5

**Rôle :** ciel, météo, lumière (`common/sky/`, `games/*/sky`).

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md`. Historique : `docs/TRAVAIL/agent-5.md`. Liste du 22 déc. au soir (lot 81) : **elle remplace les précédentes**.

Fusionné : brume raccordée au ciel, nuit avec la lune, météo par biome. Noé : montagnes lointaines dans Libre = oui ; la brume plus pâle, il la teste.

## Tes tâches, dans l'ordre (la première non faite)
1. **Livre l'anneau de montagnes** (Libre) dans un zip complet, avec `AGENT.md` et `LIVRAISON.md` à jour.
2. **Anneau dans Chaos Road** dès que l'agent 14 fournit une hauteur de terrain sans effet de bord.
3. **Ciel, soleil, ombres** : Noé veut que ce soit parfait (aube, crépuscule, nuit, orage).
4. Menu triche de Libre (`games/libre/cheats/`) : passe-le à l'agent 13.

Liste finie : écris-le dans ton message et propose trois grosses tâches. Zip : `agent-5_(description)_AAAA-MM-JJ_HHhMM.zip`.

## 23-24 déc. (chef) — à reprendre
- Horizon vu d’en haut : le chef a renforcé les couleurs au-dessus de 90 m (`common/sky/horizon.js`, lot 88). Le relief reste très grossier près de la voiture : affiner les premières rangées quand on vole (sans dépasser 1 appel de rendu), et faire apparaître les routes et les forêts au loin.
