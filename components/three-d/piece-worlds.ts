// The world each piece opens into once the laser has drawn it: where the camera flies, the sky and the
// light there, and what the drawing does. Places are on the piece itself, in its own units: x across it,
// y up its length, z off its face. A new piece starts here, with its lines in piece-stories.

import { hex } from './hex';
import type { V3 } from './math';

/** From when to when in the flight, nought to one, something comes in. */
type Span = [number, number];
export type Air = {
  /** Snowflakes, leaves, sparks or mist. */
  kind: 'snow' | 'leaf' | 'spark' | 'mist';
  n: number; big: number; much: number;
  /** How it drifts, in units a second, and the box of air round the camera that is filled with it. */
  wind: V3; box: V3; tint: V3; tint2?: V3; on?: Span;
};
export type World = {
  eyes: V3[];
  to: V3[];
  /** While the camera comes down from over the piece, its up turns from the piece's top to its face. */
  tip?: Span;
  /** Or which way is up all along the flight, for one that goes round to the side. */
  ups?: V3[];
  /** The piece is held upright, so the sky is over its top edge and not over its face. */
  upright?: boolean;
  sky: {
    low: V3; mid: V3; high: V3;
    /** The sun or moon: its colour, and where it is. */
    sun: V3; at: V3;
    /** Where the colours meet, and how tight the light round the sun is. */
    band?: V3;
    stars?: number; cloud?: number; hills?: number; dawn?: V3;
    ground: 'cloud' | 'sea' | 'snow' | 'library' | 'wood' | 'none'; floor?: number;
  };
  /** The main light, what comes from above and from below, all as they are in the flight. */
  key: V3; hi: V3; lo: V3;
  /** Where the main light is seen from, if not where the shadows were worked out for. */
  from?: V3;
  lamp?: { at: V3; col: V3; reach: number; on: Span; flicker?: number };
  /** How much the far end is lost in the air, and how soon. */
  fog?: [number, number];
  /** How much of the piece's own hills there is. */
  rise?: number;
  /** Snow on the heights, or `cold`: lying everywhere, on what stands up too. */
  snow?: number; cold?: number; wet?: V3;
  /** What shines, where the piece's map of it says, or what lies in a deep cut. */
  shine?: V3; shineOn?: Span;
  /** The drawing itself stands up so high, or is cut so deep where it is less than nought. */
  raise?: number; top?: V3;
  /** Light through the openings, or up out of a deep cut: how far it reaches, and which way it leans. */
  beams?: { col: V3; far: number; lean: [number, number]; on?: Span };
  /** For each part that stands up, where it differs: how far it leans up (radians), how high it floats, when. */
  pops?: { angle?: number; lift?: number; on?: Span }[];
  halos?: { at: V3; size: number; col: V3; rays?: number; on: Span }[];
  air?: Air[];
  birds?: { at: V3; r: number; big: number };
  /** Soft shades burnt into the wood, not clean lines. */
  tone?: boolean;
  /** A thick board, sawn and not burnt through: its edge is bare wood. */
  sawn?: boolean;
  trees?: Span;
  /** More firs, off the board: how many, how far to each side and up its length, the clearing round the middle, how big. */
  woods?: { n: number; wide: number; from: number; to: number; clear: number; big: number };
};

const NIGHT = { low: hex('#3d5578'), mid: hex('#1b2a49'), high: hex('#070d1f') };

