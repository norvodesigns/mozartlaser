// A piece's film, fetched beside the code that plays it. This part comes with the page.

import { reelKind } from './reel';
import { stamped } from './stamped';

/** Where the wide films are for: a computer's screen, and a phone held sideways. */
const BROAD = '(min-width: 961px), (min-aspect-ratio: 5/4)';

/** The first part of the film is asked for at once, every other when it is called: the rest of it, how everything moves in it, and the one that goes round by itself. */
export const fetchFilm = (slug: string) => {
  const wide = window.matchMedia(BROAD).matches ? '-wide' : '', kind = reelKind();
  const get = (name: string) => () => fetch(stamped(slug, name), { cache: 'force-cache' });
  const part = (name: string, n = '') => async () => get(`${name}${wide}${n}.${await kind}.reel`)();
  // a browser that can't unpack it isn't made to fetch it
  let first: Promise<Response> | null = kind.then((k) => { if (!k) throw new Error('This browser cannot unpack the film'); return part('film')(); });
  return {
    wide: wide !== '', here: first,
    film: () => { const f = first ?? part('film')(); first = null; return f; }, // asked for again when the line breaks off
    rest: part('film', '-2'), move: get(`film${wide}.move`), round: part('round'), roundMove: get(`round${wide}.move`), eyes: get(`eyes${wide}.json`),
  };
};
