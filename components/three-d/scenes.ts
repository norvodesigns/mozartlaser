// Which scene draws which piece. Each scene's code is a file of its own, so a page fetches only what it draws. Most pieces
// are a plan that piece-scene plays (piece-worlds); a few have a scene to themselves.

import { fetchFilm } from './film-files';
import { FILMS } from './film-plans';
import { fetchBoard, type BoardFiles } from './kit-files';
import { fetchMoon } from './moon-files';
import { fetchPiece } from './piece-files';
import type { Scene, Turn } from './stage-engine';
import { trioLater } from './trio-files';

type Own = { code: () => Promise<{ load(gl: WebGL2RenderingContext, files: Promise<BoardFiles>, turn: Turn): Promise<Scene> }>; first?: string[]; later?: string[] | (() => string[]) };
/** The pieces with a scene of their own that is built on the kit, and the pictures each needs besides the kit's. */
const OWN: Record<string, Own> = {
  'golden-gate-bridge': { code: () => import('./gate-scene').then((m) => m.GateScene) },
  catalina: { code: () => import('./bay-scene').then((m) => m.BayScene), first: ['order'] },
  'big-ben-plaque': { code: () => import('./ben-scene').then((m) => m.BenScene) },
  dove: { code: () => import('./dove-scene').then((m) => m.DoveScene), first: ['bare'] },
  'animal-plaque': { code: () => import('./pet-scene').then((m) => m.PetScene), first: ['bare'] },
  'rose-on-cross': { code: () => import('./rose-scene').then((m) => m.RoseScene), first: [] },
  'stone-steel-and-sky': { code: () => import('./trio-scene').then((m) => m.TrioScene), first: ['moon', 'moon-real'], later: trioLater },
  'custom-coaster': { code: () => import('./turn-scene').then((m) => m.TurnScene), first: ['designs', 'sheet'] },
  'landmarks-of-aviation': { code: () => import('./wings-scene').then((m) => m.WingsScene), first: ['flyer-bare', 'jumbo', 'jumbo-bare', 'concorde', 'concorde-bare'] },
  'np-coasters': { code: () => import('./parks-scene').then((m) => m.ParksScene), first: ['canyon', 'yellowstone'], later: ['yosemite'] },
  'dragon-coin': { code: () => import('./hoard-scene').then((m) => m.HoardScene), first: ['him', 'text'] },
  'celtic-cross': { code: () => import('./knot-scene').then((m) => m.KnotScene), first: ['cord'] },
  'walden-plaque': { code: () => import('./walden-scene').then((m) => m.WaldenScene), first: ['pines'] },
  'ship-plaque': { code: () => import('./swan-scene').then((m) => m.SwanScene), first: [] },
  'round-door-plaque': { code: () => import('./den-scene').then((m) => m.DenScene), first: ['plants'] },
  'winter-sky-coaster-set': { code: () => import('./winter-scene').then((m) => m.WinterScene), first: ['set'] },
  'slate-winter-sky-coasters': { code: () => import('./trail-scene').then((m) => m.TrailScene), first: ['marks'] },
  'slate-monogram-coasters': { code: () => import('./laurel-scene').then((m) => m.LaurelScene), first: ['marks', 'letters', 'garden'] },
  'christmas-coin-2026': { code: () => import('./tree-scene').then((m) => m.TreeScene), first: ['back', 'room'] },
  ship: { code: () => import('./squall-scene').then((m) => m.SquallScene), first: ['bare', 'cut', 'lines', 'knife'] },
  train: { code: () => import('./loco-scene').then((m) => m.LocoScene) },
};

/** Fetches a piece's pictures beside its code. `here` is called once the pictures have arrived. */
export async function openScene(slug: string, gl: WebGL2RenderingContext, photo: HTMLImageElement, turn: Turn, here: () => void): Promise<Scene> {
  const none = () => undefined;
  if (slug === 'moon') {
    const got = fetchMoon(photo);
    got.then(here, none);
    return (await import('./moon-scene')).MoonScene.load(gl, got, turn);
  }
  if (FILMS[slug]) {
    const got = fetchFilm(slug);
    got.here.then(here, none);
    return (await import('./piece-film')).PieceFilm.load(gl, slug, got, photo, turn);
  }
  const own = OWN[slug];
  if (own) {
    const got = fetchBoard(slug, photo, own.first ?? [], typeof own.later === 'function' ? own.later() : own.later);
    got.then(here, none);
    return (await own.code()).load(gl, got, turn);
  }
  const got = fetchPiece(slug, photo);
  got.then(here, none);
  return (await import('./piece-scene')).PieceScene.load(gl, slug, got, turn);
}
