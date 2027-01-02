// What piece-film has to know about each film. On its own, so that the page can ask whether a piece has one.

import type { SnowPlan } from './snow';

export type FilmPlan = {
  /** Where the story ends: the film's last picture. */
  end: number;
  /** The photograph's size, and which part of it the film's first and last picture show: how high that is, and its middle. */
  photo: [number, number]; tall: Part; wide: Part;
  /** The colour of the strip under the words, from which place on: null is the page's own. */
  strip: [place: number, colour: string | null][];
  /**
   * The film that goes round by itself while the story is between these two places, where the camera stands still. It has so many `pictures`
   * and plays `pace` of them in a second; `runs`: so many seconds go by in the big film between the two places.
   */
  round?: { from: number; to: number; pictures: number; pace: number; runs: number };
  /** It snows in it: the page sees to that itself (snow.ts). */
  snow?: SnowPlan;
  /** How much the light of a flame in it comes and goes. */
  flicker?: number;
};
type Part = { high: number; x: number; y: number };

export const FILMS: Record<string, FilmPlan> = {
  // the wood gives way from .27 to .38 of it and is back from .78 to .90 (nine.py, AT); the lamp's measures are in scenes/lamp-post.py
  'lamp-post-film': {
    end: 4.4, photo: [1125, 2000], tall: { high: 1687.5, x: 562.5, y: 843.75 }, wide: { high: 1500, x: 891.5, y: 864.25 },
    strip: [[0.3, null], [0.7, '#1a0f08'], [1.25, '#1a0f08'], [1.65, '#101b31'], [3.4, '#101b31'], [3.8, '#1a0f08'], [3.97, '#1a0f08'], [4.1, null]],
    snow: { when: [0.29, 0.40, 0.77, 0.87], flame: [0, 0, 2.765], warm: [1, 0.74, 0.4], cool: [0.46, 0.54, 0.68], ground: -0.75, trees: 2.5 }, flicker: 0.1,
  },
};
