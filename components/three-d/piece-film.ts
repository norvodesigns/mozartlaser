// A piece whose story is a film, rendered in Blender (web-3d/studio in mozartlaser-work) and played by scrolling. It begins
// and ends as the photograph on the page, seen from the same place, so the one turns into the other without a seam. Where
// the camera stands still a second film goes round by itself: the water there keeps moving while nobody scrolls.

import { FilmPlate } from './film-plate';
import { FULL_VS, PHOTO_FS, PIECE_FILM_FS, STRIP_FS } from './film-shaders';
import { FILMS, type FilmPlan } from './film-plans';
import { draw, finish, program, texture, type Program, type Use } from './gl';
import { clamp, ease, mix, smooth } from './math';
import type { fetchFilm } from './film-files';
import { Reel } from './reel';
import { Snow, type Eyes } from './snow';
import type { Box, Input, Layout, Scene, Turn } from './stage-engine';

/** How long, in seconds, the film and the one that goes round take to give way to one another. */
const CHANGE = 0.4;

export class PieceFilm implements Scene {
  private plate: FilmPlate; private progs: { photo: Program; strip: Program };
  private film!: Reel; private photo!: WebGLTexture;
  private layout!: Layout;
  // what goes round by itself: whether it has been asked for, which of its pictures is on screen, and how much of it there is
  private round: Reel | null = null; private asked = false; private turn = 0; private there = 0;
  private snow: Snow | null = null; private flame = 0;

  static async load(gl: WebGL2RenderingContext, slug: string, files: ReturnType<typeof fetchFilm>, photo: HTMLImageElement, turn: Turn): Promise<PieceFilm> {
    const scene = new PieceFilm(gl, FILMS[slug], files);
    scene.film = await Reel.load(gl, files.film, files.rest, files.move);
    await turn();
    const own = await createImageBitmap(photo, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => photo);
    await turn();
    scene.photo = texture(gl, own, gl.RGBA8, gl.RGBA);
    await turn();
    const snows = scene.plan.snow;
    if (snows) scene.snow = new Snow(gl, snows, (await (await files.eyes()).json()) as Eyes);
    for (const p of [scene.plate.prog, scene.progs.photo, scene.progs.strip, ...(scene.snow ? [scene.snow.prog] : [])]) { finish(gl, p); await turn(); }
    return scene;
  }

  private constructor(private gl: WebGL2RenderingContext, private plan: FilmPlan, private files: ReturnType<typeof fetchFilm>) {
    this.plate = new FilmPlate(gl, (p) => this.use(p), PIECE_FILM_FS);
    this.progs = { photo: program(gl, FULL_VS, PHOTO_FS), strip: program(gl, FULL_VS, STRIP_FS) };
  }

