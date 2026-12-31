// Which scene draws which piece. Each scene's code is a file of its own, so a page fetches only what it draws. Most pieces
// are a plan that piece-scene plays (piece-worlds); a few have a scene to themselves.

import { fetchMoon } from './moon-files';
import { fetchPiece } from './piece-files';
import type { Scene, Turn } from './stage-engine';

/** Fetches a piece's pictures beside its code. `here` is called once the pictures have arrived. */
export async function openScene(slug: string, gl: WebGL2RenderingContext, photo: HTMLImageElement, turn: Turn, here: () => void): Promise<Scene> {
  const none = () => undefined;
  if (slug === 'moon') {
    const got = fetchMoon(photo);
    got.then(here, none);
    return (await import('./moon-scene')).MoonScene.load(gl, got, turn);
  }
  const got = fetchPiece(slug, photo);
  got.then(here, none);
  return (await import('./piece-scene')).PieceScene.load(gl, slug, got, turn);
}
