// The homepage's pictures and its film for the 3D, fetched beside its code. This part comes with the page.

import { reelKind } from './reel';
import { stamped } from './stamped';
import type { Picture } from './start';

/** What the pieces on the water need. The film comes after it. */
export type First = Record<'atlas' | 'water', Picture>;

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

const fetchFirst = async (kind: ReturnType<typeof reelKind>): Promise<First> => {
  // without the film there is no story to tell in 3D, and the pictures tell it
  if (!(await kind)) throw new Error('This browser cannot unpack the film');
  const [atlas, water] = await Promise.all([picture('atlas'), picture('water')]);
  return { atlas, water };
};
/** Where the wide pictures and the wide film are for: a computer's screen, and a phone held sideways. */
export const BROAD = '(min-width: 961px), (min-aspect-ratio: 5/4)';
/** `film` and `rest` fetch the two halves of the film when they are called, and `move` how everything moves in it: a phone held upright and a wide screen have one each. */
export const fetchHome = (wide: boolean) => {
  const kind = reelKind(), part = (n: string) => async () => fetch(stamped('home', `film${wide ? '-wide' : ''}${n}.${await kind}.reel`), { cache: 'force-cache' });
  return { first: fetchFirst(kind), film: part(''), rest: part('-2'), move: () => fetch(stamped('home', `film${wide ? '-wide' : ''}.move`), { cache: 'force-cache' }) };
};
