// Blastman: a game from LittleJS Arcade (MIT, Frank Force, see THIRD_PARTY_NOTICES.md) shown in a frame; the phones play it
// through the frame (see lj-frame.js).
import { frameGame } from './lj-frame.js';

export default frameGame({ id: 'blastman', title: 'Blastman', color: '#7a3df0', page: 'blastman', maxPlayers: 1, how: 'Arrows move, A drops a bomb' });
