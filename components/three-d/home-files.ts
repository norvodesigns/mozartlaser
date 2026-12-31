// The homepage's pictures for the 3D, fetched beside its code. This part comes with the page.

import { stamped } from './stamped';
import type { Picture } from './start';

/** What the pieces on the water need, and what the sea behind the board needs. The first comes first. */
export type First = Record<'board' | 'atlas' | 'open' | 'far', Picture>;
export type Rest = Record<'ship' | 'relief' | 'sky', Picture> & { ropes: Int16Array };

/** AVIF where the browser can unpack it, WebP where it can't. */
const picture = async (name: string, kinds = ['avif', 'webp']): Promise<Picture> => {
  for (const kind of kinds) {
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

const fetchFirst = async (): Promise<First> => {
  const [board, atlas, open, far] = await Promise.all([picture('board'), picture('atlas'), picture('open'), picture('far', ['webp'])]);
  return { board, atlas, open, far };
};
const fetchRest = async (): Promise<Rest> => {
  const [ship, relief, sky, ropes] = await Promise.all([
    picture('ship'), picture('relief', ['webp']), picture('sky'),
    fetch(stamped('home', 'ropes.bin'), { cache: 'force-cache' }).then((r) => r.arrayBuffer()),
  ]);
  return { ship, relief, sky, ropes: new Int16Array(ropes) };
};
export const fetchHome = () => {
  const first = fetchFirst(), rest = first.then(fetchRest);
  rest.catch(() => undefined); // whoever waits for it hears of it
  return { first, rest };
};
