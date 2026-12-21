# Ce que Noé veut et qui n'est pas fini (reformulé, mis à jour le 14 déc. soir)

Les mots exacts de Noé sont dans `docs/NOE/DEMANDES-BRUT.md`. Les questions et validations sont dans `docs/NOE/QUESTIONS.md`.
Ordre de priorité de Noé : bugs bloquants → Chaos Road (ex-Goofy) nettoyage → Chaos Road contenu → Libre → Arcade → chargement ≤ 10 s → le reste.
Règle permanente : **utiliser les assets de la bibliothèque** avant de coder quoi que ce soit à la main (pas de Kenney, pas d'anciens assets moches). Libre et Chaos Road évoluent **en parallèle** : ce qui est bien dans l'un passe dans l'autre (code dans `common/`).
Statuts : **en cours** = un agent y travaille ; **à lancer** = rien n'est fait ; **chef** = je le fais.

## Chaos Road
| Demande | Statut | Qui |
|---|---|---|
| Menu triche : tout débloquer, plus d'options, météo | à lancer | agents 6 + 2 + 5 |
| Menus mieux organisés, choisir et améliorer ses voitures | en cours (garage, agent 6) | agent 6 |
| Raretés des voitures dans l'ordre commun → légendaire, couleurs par rareté (style Smashy Road) | à lancer | agents 6 + 2 |
| Hélicoptère : boost possible (la physique reste telle quelle) | à lancer | agent 8 |
| Mode vol plus rapide que la route, quel que soit le véhicule | fait (lot 68, chef), à confirmer par Noé | — |
| Nuit trop noire | à lancer | agent 5 |
| Flèches = sauts et figures uniquement | à lancer | agents 2, 8 |
| Alléger : ≤ 150 k triangles, ≤ 100 appels | à lancer (agent 9 a rendu la vérification de la loi de vol, pas l allègement) | agent 9 |
| Décollage dans les descentes raides, virage plus rapide en vol | fait (loi de vol de l'agent 9, à retester par Noé) | — |
| Meilleures textures de sol | fait (agent 1, zip 34, lot 53), à juger par Noé | agent 1 |
| Armes dans Chaos Road, gravité, trafic de ville | à lancer | agents 8, 2 |
| Retour sur le monde commun (`common/world`) | en attente : seulement quand c'est aussi propre que la v17 | agent 2 |
| Étoiles de police à 0 invisibles | tel quel, à valider | — |

## Libre
| Demande | Statut | Qui |
|---|---|---|
| Menu triche (se balader, météo) | à lancer | agents 5 + 6 |
| Routes solides, voiture qui ne casse pas trop, réparation payante manuelle | en cours | agents 1, 5 |
| Eau qui clignote, clignotements au chargement | à lancer | agents 1, 9 |
| Train très bugué (et rails) | à lancer | agent 1 |
| Supprimer les maisons de bord de route moches, assets à la place | à lancer (villages déjà en assets) | agent 1 |
| Mêmes PNJ que Chaos Road | à lancer | agent 7 |
| Voiture plus maniable à grande vitesse ; Tab = aller plus vite | à lancer | agents 5, 8 |
| Compteur de vitesse centré ; compteur de temps | fait (agent 1, lot 65 : heure retirée) | — |
| Quitter le jeu facilement ; voiture qui part seule ; traverser le véhicule en sortant ; POV trop grand ; menus qui disparaissent en caméra libre | à lancer | agents 5, 6 |
| Caméra qu'on tourne (clic droit, à tester) ; aide « X pour descendre » plus visible | à lancer | agent 5 |
| Modes de conduite et boost comme Chaos Road | à lancer | agent 5 |
| Gravité plus réaliste (14) | fait (lot 69, chef) | — |
| Armes dans Libre | à lancer | agent 8 |

## Arcade (le nom reste « Arcade »)
| Demande | Statut | Qui |
|---|---|---|
| Tremplins → camions qui roulent dans la carte | à lancer | agent 3 |
| Camion citerne qui explose | fait (lot 56, chef), à confirmer par Noé en jeu | agent 3 |
| Police moins pénible ; escalade : petite voiture blanche/bleue → SWAT → BRI → armée → extraterrestres | à lancer | agent 3 |
| Touche A (avance auto) ; nitro avec Tab (Maj garde) | fait (lot 55, chef) | — |
| Mêmes biomes que Chaos Road | à lancer | agent 3 |
| Icônes pour voir les éléments ; objets qui descendent avec R invisibles | à lancer | agent 3 |
| Carte cliquable, roues qui disparaissent, biome aux cubes noirs, bug de la rampe lente, objets traversés | à lancer | agent 3 |
| Étiquette du largage coupée | fait (lot 52) | chef |
| Routes stables | fait en partie (Noé : « réparées »), à surveiller | agent 3 |

## Transversal
- Hors connexion : 22 Mo d'animaux de bibliothèque dans le précache (à valider, voir questions).
- Mesure sur ton M1 : ouvrir `common/render/demo/mesure-m1.html` et coller le JSON (en attente de Noé).
- Éventuel code tiers copiant Smashy Road 2 : vérifier la licence avant tout usage.

## Ajouts du 21 déc. (après-midi)
1. Menus : cohérence, vrai menu triches, scroll visible, textes inutiles supprimés, cartes sans zoom (parallaxe), accueil (réglages, boutons de téléchargement) → agent 10.
2. Rangement de `docs/` : dossiers propres, moins de MD → chef (lot 74 : `docs/NOE/` fait ; suite à venir).
3. Vitres cassées : éclats de la même couleur → agent 8 (véhicules).
4. Libre : voiture moins rapide, pédale dosable ; éjection quand la voiture est cassée, soin/réparation ; cailloux/souches qui flottent → agents 13 / 1.
5. Horizon lointain (montagnes en basse résolution, comme Distant Horizons) et apparition des chunks → agent 5 / agent 9.
6. Ciel, soleil, ombres : un agent dédié → agent 5.
7. Arcade : policiers qui sortent et arrêtent le joueur ; caisses ne tombent pas sur les toits → agents 3 / 12.
8. Assets inutiles : trier et supprimer (agent 9).
9. Noms des zips : `agent-N_(description)_date.zip` (règle dans CONSIGNES/LIRE-EN-PREMIER.md).
