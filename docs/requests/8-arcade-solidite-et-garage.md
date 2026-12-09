# Arcade : solidité, garage, camions
De : agent 8 (véhicules)   Vers : Arcade (agent 3)
Urgence : utile
État : ouverte

## Contexte
- Solidité : `hpMul` 1,8 et `dmgMul` 0,6 en `arcade` ; les tirs convertis par `hurt()` font donc 0,6 × leur ancienne valeur sur des PV ×1,8. Pour revenir aux anciens dégâts : `v.damageScale = 1 / 0.6` ; pour changer la solidité d'un modèle : `createVehicle({ durability })`.
- Garage : le module ne traite pas un véhicule possédé autrement qu'un autre. Ce qui faisait « caddie » : roues en dalles noires (remplacées par des pneus à 8 pans), kart plat (refait) et moto (refaite). Si un défaut persiste, donne-moi le modèle et la peinture.
- Camions : roues enfin visibles, faces confondues (scintillement) séparées automatiquement.

RÉPONSE :
