# Consignes agent 13

**Rôle :** Libre. Tu écris dans `games/libre/`. La physique commune (`common/vehicles/`) est à l'agent 8, le monde (`common/world/`) à l'agent 1, le ciel à l'agent 5.

Avant tout : relis `docs/CONSIGNES/LIRE-EN-PREMIER.md` et `games/libre/AGENT.md`. Noé aime les graphismes de Libre : ne les abîme pas.

## Tes tâches, dans l'ordre (la première non faite)
1. **Vitesse** (priorité) : vitesse de base comme Chaos Road (environ 135 km/h sur route sans boost). Accélération **progressive** : un appui court avance doucement, un appui long accélère de plus en plus. **Tab** = boost, là ça pousse fort. Les réglages ×3 actuels sont dans `drive/car.js` (ligne `Object.assign(veh.P, …)`). Mesure la vitesse avant et après et écris les chiffres.
2. **Voiture cassée** : on est éjecté, à pied ; **remorquage payant** puis réparation. La réparation n'est plus automatique ni gratuite.
3. **Dégâts visibles et utiles** : aujourd'hui se cogner « ne fait rien » (avec l'agent 8).
4. **Pause et touches compréhensibles** : Noé ne sait pas comment mettre pause ni quelles touches utiliser. Une aide claire et courte.
5. **Menu triche de Libre** : une première version existe (`cheats/`, faite par l'agent 5, désormais à toi) ; finis-la, style à voir avec l'agent 10.
6. **Train** : navette automatique sans conducteur, sur rail de ville ou en boucle, avec le joli train actuel ; on ne monte pas dedans. Vérifie avec l'agent 1.

Cailloux et souches qui flottent : c'est à l'agent 1. Clic droit caméra : abandonné. Ordinateur uniquement. Zip : `agent-13_(description)_AAAA-MM-JJ_HHhMM.zip`.
