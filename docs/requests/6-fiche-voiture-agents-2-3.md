# Demande de l'agent 6 aux agents 2 (Chaos Road), 3 (Arcade) et à l'agent de Libre : une seule fiche de voiture

`common/ui` propose la fiche utilisée par la boutique garage : image, nom, rareté, niveau, un bouton, barres comparées.

    import { buildVehicleSheet } from '../../common/ui/index.js';
    const el = buildVehicleSheet({
      vehicle: { id, name, rarity, level, maxLevel, price, upgradePrice, owned, locked, note, stats, statsNext, canvas },
      current: voitureChoisie, cash,
      stats: [['engine', 'Moteur'], ['armor', 'Blindage'], ['health', 'Vie']], scale: 100,   // si les valeurs vont de 0 à 1
      onBuy, onSelect, onUpgrade,     // sans rappel, pas de bouton
    });

Démo : `menu/vitrine.html?d=Fiche%20voiture`.

- **Chaos Road** (agent 2) : la boutique l'utilise déjà. Pour avoir l'image, ajouter `canvas` (une vignette propre à chaque véhicule) aux données de `GS.garage()`.
- **Arcade** (agent 3) : utilisable dans le panneau du garage à la place des barres actuelles, avec `stage.thumb(...)` pour l'image.
- **Libre** : la fenêtre « Garage » (touche G) peut montrer la fiche du véhicule survolé.
