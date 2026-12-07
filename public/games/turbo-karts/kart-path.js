// Turbo Karts track data, with no graphics: the track definitions (points, theme, where the
// extras go). The center line and "where on the track am I?" come from ow-kart/track-model.js;
// kart-track.js builds the 3D track around it.

import { trackPaint } from './karts-tokens.js';

export const ROAD_HALF = 8;          // half the road width (meters)
export const WALL = ROAD_HALF + 4.5; // barriers this far from the center line
export const SAMPLES = 1000;

// Each track: a closed loop of [x, height, z] points (the start line is at the first point),
// a theme, where the extras go (0..1 along the lap), and how grippy the road is.
// glides: each number is a glide ramp across the whole road at that point of the lap.
// (road, curb and barrier colors come from the art tokens: each track has its own pair of the five style colors)
const RAW_TRACKS = [
  {
    id: 'park', name: 'Felt Meadow', theme: 'park', gimmick: 'A wide, friendly road and one shortcut', blurb: 'Picnic-table meadow, a wide road and one shortcut over the gap. The easy one: learn to drift here.',
    roadHalf: 12,
    sky: ['#5AA9F0', '#CFE9FF'], fog: [160, 520], ground: '#7CC36B',
    grip: 1, scale: 1.35,
    points: [[0, 0, 0], [60, 0, 0], [105, 3, 10], [138, 8, 45], [135, 9, 90], [105, 4, 112], [65, 0, 106], [40, 0, 80], [10, 5, 70],
      [-12, 0, 92], [-50, 0, 110], [-95, 4, 95], [-115, 6, 55], [-100, 2, 15], [-60, 0, 0]],
    pads: [0.18, 0.62], boxes: [0.1, 0.42, 0.75], coins: [0.27, 0.53, 0.88], glides: [0.515], tunnel: null,
    landmark: { look: 'picnic', at: 0.86, side: -1, off: 40, scale: 2.4 },
    hazards: [], // (tutorial-easy: nothing on the road but the one shortcut)
  },
  {
    id: 'desert', name: 'Dune Canyon', theme: 'desert', blurb: 'Long sweeping turns between red rocks. Hit the crests for air!',
    sky: ['#F2A65A', '#FBE3B5'], fog: [150, 480], ground: '#F0C27A',
    grip: 0.95, scale: 1.5,
    points: [[0, 0, 0], [70, 0, -5], [120, 6, 20], [130, 12, 70], [95, 5, 100], [60, 12, 90], [30, 2, 120], [-20, 0, 125], [-75, 8, 100],
      [-110, 0, 60], [-95, 10, 20], [-55, 2, -10]],
    pads: [0.08, 0.5], boxes: [0.2, 0.55, 0.82], coins: [0.33, 0.66, 0.92], glides: [0.835], tunnel: [0.36, 0.44],
    landmark: { look: 'arch', at: 0.03 },
    // tumbleweeds bounce across: they only knock your speed off
    hazards: [{ type: 'mover', look: 'tumbleweed', effect: 'bump', at: 0.15, span: 8, period: 7, radius: 1.8 }, { type: 'mover', look: 'tumbleweed', effect: 'bump', at: 0.6, span: 8, period: 6, phase: 0.3, radius: 1.8 },
      { type: 'mover', look: 'tumbleweed', effect: 'bump', at: 0.71, span: 8, period: 8, phase: 0.7, radius: 1.8 }],
  },
  {
    id: 'snow', name: 'Frosty Peaks', theme: 'snow', blurb: 'Climb the mountain, fly down the other side. The road is icy!',
    sky: ['#8DB8E8', '#EEF5FC'], fog: [120, 420], ground: '#F1F3F5',
    grip: 0.78, scale: 1.4,
    points: [[0, 0, 0], [55, 2, -8], [100, 9, 10], [118, 16, 50], [95, 22, 85], [50, 24, 95], [10, 18, 80], [-25, 10, 100],
      [-70, 4, 95], [-100, 0, 55], [-90, 0, 15], [-45, 0, -5]],
    pads: [0.12, 0.7], boxes: [0.06, 0.4, 0.78], coins: [0.25, 0.5, 0.9], glides: [0.497], tunnel: [0.58, 0.68],
    landmark: { look: 'snowman', at: 0.9, side: 1, off: 44, scale: 1.25 },
    // ice sheets: the first covers the road, the second only the left half (keep right to stay on asphalt)
    hazards: [{ type: 'patch', look: 'ice', at: 0.2, length: 46, turn: 0.42 }, { type: 'patch', look: 'ice', at: 0.83, length: 40, lateral: -4.5, width: 10, turn: 0.42 }],
  },
  {
    id: 'city', name: 'Cardboard City', theme: 'city', gimmick: 'A bridge shortcut and rolling boxes', blurb: 'Boxes, tape roads and a bridge shortcut. Watch out for the big box that rolls across the road!',
    sky: ['#4E9BE8', '#BFE3FF'], fog: [150, 520], ground: '#BFD9A8',
    grip: 1, scale: 1.45,
    // a figure-8: the second crossing goes over a bridge
    points: [[0, 0, 0], [45, 0, 35], [90, 0, 60], [120, 0, 30], [100, 0, -15], [50, 4, -25], [0, 12, 0], [-45, 4, 30],
      [-95, 0, 55], [-120, 0, 20], [-95, 0, -20], [-50, 0, -30]],
    pads: [0.15, 0.55], boxes: [0.08, 0.36, 0.72], coins: [0.24, 0.46, 0.86], glides: [0.512], tunnel: null,
    landmark: { look: 'boxes', at: 0.3, side: 1, off: 34, scale: 1.7 },
    // one crossing with a rolling box (tumbling across the road, back and forth)
    hazards: [{ type: 'mover', look: 'box', at: 0.27, span: 11.5, period: 7, radius: 2 }],
  },
  {
    id: 'avenue', name: 'Sunset Avenue', theme: 'avenue', light: 'dusk', blurb: 'A golden-hour race down a candy-colored street, under the big start arch. Mind the cones!',
    sky: ['#6FA8F0', '#FFD9B0'], fog: [150, 560], ground: '#D9C7A8',
    grip: 1, scale: 1.25,
    // a long main street, a wide right-hander, a back street and a sweeping left onto the start straight
    points: [[0, 0, 0], [60, 0, 0], [120, 0, 5], [165, 0, 35], [175, 0, 80], [150, 0, 115], [105, 0, 125], [65, 0, 105], [25, 0, 115], [-15, 0, 145],
      [-60, 0, 150], [-100, 0, 120], [-105, 0, 70], [-85, 0, 25], [-45, 0, 0]],
    pads: [0.2, 0.58], boxes: [0.12, 0.4, 0.74], coins: [0.27, 0.5, 0.88], glides: [0.34], tunnel: null,
    landmark: { look: 'ferris', at: 0.2, side: -1, off: 48, scale: 1.7 },
    // cones on the road: three little slaloms (a cone only knocks your speed off)
    hazards: [[0.09, -5], [0.1, 1], [0.11, 6], [0.46, 5], [0.47, -1], [0.48, -6], [0.8, -4], [0.81, 3]].map(([at, lateral]) => ({ type: 'mover', look: 'cone', effect: 'bump', at, lateral, radius: 0.7 })),
  },
  {
    id: 'pirate', name: 'Biscuit Bay', theme: 'pirate', gimmick: 'Ramps and a chain of boost pads over the water', blurb: 'A biscuit-coloured boardwalk round a palm island. Hit the ramp, then ride the boost pads over the water.',
    sky: ['#3FA9F5', '#C6ECFF'], fog: [180, 600], ground: '#EBD9A8',
    water: '#1C8FC9', grip: 0.95, scale: 1.4,
    points: [[0, 0, 0], [60, 0, -5], [110, 2, 15], [130, 6, 55], [110, 3, 95], [70, 0, 108], [38, 7, 82], [0, 0, 95],
      [-45, 0, 122], [-95, 4, 102], [-122, 0, 58], [-102, 0, 12], [-55, 0, -8]],
    pads: [0.2, 0.225, 0.25, 0.275, 0.6], boxes: [0.1, 0.4, 0.74], coins: [0.28, 0.52, 0.9], glides: [0.44], tunnel: [0.8, 0.87],
    landmark: { look: 'shell', at: 0.13, side: -1, off: 38, scale: 1.9, turn: 0.5 },
    hazards: [], // (one gimmick: the ramp and the boost-pad chain; the sea monster just watches from the water)
  },
  {
    id: 'sky', name: 'Cloud Kitchen', theme: 'sky', gimmick: 'Long boosts and a sideways wind gust', blurb: 'A soft kitchen in the clouds: long boost pads, three glide ramps and a wind that pushes you sideways.',
    sky: ['#5C9CEB', '#FBD9EA'], fog: [190, 620], ground: '#B7C3F2',
    grip: 1, scale: 1.4,
    // two big loops the road goes round, and a hill with a glide down the far side
    points: [[0, 0, 0], [50, 0, 0], [85, 2, 25], [95, 5, 60], [130, 5, 70], [150, 2, 40], [150, 0, 5], [175, 4, -30], [150, 14, -80],
      [100, 16, -95], [50, 4, -90], [20, 0, -120], [12, 0, -195], [-25, 2, -228], [-62, 2, -195], [-55, 0, -110], [-45, 0, -50], [-25, 0, -10]],
    pads: [0.35, 0.37, 0.39, 0.9, 0.92], boxes: [0.05, 0.38, 0.86], coins: [0.16, 0.52, 0.7], tunnel: null,
    landmark: { look: 'teacup', at: 0.97, side: 1, off: 48, scale: 1.6 },
    // wind across two open stretches: it swings from side to side, so steer against it
    hazards: [{ type: 'gust', look: 'wind', at: 0.25, length: 90, force: 6.5, period: 5 }, { type: 'gust', look: 'wind', at: 0.78, length: 80, force: 6.5, period: 6, phase: 0.3 }],
    glides: [0.43, 0.09, 0.61],
  },
  {
    id: 'hollow', name: 'Lantern Hollow', theme: 'hollow', night: true, light: 'night', gimmick: 'Lanterns light the way through tight bends', blurb: 'A night forest where glowing lanterns light the path. Tight bends: brake early, drift late.',
    sky: ['#0B1030', '#2A3768'], fog: [90, 330], ground: '#1F3A2E',
    grip: 1, scale: 1.1,
    points: [[0, 0, 0], [55, 0, -5], [100, 0, 15], [118, 1, 55], [92, 2, 84], [58, 1, 74], [40, 0, 100], [46, 0, 136], [84, 2, 150], [116, 3, 186], [96, 3, 222], [52, 2, 224], [18, 0, 200], [-14, 0, 168], [-12, 0, 126], [-52, 0, 106], [-96, 0, 122], [-126, 0, 92], [-114, 0, 44], [-72, 0, 16], [-34, 0, 2]],
    pads: [0.22, 0.65], boxes: [0.1, 0.4, 0.78], coins: [0.17, 0.5, 0.88], glides: [], tunnel: null,
    landmark: { look: 'lantern', at: 0.5, side: 1, off: 40, scale: 1.8 },
    hazards: [], // (the gimmick is the tight, dark road itself: the lanterns show where it goes)
  },
  {
    id: 'mill', name: 'Marble Mill', theme: 'mill', gimmick: 'A marble rolls across the track on a timer', blurb: 'A wooden toy mill. A big marble rolls across the track on a timer: watch the posts and time your pass.',
    sky: ['#7FB6EE', '#FFE8C8'], fog: [150, 520], ground: '#D9A066',
    grip: 1, scale: 1.3,
    points: [[0, 0, 0], [70, 0, 0], [122, 0, 24], [138, 1, 72], [112, 2, 108], [62, 1, 116], [22, 0, 92], [-18, 0, 108], [-64, 1, 130], [-112, 2, 106], [-124, 1, 54], [-98, 0, 14], [-52, 0, 0]],
    pads: [0.16, 0.58], boxes: [0.08, 0.36, 0.7], coins: [0.24, 0.48, 0.86], glides: [], tunnel: null,
    landmark: { look: 'windmill', at: 0.86, side: -1, off: 42, scale: 1.7 },
    // two marbles that roll across the road on their own timers (the second starts half a turn later)
    hazards: [{ type: 'mover', look: 'marble', at: 0.3, span: 9.5, period: 6, radius: 2.1 }, { type: 'mover', look: 'marble', at: 0.72, span: 9.5, period: 6, phase: 0.5, radius: 2.1 }],
  },
];
export const TRACKS = RAW_TRACKS.map((t) => ({ ...t, ...trackPaint(t.theme) }));
// The six tracks of the game, in order. (Dune Canyon, Frosty Peaks, Sunset Avenue and the Grand Stadium are still in the code, with their tests,
// but retired from the select screen and the cups: the v2 plan wants six, each with one gimmick.)
export const ROSTER = ['park', 'pirate', 'hollow', 'city', 'mill', 'sky'];
