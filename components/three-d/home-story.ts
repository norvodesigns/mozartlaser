// The homepage's story: where each part of it sits, what is said, and which pieces are in it.
// On its own, so the page can read it without fetching the 3D.

import type { Story } from './stage-engine';

/** From where in the story each part of it begins. */
export const PLACES = { dark: 0.5, dive: 0.95, fly: 1.42, wood: 2.2, orbit: 2.95, ring: 3.85, end: 4.6 } as const;

/** The story with so many pieces standing in the ring at the end. */
export const story = (pieces: number): Story => ({
  lines: [
    { from: 0.5, to: 0.98, hold: 1.4, on: 'bench', words: ['This is a piece of', ['wood.']] },
    { from: 0.98, to: 1.46, hold: 1.1, on: 'bench', words: ['Look', ['closer.']], high: true },
    { from: 1.6, to: 2.24, hold: 1.7, on: 'bench', words: ['Every mark is made to', ['last.']], high: true },
    { from: 2.36, to: 2.98, hold: 1.6, on: 'bench', words: ['Each one is finished', ['by hand.']], high: true },
    { from: 3.1, to: 3.82, hold: 1.6, on: 'bench', words: ['One person,', ['one piece'], 'at a time.'], high: true },
    { from: 4.12, to: 99, hold: 0, on: 'paper', words: ['Which one is', ['yours?']], high: true },
  ],
  scroll: [[0, 0], [0.45, 0.5], [1.15, 0.98], [1.75, 1.46], [1.9, 1.6], [2.75, 2.24], [2.9, 2.36], [3.65, 2.98], [3.8, 3.1], [4.65, 3.82], [5.0, 4.15], [5.8, PLACES.end]],
  pictures: [0.4, 1.1, 2.3, 3.04, 3.95],
  dial: { from: 4.2, step: (Math.PI * 2) / pieces },
});

/** Round the ring from the front. Sizes in inches; the show scale makes a coin and a plaque sit well side by side. `set`: how many are sold together. */
export type Piece = { slug: string; w: number; h: number; thick: number; corner: number; show: number; char: number; set?: number };
export const RING: Piece[] = [
  { slug: 'moon', w: 8, h: 10, thick: 0.5, corner: 0.03, show: 1, char: 0 },
  { slug: 'golden-gate-bridge', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
  { slug: 'wanderer-bookmark', w: 1.25, h: 4.75, thick: 0.07, corner: 0.17, show: 2.1, char: 0.8 },
  { slug: 'dragon-coin', w: 2, h: 2, thick: 0.14, corner: 1, show: 3.5, char: 0.8 },
  { slug: 'ship', w: 9, h: 12, thick: 0.6, corner: 0.35, show: 0.88, char: 0 },
  { slug: 'np-coasters', w: 3.5, h: 3.5, thick: 0.25, corner: 1.75, show: 2.15, char: 0.7, set: 4 },
  { slug: 'big-ben-plaque', w: 8, h: 10, thick: 0.5, corner: 0.05, show: 1, char: 0 },
  { slug: 'train', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
  { slug: 'celtic-cross', w: 8, h: 10, thick: 0.5, corner: 0.05, show: 1, char: 0 },
  { slug: 'landmarks-of-aviation', w: 4, h: 4, thick: 0.25, corner: 2, show: 1.9, char: 0.7 },
];
