// What a piece needs before its 3D can start, fetched beside the code. This part comes with the page.

import { stamped } from './stamped';
import type { Picture } from './start';

/** Measured off the piece's own photographs by web-3d/pieces in mozartlaser-work. Lengths in the piece's units. */
export type PieceData = {
  /** The photograph's size, its camera, and where the piece lies in front of it. */
  photo: [number, number];
  focal: number;
  rot: [number, number, number];
  pos: [number, number, number];
  fromPhoto: number[];
  toPhoto: number[];
  /** Width, height, corners, thickness. */
  size: [number, number, number, number];
  hole: [number, number, number] | null;
  /** Which maps lie side by side in maps.webp. */
  maps: Map[];
  /** How high the highest hill is, and where the light came from when its shadows were worked out. */
  rise: number;
  sun: [number, number, number];
  /** Where the laser is, at so many moments. */
  path: [number, number][];
  /** The cord above the piece in the photograph. */
  knot: [number, number, number, number] | null;
  trees: [number, number][];
  /** Parts of the drawing that stand up from the board, each on its own foot. */
  pops: { at: [number, number, number, number]; hinge: number; up: number; float: boolean; round?: number[][]; inside?: number; /** The point of a pen. */ tip?: [number, number] }[];
  /** Along what is written, line by line: where the pen is, and how much has been written by then. */
  pen?: [x: number, y: number, much: number][];
};
export type Map = 'time' | 'high' | 'sun' | 'water' | 'glow' | 'stand' | 'cut';
export type PieceFiles = Record<'photo' | 'page' | 'wood' | 'lines' | 'maps', Picture> & { data: PieceData };

/** Fetched and unpacked away from the page's own thread, so scrolling and taps stay free meanwhile. */
const picture = async (src: string): Promise<Picture> => {
  try {
    const got = await fetch(src, { cache: 'force-cache' });
    if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch { /* an older browser: the ordinary way below */ }
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

export const fetchPiece = async (slug: string, photo: HTMLImageElement): Promise<PieceFiles> => {
  const own = async (): Promise<Picture> => {
    try { return await createImageBitmap(photo, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return photo; }
  };
  const [data, wood, lines, maps, page, there] = await Promise.all([
    fetch(stamped(slug, 'piece.json'), { cache: 'force-cache' }).then((r) => r.json() as Promise<PieceData>),
    ...['wood', 'lines', 'maps', 'page'].map((n) => picture(stamped(slug, `${n}.webp`))), own(),
  ] as const) as [PieceData, Picture, Picture, Picture, Picture, Picture];
  return { data, wood, lines, maps, page, photo: there };
};
