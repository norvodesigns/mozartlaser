// The homepage's story: where each part of it sits, what is said, and which pieces are in it.
// On its own, so the page can read it without fetching the 3D.

import type { Story } from './stage-engine';

/** From where in the story each part of it begins. */
export const PLACES = { open: 0.72, go: 1.08, sail: 1.62, light: 2.92, ring: 3.24, end: 4.1 } as const;

/** The story with so many pieces standing in the ring. */
export const story = (pieces: number): Story => ({
  lines: [
    { from: 0.42, to: 1.1, hold: 1.5, on: 'paper', words: ['This one has a', ['sea'], 'in it.'], high: true },
    { from: 1.62, to: 2.2, hold: 1.6, on: 'paper', words: ['Every mark is made to', ['last.']], high: true },
    { from: 2.32, to: 2.9, hold: 1.6, on: 'paper', words: ['Each one is finished', ['by hand.']], high: true },
    { from: 3.6, to: 99, hold: 0, on: 'paper', words: ['Which one is', ['yours?']], high: true },
  ],
  scroll: [[0, 0], [0.5, 0.42], [1.35, 1.1], [1.95, 1.62], [2.85, 2.2], [3.0, 2.32], [3.85, 2.9], [4.4, 3.6], [5.0, PLACES.end]],
  pictures: [0.3, 0.98, 1.6, 2.26, 3.3],
  heavy: 1.7,
  dial: { from: 3.7, until: 0.05, step: (Math.PI * 2) / pieces },
});

/** Round the ring from the front. Sizes in inches; the show scale makes a coin and a plaque sit well side by side. `set`: how many are sold together; `side` and `under`: how far a cutting board's edge goes straight down, and then in under it. */
export type Piece = { slug: string; w: number; h: number; thick: number; corner: number; show: number; char: number; set?: number; side?: number; under?: number };
const board = { thick: 0.45, side: 0.2, under: 0.25 };
export const RING: Piece[] = [
  { slug: 'ship', w: 9, h: 12, ...board, corner: 0.36, show: 1, char: 0 },
  { slug: 'moon', w: 8, h: 10, thick: 0.5, corner: 0.03, show: 1, char: 0 },
  { slug: 'wanderer-bookmark', w: 1.25, h: 4.75, thick: 0.07, corner: 0.17, show: 2.1, char: 0.8 },
  { slug: 'np-coasters', w: 3.5, h: 3.5, thick: 0.25, corner: 1.75, show: 2.15, char: 0.7, set: 4 },
  { slug: 'big-ben-plaque', w: 8, h: 10, thick: 0.5, corner: 0.05, show: 1, char: 0 },
  { slug: 'celtic-cross', w: 8, h: 10, ...board, corner: 0.05, show: 1, char: 0 },
  { slug: 'train', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
  { slug: 'dragon-coin', w: 2, h: 2, thick: 0.14, corner: 1, show: 3.4, char: 0.8 },
  { slug: 'landmarks-of-aviation', w: 4, h: 4, thick: 0.25, corner: 2, show: 1.9, char: 0.7, set: 3 },
  { slug: 'golden-gate-bridge', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
];
