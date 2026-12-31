// What a piece with a scene of its own needs before its 3D can start, fetched beside the code. This part comes with the page.

import { stamped } from './stamped';
import type { Picture } from './start';

/** Measured off the piece's own photograph by web-3d/boards in mozartlaser-work. Lengths in inches. */
export type BoardData = {
  /** The photograph's size, its camera, and where the piece stands in front of it. */
  photo: [number, number];
  focal: number;
  rot: [number, number, number];
  pos: [number, number, number];
  fromPhoto: number[];
  toPhoto: number[];
  /** Width, height, corners, thickness. */
  size: [number, number, number, number];
};
export type BoardFiles = { data: BoardData; pictures: Record<string, Picture>; later: [string, Promise<Picture>][] };

/** AVIF where the browser can unpack it, WebP where it can't. */
const picture = async (slug: string, name: string): Promise<Picture> => {
  for (const kind of ['avif', 'webp']) {
    try {
      const got = await fetch(stamped(slug, `${name}.${kind}`), { cache: 'force-cache' });
      if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch { /* an older browser: the next kind, or the ordinary way below */ }
  }
  const i = new Image();
  i.src = stamped(slug, `${name}.webp`);
  await i.decode();
  return i;
};

/** `first` is needed before anything can move; `later` is only seen further down, so nothing waits for it. */
export const fetchBoard = async (slug: string, photo: HTMLImageElement, first: string[], later: string[] = []): Promise<BoardFiles> => {
  const own = async (): Promise<Picture> => {
    try { return await createImageBitmap(photo, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return photo; }
  };
  const names = ['page', 'face', ...first];
  const [data, there, ...got] = await Promise.all([
    fetch(stamped(slug, 'piece.json'), { cache: 'force-cache' }).then((r) => r.json() as Promise<BoardData>), own(), ...names.map((n) => picture(slug, n)),
  ]);
  return { data, pictures: { photo: there, ...Object.fromEntries(names.map((n, i) => [n, got[i]])) }, later: later.map((n) => [n, picture(slug, n)]) };
};
