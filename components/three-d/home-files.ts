// The homepage's pictures for the 3D, fetched beside its code. This part comes with the page.

import { stamped } from './stamped';
import type { Picture } from './start';

export type Files = Record<'board' | 'atlas', Picture>;

/** AVIF where the browser can unpack it, WebP where it can't. */
const picture = async (name: string): Promise<Picture> => {
  for (const kind of ['avif', 'webp']) {
    try {
      const got = await fetch(stamped('home', `${name}.${kind}`), { cache: 'force-cache' });
      if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch { /* an older browser: the next kind, or the ordinary way below */ }
  }
  const i = new Image();
  i.src = stamped('home', `${name}.webp`);
  await i.decode();
  return i;
};

export const fetchHome = async (): Promise<Files> => {
  const [board, atlas] = await Promise.all([picture('board'), picture('atlas')]);
  return { board, atlas };
};
