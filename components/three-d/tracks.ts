// How things change along a story: how much of something there is at a place in it, and a line through places reached at their own times.

import { mix, smooth, type V3 } from './math';

/** How much of something there is as the story goes on: from which place, how much. Eased in between. */
export type Track = [place: number, much: number][];

/** How much there is at this place, eased from one to the next. */
export const much = (track: Track | undefined, s: number, none = 0) => {
  if (!track) return none;
  let i = 0;
  while (i < track.length && s >= track[i][0]) i++;
  if (i === 0) return track[0][1];
  if (i === track.length) return track[i - 1][1];
  const [a, u] = track[i - 1], [b, v] = track[i];
  return mix(u, v, smooth(a, b, s));
};

/**
 * A line through points that are reached at their own times. It never swings out past them, and it comes to
 * rest at the ends and wherever `rest` says.
 */
export function glide(at: number[], pts: V3[], rest: boolean[], s: number): V3 {
  const n = at.length;
  if (s <= at[0]) return pts[0];
  if (s >= at[n - 1]) return pts[n - 1];
  let i = 0;
  while (s >= at[i + 1]) i++;
  const h = at[i + 1] - at[i], t = (s - at[i]) / h, t2 = t * t, t3 = t2 * t;
  const lean = (k: number, c: 0 | 1 | 2) => {
    if (k <= 0 || k >= n - 1 || rest[k]) return 0;
    const h0 = at[k] - at[k - 1], h1 = at[k + 1] - at[k], a = (pts[k][c] - pts[k - 1][c]) / h0, b = (pts[k + 1][c] - pts[k][c]) / h1;
    return a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  };
  const one = (c: 0 | 1 | 2) => (2 * t3 - 3 * t2 + 1) * pts[i][c] + (t3 - 2 * t2 + t) * h * lean(i, c) + (3 * t2 - 2 * t3) * pts[i + 1][c] + (t3 - t2) * h * lean(i + 1, c);
  return [one(0), one(1), one(2)];
}
