// What a 3D page does behind its markup: turns scrolling into a place in the story, gets the 3D ready
// while the page is already being scrolled, keeps it at a steady pace, and shows pictures instead where
// it can't run. The same rules as the Adventurer's Bookmark page (BookmarkStage), for any scene.

import type { PointerEvent as Press } from 'react';
import { hex } from './hex';
import { clamp, smooth } from './math';
import { openCanvas } from './start';

/** Where things go on the stage, in css pixels. */
export type Layout = {
  w: number;
  h: number;
  /** The photograph's box, and the room for whatever the story ends with. */
  photo: Box;
  last: Box;
  /** Room for the piece on the first screen, and in the story, clear of the line of words. */
  hero: Box;
  room: Box;
  /** The camera's focal length for the story. */
  lens: number;
  /** How far down the line of words reaches. Whatever fills the screen dissolves before it. Nought on a wide screen. */
  air: number;
  /** The page's own colour, linear. */
  paper: [number, number, number];
};
export type Box = { x: number; y: number; w: number; h: number };

/** Resolves when the page has had its turn; nothing to wait for while there is time left. */
export type Turn = () => Promise<void> | void;
export type Input = { yaw: number; pitch: number; tiltX: number; tiltY: number; lift: number; dial: number };

export interface Scene {
  resize(canvas: HTMLCanvasElement, layout: Layout, dpr: number): void;
  frame(s: number, dt: number, input: Input): void;
  /** Waits until everything drawn so far is really done, so a frame can be timed. */
  finish(): void;
  dispose(): void;
  /**
   * A scene that opens on its own first screen can be live before the rest of its story is here. The story then
   * goes no further than `until`, and `more` brings the rest. The page lifts `until` when that is ready.
   */
  until?: number;
  more?(turn: Turn): Promise<void>;
  /** Resolves when it can draw this place in the story as it is. Asked when it takes over from the pictures further down than the start. */
  reach?(s: number): Promise<void>;
  /** Something in it goes on by itself, so it is left running for longer when nobody scrolls. */
  lively?: boolean;
}

/**
 * One line said along the way, and from where to where in the story. The phrase in a list is written by
 * hand. `on` is what lies behind it. `hold` is how long, in seconds, it takes to read: the story doesn't
 * go on without it, however hard the page is flicked. `high`: on a wide screen it is said over the
 * picture's sky, not beside it, because the picture fills the screen there.
 */
export type Line = { from: number; to: number; hold: number; on: 'bench' | 'sky' | 'paper'; words: (string | [string])[]; high?: boolean };

export type Story = {
  lines: Line[];
  /** How far has to be scrolled, in screens, to reach each place in the story. */
  scroll: [screens: number, place: number][];
  /** The place that takes the most drawing. A phone's pace is measured there, before anything is shown. */
  heavy?: number;
  /** The most of the story that goes by in a second, where that is not ONWARDS: a film hurried along looks it. */
  onwards?: number;
  /** From where in the story each of the pictures is shown, on a phone that can't run the 3D. */
  pictures: number[];
  /** A dial to turn at the end: from which place, and how far apart its stops are, in radians. */
  dial?: { from: number; step: number; /** It can be turned on the first screen too, up to this place. */ until?: number };
};

/** What a finger does to the piece, shared with the component that hears the finger. */
export type Hand = {
  yaw: number; pitch: number; vx: number; vy: number;
  /** The dial's angle, its speed, and where it is to come to rest. */
  dial: number; vd: number; stop: number; onDial: boolean;
  x: number; y: number; id: number; turning: boolean; wake: () => void;
};
export const newHand = (): Hand => ({ yaw: 0, pitch: 0, vx: 0, vy: 0, dial: 0, vd: 0, stop: 0, onDial: false, x: 0, y: 0, id: -1, turning: false, wake: () => {} });

