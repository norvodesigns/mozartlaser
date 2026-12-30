/**
 * Where each part of the bookmark's story sits. On its own so the page can read it without
 * fetching the 3D.
 */
export const BEATS = { bench: 0.55, laser: 0.8, drawn: 1.95, fly: 2.05, land: 3.25, real: 3.55, book: 4.15, end: 4.85 } as const;

/**
 * How far has to be scrolled, in screens, to reach each place in the story. A scene with a line
 * to read gets most of a screen, the ground between two of them very little. The last figure is
 * also the height of .story in the stylesheet, less the one screen it is seen through.
 */
export const SCROLL: [screens: number, place: number][] = [
  [0, 0], [0.45, 0.5], [1.15, 0.92], [2.1, 2.04], [2.25, 2.28], [2.95, 2.66], [3.75, 3.14], [3.95, 3.46], [4.75, 4.2], [5.5, BEATS.end],
];
