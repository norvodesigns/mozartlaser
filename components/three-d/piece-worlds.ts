// What happens on each piece's page, and the world it happens in. No two tell the same story: one is a
// walk from dusk to dawn, one is held in the hand through a year, one is written by its own quill.
// Places in the story are the same ones piece-stories says its lines at. Places on the piece are in its
// own units: x across it, y up its length, z off its face. How it is played is in piece-scene.

import { hex } from './hex';
import type { V3 } from './math';

/** How much of something there is as the story goes on: from which place, how much. Eased in between. */
export type Track = [place: number, much: number][];

/** Where the camera is at a place in the story. It glides on from one to the next without stopping, but rests where it says so. */
export type Shot = { place: number; rest?: boolean } & (
  /** Where the camera is and what it looks at, on the piece itself. */
  | { eye: V3; to: V3; up?: V3; /** Where it is instead on a wide screen. */ wide?: { eye: V3; to?: V3; up?: V3 } }
  /** Held up in front of you, turned so far round. */
  | { hand: number; fill?: number }
);

/** The light and the air, which change along the way (`then`). */
export type Look = {
  /** The sky, from the horizon up, and where its colours meet and how tight the light round the sun is. */
  low: V3; mid: V3; high: V3; band: V3;
  /** The sun or moon: its colour, and where it is. */
  sun: V3; sunAt: V3;
  stars: number; cloud: number; hills: number; floor: number;
  /** The main light and where it comes from, and what comes from above and below. */
  key: V3; from: V3; hi: V3; lo: V3;
  /** How much the far end is lost in the air, and how soon. */
  fog: [much: number, thick: number];
};

export type Air = {
  /** Snowflakes, leaves, sparks or mist. */
  kind: 'snow' | 'leaf' | 'spark' | 'mist';
  n: number; big: number;
  /** How it drifts, in units a second, and the box of air round the camera that is filled with it. */
  wind: V3; box: V3; tint: V3; tint2?: V3; on: Track;
};

/** A part of the drawing that stands up: how far it leans up (radians), how high it floats, how much, and where it goes. */
export type Pop = { angle?: number; lift?: number | Track; up: Track; x?: Track; y?: Track; turn?: Track; /** What it turns about, if not its middle. */ pivot?: number };

export type World = {
  /** On the first screen it comes out of the book into the hand, or it stays on the page and the camera leans over it. */
  first: 'hand' | { tilt: number; turn: number; near: number };
  shots: Shot[];
  /** Where the story ends, back in the photograph. */
  end: number;
  /** The piece is held upright, so the sky is over its top edge and not over its face. */
  upright?: boolean;
  ground?: 'cloud' | 'sea' | 'snow' | 'library' | 'wood';
  look: Partial<Look> & Pick<Look, 'low' | 'mid' | 'high' | 'key' | 'hi' | 'lo'>;
  then?: ({ place: number } & Partial<Look>)[];
  /** How much of its own light there is, of its sky, and of the photograph's page. */
  world: Track; sky?: Track; page?: Track;
  /** The flat colour the words stand on: the page's own where it is 0, `ink` where it is 1. */
  dim: Track; ink?: V3;
  /** The lights are out: so much of the flat colour lies over everything. */
  black?: Track;
  /** How much of the piece's own hills there is; snow on the heights; or `cold`, lying everywhere, on what stands up too. */
  rise?: Track; snow?: Track; cold?: Track;
  wet?: { col: V3; on: Track };
  /** What shines, where the piece's map of it says, or what lies in a deep cut. `embers`: like coals. */
  shine?: { col: V3; on: Track; embers?: boolean };
  /** The drawing itself stands up so high, or is cut so deep where it is less than nought. */
  raise?: { high: number; on: Track; top?: V3 };
  /** Whatever stands up or lights up does so letter after letter: how far up the piece it has got. */
  wave?: { at: Track; soft: number };
  /** How much of the writing there is yet, once `blank` has taken away what was there. */
  written?: Track; blank?: Track;
  /** The part of the drawing that writes it: its point goes along the line that is being written, while this is on. */
  pen?: { pop: number; on: Track };
  /** A part of the drawing travels along here, past these points on the board at these places, and leaves a dotted line. */
  route?: { pop: number; by: [x: number, y: number, place: number][]; dots: Track };
  /** A glass bell jar the piece stands in, in snow: its middle on the piece, how wide, its floor, where its dome begins. `shake`: when it is shaken by itself. */
  jar?: { r: number; floor: number; dome: number; on: Track; shake: number };
  /** Light through the openings, or up out of a deep cut: how far it reaches, and which way it leans. */
  beams?: { col: V3; far: number; lean: [number, number]; on: Track };
  /** `pop`: it goes with that part of the drawing when it stands up. */
  lamp?: { at: V3; pop?: number; col: V3; reach: number; on: Track; flicker?: number };
  pops?: Pop[];
  halos?: { at: V3; pop?: number; size: number; col: V3; rays?: number; on: Track }[];
  air?: Air[];
  birds?: { at: V3; r: number; big: number; on: Track };
  /** What brings the wood, in the day's own light, to the colour it has in its photograph (measured by lab/match.js). */
  match?: V3;
  /** Soft shades burnt into the wood, not clean lines. */
  tone?: boolean;
  /** There are openings right through it. */
  open?: boolean;
  /** A thick board, sawn and not burnt through: its edge is bare wood. */
  sawn?: boolean;
  trees?: Track;
  /** More firs, off the board: how many, how far to each side and up its length, the clearing round the middle, how big. */
  woods?: { n: number; wide: number; from: number; to: number; clear: number; big: number };
};