export const WORLDS: Record<string, World> = {
  // Night over the mountains: the moon comes up behind them, and its light lies on the lake.
  'wanderer-bookmark': {
    eyes: [[0, -0.7, 5.2], [0, -2.9, 2.9], [0.05, -2.55, 0.85], [-0.08, -1.70, 0.34], [-0.10, -1.35, 0.34], [-0.06, -1.30, 0.44]],
    to: [[0, 0, 0], [0, -0.4, 0.1], [0, 0.3, 0.40], [0.03, 0.9, 0.52], [0.05, 1.0, 0.58], [0.06, 1.0, 0.60]],
    sky: { ...NIGHT, sun: hex('#b9c8ee'), at: [0.045, 0.96, 0.17], band: [0.18, 0.62, 130], stars: 1, hills: 0.75, cloud: 0.22, ground: 'cloud', floor: 0.9, dawn: [0.10, 0.10, 0.16] },
    key: [0.78, 0.98, 1.35], from: [0.06, 0.86, 0.5], hi: [0.16, 0.22, 0.36], lo: [0.07, 0.085, 0.13],
    fog: [0.75, 0.16], rise: 0.74, snow: 1, wet: hex('#0a1526'), shine: [1.5, 1.42, 1.2], shineOn: [0.42, 0.62], trees: [0.28, 0.58],
    pops: [{ angle: 1.32, lift: 0.54, on: [0.34, 0.80] }],
    halos: [{ at: [0.11, 1.42, 0.84], size: 0.95, col: [0.30, 0.36, 0.50], on: [0.52, 0.85] }],
    air: [{ kind: 'snow', n: 90, big: 0.006, much: 0.75, wind: [0.05, -0.03, -0.10], box: [2.4, 2.8, 1.8], tint: hex('#eef3ff'), on: [0.25, 0.5] }],
  },
  // The ancient sea at sundown: ships under way, the lighthouse lit.
  'historia-bookmark': {
    eyes: [[0, -0.7, 5.2], [0, -3.1, 2.7], [-0.02, -2.80, 0.75], [0.02, -2.15, 0.32], [0.0, -2.02, 0.34], [0.05, -2.46, 0.62]],
    to: [[0, 0, 0], [0, -0.6, 0.1], [0, -0.6, 0.15], [0.05, -0.6, 0.20], [0.05, 0.0, 0.18], [0.02, 0.2, 0.16]],
    sky: { low: hex('#ffcf8a'), mid: hex('#d9805a'), high: hex('#3a3f6b'), sun: hex('#ffb455'), at: [-0.12, 0.95, 0.10], band: [0.24, 0.8, 60], cloud: 1, hills: 0, ground: 'sea', floor: 1 },
    key: [1.9, 1.32, 0.80], hi: [0.36, 0.38, 0.50], lo: [0.34, 0.24, 0.16],
    fog: [0.55, 0.10], wet: hex('#0d2a3a'), shine: [2.6, 1.7, 0.75], shineOn: [0.45, 0.65],
    pops: [{ on: [0.22, 0.52] }, { on: [0.14, 0.44] }, { on: [0.18, 0.50] }, { on: [0.36, 0.64] }, { on: [0.34, 0.62] }, { on: [0.32, 0.60] }, { on: [0.24, 0.52] }],
    halos: [{ at: [0.215, -1.17, 0.40], size: 0.34, col: [1.0, 0.62, 0.24], rays: 0.5, on: [0.50, 0.70] }],
    birds: { at: [0.0, -0.1, 0.62], r: 0.42, big: 0.026 },
  },
  // Snow at night: the lamp stands up out of the board and lights, with the firs round it.
  'lamp-post-bookmark': {
    eyes: [[0, -0.7, 5.2], [0.3, -4.1, 3.0], [0.75, -4.6, 0.80], [0.55, -5.7, 0.70], [0.05, -6.9, 1.05], [-0.50, -7.4, 1.45]],
    to: [[0, 0, 0], [0, -1.0, 0.3], [0.0, -1.7, 1.0], [0.0, -1.72, 1.55], [0.0, -1.72, 1.62], [0, -1.72, 1.58]],
    sky: { low: hex('#4a6285'), mid: hex('#1c2944'), high: hex('#080e1f'), sun: hex('#9db4d8'), at: [-0.5, 0.75, 0.45], band: [0.3, 0.85, 8], stars: 0.6, hills: 0.55, ground: 'snow', floor: 1, dawn: [0.10, 0.10, 0.16] },
    key: [0.30, 0.39, 0.58], hi: [0.15, 0.20, 0.32], lo: [0.09, 0.11, 0.17],
    lamp: { at: [0, -1.80, 2.86], col: [5.4, 3.1, 1.25], reach: 2.8, on: [0.44, 0.58], flicker: 0.04 },
    fog: [0.8, 0.02], cold: 1, shine: [1.9, 1.25, 0.55], shineOn: [0.44, 0.58], trees: [0.24, 0.52], woods: { n: 130, wide: 6, from: -1.6, to: 9, clear: 0.95, big: 0.95 },
    pops: [{ on: [0.12, 0.46] }, { on: [0.20, 0.50] }, { on: [0.24, 0.54] }],
    halos: [{ at: [0, -1.80, 2.86], size: 2.0, col: [0.62, 0.35, 0.13], on: [0.44, 0.60] }, { at: [0, -1.80, 2.86], size: 0.55, col: [0.55, 0.38, 0.18], on: [0.44, 0.60] }],
    air: [{ kind: 'snow', n: 260, big: 0.018, much: 0.9, wind: [0.10, -0.05, -0.42], box: [6, 6, 5], tint: hex('#f4f7ff'), on: [0.10, 0.35] }],
  },
  // Held up to the sun in a wood: it comes through the openings.
  'leaf-bookmark': {
    eyes: [[0, -0.2, 5.2], [0.5, -0.5, 3.6], [0.62, -0.75, 1.9], [0.34, -0.30, 1.30], [-0.36, 0.05, 1.7], [-0.55, 0.1, 3.4]],
    to: [[0, 0, 0], [0, -0.1, 0], [0.02, -0.15, 0], [0.0, 0.1, 0], [0.0, 0.1, 0], [0.0, 0.0, 0]],
    upright: true,
    sky: { low: hex('#c9b45a'), mid: hex('#7d8a35'), high: hex('#3a4a1c'), sun: [1.0, 0.72, 0.34], at: [0.10, 0.985, 0.14], band: [0.3, 0.8, 14], ground: 'wood' },
    key: [2.2, 1.55, 0.80], from: [0.14, 0.42, -1], hi: [0.30, 0.31, 0.17], lo: [0.17, 0.14, 0.07],
    beams: { col: [0.024, 0.017, 0.007], far: 1.5, lean: [-0.20, -0.62] },
    air: [
      { kind: 'leaf', n: 16, big: 0.085, much: 1, wind: [0.10, -0.34, 0.06], box: [4, 4.4, 4], tint: hex('#c98a2e'), tint2: hex('#7f8c2c'), on: [0.10, 0.35] },
      { kind: 'spark', n: 60, big: 0.016, much: 0.7, wind: [0.03, -0.02, 0.05], box: [2.6, 3, 2.6], tint: hex('#ffe2a0'), on: [0.15, 0.4] },
    ],
  },
  // The name cut deep, with a fire far down in it, and its light standing up into the mist.
  'rune-name-bookmark': {
    eyes: [[0, -0.7, 5.2], [0.9, -2.2, 2.9], [1.12, -1.30, 0.86], [0.98, -0.80, 0.56], [0.98, -0.10, 0.50], [1.02, 0.45, 0.66]],
    to: [[0, 0, 0], [0, -0.6, 0], [-0.12, -0.82, 0], [-0.20, -0.50, 0.02], [-0.20, 0.15, 0.04], [-0.20, 0.50, 0.06]],
    ups: [[0, 1, 0], [-0.35, 0.8, 0.3], [-0.3, 0.1, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
    sky: { low: hex('#3a4a63'), mid: hex('#1a2438'), high: hex('#070b16'), sun: hex('#8fa6c8'), at: [-0.8, 0.5, 0.35], band: [0.25, 0.8, 10], stars: 0.9, hills: 1, ground: 'cloud', floor: 0.95, dawn: [0.10, 0.10, 0.16] },
    key: [0.40, 0.48, 0.68], hi: [0.10, 0.13, 0.20], lo: [0.05, 0.05, 0.07],
    fog: [0.6, 0.10], raise: -0.055, shine: [2.6, 1.0, 0.24], shineOn: [0.10, 0.40],
    beams: { col: [0.075, 0.030, 0.007], far: 0.34, lean: [0, 0], on: [0.25, 0.55] },
    air: [
      { kind: 'mist', n: 9, big: 0.42, much: 0.10, wind: [0.05, 0.06, 0], box: [2.2, 3.0, 0.5], tint: hex('#8a9cb8'), on: [0.2, 0.5] },
      { kind: 'spark', n: 70, big: 0.010, much: 1, wind: [0.02, 0.03, 0.16], box: [1.6, 2.4, 1.3], tint: hex('#ff9a3c'), tint2: hex('#ffd28a'), on: [0.25, 0.5] },
    ],
  },
  // A library at night: the letters stand up off the board like type, in the light of one lamp.
  'ex-libris-bookmark': {
    eyes: [[0, -0.7, 5.2], [0.8, -2.3, 2.8], [1.15, -1.85, 0.78], [1.02, -1.05, 0.44], [1.02, -0.25, 0.42], [1.12, 0.35, 0.60]],
    to: [[0, 0, 0], [0, -0.6, 0], [-0.05, -1.30, 0.02], [-0.10, -0.75, 0.05], [-0.10, 0.05, 0.05], [-0.08, 0.42, 0.05]],
    ups: [[0, 1, 0], [-0.35, 0.8, 0.3], [-0.3, 0.1, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
    sky: { low: hex('#2e1a0e'), mid: hex('#1d120a'), high: hex('#0a0604'), sun: hex('#ffb45a'), at: [-0.9, 0.3, 0.2], ground: 'library', dawn: [0.2, 0.12, 0.07] },
    key: [0.50, 0.35, 0.21], hi: [0.12, 0.09, 0.065], lo: [0.07, 0.045, 0.03],
    lamp: { at: [-0.75, 0.70, 0.62], col: [2.9, 1.75, 0.80], reach: 1.5, on: [0.10, 0.35], flicker: 0.03 },
    fog: [0.35, 0.10], raise: 0.055,
    air: [{ kind: 'spark', n: 46, big: 0.009, much: 0.5, wind: [0.02, 0.01, 0.03], box: [2, 2.6, 1.6], tint: hex('#ffdca0'), on: [0.2, 0.5] }],
  },
  // Christmas Eve: along the line of letters in the snow, and at the end of it the star.
  'christmas-carol-bookmark': {
    eyes: [[0, -0.7, 5.2], [0.7, -2.5, 2.8], [0.95, -2.05, 0.66], [0.86, -1.15, 0.40], [0.80, -0.60, 0.42], [0.62, -0.95, 0.60]],
    to: [[0, 0, 0], [0, -0.6, 0], [0.0, -1.40, 0.02], [0.0, -0.65, 0.05], [0.0, 0.35, 0.28], [0, 0.80, 0.56]],
    ups: [[0, 1, 0], [-0.35, 0.8, 0.3], [-0.3, 0.1, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
    sky: { low: hex('#40597f'), mid: hex('#1d2c4b'), high: hex('#081022'), sun: hex('#ffdf9c'), at: [-0.32, 0.94, 0.10], band: [0.24, 0.7, 60], stars: 1, hills: 0.7, ground: 'snow', floor: 1, dawn: [0.10, 0.10, 0.16] },
    key: [0.55, 0.62, 0.80], from: [0.5, 0.45, 0.6], hi: [0.17, 0.21, 0.32], lo: [0.10, 0.11, 0.16],
    lamp: { at: [0, 0.80, 0.62], col: [2.6, 1.7, 0.75], reach: 1.1, on: [0.50, 0.74] },
    fog: [0.75, 0.08], cold: 0.8, raise: 0.052, shine: [3.0, 2.3, 1.2], shineOn: [0.44, 0.68], trees: [0.25, 0.55], woods: { n: 110, wide: 5, from: -2, to: 7, clear: 1.0, big: 0.42 },
    pops: [{ angle: 1.4, lift: 0.55, on: [0.40, 0.78] }],
    halos: [{ at: [0, 0.86, 0.67], size: 0.62, col: [1.0, 0.78, 0.42], rays: 0.9, on: [0.52, 0.80] }],
    air: [{ kind: 'snow', n: 170, big: 0.008, much: 0.85, wind: [0.05, -0.03, -0.16], box: [2.6, 3, 2], tint: hex('#f4f7ff'), on: [0.12, 0.4] }],
  },
  // Her own book opens over the words like a page in a pop-up book, and its candle is lit.
  'jane-austen-bookmark': {
    tone: true,
    eyes: [[0, -0.7, 5.2], [0.2, -2.9, 2.7], [0.34, -1.9, 0.85], [0.26, -1.15, 0.62], [0.02, -1.15, 0.66], [-0.10, -1.35, 0.80]],
    to: [[0, 0, 0], [0, -0.5, 0], [0.04, -0.1, 0.05], [0.0, 0.8, 0.22], [0.0, 1.05, 0.30], [0.0, 1.05, 0.33]],
    sky: { low: hex('#2e1a0e'), mid: hex('#1d120a'), high: hex('#0a0604'), sun: hex('#ffb45a'), at: [0, 0.9, 0.2], ground: 'library', dawn: [0.2, 0.12, 0.07] },
    key: [0.58, 0.42, 0.27], hi: [0.15, 0.115, 0.085], lo: [0.08, 0.055, 0.04],
    lamp: { at: [0.25, 1.02, 0.50], col: [2.7, 1.62, 0.72], reach: 1.5, on: [0.48, 0.62], flicker: 0.07 },
    fog: [0.35, 0.10], shine: [2.6, 1.75, 0.80], shineOn: [0.48, 0.64],
    pops: [{ angle: 1.36, on: [0.22, 0.56] }, { angle: 1.42, lift: 0.36, on: [0.24, 0.80] }, { angle: 1.42, lift: 0.46, on: [0.26, 0.86] }],
    halos: [{ at: [0.255, 1.00, 0.44], size: 0.46, col: [1.0, 0.62, 0.26], on: [0.48, 0.62] }, { at: [0.255, 1.00, 0.44], size: 0.12, col: [1.0, 0.86, 0.60], on: [0.48, 0.60] }],
    air: [{ kind: 'spark', n: 54, big: 0.009, much: 0.6, wind: [0.02, 0.01, 0.03], box: [2, 2.6, 1.6], tint: hex('#ffdca0'), on: [0.2, 0.5] }],
  },
  // The quill stands up in its ink pot, and the moon over it.
  'tolkien-bookmark': {
    tone: true,
    eyes: [[0, -0.7, 5.2], [0.3, -3.2, 2.9], [0.75, -3.0, 0.85], [0.40, -3.2, 0.62], [-0.30, -3.35, 0.80], [-0.72, -3.40, 1.05]],
    to: [[0, 0, 0], [0, -0.8, 0.1], [0.05, -0.5, 0.55], [0.08, -0.4, 0.82], [0.08, -0.4, 0.98], [0.06, -0.4, 1.02]],
    sky: { ...NIGHT, sun: hex('#dfe8ff'), at: [0.13, 0.97, 0.17], band: [0.2, 0.66, 90], stars: 1, hills: 0.8, cloud: 0.2, ground: 'cloud', floor: 0.9, dawn: [0.10, 0.10, 0.16] },
    key: [0.80, 0.98, 1.32], from: [-0.12, 0.84, 0.52], hi: [0.17, 0.22, 0.35], lo: [0.08, 0.09, 0.14],
    fog: [0.7, 0.10], shine: [1.35, 1.3, 1.1], shineOn: [0.42, 0.62],
    pops: [{ angle: 1.45, on: [0.14, 0.50] }, { angle: 1.4, lift: 1.50, on: [0.34, 0.80] }],
    halos: [{ at: [-0.06, 1.46, 1.78], size: 1.1, col: [0.30, 0.35, 0.48], on: [0.55, 0.85] }],
    air: [{ kind: 'spark', n: 44, big: 0.010, much: 0.7, wind: [0.02, 0.02, 0.05], box: [2.4, 3, 2.2], tint: hex('#cfe0ff'), on: [0.2, 0.5] }],
  },
};
