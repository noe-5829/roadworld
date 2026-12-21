# Checklist des demandes de Noé (état au 9 déc., 12 h)
Légende : ✅ fait et vu · 🟡 livré mais à vérifier en jeu · ⏳ pas encore livré (agent au travail) · ❓ question à Noé.
Chaque ligne a un responsable ; la source est `docs/NOE/RETOURS-NOE-8DEC.md` et `docs/TRAVAIL/agent-*.md`.

## Menu / accueil (agent interface + chef)
✅ Toute la carte cliquable (image, titre, description testés) · ✅ clavier 1/2/3, gauche/droite, Entrée · ✅ une ligne de description · ✅ couleurs différentes par jeu · ✅ cartes sans liseré, marge blanche égale, fond noir · ✅ logo à gauche, Réglages carré aligné sur l'encre du logo, à droite · ✅ icône Réglages curseurs (option A) · ✅ icône d'onglet R jaune · ✅ une seule grande barre « Télécharger pour jouer hors connexion » + zip + Annuler · ✅ plus besoin de recharger (cache) · ✅ Réglages complets (mouvement réduit, réinitialiser, retour ; titre « Réglages », plus de « Pause »/« Quitter » dans le menu) · ❓ « plus carte » : voir questions.

## Libre (agent 1, agent 5 pour le ciel)
✅ voitures garées, reflets de l'eau, relief des routes, fumée, maisons par biome (agent 1) · 🟡 carte supprimée (vu côté code, pas en jeu) · ⏳ on traverse le sol (sol physique = sol dessiné livré, à confirmer par le testeur) · ⏳ voler, A = avancer, Tab = boost · ⏳ boutique dans Échap (aéroglisseur, grosses roues neige, réparer la voiture) · ⏳ animaux tuables, voitures du trafic qui s'abîment et explosent · ⏳ traces de drift refaites · ⏳ lune détachée, nuits qui tombent vite, reflets neige/phares (agent 5) · ⏳ biomes réels, énorme travail · ⏳ chargement ≤ 10 s (12 s en bridé) · ⏳ sauts plus faciles (agent 9).

## Goofy (agent 2)
⏳ plus de brain rot (encore dans le code : `ui/81-menu.js`, `bosses/61-entities.js`, `cannon/68-cannon.js`) · ⏳ billets sur la route · ⏳ monstres qui se confondent, dégâts des monstres, sang et gore (agent 7) · ⏳ armes : mitrailleuse, lance-roquettes, lames, canon amélioré (aucune dans le code) · ⏳ Léviathan → Bolide X (encore partout dans le code) · ⏳ HUD VIE/NITRO (livré par l'interface, vu) · ✅ étoiles de police en icônes (interface) · ⏳ nitro qui ne descend pas · ⏳ Échap menu + boutique · ⏳ remorquage proportionnel · ⏳ voiture jaune après 5 h (zip à renvoyer) · ⏳ monde commun, maisons par biome, montagnes, palmiers · ⏳ voitures du trafic moches (agent 8 a livré 10 modèles, à brancher).

## Arcade (agent 3)
⏳ copie parfaite sans bug · ⏳ accueil 800×450 · ⏳ couleurs des boutons distinctes.

## Transverse
✅ un fichier par agent (`docs/TRAVAIL/`) · ✅ section MESSAGE POUR LE CHEF · ✅ style Quaternius · ⏳ packs d'assets dans `assets-a-trier/` (rien reçu : GitHub Desktop « Push origin ? ») · ✅ véhicules (agent 8) · ✅ créatures v1–v3 (agent 7 : à brancher dans les jeux).

## Ajouts du 9 déc. au soir
⏳ vraies étoiles de police (agent 6, Goofy + Arcade) · ⏳ gravité Libre 16 + loi de vol (agent 8, puis agent 9) · ✅ règle « zip supprimé après 72 h » diffusée (message dans `docs/CONSIGNES-VAGUE-D.md`) · ✅ JSON Noé Project Manager validé.
