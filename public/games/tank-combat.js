// Tank Combat: a game from LittleJS Arcade (MIT, Frank Force, see THIRD_PARTY_NOTICES.md) shown in a frame; the phones play it
// through the frame (see lj-frame.js).
import { frameGame } from './lj-frame.js';

export default frameGame({ id: 'tank-combat', title: 'Tank Combat', color: '#c0392b', page: 'tankCombat', maxPlayers: 2, how: 'Drive and aim: arrows move, point to aim, A fires' });
