# Toutes les demandes de Noé (liste maîtresse, mise à jour le 9 déc.)
Sources brutes mot pour mot : `docs/DICTEES-NOE/`. Chaque ligne : demande → responsable. Détail par agent : `docs/TRAVAIL/agent-*.md`. Si une demande n'est dans aucun fichier agent, c'est un oubli : l'ajouter.

## Principes
- Meilleur jeu du monde ; Goofy = jeu principal, Libre = voyage libre (même jeu sans police ni monstres, voiture améliorable, terrain d'expérimentation des assets), Arcade = copie la plus parfaite possible de Smashy Road Wanted 2 (usage perso, sans noms/assets d'origine).
- Tout ce qui sert à plusieurs jeux est **partagé dans `common/`** (carte, lune, ciel, biomes, maisons, physique, boutique…). Les agents concernés se parlent via `docs/requests`.
- **Optimiser, jamais retirer** graphismes/effets/animaux. Chargement ≤ 10 s. Pas de lag sur MacBook M1 + Zen/Helium ; batterie raisonnable.
- Assets : demander à Noé (il les récupère). Style **Quaternius CC0** (pas Kenney). Licences : usage gratuit non commercial accepté (Noé ne monétise pas) mais **toujours noter source + licence** dans `assets/licenses/SOURCES-ET-LICENCES.md`. Chaque agent met son « MESSAGE POUR LE CHEF » en tête de LIVRAISON.md. Agents : livrer petit et souvent, ne jamais s'arrêter (travailler sur captures/bugs quand la liste est vide).
- Noé veut des questions **avant** de commencer un gros chantier ; le chef ne s'arrête jamais.

## Menu / accueil (agent interface + agent 6)
Carte entière cliquable · clavier 1/2/3, ←/→, Entrée · description sur **une ligne** · couleurs différentes par jeu (pas deux fois le même violet/jaune) · cartes style Pokémon (discret), tout centré · inclinaison 3D légère (fait) · Réglages : bouton plus petit, icône cubique, panneau complet (mouvement réduit, réinitialiser en bas à droite, retour) · « Réinitialiser » efface TOUT · bouton télécharger hors ligne (barre, progression) bien distinct du bouton zip ; annuler rouge (fait) · favicon R jaune sur bleu, SVG conservé · JOUER vert uni, sans pointillés · dans Réglages ouvert depuis le jeu : Retour et Reprendre doivent marcher.

## Interface commune (agent 6)
HUD identique partout : VIE gauche (vert, titre « VIE »), vitesse centre (sans km/h), NITRO droite (titre, symétrique), $ comme aujourd'hui · barre nitro qui descend vraiment (bug) · vraies étoiles de police · **plus aucun overlay** : Échap = menu unique (Reprendre, Boutique, Commandes, Réglages) · commandes modifiables · boutique commune (véhicules, améliorations, équipements équiper/déséquiper, valeurs qui changent) · remorquage proportionnel (argent, coût de réparation, niveau d'amélioration) · menu voiture détruite (beau, garder) · compteur d'argent des sauts petit, dans le coin (fait).

## Goofy (agent 2) — jeu principal
- Retirer **brain rot** (et tout spawn aléatoire de boss) ; animaux réels seulement · billets : plus de billets illisibles au milieu de la route · monstres qui se confondent → séparation · sang, gore **violent, réaliste, un peu horrible** · boss/araignées font des dégâts, tuables à distance (skill) · **début de partie** : le joueur est contraint de fuir les boss, gagne de l'argent en tuant des voitures en évitant la police, s'améliore, puis tue les boss · **objectif final ≈ 5 h** : le Bolide X (nom provisoire, pas de nom « IA ») · voiture : vert moche → rouge → jaune ; reset remet la voiture initiale · armes : mitrailleuse, lance-roquettes, lames/pointes, canon amélioré, plusieurs montables · boutique type Smashy Road (voir TRAVAIL) · véhicules du trafic moches → vrais assets · animaux plus faciles à tuer · maisons typiques par biome (v17) · montagnes plus escarpées pour sauter · palmiers droits, dunes · physique de vol réaliste (collé au sol en tournant sur pente raide ; sol traversé en ville) · moto + backflips, tricks lisibles · pas de bugs.

## Libre (agent 1 + agent 5 ciel)
Bouton **vol** · touche **A** avance auto · **Tab** boost · boutique Échap : aéroglisseur (pneus qui se tournent pour l'eau), gros pneus neige, sauter plus haut… · réparer la voiture **soi-même** via ce menu · carte supprimée · voitures du trafic : dégâts des deux côtés, explosion, pas d'argent · animaux tuables · routes continues (raccords), panneaux bien placés, voies ferrées complètes, train refait avec de vrais assets (ne change pas de couleur/sens) · sol : ne plus traverser · chargement sans saccades/pop-in/tremblements (z-fighting) · vue modifiable · biomes réels (type Minecraft mais biomes basiques de la vraie vie) · eau jolie, pas besoin de réalisme · maisons typiques par biome · jour court, tombée de nuit rapide, nuit noire brève, ciel toujours changeant · lune bien accrochée au ciel · orange du coucher de soleil au loin (garder) · phares/reflets de neige avec triangles visibles à corriger · marche des quatre pattes alternée (basse priorité) · traces de drift jolies (fait, à confirmer) · contrôle souris (garder).

## Arcade (agent 3)
Voir `docs/TRAVAIL/agent-3-arcade.md` (sol, camions tremplins sens unique, étoiles, boosts à raretés, score, police qui arrête, carte, HUD, assets Smashy Road-like, maisons, accueil 800×450).

## Agents (organisation)
Un fichier de travail par agent (`docs/TRAVAIL/agent-*.md`) ; Noé dit « go, lis ton fichier ». Agent 6 ne doit jamais rester inactif ; agent 8 livre souvent et petit ; agent 9 = cascades + rendu ; agents inutiles → remplacés. Noé veut des nouveaux agents au besoin.
