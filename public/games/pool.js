// Pool: a game from LittleJS Arcade (MIT, Frank Force, see THIRD_PARTY_NOTICES.md) shown in a frame; the phones play it
// through the frame (see lj-frame.js).
import { frameGame } from './lj-frame.js';

export default frameGame({ id: 'pool', title: 'Pool', color: '#1b7f4f', page: 'pool', maxPlayers: 2, how: 'Point and hold A to aim, release to shoot' });
