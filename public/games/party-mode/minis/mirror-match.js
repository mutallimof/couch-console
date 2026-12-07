// Mirror Match (camera round, optional): the TV shows a pose and everybody in front of the laptop's webcam copies it. The best copy wins.
// This is the old Mirror Match running inside Party Mode (see legacy.js); it needs the webcam, so it only appears when "Camera rounds" is on.
import { createLegacy } from './legacy.js';

const game = createLegacy({
  meta: { id: 'mirror-match', title: 'Mirror Match', how: 'Copy the pose on the screen in front of the camera!', minPlayers: 1, maxPlayers: 4, seconds: 75, optional: true, needsBrowser: true, awards: [{ id: 'won', title: 'Best mirror', stat: 'won' }] },
  load: () => import('../../mirror-match.js'),
});
export const meta = game.meta;
export const { init, update, render, onInput, result, isOver, destroy } = game;
