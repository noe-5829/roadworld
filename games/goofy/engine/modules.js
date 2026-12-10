// Ordre de chargement (groupes de modules par dossier). Chaque groupe s'exécute une fois ; ils partagent GS (engine/shared.js).
// Importé seulement APRÈS que game.js a posé le contexte du noyau (host.ctx).
import '../world/world.js';
import '../render/render.js';
import '../player/player-1.js';
import '../save/save.js';
import '../tools/tools.js';
import '../audio/audio.js';
import '../player/player-2.js';
import '../people/people.js';
import '../traffic/traffic.js';
import '../fx/fx.js';
import '../animals/animals.js';
import '../economy/economy-1.js';
import '../bosses/bosses.js';
import '../economy/economy-2.js';
import '../gabriel/gabriel.js';
import '../player/player-3.js';
import '../police/police.js';
import '../foot/foot.js';
import '../cannon/cannon.js';
import '../economy/economy-3.js';
import '../ui/ui-1.js';
import '../player/player-4.js';
import '../ui/ui-2.js';
import '../boot/boot.js';
export * from '../boot/boot.js';
