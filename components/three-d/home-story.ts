// The homepage's story: where each part of it sits, what is said, and which pieces are in it.
// On its own, so the page can read it without fetching the 3D.

import type { Story } from './stage-engine';

/**
 * The film in the story: so many of its pictures go by for one step of the story; from which picture on the ring comes back
 * out of the mist; from which to which the live ring takes over again; and where in the story that has come to rest.
 */
export const FILM = { pace: 60, back: 226, ring: [284, 306], end: 5.25 } as const;

/** The story with so many pieces standing in the ring. */
export const story = (pieces: number): Story => ({
  lines: [
    { from: 0.15, to: 0.62, hold: 1.3, on: 'paper', words: ['One board of', ['acacia.']], high: true },
    { from: 0.68, to: 1.18, hold: 1.4, on: 'paper', words: ['Engraved line by', ['line.']], high: true },
    { from: 1.24, to: 1.72, hold: 1.4, on: 'paper', words: ['Sanded and sealed', ['by hand.']], high: true },
    { from: 4.55, to: 99, hold: 0, on: 'paper', words: ['Made to be', ['kept.']], high: true },
  ],
  scroll: [[0, 0], [1.7, 1.72], [3.9, 4.2], [4.6, 4.9], [5.0, FILM.end]],
  pictures: [0.25, 0.72, 1.72, 2.6, 4.4],
  heavy: 0.25, onwards: 0.8,
  dial: { from: 4.95, until: 0.05, step: (Math.PI * 2) / pieces },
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
  { slug: 'celtic-cross', w: 9.2, h: 12, corner: 0.36, show: 1, char: 0 },
  { slug: 'train', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
  { slug: 'dragon-coin', w: 2, h: 2, thick: 0.14, corner: 1, show: 3.4, char: 0.8 },
  { slug: 'landmarks-of-aviation', w: 4, h: 4, thick: 0.25, corner: 2, show: 1.08, char: 0.7, set: { faces: ['flyer', 'concorde', 'jumbo'], by: 0.7 } },
  { slug: 'golden-gate-bridge', w: 10, h: 8, thick: 0.5, corner: 0.05, show: 0.92, char: 0 },
];
