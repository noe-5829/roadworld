# Livraison — mission 5, Libre

## Fait
- `games/libre/index.html`, `game.js`, `manifest.js` (vide : aucune ressource, hors connexion) et les systèmes `world/ vegetation/ cities/ wildlife/ eggs/ drive/ camera/ hud/`.
- **Monde infini** par cellules de 128 m : relief, rivières, lacs ; 9 biomes (plaine, forêt, bois de bouleaux, taïga, désert, savane, jungle, montagnes enneigées, plage) ; routes (grandes routes à lignes, chemins de terre) qui s'effacent en montagne et sur les grands lacs ; villes (rues, tours au centre, banlieue, parcs, fenêtres allumées la nuit) et villages ; ruines, cabanes, campements, tours de guet.
- **Tout ce qui est construit est solide** (arbres, rochers, bâtiments, monuments) ; les toits et rampes se montent.
- **Conduite** : suivi du relief, **sauts** (tremplins sur les grandes routes avec plaques de vitesse, crêtes de collines), marche arrière avec S, frein à main, turbo, la voiture flotte lentement sur l'eau ; dégâts cosmétiques, réparation automatique. Caméras arrière / intérieur / avant sans pause (préchauffage au chargement).
- **Vue intérieure refaite** : pavillon visible, montants de pare-brise fins, tableau de bord bas, capot, volant, rétroviseur réel, champ ≈ 100°. **Touches Z Q S D + flèches** (voiture et à pied). **Feux arrière** (freinage, recul, nuit) sur le véhicule.
- **À pied** (F) : marcher, courir, sauter, nager, remonter dans la voiture.
- **28 easter eggs** (monuments variés, rooftops avec rampe, îlot, cascade, pyramide, arche sur la route, clin d'œil Route Infinie…), indice discret, journal (J), **récompenses cosmétiques** (13 couleurs, 8 véhicules) via le garage (G). Sauvegarde : découvertes, position, heure, véhicule, couleur.
- Ciel réaliste, jour/nuit (journée courte, nuit lente), météo qui change, phares la nuit ; HUD `libre`, mini-carte, **mode photo** (P).
- Faune inoffensive.

## Règles de Noé respectées
Aucun son (aucun appel à `ctx.audio`) · aucune triche (pas de téléportation, pas de réglage d'heure, pas de touche de debug) · hors connexion (aucun CDN, aucun fichier à télécharger) · pas de police, pas d'arme, pas de sang · aucun arbre rose ou violet.

## Pas fait / à savoir
- **Rien n'a été testé dans un navigateur** (consigne : « aucun test »). Relu à la main et vérifié seulement pour la syntaxe ; les premiers essais de Noé diront ce qu'il faut régler (vitesse de construction des cellules, réglages de sauts, densité des arbres).
- **Pas de ressources Kenney** (les paquets manquaient dans `inputs/`) : modèles construits en code, donc rien à ajouter à `SOURCES-ET-LICENCES.md`.
- **Train** : non commencé, comme le brief le demande. La demande au chef, avec les questions pour Noé et une proposition, est dans `docs/requests/5-chef-train.md`.
- Pas de ponts : une route qui croise une rivière passe en digue.
- Pas de textes sur les panneaux (pas de texture) : le clin d'œil Route Infinie est un « 8 couché » en perles.
- Pas de LOD d'arbres : la densité se règle par palier (`tier.density`).
- Véhicules et personnage : l'ébauche v0 est une boîte ; les modèles viendront de la mission 4 (`eggs/list.js` contient les identifiants de modèle attendus).
- Le « tableau de bord » intérieur n'existe pas : en vue intérieure on voit l'habitacle du modèle final.
