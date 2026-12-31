// What the moon plaque's page needs for its 3D, fetched beside the code. This part comes with the page.

import { stamped } from './stamped';
import type { Picture } from './start';

const LATER = ['near', 'sky', 'earth'] as const;
export type First = Record<'photo' | 'page' | 'face' | 'light' | 'height', Picture> & { later: [typeof LATER[number], Promise<Picture>][] };

/** AVIF where the browser can unpack it, WebP where it can't. */
const picture = async (name: string): Promise<Picture> => {
  for (const kind of ['avif', 'webp']) {
    try {
      const got = await fetch(stamped('moon', `${name}.${kind}`), { cache: 'force-cache' });
      if (got.ok) return await createImageBitmap(await got.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch { /* an older browser: the next kind, or the ordinary way below */ }
  }
  const i = new Image();
  i.src = stamped('moon', `${name}.webp`);
  await i.decode();
  return i;
};

/**
 * What the piece needs to come off its shelf is fetched first, on its own. The night sky, the close view
 * and the Earth are only seen further down, so they follow, and the 3D doesn't wait for them.
 */
export const fetchMoon = async (photo: HTMLImageElement): Promise<First> => {
  const own = async (): Promise<Picture> => {
    try { return await createImageBitmap(photo, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return photo; }
  };
  const [page, face, light, height, shelf] = await Promise.all([...['page', 'face', 'light', 'height'].map(picture), own()]);
  return { photo: shelf, page, face, light, height, later: LATER.map((name) => [name, picture(name)]) };
};
