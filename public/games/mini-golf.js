// Mini Golf: a game from LittleJS Arcade (MIT, Frank Force, see THIRD_PARTY_NOTICES.md) shown in a frame; the phones play it
// through the frame (see lj-frame.js).
import { frameGame } from './lj-frame.js';

export default frameGame({ id: 'mini-golf', title: 'Mini Golf', color: '#2e9d57', page: 'miniGolf', maxPlayers: 4, how: 'Point, hold A and drag back, release to putt' });
