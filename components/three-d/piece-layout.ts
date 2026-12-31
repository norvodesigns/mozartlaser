// Where everything goes on a piece's stage. On its own, so the pictures drawn ahead of time (web-3d/lab in
// mozartlaser-work) are laid out by the same rules as the page.

import type { Box, Layout } from './stage-engine';

/** `air` is how far down the line of words reaches, `floor` how much the bar with the button covers, `panel` where the name begins. */
export function layPiece({ w, h, air, floor, panel, photo, wide }: { w: number; h: number; air: number; floor: number; panel: number; photo: Box; wide: boolean }): Omit<Layout, 'photo' | 'paper'> {
  const seen = h - air - floor;
  return {
    w, h, air, lens: seen * (wide ? 1.15 : 1.4),
    hero: wide ? { x: 0, y: h * 0.13, w: photo.w, h: h * 0.82 } : { x: 0, y: 76, w, h: panel - 84 },
    room: { x: 0, y: air + seen * 0.02, w, h: seen * 0.94 },
    // at the end it lies in its photograph again: on a wide screen on the left, with the words beside it
    last: wide ? { x: 0, y: 0, w: w * 0.58, h } : { x: 0, y: air * 0.75, w, h: h - air * 0.75 },
  };
}