export type Options = {
  root: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; photo: HTMLImageElement; hand: Hand; story: Story;
  /** Fetches the files and the scene's own code. `here` is called once the files have arrived. */
  load: (gl: WebGL2RenderingContext, photo: HTMLImageElement, turn: Turn, here: () => void) => Promise<Scene>;
  /** Where the photograph's box is measured, and how the rest is laid out from it. */
  layout: (stage: HTMLElement, photo: Box, wide: boolean) => Omit<Layout, 'photo' | 'paper'>;
  onMode: (mode: 'live' | 'stills') => void;
  /** So many of the pictures are wanted now. */
  onStills: (n: number) => void;
  /** After each step: the place in the story, and the dial's angle. */
  onStep?: (s: number, dial: number) => void;
};

/** The most of the story that goes by in a second: onwards between two lines, and on the way back up. */
const ONWARDS = 1.4, BACK = 3.4;
/**
 * How long, in milliseconds, the story waits at its start for the 3D when somebody scrolls before it is
 * ready: a moment while its files are still on their way, longer once they're here and it's being set up.
 * After that the pictures tell the story, until the 3D takes over from them wherever the story has got to.
 */
const FETCHING = 1000, SETTING_UP = 2600;
/**
 * The picture answers the first turn of a wheel, whatever the 3D is doing: it comes closer the moment the page moves, by
 * so much on a phone and on a wide screen, and most of that in the first hand's breadth. LEAN in page-bits does the same
 * before this code has arrived, so the two have the same numbers.
 */
const NEAR = 0.18, NEAR_WIDE = 0.26, SOON = 0.22;

const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

type Net = { saveData?: boolean; effectiveType?: string };

/** Phones and settings that should have the photographs, known before anything is downloaded. */
function prefersStills(): boolean {
  const net = (navigator as Navigator & { connection?: Net }).connection;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    net?.saveData === true ||
    /2g/.test(net?.effectiveType ?? '') ||
    (memory !== undefined && memory < 2) ||
    typeof WebGL2RenderingContext === 'undefined'
  );
}

/**
 * A browser without `svh` can't say in CSS how much of a full-height stage its own bars cover,
 * so it is measured. LOW does the same in a script before the first paint.
 */
function measureLow(story: HTMLElement, stage: HTMLElement) {
  if (window.CSS && CSS.supports && CSS.supports('height', '1svh')) return;
  if (window.pageYOffset > 40) return; // the bars fold away on scrolling; the first screen is what matters
  story.style.setProperty('--low', Math.max(0, stage.clientHeight - window.innerHeight) + 'px');
}


/** The place in the story for so many screens scrolled. */
const placeAt = (scroll: Story['scroll'], screens: number) => {
  let i = 1;
  while (i < scroll.length - 1 && screens > scroll[i][0]) i++;
  const [x0, y0] = scroll[i - 1], [x1, y1] = scroll[i];
  return y0 + (y1 - y0) * clamp((screens - x0) / (x1 - x0));
};

/** A scene's opening is a camera setting off slowly, so the first bit of a scroll skips most of that. */
const ahead = (s: number) => s + 0.09 * smooth(0, 0.05, s) * (1 - smooth(0.08, 0.4, s));