  private use(p: Program): Use {
    const gl = this.gl, u = p.u;
    gl.useProgram(p.p);
    return {
      f: (k: string, ...v: number[]) => { const l = u[k]; if (!l) return; if (v.length === 1) gl.uniform1f(l, v[0]); else if (v.length === 2) gl.uniform2f(l, v[0], v[1]); else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]); else gl.uniform4f(l, v[0], v[1], v[2], v[3]); },
      m: (k: string, v: Float32Array) => { if (u[k]) gl.uniformMatrix4fv(u[k], false, v); },
      t: (k: string, unit: number, t: WebGLTexture) => { if (!u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], unit); },
    };
  }

  /** The story goes no further than the film is here. */
  get until(): number | undefined { const f = this.film; return f.whole ? undefined : Math.max(0.02, ((f.here - 2) / (f.n - 1)) * this.plan.end); }
  set until(_: number | undefined) { /* it goes by the film */ }
  /** Something moves in it by itself. */
  readonly lively = true;
  /** Drawn without the strip for the words, for the pictures that the page lays its own over (web-3d/lab). */
  bare = false;
  async reach(s: number) {
    const at = this.at(s);
    this.film.look(at); await this.film.ready(at); this.plate.jump();
  }
  /** Which picture of the film belongs to this place in the story. */
  private at(s: number) { return clamp(s / this.plan.end) * (this.film.n - 1); }

  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number) {
    this.layout = layout;
    const w = Math.round(layout.w * dpr), h = Math.round(layout.h * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  finish() { this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** The photograph in a box, as object-fit: cover from the top lays it. */
  private cover(r: Box): Box { const [pw, ph] = this.plan.photo, k = Math.max(r.w / pw, r.h / ph); return { x: r.x + (r.w - pw * k) / 2, y: r.y, w: pw * k, h: ph * k }; }
  /** Where the film lies when what it shows is to lie on the photograph in its place. */
  private over(p: Box): Box {
    const k = p.w / this.plan.photo[0], { high, x, y } = this.files.wide ? this.plan.wide : this.plan.tall, h = high * k, w = (h * this.film.w) / this.film.h;
    return { x: p.x + x * k - w / 2, y: p.y + y * k - h / 2, w, h };
  }

  frame(s: number, dt: number, input: Input) {
    const { gl, plan, film, plate } = this, L = this.layout, beside = L.last.w < L.w, end = plan.end;
    const stage = { w: L.w, h: L.h, dpr: gl.drawingBufferWidth / L.w }, all: Box = { x: 0, y: 0, w: L.w, h: L.h };
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    const paper = L.paper.map((c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
    gl.clearColor(paper[0], paper[1], paper[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);

    // ---- where the film lies: on the photograph, then all over the stage under the line of words, and at the end, beside the last line on a wide screen, in the page again
    const lift = s > 0.6 ? 1 : ease(input.lift), open = ease(s / 0.4), closing = s > end * 0.7;
    const back = closing ? smooth(end * 0.88, end * 0.955, s) : 0;
    const box = L.photo, photo = this.cover(box), from = this.over(photo), top = L.air * 0.7 * (beside ? 1 - smooth(0, 0.5, back) : 1), shape = film.w / film.h;
    const h = Math.max(L.h - top, L.w / shape), full: Box = { x: L.w / 2 - (h * shape) / 2, y: top - (h - (L.h - top)) * 0.4, w: h * shape, h };
    const lie = (a: number, b: number) => mix(a, b, open), rect: Box = { x: lie(from.x, full.x), y: lie(from.y, full.y), w: lie(from.w, full.w), h: lie(from.h, full.h) };
    const rest = beside ? back * (L.w - L.last.w) : 0; // so much of the right side is the page's own at the end
    // the first screen's photograph ends in the page's colour under the header, and on a wide screen at the edge of its own box
    const seen = [lie(box.x - 1, -1), lie(box.y, full.y), lie(beside ? box.x + box.w : L.w + 1, L.w + 1 - rest), L.h + 1];
    const soft = [0.5, beside ? 0.5 : lie(36, 0.5), beside ? 0.5 + L.w * 0.16 * Math.max(Math.sin(Math.PI * Math.min(open, 0.999)) * 0.5, back) : 0.5, 0.5];

    // ---- the photograph, for as long as the film doesn't reach as far down
    const under = closing ? 0 : 1 - smooth(0.01, 0.15, s);
    if (under > 0) {
      const u = this.use(this.progs.photo), k = rect.w / from.w;
      u.f('uView', L.w, L.h); u.f('uDpr', stage.dpr); u.f('uRect', rect.x + (photo.x - from.x) * k, rect.y + (photo.y - from.y) * k, photo.w * k, photo.h * k);
      u.f('uSeen', ...seen); u.f('uSoft', ...soft); u.f('uAll', under); u.t('uPhoto', 0, this.photo);
      draw(gl, plate.quad);
    }

    // ---- the film
    const loop = plan.round, inside = !!loop && s >= loop.from && s <= loop.to;
    const x = plate.go(film, this.at(s), dt, inside && this.there < 0.01), foot = Math.min(rect.y + rect.h, L.h + 1);
    const edge = [...seen.slice(0, 3), foot], melt = [...soft.slice(0, 3), foot < L.h + 1 ? rect.h * 0.12 : 0.5];
    if (plan.flicker) { this.flame = (this.flame + dt) % 1000; const t = this.flame; plate.flame = plan.flicker * (0.5 * Math.sin(t * 7.1) + 0.3 * Math.sin(t * 11.3 + 2) + 0.2 * Math.sin(t * 17.9 + 1)) * smooth(0.05, 0.2, s / end) * (1 - smooth(0.9, 0.98, s / end)); }
    plate.lay(stage, rect, edge, melt, film, x, lift);
    if (this.snow) { this.snow.fall((p) => this.use(p), stage, rect, x, film.n, dt, lift); gl.enable(gl.BLEND); }

    // ---- and what goes round by itself, over it
    if (loop) {
      if (!this.asked && dt > 0 && film.whole && s > 0.4) {
        this.asked = true;
        Reel.load(gl, this.files.round, null, this.files.roundMove, { round: true, kept: 10 }).then((r) => { this.round = r; }, () => undefined); // the film's own pictures do without it
      }
      const r = this.round, at = (x / (film.n - 1)) * end, go = r && r.whole && !r.broken && at >= loop.from && at <= loop.to ? 1 : 0;
      // before it is on screen it gets ready at the picture that is just like the film's
      if (r && r.whole && this.there <= 0 && at > loop.from - 0.5 && at < loop.to + 0.5) { this.turn = loop.pictures + clamp((at - loop.from) / (loop.to - loop.from)) * loop.runs * loop.pace; r.look(this.turn); }
      if (r && (go || this.there > 0)) {
        this.there = dt > 0 ? clamp(this.there + (go * 2 - 1) * (dt / CHANGE)) : this.there;
        // it is on the way until its picture has come
        const next = r.upTo(this.turn, this.turn + dt * loop.pace);
        if (r.look(this.turn).off > 0) this.there = 0; else this.turn = next;
        if (this.there > 0) plate.lay(stage, rect, edge, melt, r, this.turn, smooth(0, 1, this.there));
      }
    }

    // ---- the strip the words stand on
    const air = L.air > 0 && !this.bare ? smooth(0.26, 0.42, s) * (beside ? 1 - smooth(0.5, 1, back) : 1) : 0; // on a wide screen it goes once the film has come up behind it
    if (air > 0.002) {
      const u = this.use(this.progs.strip), colour = this.strip(s, paper);
      u.f('uView', L.w, L.h); u.f('uDpr', stage.dpr); u.f('uRect', all.x, all.y, all.w, all.h); u.f('uAir', L.air, air); u.f('uColour', ...colour);
      const down = Math.ceil(L.air * 1.85 * stage.dpr);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, gl.drawingBufferHeight - down, gl.drawingBufferWidth, down); draw(gl, plate.quad); gl.disable(gl.SCISSOR_TEST);
    }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  /** The strip's colour: the page's own, or the sky's. */
  private strip(s: number, paper: number[]): number[] {
    const list = this.plan.strip, of = (c: string | null) => (c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : paper);
    let i = 0;
    while (i < list.length && s >= list[i][0]) i++;
    if (i === 0 || i === list.length) return of(list[Math.max(0, i - 1)][1]);
    const k = smooth(list[i - 1][0], list[i][0], s), b = of(list[i][1]);
    return of(list[i - 1][1]).map((v, j) => mix(v, b[j], k));
  }

  dispose() { this.film?.dispose(); this.round?.dispose(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