const NIGHT = { low: hex('#3d5578'), mid: hex('#1b2a49'), high: hex('#070d1f') };
/** One lamp in a dark room. */
const ROOM = { low: hex('#2e1a0e'), mid: hex('#1d120a'), high: hex('#0a0604'), sun: hex('#ffb45a'), sunAt: [-0.9, 0.3, 0.2] as V3, floor: 0 };

export const WORLDS: Record<string, World> = {
  // One walk without a stop, from dusk to dawn: over the words and the lake to the ridge with the moon behind it, and back over the lake.
  'wanderer-bookmark': {
    match: [0.57, 0.64, 0.54],
    first: { tilt: -0.42, turn: 0.10, near: 1.12 },
    shots: [
      { place: 0.7, eye: [0.02, -3.15, 1.05], to: [0, -0.9, 0.24] },
      { place: 1.4, eye: [0.05, -2.05, 0.52], to: [0, -0.2, 0.30] },
      { place: 2.1, eye: [-0.06, -1.05, 0.36], to: [0.04, 0.9, 0.42] },
      { place: 2.7, eye: [-0.02, -0.92, 0.40], to: [0.04, 0.95, 0.46] },
      { place: 3.5, eye: [0.10, -1.75, 0.58], to: [0.02, 0.45, 0.40], rest: true },
    ],
    end: 4.4,
    look: { low: hex('#e59a6a'), mid: hex('#7a5a7e'), high: hex('#20264a'), band: [0.20, 0.66, 40], sun: hex('#ffb27a'), sunAt: [-0.35, 0.94, 0.05], stars: 0.2, cloud: 0.5, hills: 0.75, floor: 0.9,
      key: [1.35, 0.92, 0.72], from: [-0.30, 0.80, 0.50], hi: [0.30, 0.30, 0.42], lo: [0.17, 0.13, 0.15], fog: [0.75, 0.14] },
    then: [
      { place: 1.1 },
      { place: 1.9, ...NIGHT, band: [0.18, 0.62, 130], sun: hex('#b9c8ee'), sunAt: [0.045, 0.96, 0.17], stars: 1, cloud: 0.22, key: [0.78, 0.98, 1.35], from: [0.06, 0.86, 0.5], hi: [0.16, 0.22, 0.36], lo: [0.07, 0.085, 0.13] },
      { place: 2.7 },
      { place: 3.5, low: hex('#ffd3a0'), mid: hex('#c98f8a'), high: hex('#4d5f8e'), band: [0.22, 0.75, 60], sun: hex('#ffe0a8'), sunAt: [0.06, 0.97, 0.12], stars: 0, cloud: 0.9, key: [2.5, 1.62, 0.98], from: [-0.74, 0.10, 0.52], hi: [0.40, 0.38, 0.50], lo: [0.32, 0.24, 0.20] },
    ],
    world: [[0, 0.25], [0.6, 1], [3.6, 1], [4.2, 0]], sky: [[0.1, 0], [0.6, 1], [3.7, 1], [4.2, 0]], page: [[0.3, 1], [0.9, 0], [3.6, 0], [4.1, 1]],
    dim: [[1.05, 0], [1.3, 1], [2.85, 1], [3.15, 0]], ink: hex('#0c1326'),
    rise: [[0, 0.32], [0.8, 0.95], [3.6, 0.95], [4.2, 0]], snow: [[0, 0.4], [1.2, 1], [3.6, 1], [4.1, 0]],
    wet: { col: hex('#0a1526'), on: [[0, 0.5], [0.7, 1], [3.6, 1], [4.1, 0]] },
    shine: { col: [1.5, 1.42, 1.2], on: [[1.2, 0], [2.0, 1], [2.8, 1], [3.1, 0]] },
    trees: [[0, 0.0], [0.8, 1], [3.5, 1], [4.0, 0]],
    pops: [{ angle: 1.32, lift: 0.54, up: [[1.2, 0], [2.2, 1], [2.75, 1], [3.25, 0]] }],
    halos: [{ at: [0.11, 1.42, 0], pop: 0, size: 0.95, col: [0.30, 0.36, 0.50], on: [[1.6, 0], [2.2, 1], [2.75, 1], [3.1, 0]] }],
    air: [{ kind: 'snow', n: 90, big: 0.006, wind: [0.05, -0.03, -0.10], box: [2.4, 2.8, 1.8], tint: hex('#eef3ff'), on: [[1.2, 0], [1.8, 0.75], [2.9, 0.75], [3.4, 0]] }],
    birds: { at: [0.1, 1.9, 1.05], r: 0.5, big: 0.030, on: [[3.0, 0], [3.4, 1], [3.8, 1], [4.0, 0]] },
  },

  // The ship leaves its place on the map and sails for the lighthouse, and each port stands up as she comes past.
  'historia-bookmark': {
    match: [0.61, 0.78, 0.90],
    first: { tilt: -0.46, turn: 0.06, near: 1.15 },
    shots: [
      { place: 0.7, eye: [0.05, -1.75, 0.95], to: [0.05, -0.15, 0.10] },
      { place: 1.4, eye: [0.10, -1.35, 0.62], to: [0.08, 0.15, 0.16] },
      { place: 2.3, eye: [-0.17, -2.05, 0.60], to: [-0.15, -0.6, 0.18] },
      { place: 3.0, eye: [0.02, -2.95, 0.66], to: [0.06, -1.0, 0.24] },
      { place: 3.5, eye: [0.05, -3.10, 0.66], to: [0.08, -1.0, 0.26], rest: true },
    ],
    end: 4.5,
    look: { low: hex('#ffd9a0'), mid: hex('#e2a06a'), high: hex('#5a6a96'), sun: hex('#ffc777'), sunAt: [-0.30, 0.93, 0.20], band: [0.24, 0.8, 50], cloud: 1, floor: 1, key: [2.0, 1.55, 1.05], from: [-0.62, 0.62, 0.40], hi: [0.42, 0.44, 0.52], lo: [0.36, 0.28, 0.20], fog: [0.45, 0.08] },
    then: [
      { place: 1.4 },
      { place: 3.1, low: hex('#ff9a55'), mid: hex('#a4527a'), high: hex('#1c2350'), sun: hex('#ff9a4a'), sunAt: [-0.12, 0.98, 0.035], stars: 0.6, cloud: 1, key: [0.95, 0.60, 0.48], hi: [0.22, 0.22, 0.38], lo: [0.17, 0.12, 0.14], fog: [0.6, 0.10] },
    ],
    world: [[0, 0.35], [0.6, 1], [3.6, 1], [4.3, 0]], sky: [[0.1, 0], [0.6, 1], [3.7, 1], [4.3, 0]], page: [[0.2, 1], [0.8, 0], [3.7, 0], [4.2, 1]],
    dim: [[2.2, 0], [2.7, 1], [3.6, 1], [3.9, 0]], ink: hex('#141632'), ground: 'sea',
    rise: [[0, 0.5], [0.7, 1], [3.6, 1], [4.2, 0]],
    wet: { col: hex('#0d2a3a'), on: [[0, 0.75], [0.7, 1], [3.6, 1], [4.2, 0]] },
    route: { pop: 0, by: [[0.06, -0.324, 0.5], [0.02, -0.16, 0.9], [0.12, -0.02, 1.25], [0.02, -0.30, 1.75], [-0.17, -0.58, 2.2], [-0.16, -0.82, 2.55], [-0.10, -1.08, 3.0], [-0.13, -1.14, 3.3]], dots: [[0.4, 0], [0.6, 1], [3.6, 1], [4.0, 0]] },
    shine: { col: [3.0, 1.9, 0.80], on: [[2.4, 0], [2.9, 1], [3.7, 1], [4.1, 0]] },
    lamp: { at: [0.215, -0.83, 0.03], pop: 2, col: [2.6, 1.5, 0.6], reach: 0.7, on: [[2.4, 0], [2.9, 1], [3.7, 1], [4.1, 0]], flicker: 0.05 },
    pops: [
      { up: [[0, 0.88], [0.6, 1], [3.7, 1], [4.3, 0]] },
      { up: [[0, 0.88], [0.6, 1], [3.7, 1], [4.3, 0]], x: [[0.6, 0], [2.4, -0.12], [3.4, -0.10], [4.0, 0]], y: [[0.6, 0], [2.4, 0.55], [3.4, 0.62], [4.0, 0]] },
      { up: [[1.7, 0], [2.4, 1], [3.7, 1], [4.3, 0]] },
      { up: [[0.7, 0], [1.15, 1], [3.6, 1], [4.1, 0]] }, { up: [[0.6, 0], [1.05, 1], [3.6, 1], [4.1, 0]] }, { up: [[0.8, 0], [1.2, 1], [3.6, 1], [4.1, 0]] }, { up: [[1.4, 0], [2.0, 1], [3.6, 1], [4.1, 0]] },
    ],
    halos: [{ at: [0.215, -0.83, 0.02], pop: 2, size: 0.42, col: [1.0, 0.60, 0.22], rays: 0.6, on: [[2.4, 0], [2.9, 1], [3.7, 1], [4.1, 0]] }],
    birds: { at: [0.0, -0.1, 0.62], r: 0.42, big: 0.026, on: [[0.5, 0], [0.9, 1], [2.4, 1], [2.8, 0]] },
  },

  // The lamp shines on the page; then it is a far light at the end of a dark wood, and at last it is seen what it stands on.
  'lamp-post-bookmark': {
    match: [0.50, 0.57, 0.16],
    first: { tilt: -0.20, turn: 0.16, near: 1.22 },
    shots: [
      { place: 0.75, eye: [0.35, -13.5, 0.55], to: [0.0, -2.0, 1.55] },
      { place: 1.6, eye: [0.15, -9.6, 0.50], to: [0, -1.8, 1.45] },
      { place: 2.4, eye: [-0.25, -6.6, 0.75], to: [0, -1.72, 1.60] },
      { place: 3.3, eye: [0.6, -7.4, 5.4], to: [0, -0.6, 0.75], wide: { eye: [0.6, -6.4, 4.6] } },
    ],
    end: 4.4,
    look: { low: hex('#46597a'), mid: hex('#16213b'), high: hex('#060b18'), sun: hex('#9db4d8'), sunAt: [-0.5, 0.75, 0.45], band: [0.3, 0.85, 8], stars: 0.8, hills: 0.4, floor: 1, key: [0.26, 0.34, 0.54], from: [-0.35, 0.60, 0.72], hi: [0.13, 0.18, 0.30], lo: [0.07, 0.09, 0.15], fog: [0.92, 0.010] },
    world: [[0, 0.88], [0.5, 1], [3.5, 1], [4.3, 0]], sky: [[0.15, 0], [0.5, 1], [3.0, 1], [3.5, 0]], page: [[0.1, 1], [0.45, 0], [2.9, 0], [3.4, 1]],
    dim: [[0.02, 0], [0.16, 1], [3.6, 1], [3.85, 0]], ink: hex('#0a1120'), ground: 'snow', black: [[0.12, 0], [0.34, 1], [0.52, 1], [0.85, 0]],
    rise: [[0, 0], [0.7, 1], [2.8, 1], [3.4, 0]], cold: [[0.2, 0], [0.7, 1], [2.7, 1], [3.4, 0]],
    shine: { col: [2.2, 1.45, 0.62], on: [[0, 1], [0.22, 0], [0.45, 0], [0.75, 1], [3.5, 1], [4.2, 0]] },
    lamp: { at: [0, 1.10, 0.10], pop: 0, col: [5.4, 3.1, 1.25], reach: 2.8, on: [[0, 0.62], [0.22, 0], [0.45, 0], [0.75, 0.9], [2.4, 1], [3.5, 0.8], [4.2, 0]], flicker: 0.04 },
    trees: [[0.3, 0], [0.7, 1], [2.8, 1], [3.3, 0]], woods: { n: 210, wide: 7, from: -13, to: 9, clear: 0.95, big: 1.05 },
    pops: [{ up: [[0.25, 0], [0.7, 1], [3.6, 1], [4.3, 0]] }, { up: [[0.25, 0], [0.7, 1], [3.6, 1], [4.3, 0]] }, { up: [[0.25, 0], [0.7, 1], [3.6, 1], [4.3, 0]] }],
    halos: [{ at: [0, 1.10, 0.04], pop: 0, size: 2.0, col: [0.62, 0.35, 0.13], on: [[0, 0.75], [0.22, 0], [0.45, 0], [0.75, 1], [3.5, 0.8], [4.2, 0]] }, { at: [0, 1.10, 0.04], pop: 0, size: 0.55, col: [0.55, 0.38, 0.18], on: [[0, 0.8], [0.22, 0], [0.45, 0], [0.75, 1], [3.5, 0.8], [4.2, 0]] }],
    air: [{ kind: 'snow', n: 260, big: 0.018, wind: [0.10, -0.05, -0.42], box: [6, 6, 5], tint: hex('#f4f7ff'), on: [[0, 0.75], [0.6, 0.9], [3.4, 0.8], [4.1, 0]] }],
  },

  // Out of the book into the hand, and there it stays, held up to the light, while a year goes by behind it.
  'leaf-bookmark': {
    match: [0.47, 0.50, 0.34], open: true, upright: true, ground: 'wood',
    first: 'hand',
    shots: [{ place: 0.7, hand: 0 }, { place: 1.25, hand: 0, fill: 0.9 }, { place: 1.75, hand: 6.283, fill: 1.5 }, { place: 2.15, hand: 6.283, fill: 1.62 }, { place: 2.65, hand: 12.566, fill: 0.9 }, { place: 3.5, hand: 12.566 }],
    end: 4.5,
    look: { low: hex('#f7aebf'), mid: hex('#c9cf9a'), high: hex('#7d9a5c'), sun: [1.0, 0.90, 0.80], sunAt: [0.10, 0.985, 0.14], band: [0.3, 0.8, 14], key: [1.25, 1.10, 0.75], from: [0.14, 0.42, -1], hi: [0.42, 0.44, 0.32], lo: [0.24, 0.24, 0.15] },
    then: [
      { place: 1.25 },
      { place: 1.6, low: hex('#d8d25e'), mid: hex('#6f9a35'), high: hex('#23451a'), sun: [1.0, 0.80, 0.40], key: [1.30, 1.05, 0.60], hi: [0.40, 0.42, 0.26], lo: [0.18, 0.18, 0.08] },
      { place: 2.05 },
      { place: 2.4, low: hex('#e8963a'), mid: hex('#b5642a'), high: hex('#4a2413'), sun: [1.0, 0.62, 0.26], key: [1.30, 0.86, 0.45], hi: [0.40, 0.32, 0.22], lo: [0.19, 0.12, 0.06] },
      { place: 2.8 },
      { place: 3.2, low: hex('#e9f0fb'), mid: hex('#a9bfd8'), high: hex('#5d7696'), sun: [0.92, 0.95, 1.0], key: [1.0, 1.05, 1.15], hi: [0.46, 0.50, 0.58], lo: [0.28, 0.30, 0.36] },
    ],
    world: [[0.2, 0], [0.7, 1], [3.6, 1], [4.2, 0]], page: [[0.1, 1], [0.6, 0], [3.7, 0], [4.3, 1]], dim: [[0, 0]],
    beams: { col: [0.024, 0.018, 0.008], far: 1.5, lean: [-0.20, -0.62], on: [[0.3, 0], [0.8, 1], [3.5, 1], [4.0, 0]] },
    air: [
      { kind: 'leaf', n: 60, big: 0.055, wind: [0.12, -0.30, 0.05], box: [4, 4.4, 4], tint: hex('#ffd3dc'), tint2: hex('#fff1f3'), on: [[0.3, 0], [0.7, 1], [1.3, 1], [1.7, 0]] },
      { kind: 'spark', n: 70, big: 0.020, wind: [0.03, 0.03, 0.05], box: [2.6, 3, 2.6], tint: hex('#ffe9a8'), tint2: hex('#fff6d0'), on: [[1.3, 0], [1.7, 1], [2.1, 1], [2.5, 0]] },
      { kind: 'leaf', n: 42, big: 0.095, wind: [0.14, -0.40, 0.06], box: [4, 4.4, 4], tint: hex('#d9782a'), tint2: hex('#e8b23a'), on: [[2.1, 0], [2.5, 1], [2.8, 1], [3.2, 0]] },
      { kind: 'snow', n: 150, big: 0.022, wind: [0.06, -0.36, 0.05], box: [4, 4.4, 4], tint: hex('#ffffff'), on: [[2.9, 0], [3.3, 1], [3.7, 1], [4.1, 0]] },
    ],
  },

  // Dark, and the runes catch one after the other; along them, and then away, until the whole name can be read.
  'rune-name-bookmark': {
    match: [0.52, 0.61, 0.19],
    first: { tilt: -0.22, turn: 0.26, near: 1.25 },
    shots: [
      { place: 0.8, eye: [1.45, -1.75, 0.95], to: [-0.15, -1.15, 0], up: [-0.3, 0.1, 1] },
      { place: 1.5, eye: [1.02, -0.85, 0.50], to: [-0.22, -0.55, 0], up: [-0.1, 0, 1] },
      { place: 2.3, eye: [0.98, 0.62, 0.50], to: [-0.22, 0.45, 0], up: [-0.1, 0, 1] },
      { place: 3.2, eye: [1.9, -1.3, 5.7], to: [-0.02, -0.05, 0], up: [-0.80, 0.62, 0.1], rest: true, wide: { eye: [3.1, -0.3, 4.0], up: [-1, 0.12, 0.3] } },
    ],
    end: 4.4,
    look: { low: hex('#1b2333'), mid: hex('#101624'), high: hex('#06090f'), sun: hex('#8fa6c8'), sunAt: [-0.8, 0.5, 0.35], band: [0.25, 0.8, 10], stars: 0.9, hills: 1, cloud: 0, floor: 0.95, key: [0.30, 0.36, 0.52], from: [-0.7, 0.3, 0.4], hi: [0.08, 0.10, 0.16], lo: [0.04, 0.04, 0.06], fog: [0.6, 0.10] },
    world: [[0, 0.82], [0.6, 1], [3.5, 1], [4.2, 0]], sky: [[0.2, 0], [0.7, 1], [3.6, 1], [4.2, 0]], page: [[0.2, 1], [0.7, 0], [3.5, 0], [4.1, 1]],
    dim: [[0.02, 0], [0.2, 1], [3.6, 1], [3.9, 0]], ink: hex('#0a0c12'),
    raise: { high: -0.055, on: [[0, 0.8], [0.4, 1], [3.6, 1], [4.2, 0]] },
    shine: { col: [2.6, 1.0, 0.24], on: [[0, 1], [3.5, 1], [4.1, 0]], embers: true },
    wave: { at: [[0, 3], [0.08, 3], [0.5, -2.6], [0.72, -1.95], [1.0, -1.05], [2.3, 1.2], [2.9, 3]], soft: 0.30 },
    beams: { col: [0.075, 0.030, 0.007], far: 0.34, lean: [0, 0], on: [[0, 0.5], [0.6, 1], [2.4, 1], [3.1, 0.5], [3.8, 0]] },
    air: [
      { kind: 'mist', n: 9, big: 0.42, wind: [0.05, 0.06, 0], box: [2.2, 3.0, 0.5], tint: hex('#8a9cb8'), on: [[0.5, 0], [0.9, 0.10], [2.4, 0.10], [2.9, 0]] },
      { kind: 'spark', n: 70, big: 0.010, wind: [0.02, 0.03, 0.16], box: [1.6, 2.4, 1.3], tint: hex('#ff9a3c'), tint2: hex('#ffd28a'), on: [[0.8, 0], [1.1, 1], [2.4, 1], [2.9, 0]] },
      { kind: 'spark', n: 70, big: 0.030, wind: [0.04, 0.05, 0.34], box: [6, 7, 4], tint: hex('#ff8a2c'), tint2: hex('#ffd28a'), on: [[2.5, 0], [3.0, 1], [3.5, 1], [4.0, 0]] },
    ],
  },

  // Late, one lamp on the page: the letters rise out of the wood like type, in the order they are read.
  'ex-libris-bookmark': {
    match: [0.52, 0.61, 0.19],
    first: { tilt: -0.24, turn: 0.30, near: 1.22 },
    shots: [
      { place: 0.8, eye: [1.75, -2.05, 0.72], to: [-0.25, -1.05, 0.10], up: [0, 0, 1] },
      { place: 1.5, eye: [1.10, -1.15, 0.62], to: [-0.05, -0.75, 0.03], up: [-0.1, 0, 1] },
      { place: 2.3, eye: [1.12, 0.32, 0.62], to: [-0.05, 0.12, 0.03], up: [-0.1, 0, 1] },
      { place: 3.2, eye: [0.30, -0.75, 4.3], to: [0.0, 0.35, 0], up: [0, 1, 0.6], wide: { eye: [0.4, -0.7, 3.4], to: [0, 0.7, 0] } },
    ],
    end: 4.3,
    look: { ...ROOM, key: [0.40, 0.28, 0.17], from: [-0.75, 0.2, 0.36], hi: [0.10, 0.075, 0.055], lo: [0.06, 0.04, 0.028], fog: [0.30, 0.05] },
    world: [[0, 0.55], [0.6, 1], [3.4, 1], [4.1, 0]], sky: [[0, 0], [0.5, 1], [3.5, 1], [4.1, 0]], page: [[0, 1]], dim: [[0.02, 0], [0.2, 1], [3.5, 1], [3.8, 0]], ink: hex('#0f0906'), ground: 'library',
    lamp: { at: [-0.95, 0.55, 0.85], col: [3.4, 2.05, 0.95], reach: 1.7, on: [[0, 0.8], [0.08, 0.8], [0.28, 0], [0.52, 0], [0.62, 1], [3.4, 1], [4.1, 0]], flicker: 0.03 },
    raise: { high: 0.048, on: [[0, 0.45], [0.10, 0.45], [0.5, 1], [3.5, 1], [4.1, 0]] },
    wave: { at: [[0, 3], [0.10, 3], [0.5, -2.8], [0.7, -2.4], [2.1, 0.9], [2.7, 1.2], [3.1, 2.6]], soft: 0.22 },
    air: [{ kind: 'spark', n: 46, big: 0.009, wind: [0.02, 0.01, 0.03], box: [2, 2.6, 1.6], tint: hex('#ffdca0'), on: [[0.4, 0], [0.9, 0.5], [3.3, 0.5], [3.8, 0]] }],
  },

  // It stands in the snow in a glass bell jar, and whoever turns it with a finger sets the snow going.
  'christmas-carol-bookmark': {
    match: [0.52, 0.61, 0.19],
    first: { tilt: -0.18, turn: 0.18, near: 1.2 },
    shots: [
      { place: 0.9, eye: [0.5, 1.5, 10.2], to: [0, 0.2, 0], up: [0, 1, 0], wide: { eye: [0.5, 1.2, 8.1] } },
      { place: 1.9, eye: [-1.6, 0.9, 9.4], to: [0, 0.25, 0], up: [0, 1, 0], wide: { eye: [-1.4, 0.8, 7.9] } },
      { place: 2.9, eye: [1.1, 0.6, 6.2], to: [0.05, 0.7, 0], up: [0, 1, 0], wide: { eye: [0.9, 0.6, 5.0] } },
      { place: 3.4, eye: [0.3, 0.9, 10.0], to: [0, 0.2, 0], up: [0, 1, 0], wide: { eye: [0.3, 0.9, 8.1] } },
    ],
    end: 4.5,
    look: { low: hex('#1c2436'), mid: hex('#101626'), high: hex('#070a12'), sun: hex('#ffdf9c'), sunAt: [-0.32, 0.94, 0.10], key: [1.05, 0.98, 0.95], from: [-0.7, 0.55, 0.75], hi: [0.22, 0.25, 0.34], lo: [0.11, 0.12, 0.17] },
    world: [[0, 0.55], [0.6, 1], [3.6, 1], [4.3, 0]], sky: [[0, 0]], page: [[0.15, 1], [0.6, 0], [3.7, 0], [4.2, 1]], dim: [[0.02, 0], [0.2, 1], [3.7, 1], [4.0, 0]], ink: hex('#0d1220'),
    jar: { r: 1.24, floor: -2.42, dome: 1.86, on: [[0.45, 0], [0.8, 1], [3.6, 1], [3.95, 0]], shake: 1.15 },
    shine: { col: [3.0, 2.3, 1.2], on: [[0, 1], [3.7, 1], [4.3, 0]] },
    lamp: { at: [0, 0.87, 0.30], col: [2.6, 1.7, 0.75], reach: 1.1, on: [[0, 0.7], [3.7, 0.8], [4.3, 0]], flicker: 0.05 },
    halos: [{ at: [0, 0.872, 0.03], size: 0.50, col: [0.62, 0.46, 0.24], rays: 0.9, on: [[0, 0.75], [3.7, 0.8], [4.3, 0]] }],
    air: [{ kind: 'snow', n: 150, big: 0.016, wind: [0.10, -0.42, -0.10], box: [6, 6, 5], tint: hex('#f4f7ff'), on: [[0, 0.6], [0.2, 0.6], [0.6, 0]] }],
  },

  // It never leaves the page it lies on. Her book opens, evening falls, the candle is lit, and then it is morning.
  'jane-austen-bookmark': {
    tone: true, match: [0.33, 0.31, 0.14],
    first: { tilt: -0.40, turn: 0.12, near: 1.42 },
    shots: [
      { place: 0.8, eye: [0.45, -1.35, 2.1], to: [0.02, 0.45, 0.05], up: [0, 0.4, 1] },
      { place: 1.7, eye: [0.55, -0.35, 1.05], to: [0.0, 1.05, 0.22], up: [0, 0.2, 1] },
      { place: 2.6, eye: [-0.40, -0.25, 0.98], to: [0.02, 1.08, 0.26], up: [0, 0.2, 1] },
      { place: 3.4, eye: [-0.25, -1.9, 2.4], to: [0.0, 0.2, 0.05], up: [0, 0.5, 1] },
    ],
    end: 4.4,
    look: { ...ROOM, low: hex('#caa27a'), mid: hex('#8a6a52'), high: hex('#4a3a34'), key: [1.05, 0.90, 0.66], from: [-0.55, 0.35, 0.70], hi: [0.36, 0.34, 0.32], lo: [0.24, 0.20, 0.17], fog: [0.2, 0.04] },
    then: [
      { place: 0.3 },
      { place: 0.95, low: hex('#c0683a'), mid: hex('#5e3a3a'), high: hex('#241a26'), key: [0.95, 0.48, 0.22], from: [-0.92, 0.10, 0.24], hi: [0.17, 0.14, 0.17], lo: [0.11, 0.08, 0.08] },
      { place: 1.5, ...ROOM, key: [0.10, 0.13, 0.22], from: [0.3, 0.75, 0.55], hi: [0.055, 0.055, 0.075], lo: [0.035, 0.028, 0.028] },
      { place: 2.6 },
      { place: 3.3, low: hex('#ffe0b4'), mid: hex('#c9a184'), high: hex('#6a6478'), key: [1.55, 1.15, 0.78], from: [0.90, 0.18, 0.34], hi: [0.32, 0.33, 0.40], lo: [0.22, 0.18, 0.17] },
    ],
    world: [[0, 0.5], [0.6, 1], [3.5, 1], [4.2, 0]], sky: [[0, 0], [0.5, 1], [3.6, 1], [4.2, 0]], page: [[0, 1]],
    dim: [[1.05, 0], [1.35, 1], [2.75, 1], [3.05, 0]], ink: hex('#120b08'), ground: 'library',
    lamp: { at: [0.252, 1.50, 0.05], pop: 0, col: [1.75, 1.15, 0.60], reach: 1.6, on: [[1.0, 0], [1.35, 1], [2.8, 1], [3.1, 0]], flicker: 0.10 },
    shine: { col: [2.6, 1.75, 0.80], on: [[1.0, 0], [1.35, 1], [2.8, 1], [3.1, 0]] },
    pops: [{ angle: 1.36, up: [[0, 0.72], [0.8, 1], [3.6, 1], [4.3, 0]] }, { angle: 0, lift: 0.004, up: [[0, 1]] }, { angle: 0, lift: 0.004, up: [[0, 1]] }],
    halos: [{ at: [0.252, 1.50, 0.02], pop: 0, size: 0.62, col: [0.42, 0.25, 0.10], on: [[1.0, 0], [1.35, 1], [2.8, 1], [3.1, 0]] }, { at: [0.252, 1.50, 0.02], pop: 0, size: 0.10, col: [1.0, 0.80, 0.48], on: [[1.0, 0], [1.35, 1], [2.8, 1], [3.1, 0]] }],
    air: [{ kind: 'spark', n: 54, big: 0.009, wind: [0.02, 0.01, 0.03], box: [2, 2.6, 1.6], tint: hex('#ffdca0'), on: [[0.4, 0], [0.9, 0.6], [3.2, 0.6], [3.8, 0]] }],
  },

  // The quill comes out of its ink pot, writes the words, and goes back; and by then the moon is up.
  'tolkien-bookmark': {
    tone: true, match: [0.51, 0.61, 0.36],
    first: { tilt: -0.40, turn: 0.10, near: 1.22 },
    shots: [
      { place: 0.8, eye: [0.95, -3.35, 2.05], to: [0.08, -0.45, 0.42], up: [0, 0.4, 1] },
      { place: 1.4, eye: [0.60, -3.75, 1.95], to: [0.10, -0.75, 0.42], up: [0, 0.4, 1] },
      { place: 2.4, eye: [-0.10, -4.35, 1.85], to: [0.05, -1.20, 0.36], up: [0, 0.4, 1] },
      { place: 3.4, eye: [-0.35, -3.35, 0.95], to: [0.02, 0.4, 0.95], rest: true },
    ],
    end: 4.5,
    look: { low: hex('#d9a878'), mid: hex('#7a5a5e'), high: hex('#2c2a44'), sun: hex('#ffc890'), sunAt: [-0.4, 0.9, 0.12], band: [0.2, 0.66, 40], cloud: 0.4, hills: 0.8, floor: 0.9, key: [1.15, 0.82, 0.58], from: [-0.55, 0.45, 0.60], hi: [0.28, 0.26, 0.30], lo: [0.17, 0.14, 0.13], fog: [0.5, 0.05] },
    then: [
      { place: 1.4 },
      { place: 3.0, ...NIGHT, sun: hex('#dfe8ff'), sunAt: [0.13, 0.97, 0.17], band: [0.2, 0.66, 90], stars: 1, cloud: 0.2, key: [0.62, 0.78, 1.10], from: [-0.12, 0.84, 0.52], hi: [0.15, 0.20, 0.33], lo: [0.07, 0.08, 0.13], fog: [0.6, 0.06] },
    ],
    world: [[0, 0.45], [0.6, 1], [3.7, 1], [4.3, 0]], sky: [[0, 0], [0.5, 1], [3.8, 1], [4.3, 0]], page: [[0, 1]],
    dim: [[2.25, 0], [2.65, 1], [3.7, 1], [3.95, 0]], ink: hex('#0c1222'),
    blank: [[0.05, 0], [0.45, 1], [3.6, 1], [3.8, 0]], written: [[0.95, 0], [1.4, 0.24], [2.0, 0.70], [2.5, 1]],
    pen: { pop: 1, on: [[0.55, 0], [0.92, 1], [2.52, 1], [2.95, 0]] },
    shine: { col: [1.35, 1.3, 1.1], on: [[2.4, 0], [3.0, 1], [3.7, 1], [4.2, 0]] },
    pops: [
      { angle: 1.45, up: [[0, 0.92], [0.6, 1], [3.8, 1], [4.4, 0]] },
      { angle: 1.30, lift: [[0, 0.30], [0.55, 0.33], [0.92, 0], [2.52, 0], [2.95, 0.33], [3.8, 0.33], [4.4, 0]], y: [[0, -0.26], [0.55, -0.297], [0.92, 0], [2.52, 0], [2.95, -0.297], [3.8, -0.297], [4.4, 0]], up: [[0, 0.92], [0.6, 1], [3.8, 1], [4.4, 0]] },
      { angle: 1.4, lift: 1.50, up: [[2.4, 0], [3.3, 1], [3.7, 1], [4.3, 0]] },
    ],
    halos: [{ at: [-0.06, 1.69, 0], pop: 2, size: 1.1, col: [0.30, 0.35, 0.48], on: [[2.7, 0], [3.3, 1], [3.7, 1], [4.2, 0]] }],
    air: [{ kind: 'spark', n: 44, big: 0.010, wind: [0.02, 0.02, 0.05], box: [2.4, 3, 2.2], tint: hex('#cfe0ff'), on: [[2.4, 0], [3.0, 0.7], [3.6, 0.7], [4.0, 0]] }],
  },
};