/** Runs a stage until the function it returns is called. */
export function runStage(o: Options): () => void {
  const { root: el, stage: box, canvas: cv, photo: img, hand: drag, story } = o;
  const doc = document.documentElement;
  const { lines, scroll, pictures: froms, dial, onwards = ONWARDS } = story;
  const opens = dial?.until !== undefined; // the dial stands on the first screen, so that is live as soon as it can be

  let scene: Scene | null = null;
  let over = false;
  let gone = false; // the phone has taken the canvas away
  let settled = false; // the 3D is on screen, or has been ruled out
  let fetched = false; // its files are here
  let began = 0; // when the page was first scrolled
  let leaning = false; // the photograph has moved closer meanwhile
  let near = 1; // and by how much
  let screens = 0; // how far the page has gone, in screens
  let laid: Layout | null = null, lies: Box = { x: 0, y: 0, w: 0, h: 0 }; // where things are, and the photograph before it moved
  let early = 0; // the photograph is in, and the rest has been sent for
  let shown = true;
  let raf = 0;
  let s = 0; // the place in the story on screen
  let target = 0; // the place that has been scrolled to
  let speed = onwards;
  let line = -1; // which line is up, and since when
  let since = 0;
  let pen = false; // the handwriting has arrived
  let lift = 0;
  let liftFrom = 0;
  let last = 0;
  let touched = performance.now();
  let dpr = 1;
  let lowest = false;
  let beat = 16.7; // how often this screen refreshes: 33 ms on a phone saving its battery
  let finger = false;
  let moved = 0; // when the page last scrolled
  let before: { dpr: number; ms: number } | null = null;
  const pace: number[] = [];
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, bx: NaN, by: NaN };

  // ---------------------------------------------------------------- the page's side

  const part = (name: string) => box.querySelector(name) as HTMLElement;
  const fade = part('.stage__fade'), book = part('.stage__photo');
  const leaves = [...box.querySelectorAll<HTMLElement>('[data-leaves]')]; // what is on the first screen only, and which way it goes
  const words = [...box.querySelectorAll<HTMLElement>('.said')];
  const wideScreen = window.matchMedia('(min-width: 961px)'), calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ready = new WeakSet<Element>(); // pictures that have been fetched and unpacked
  const quiet = (on: boolean) => doc.toggleAttribute('data-quiet', on);

  const low = () => measureLow(el, box);
  const pictures = () => [...box.querySelectorAll<HTMLElement>('.still')];
  const live = () => scene !== null && settled;
  const waits = (now: number) => !settled && s === 0 && began > 0 && now - began < (fetched ? SETTING_UP : FETCHING);
  const has = (i: number, all = pictures()) => !!all[i] && ready.has(all[i]);
  const reached = (place: number) => { let up = froms.length - 1; while (up >= 0 && place < froms[up]) up--; return up; };

  /** The handwriting is fetched once the photograph is in: it would hold up the first screen for words further down. */
  let asked = false;
  const fetchPen = () => {
    if (asked) return;
    asked = true;
    const got = () => { pen = true; if (line < 0) el.setAttribute('data-pen', ''); };
    const name = getComputedStyle(words[0]).getPropertyValue('--font-pen');
    if (document.fonts && document.fonts.load) document.fonts.load(`400 20px ${name}`, 'wood').then(got, got); else got();
  };

  /** Fetches the first so many of the pictures. */
  let wanted = 0;
  const ask = (n: number) => { if (n > wanted) { wanted = Math.min(n, froms.length); o.onStills(wanted); } };

  /** Puts the words and pictures for the place in the story on screen. */
  const show = (now: number) => {
    // Set on the two things that move, not as a variable on the whole story: that would make
    // the browser work out every style in it again on each step of a scroll.
    const gone = smooth(0, 0.34, Math.max(s, target));
    for (const p of leaves) {
      p.style.opacity = String(Math.max(0, 1 - gone * 1.8));
      p.style.transform = `translate3d(0, ${(gone * (wideScreen.matches ? -64 : Number(p.dataset.leaves))).toFixed(1)}px, 0)`;
    }
    fade.style.opacity = String(Math.max(0, 1 - gone * 1.4));
    // A picture takes over once it has arrived; until then the one before it stays.
    const all = pictures(), due = reached(s);
    let up = due;
    while (up >= 0 && !has(up, all)) up--;
    // The next picture is fetched while this one is being looked at, and no sooner. Until the 3D is
    // ruled out, that goes by the story and not by the scroll: they share one line with its files.
    if (!live() && ((early && !opens) || target > 0 || s > 0)) ask(reached(settled ? target : s) + 2);
    all.forEach((w, i) => w.toggleAttribute('data-on', i <= up && i >= up - 1));
    if (dial && settled && !scene) el.toggleAttribute('data-dial', s >= dial.from && up === due);
    // A line belongs to its picture, so it waits for it. And on a long way back up they would
    // only flicker past, so they stay away until it is nearly there.
    let at = (up < due && !live()) || s - target > 0.3 ? -1 : lines.findIndex((c) => s >= c.from && s < c.to);
    // The first line doesn't wait for the 3D. It stands on a strip of its own until the scene has drawn one.
    const first = lines[0], sooner = at < 0 && s < first.from && target >= first.from * 0.6 && (waits(now) || line === 0);
    if (sooner) at = 0;
    if (sooner && s < first.from - 0.04) el.setAttribute('data-early', first.on); else el.removeAttribute('data-early');
    if (at === line) return;
    line = at; since = now;
    if (pen) el.setAttribute('data-pen', ''); // between two lines, so none changes while it is being read
    words.forEach((w, i) => w.toggleAttribute('data-on', i === at));
  };

  /**
   * Moves the story towards the place that has been scrolled to. It keeps up with a finger, but
   * a flick goes past whole scenes in less time than it takes to read one line, so then it plays
   * on at a pace each line can be read at. The page itself is never held: the story stays behind.
   */
  const advance = (dt: number, now: number) => {
    // The 3D starts from wherever this has left the photograph. A scene with a dial then keeps it there until it is out of sight.
    if (!(opens && live())) {
      const goal = closer(now);
      near += (goal - near) * (1 - Math.exp(-dt * 22));
      if (Math.abs(goal - near) < 0.0004) near = goal;
      leaning = near !== 1;
      book.style.transform = leaning ? `scale(${near.toFixed(4)})` : '';
    } else if (leaning) {
      // or until the page is back at the top, where it goes back to its place under the words
      if (s > 0.6) near = 1; else if (target <= 0) near = Math.abs(near - 1) < 0.002 ? 1 : 1 + (near - 1) * Math.exp(-dt * 6);
      if (s > 0.6 || target <= 0) { leaning = near !== 1; book.style.transform = leaning ? `scale(${near.toFixed(4)})` : ''; fit(); }
    }
    if (waits(now)) return;
    const from = s, said = lines[line], left = said ? said.hold - (now - since) / 1000 : 0;
    const reading = target > s && left > 0, next = reached(s) + 1;
    const most = target < s ? (BACK * onwards) / ONWARDS : reading ? Math.min(onwards, (said.to - s) / Math.max(left, 0.05)) : onwards;
    speed += (most - speed) * (1 - Math.exp(-dt * 9));
    s += clamp((target - s) * (1 - Math.exp(-dt * 14)), -speed * dt, speed * dt);
    if (reading) s = Math.min(s, said.to - 0.001);
    // Without the 3D it goes no further than the pictures that have arrived.
    if (!live() && next < froms.length && !has(next)) s = Math.min(s, froms[next] - 0.001);
    // What comes later may still be on its way, and then the piece waits in the hand.
    if (live() && scene?.until !== undefined) s = Math.min(s, Math.max(from, scene.until));
    // The piece comes out of the book first, however far down the page already is.
    if (live() && lift < 1) s = Math.min(s, Math.max(from, lift * 0.5));
    if (Math.abs(target - s) < 0.0004) s = target;
  };

  /** How close the photograph should be. While the 3D is on its way it goes on coming, slowly, so nothing ever stands still. */
  const closer = (now: number) => {
    if (calm || screens <= 0) return 1;
    return 1 + (wideScreen.matches ? NEAR_WIDE : NEAR) * (1 - Math.exp(-screens / SOON)) + (waits(now) ? 0.08 * (1 - Math.exp((began - now) / 1500)) : 0);
  };

  const read = () => {
    const top = el.getBoundingClientRect().top;
    const run = el.offsetHeight - box.clientHeight;
    screens = (-top / run) * scroll[scroll.length - 1][0];
    target = placeAt(scroll, screens);
    if (target > 0) { fetchPen(); if (!began) began = performance.now(); }
    el.toggleAttribute('data-past', target > 0.3);
    // The menu bar would sit on the words, so it steps aside for as long as the story lasts.
    quiet(target > 0.05 && -top < run + 40);
    show(performance.now());
  };
  const wake = () => {
    touched = performance.now();
    if (!raf && shown && !document.hidden && (live() || s !== target || near !== closer(performance.now()))) { last = 0; raf = requestAnimationFrame(tick); }
  };
  const onScroll = () => { moved = Date.now(); read(); wake(); if (target > 0) hurry(); };
  // Older Safari can leave a picture blank if it is first shown while still being unpacked.
  const onPicture = (e: Event) => {
    const holder = (e.target as Element).closest('.still');
    if (!holder) return;
    const done = () => { ready.add(holder); read(); wake(); };
    const pic = e.target as HTMLImageElement;
    if (e.type === 'load' && pic.decode) pic.decode().then(done, done); else done();
  };
  const onFinger = (e: TouchEvent) => { finger = e.touches.length > 0; moved = Date.now(); hurry(); };
  /** Gives the page a turn after each few milliseconds of setting up, so scrolling goes on meanwhile. Longer ones while nobody scrolls. */
  let busy = 0;
  const turn = () => (performance.now() - busy < (finger || Date.now() - moved < 300 ? 8 : 18) ? undefined : new Promise<void>((r) => {
    requestAnimationFrame(() => window.setTimeout(() => { busy = performance.now(); r(); }, 0));
  }));
  /** Resolves once nobody has scrolled or touched the page for a moment. */
  const still = (ms = 160) => new Promise<void>((r) => {
    const look = () => {
      const left = finger ? ms : ms - (Date.now() - moved);
      if (over || left <= 0) r(); else window.setTimeout(look, Math.max(30, left));
    };
    window.setTimeout(look, 0);
  });
  /** Resolves when no finger is on the page, or at once when the story is already asking for what comes next. */
  const free = async () => { while (!over && finger && target < 0.2) await new Promise((r) => window.setTimeout(r, 60)); };
  drag.wake = wake;

  // ---------------------------------------------------------------- the 3D side

  const fit = () => {
    if (!scene) return;
    const f = book.getBoundingClientRect(), b = box.getBoundingClientRect();
    // where it would be if it hadn't come closer
    const k = opens ? 1 : f.width / (book.offsetWidth || f.width), sure = Math.abs(k - 1) < 0.002 ? 1 : k, w = f.width / sure, h = f.height / sure;
    lies = { x: f.left - b.left + (wideScreen.matches ? 0 : (f.width - w) / 2), y: f.bottom - b.top - h, w, h };
    const paper = getComputedStyle(doc).getPropertyValue('--surface').trim();
    const is = /^#[0-9a-f]{6}$/i.test(paper) ? paper : '#faf7f2';
    laid = { ...o.layout(box, lies, wideScreen.matches), photo: lies, paper: hex(is) };
    scene.resize(cv, laid, dpr);
  };
  /** Resizing wipes the canvas, so it is drawn again before the screen can show it empty. */
  const refit = () => { fit(); draw(0); };
  const draw = (dt: number, at = s) => {
    // the photograph in the scene stands as close as the one on the page
    if (laid && !opens) laid.photo = { x: lies.x - (wideScreen.matches ? 0 : (lies.w * (near - 1)) / 2), y: lies.y - lies.h * (near - 1), w: lies.w * near, h: lies.h * near };
    scene?.frame(opens ? at : ahead(at), dt, {
      yaw: drag.yaw, pitch: drag.pitch, tiltX: tilt.x, tiltY: tilt.y, lift, dial: drag.dial,
    });
  };

  const giveUp = () => {
    if (over) return;
    cancelAnimationFrame(raf);
    raf = 0;
    if (scene) { if (!gone) scene.dispose(); scene = null; }
    settled = true;
    // the pictures show the dial as it stands at the start
    drag.dial = drag.stop = drag.vd = 0; drag.onDial = false;
    o.onMode('stills');
    read();
    wake();
  };

  function tick(now: number) {
    raf = 0;
    if (over) return;
    const gap = last ? now - last : 16;
    last = now;
    const dt = Math.min(gap, 50) / 1000;

    advance(dt, now);
    show(now);
    const start = !!dial && dial.until !== undefined && s <= dial.until; // the dial stands on the first screen too
    const dialled = !!dial && live() && (s >= dial.from || start);
    if (dialled !== drag.onDial) { drag.onDial = dialled; if (dial && !dialled) drag.stop = Math.round(drag.dial / (Math.PI * 2)) * Math.PI * 2; }
    if (live()) el.toggleAttribute('data-dial', dialled && !start);
    if (!scene || !settled) { if (shown && (s !== target || near !== closer(now))) raf = requestAnimationFrame(tick); return; }
    if (liftFrom && (now > liftFrom || target > 0.02)) lift = Math.min(1, lift + dt / (target > 0.03 ? 0.6 : 2.3));

    if (dial && !(drag.turning && dialled)) {
      // On the first screen it goes round by itself, slowly, until somebody touches it or a while has passed.
      const drifts = start && dialled && target === 0 && now - touched < 14000 && !el.hasAttribute('data-turned');
      if (drifts) drag.stop = Math.round((drag.dial - dial.step * 0.5) / dial.step) * dial.step;
      // it comes to rest with a piece facing you
      if (drifts) drag.vd += (-dial.step / 3.6 - drag.vd) * (1 - Math.exp(-dt * 1.6));
      else if (!dialled) drag.vd += ((drag.stop - drag.dial) * 22 - drag.vd * 9.4) * dt;
      else drag.vd += ((drag.stop - drag.dial) * 52 - drag.vd * 14) * dt;
      drag.dial += drag.vd * dt;
    }
    if (!drag.turning || dialled) {
      drag.yaw += drag.vx * dt; drag.pitch += drag.vy * dt;
      drag.vx *= Math.exp(-dt * 2.6); drag.vy *= Math.exp(-dt * 5);
      // it comes back to face you, the short way round
      const home = Math.round(drag.yaw / (Math.PI * 2)) * Math.PI * 2;
      const pull = 1 - Math.exp(-dt * (Math.abs(drag.vx) < 0.5 ? 0.9 : 0));
      drag.yaw += (home - drag.yaw) * pull; drag.pitch -= drag.pitch * pull * 1.4;
    }
    tilt.x += (tilt.tx - tilt.x) * (1 - Math.exp(-dt * 6));
    tilt.y += (tilt.ty - tilt.y) * (1 - Math.exp(-dt * 6));

    draw(dt);
    o.onStep?.(s, drag.dial);

    // Hold a steady pace: give up sharpness first, and the 3D itself only if that isn't enough.
    if (gap < 400) pace.push(gap);
    if (pace.length >= 36) {
      const ms = middle(pace);
      pace.length = 0;
      if (before && ms > before.ms * 0.88) {
        // Less sharp was no quicker, so sharpness isn't what holds it back. Put it back.
        dpr = before.dpr; beat = Math.max(beat, Math.min(ms, 34)); lowest = true; before = null; refit();
      } else if (!lowest && ms > beat + 9) {
        const next = Math.max(1, dpr * 0.8);
        if (next < dpr - 0.02) { before = { dpr, ms }; dpr = next; refit(); } else lowest = true;
      } else {
        before = null;
        if (ms > 60) { giveUp(); return; }
      }
    }

    const resting = s === target && lift >= 1 && !drag.turning && Math.abs(drag.vd) < 0.001 && now - touched > (opens || scene.lively ? 90000 : 14000); // water that stops is seen to stop, so it runs on for longer
    if (shown && !document.hidden && !resting) raf = requestAnimationFrame(tick);
  }

  const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
  const rhythm = async () => {
    const empty: number[] = [];
    for (let i = 0, was = await frame(); i < 7; i++) { const now = await frame(); empty.push(now - was); was = now; }
    beat = clamp(middle(empty), 16.7, 34);
  };
  /**
   * A few hidden frames show how fast this phone really is, before anything changes on screen. `at`: the place in
   * the story they are drawn from. Once the 3D is on screen, what should be there is drawn over each of them.
   */
  const rehearse = async (at = story.heavy) => {
    const most = Math.sqrt((wideScreen.matches ? 2.6e6 : 1.5e6) / (box.clientWidth * box.clientHeight));
    if (!settled) dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, most));
    for (;;) {
      if (settled) refit(); else fit();
      // Nothing is on screen yet, so the browser won't hold us back when we're slow: time the drawing itself.
      const work: number[] = [];
      for (let i = 0; i < 6; i++) {
        await frame();
        if (over || !scene) return false;
        const from = performance.now();
        draw(settled ? 0 : 0.016, at);
        scene.finish();
        const took = performance.now() - from;
        if (settled) draw(0);
        if (i > 1) work.push(took);
        if (i === 1 && took > 160) return false;
      }
      const ms = middle(work);
      if (ms < 17) return true;
      if (dpr <= 1.02) return ms < 40;
      dpr = Math.max(1, dpr * 0.75);
    }
  };

  const begin = async () => {
    if (over || scene || settled) return;
    try {
      const gl = openCanvas(cv);
      if (!img.complete) await new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
      await img.decode().catch(() => undefined);
      const [made] = await Promise.all([o.load(gl, img, turn, () => { fetched = true; }), rhythm()]);
      scene = made;
      if (over) { scene.dispose(); return; }
      const from = Date.now();
      const parts = !!scene.more, able = async (at?: number) => {
        if (await rehearse(at)) return true;
        if (moved <= from || over) return false;
        // A thumb was on the page, which costs the phone something too. Ask again when it's gone.
        await still(400);
        return rehearse(at);
      };
      // The rest of a scene that comes in two parts. By then somebody may be holding the page, so it waits for them.
      const rest = async () => {
        await scene?.more?.(async () => { await turn(); await free(); });
        await free();
        if (over || !scene) return false;
        const quick = await able();
        pace.length = 0; last = 0;
        if (quick) scene.until = undefined;
        return quick;
      };
      let quick = await able(parts ? 0 : undefined);
      if (over) return;
      // The pictures have told more of the story than the first part can show, so they go on until all of it is here.
      const whole = quick && parts && s > (scene.until ?? Infinity) - 0.05;
      if (whole) { quick = await rest(); if (over) return; }
      if (!quick) { giveUp(); return; }
      // At the top it takes over from itself in the photograph, further down from the story's pictures.
      // Both are drawn from the same place in the story, so it needn't wait for the page to be at rest.
      if (s > 0.1 || opens) lift = 1;
      // The pictures may go on while it gets there, so it looks again.
      for (let i = 0, at = -1; i < 4 && s > 0.1 && Math.abs(s - at) > 0.06; i++) { at = s; await scene.reach?.(at); if (over || !scene) return; }
      draw(0.016);
      // Its first line has often been read by now. The part of the story it belongs to still takes its time.
      if (line === 0 && s < lines[0].from) since = Math.max(since, performance.now() - (lines[0].hold - 1.1) * 1000);
      settled = true;
      o.onMode('live');
      liftFrom = performance.now() + (target > 0.02 ? 0 : 700);
      wake();
      fetchPen();
      if (!parts || whole) return;
      const all = await rest();
      if (over) return;
      if (all) wake(); else giveUp();
    } catch {
      giveUp();
    }
  };

  // Everything below waits for the photograph: that comes first. Many visitors scroll within the second, so then it starts at once.
  let asking = false;
  const soon = () => { if (!early) { early = window.setTimeout(begin, 60); if (!opens) fetchPen(); show(performance.now()); } };
  const hurry = () => { if (img.complete) soon(); else if (!asking) { asking = true; img.addEventListener('load', soon, { once: true }); } };
  // What stood in for this until now lets go, and the photograph is taken over where it is.
  (window as Window & { __lean?: () => void }).__lean?.();
  if (!opens) book.style.transformOrigin = wideScreen.matches ? '0 100%' : '50% 100%';
  if (prefersStills()) giveUp();
  hurry();

  const onSize = () => { if (!opens) book.style.transformOrigin = wideScreen.matches ? '0 100%' : '50% 100%'; low(); read(); if (scene && settled) { refit(); wake(); } };
  // Safari only learned the first of these in 2020, and it has no 3D before that anyway.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onSize);
  sizes?.observe(box);
  if (!sizes) window.addEventListener('resize', onSize);
  const sight = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => {
    shown = e.isIntersecting;
    if (shown) wake(); else { s = target; show(performance.now()); } // out of sight, it needn't be played
  });
  sight?.observe(box);
  const onHide = () => { if (!document.hidden) wake(); };
  // A phone short of memory takes the canvas away, most often while the page is in the background. The pictures
  // stand in until it gives it back.
  const onLost = (e: Event) => { e.preventDefault(); gone = true; giveUp(); };
  const onBack = () => { if (over || !gone) return; gone = false; settled = false; fetched = false; begin(); };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    if (Number.isNaN(tilt.bx)) { tilt.bx = e.beta; tilt.by = e.gamma; }
    // the resting angle follows the hand slowly, so any way of holding the phone is level
    tilt.bx += (e.beta - tilt.bx) * 0.01; tilt.by += (e.gamma - tilt.by) * 0.01;
    const nx = clamp((e.beta - tilt.bx) * 0.012, -0.28, 0.28), ny = clamp((e.gamma - tilt.by) * 0.018, -0.42, 0.42);
    if (Math.abs(nx - tilt.tx) + Math.abs(ny - tilt.ty) > 0.02) wake();
    tilt.tx = nx; tilt.ty = ny;
  };
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => { if (scene && settled) { refit(); wake(); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  (['touchstart', 'touchend', 'touchcancel'] as const).forEach((n) => window.addEventListener(n, onFinger, { passive: true }));
  (['load', 'error'] as const).forEach((n) => box.addEventListener(n, onPicture, true));
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('deviceorientation', onTilt);
  scheme.addEventListener?.('change', onScheme);
  low();
  cv.addEventListener('webglcontextlost', onLost);
  cv.addEventListener('webglcontextrestored', onBack);
  read();
  near = closer(performance.now());
  // A page that comes back part of the way down starts there. One that was flicked before this ran starts at the start.
  const came = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (came && came.type !== 'navigate') s = target;
  show(performance.now());
  wake();

  return () => {
    over = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(early);
    scene?.dispose();
    sizes?.disconnect();
    sight?.disconnect();
    window.removeEventListener('resize', onSize);
    window.removeEventListener('scroll', onScroll);
    (['touchstart', 'touchend', 'touchcancel'] as const).forEach((n) => window.removeEventListener(n, onFinger));
    (['load', 'error'] as const).forEach((n) => box.removeEventListener(n, onPicture, true));
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('deviceorientation', onTilt);
    scheme.removeEventListener?.('change', onScheme);
    cv.removeEventListener('webglcontextlost', onLost);
    cv.removeEventListener('webglcontextrestored', onBack);
    doc.removeAttribute('data-quiet');
  };
}

/**
 * What a finger or a mouse does. Sideways turns the piece, or the dial at the end; up and down is left to
 * the page. A finger that has only just landed could be starting either, so nothing turns until it has
 * clearly gone sideways. One that doesn't move at all is a tap.
 */
export function fingers(hand: Hand, story: Story, root: () => HTMLElement | null, onTap?: (x: number, y: number) => void) {
  let down = 0;
  return {
    onPointerDown(e: Press<HTMLCanvasElement>) {
      const h = hand;
      h.id = e.pointerId; h.x = e.clientX; h.y = e.clientY; h.turning = false; down = performance.now();
      if (Math.abs(h.vx) > 0.5) { h.vx = 0; h.vy = 0; }
    },
    onPointerMove(e: Press<HTMLCanvasElement>) {
      const h = hand;
      if (h.id !== e.pointerId) return;
      const dx = e.clientX - h.x, dy = e.clientY - h.y;
      if (!h.turning) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        h.turning = true; h.x = e.clientX; h.y = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
        root()?.setAttribute('data-turned', '');
        h.wake();
        return;
      }
      h.x = e.clientX; h.y = e.clientY;
      if (h.onDial && story.dial) {
        // the piece in front stays under the finger: one stop is a little over half the stage
        const by = (dx / (Math.min(e.currentTarget.clientWidth, 900) * 0.62)) * story.dial.step;
        h.dial += by; h.vd = h.vd * 0.6 + by * 60 * 0.4;
      } else {
        h.yaw += dx * 0.011; h.pitch = clamp(h.pitch + dy * 0.004, -0.5, 0.5);
        h.vx = h.vx * 0.6 + dx * 0.011 * 60 * 0.4; h.vy = 0;
      }
      h.wake();
    },
    onPointerUp(e: Press<HTMLCanvasElement>) { end(e, true); },
    onPointerCancel(e: Press<HTMLCanvasElement>) { end(e, false); },
  };
  function end(e: Press<HTMLCanvasElement>, lifted: boolean) {
    const h = hand;
    if (h.id !== e.pointerId) return;
    if (h.turning && h.onDial && story.dial) h.stop = Math.round((h.dial + h.vd * 0.15) / story.dial.step) * story.dial.step;
    h.vx = h.turning && !h.onDial ? clamp(h.vx, -14, 14) : 0;
    if (!h.turning && lifted && performance.now() - down < 500) onTap?.(e.clientX, e.clientY);
    h.id = -1; h.turning = false; h.wake();
  }
}
