// The homepage's story: where each part of it sits, what is said, and which pieces are in it.
// On its own, so the page can read it without fetching the 3D.

import type { Story } from './stage-engine';

/** From where in the story each part of it begins. */
export const PLACES = { open: 0.72, go: 1.08, sail: 1.62, light: 2.92, ring: 3.24, end: 4.1 } as const;

/** The story with so many pieces standing in the ring. */
export const story = (pieces: number): Story => ({
  lines: [
    { from: 0.42, to: 1.1, hold: 1.5, on: 'paper', words: ['One board of', ['acacia.']], high: true },
    { from: 1.62, to: 2.2, hold: 1.6, on: 'paper', words: ['Engraved line by', ['line.']], high: true },
    { from: 2.32, to: 2.9, hold: 1.6, on: 'paper', words: ['Sanded and sealed', ['by hand.']], high: true },
    { from: 3.6, to: 99, hold: 0, on: 'paper', words: ['Made to be', ['kept.']], high: true },
  ],
  scroll: [[0, 0], [0.5, 0.42], [1.35, 1.1], [1.95, 1.62], [2.85, 2.2], [3.0, 2.32], [3.85, 2.9], [4.4, 3.6], [5.0, PLACES.end]],
  pictures: [0.3, 0.98, 1.6, 2.26, 3.3],
  heavy: 1.7,
  dial: { from: 3.7, until: 0.05, step: (Math.PI * 2) / pieces },
});

/** Round the ring from the front. Sizes in inches; the show scale makes a coin and a plaque sit well side by side. `set`: what is sold together, from left to right, and how
 * far apart they stand, in widths. Each lies over the one before it, as in the shop's photo of the parks: what that one covers was never seen, so .5 is the most there. No `thick`: a cutting board, whose side is in board-side.ts. */
export type Piece = { slug: string; w: number; h: number; thick?: number; corner: number; show: number; char: number; set?: { faces: string[]; by: number } };
export const RING: Piece[] = [
  { slug: 'ship', w: 9, h: 12, corner: 0.36, show: 1, char: 0 },
  { slug: 'moon', w: 8, h: 10, thick: 0.5, corner: 0.03, show: 1, char: 0 },
  { slug: 'wanderer-bookmark', w: 1.25, h: 4.75, thick: 0.07, corner: 0.17, show: 2.1, char: 0.8 },
  { slug: 'np-coasters', w: 3.5, h: 3.5, thick: 0.25, corner: 1.75, show: 1.2, char: 0.7, set: { faces: ['yosemite', 'yellowstone', 'canyon', 'zion'], by: 0.5 } },
  { slug: 'big-ben-plaque', w: 8, h: 10, thick: 0.5, corner: 0.05, show: 1, char: 0 },
  { slug: 'celtic-cross', w: 8, h: 10, corner: 0.05, show: 1, char: 0 },
  { slug: 'train', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
  { slug: 'dragon-coin', w: 2, h: 2, thick: 0.14, corner: 1, show: 3.4, char: 0.8 },
  { slug: 'landmarks-of-aviation', w: 4, h: 4, thick: 0.25, corner: 2, show: 1.08, char: 0.7, set: { faces: ['flyer', 'concorde', 'jumbo'], by: 0.7 } },
  { slug: 'golden-gate-bridge', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
];
