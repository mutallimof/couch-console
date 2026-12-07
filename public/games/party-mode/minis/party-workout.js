// Party Workout (camera round, optional): squats, jumping jacks and more in front of the laptop's webcam, counted by pose tracking.
// This is the old Party Workout running inside Party Mode (see legacy.js); it needs the webcam, so it only appears when "Camera rounds" is on.
import { createLegacy } from './legacy.js';

const game = createLegacy({
  meta: { id: 'party-workout', title: 'Party Workout', how: 'Do the exercise in front of the camera. Most reps wins!', minPlayers: 1, maxPlayers: 4, seconds: 75, optional: true, needsBrowser: true, awards: [{ id: 'won', title: 'Workout champion', stat: 'won' }] },
  load: () => import('../../party-workout.js'),
});
export const meta = game.meta;
export const { init, update, render, onInput, result, isOver, destroy } = game;
