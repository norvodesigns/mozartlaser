'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type PointerEvent as Press, type Ref } from 'react';
import { useCart } from '@/components/CartProvider';
import { countShop } from '@/lib/count';
import { Said } from './Said';
import { SCROLL } from './beats';
import { fetchPictures, openCanvas } from './start';
import type { BookmarkScene, Layout } from './bookmark-scene';

export type Buyable = {
  name: string;
  checkoutName: string;
  price: number;
  priceId: string | null;
  slug: string;
};

const FILES = '/three-d/adventurers-bookmark';
const HELD = '/products/adventurers-bookmark/held-view.png';

/**
 * What is said along the way, and from where to where in the story. One line at a time, in the
 * air the picture leaves above the piece. The phrase in a list is the one the laser writes. `on`
 * is what lies behind it: the dark of the bench, the evening sky, or paper. `hold` is how long,
 * in seconds, it takes to read: the story doesn't go on without it, however hard the page is flicked.
 */
const LINES: { from: number; to: number; hold: number; on: 'bench' | 'sky' | 'paper'; words: (string | [string])[] }[] = [
  { from: 0.5, to: 0.92, hold: 1.4, on: 'bench', words: ['It starts as plain', ['wood.']] },
  { from: 0.92, to: 2.04, hold: 1.7, on: 'bench', words: ['The laser burns every', ['line.']] },
  { from: 2.28, to: 2.66, hold: 1.4, on: 'sky', words: ['You don’t just read a', ['book.']] },
  { from: 2.66, to: 3.14, hold: 1.6, on: 'sky', words: ['You go', ['live in it'], 'a while.'] },
  { from: 3.46, to: 4.2, hold: 1.5, on: 'paper', words: ['Come back to something', ['real.']] },
  { from: 4.2, to: 99, hold: 0, on: 'paper', words: ['It keeps your', ['place.']] },
];
/** The most of the story that goes by in a second: onwards between two lines, and on the way back up. */
const ONWARDS = 1.4, BACK = 3.4;
/**
 * How long, in milliseconds, the story waits at its start for the 3D when somebody scrolls before it is
 * ready: a moment while its files are still on their way, longer once they're here and it's being set up.
 * After that the pictures tell the story, until the 3D takes over from them wherever the story has got to.
 */
const FETCHING = 1000, SETTING_UP = 2600;
/** The photograph answers the first turn of the wheel, whatever the 3D is doing. The same as in stage-engine, and in LEAN in page-bits. */
const NEAR = 0.18, NEAR_WIDE = 0.26, SOON = 0.22;

/**
 * The same story for a phone that can't run the 3D, and from where each picture is shown. A
 * number is the 3D scene itself, drawn ahead of time at a moment the words above it are true of.
 */
const PICTURES: { from: number; still: 1 | 2 | 3 | 'held' | 'book' }[] = [
  { from: 0.4, still: 1 }, { from: 0.92, still: 2 }, { from: 2.16, still: 3 }, { from: 3.36, still: 'held' }, { from: 4.2, still: 'book' },
];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** The place in the story for so many screens scrolled. */
const placeAt = (screens: number) => {
  let i = 1;
  while (i < SCROLL.length - 1 && screens > SCROLL[i][0]) i++;
  const [x0, y0] = SCROLL[i - 1], [x1, y1] = SCROLL[i];
  return y0 + (y1 - y0) * clamp((screens - x0) / (x1 - x0));
};
/** The scene's opening is a camera setting off slowly, so the first bit of a scroll skips most of that. */
const ahead = (s: number) => s + 0.09 * smooth(0, 0.05, s) * (1 - smooth(0.08, 0.4, s));
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/**
 * The photograph on the book (products/adventurers-bookmark/display.jpg). The 3D piece starts
 * exactly where the real one lies in it. It is cut to size ahead of time: Next would do that on
 * a visitor's first request, and this is the picture the whole first screen waits for.
 */
function Book({ alt, at }: { alt: string; at?: Ref<HTMLImageElement> }) {
  const sizes = '(min-width: 961px) 42vw, max(88vw, 50vh)';
  return (
    <picture>
      <source type="image/avif" srcSet={`${FILES}/book-828.avif 828w, ${FILES}/book-1080.avif 1080w`} sizes={sizes} />
      <source type="image/webp" srcSet={`${FILES}/book-1080.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={at} src={`${FILES}/book-750.jpg`} alt={alt} width={1125} height={2000} decoding={at ? 'async' : 'sync'} draggable={false} {...(at ? { fetchPriority: 'high' as const } : null)} />
    </picture>
  );
}

/** One moment of the 3D scene as a picture, cut for a phone and for a wide screen. */
function Drawn({ n }: { n: number }) {
  const wide = '(min-width: 961px)';
  const file = `${FILES}/story-${n}`;
  return (
    <picture>
      <source media={wide} type="image/avif" srcSet={`${file}-wide.avif`} />
      <source media={wide} type="image/webp" srcSet={`${file}-wide.webp`} />
      <source media={wide} srcSet={`${file}-wide.jpg`} />
      <source type="image/avif" srcSet={`${file}.avif`} />
      <source type="image/webp" srcSet={`${file}.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${file}.jpg`} alt="" decoding="sync" draggable={false} />
    </picture>
  );
}

/**
 * A browser without `svh` can't say in CSS how much of a full-height stage its own bars cover,
 * so it is measured. BookmarkPage does the same in a script before the first paint.
 */
function measureLow(story: HTMLElement, stage: HTMLElement) {
  if (window.CSS && CSS.supports && CSS.supports('height', '1svh')) return;
  if (window.pageYOffset > 40) return; // the bars fold away on scrolling; the first screen is what matters
  story.style.setProperty('--low', Math.max(0, stage.clientHeight - window.innerHeight) + 'px');
}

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
 * The first screen of the Adventurer's Bookmark and the story under it.
 *
 * The first screen is an ordinary photograph, the name, the price and the button, and it
 * works before (and without) any of the rest. The 3D piece is fetched after that, fades in
 * on top of itself in the photograph, and is then moved by scrolling. It gets ready while the
 * page is being scrolled too: most visitors start at once and never stop. Every phone gets the
 * same markup, so nothing on the page shifts whichever way it goes.
 *
 * `counted` is off on the preview address: only the product's own page counts visits.
 */
export function BookmarkStage({
  item,
  priceLine,
  shippingLine,
  counted,
}: {
  item: Buyable;
  priceLine: string;
  shippingLine: string;
  counted: boolean;
}) {
  const { add } = useCart();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const hand = useRef({ yaw: 0, pitch: 0, vx: 0, vy: 0, x: 0, y: 0, id: -1, turning: false, wake: () => {} });
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(0); // how many of the pictures have been asked for

  useEffect(() => {
    const el = root.current as HTMLDivElement;
    const box = stage.current as HTMLDivElement;
    const cv = canvas.current as HTMLCanvasElement;
    const img = photo.current as HTMLImageElement;
    const doc = document.documentElement;
    const drag = hand.current;

    let scene: BookmarkScene | null = null;
    let layout: Layout | null = null;
    let over = false;
    let settled = false; // the 3D is on screen, or has been ruled out
    let fetched = false; // its files are here
    let began = 0; // when the page was first scrolled
    let near = 1; // how much closer the photograph has moved
    let screens = 0; // how far the page has gone, in screens
    let lies = { x: 0, y: 0, w: 0, h: 0 }; // where the photograph is before it moves
    let early = 0; // the photograph is in, and the rest has been sent for
    let shown = true;
    let raf = 0;
    let s = 0; // the place in the story on screen
    let target = 0; // the place that has been scrolled to
    let speed = ONWARDS;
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
    const panel = part('.stage__panel'), fade = part('.stage__fade'), book = part('.stage__photo');
    const words = [...box.querySelectorAll<HTMLElement>('.said')];
    const wideScreen = window.matchMedia('(min-width: 961px)'), calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ready = new WeakSet<Element>(); // pictures that have been fetched and unpacked
    const quiet = (on: boolean) => doc.toggleAttribute('data-quiet', on);

    const low = () => measureLow(el, box);
    const pictures = () => [...box.querySelectorAll<HTMLElement>('.still')];
    const live = () => scene !== null && settled;
    const waits = (now: number) => !settled && s === 0 && began > 0 && now - began < (fetched ? SETTING_UP : FETCHING);
    const has = (i: number, all = pictures()) => !!all[i] && ready.has(all[i]);
    const reached = (place: number) => { let up = PICTURES.length - 1; while (up >= 0 && place < PICTURES[up].from) up--; return up; };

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
    const ask = (n: number) => { if (n > wanted) { wanted = Math.min(n, PICTURES.length); setStills(wanted); } };

    /** Puts the words and pictures for the place in the story on screen. */
    const show = (now: number) => {
      // Set on the two things that move, not as a variable on the whole story: that would make
      // the browser work out every style in it again on each step of a scroll.
      const gone = smooth(0, 0.34, Math.max(s, target));
      panel.style.opacity = String(Math.max(0, 1 - gone * 1.8));
      panel.style.transform = `translate3d(0, ${(gone * (wideScreen.matches ? -64 : 48)).toFixed(1)}px, 0)`;
      fade.style.opacity = String(Math.max(0, 1 - gone * 1.4));
      // A picture takes over once it has arrived; until then the one before it stays.
      const all = pictures(), due = reached(s);
      let up = due;
      while (up >= 0 && !has(up, all)) up--;
      // The next picture is fetched while this one is being looked at, and no sooner. Until the 3D is
      // ruled out, that goes by the story and not by the scroll: they share one line with its files.
      if (!live() && (early || s > 0)) ask(reached(settled ? target : s) + 2);
      all.forEach((w, i) => w.toggleAttribute('data-on', i <= up && i >= up - 1));
      // A line belongs to its picture, so it waits for it. And on a long way back up they would
      // only flicker past, so they stay away until it is nearly there.
      let at = (up < due && !live()) || s - target > 0.3 ? -1 : LINES.findIndex((c) => s >= c.from && s < c.to);
      // The first line doesn't wait for the 3D. It stands on the page's own colour until the scene has got to it.
      const first = LINES[0], sooner = at < 0 && s < first.from && target >= first.from * 0.6 && (waits(now) || line === 0);
      if (sooner) at = 0;
      el.toggleAttribute('data-early', sooner && s < first.from - 0.04);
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
      // The 3D starts from wherever this has left the photograph.
      const goal = closer(now);
      near += (goal - near) * (1 - Math.exp(-dt * 22));
      if (Math.abs(goal - near) < 0.0004) near = goal;
      book.style.transform = near === 1 ? '' : `scale(${near.toFixed(4)})`;
      if (waits(now)) return;
      const from = s, said = LINES[line], left = said ? said.hold - (now - since) / 1000 : 0;
      const reading = target > s && left > 0, next = reached(s) + 1;
      const most = target < s ? BACK : reading ? Math.min(ONWARDS, (said.to - s) / Math.max(left, 0.05)) : ONWARDS;
      speed += (most - speed) * (1 - Math.exp(-dt * 9));
      s += clamp((target - s) * (1 - Math.exp(-dt * 14)), -speed * dt, speed * dt);
      if (reading) s = Math.min(s, said.to - 0.001);
      // Without the 3D it goes no further than the pictures that have arrived.
      if (!live() && next < PICTURES.length && !has(next)) s = Math.min(s, PICTURES[next].from - 0.001);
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
      screens = (-top / run) * SCROLL[SCROLL.length - 1][0];
      target = placeAt(screens);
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
    drag.wake = wake;

    // ---------------------------------------------------------------- the 3D side

    const measure = () => {
      const w = box.clientWidth, h = box.clientHeight;
      const f = book.getBoundingClientRect(), b = box.getBoundingClientRect();
      // where it would be if it hadn't come closer
      const k = f.width / (book.offsetWidth || f.width), sure = Math.abs(k - 1) < 0.002 ? 1 : k, pw = f.width / sure, ph = f.height / sure;
      const p = lies = { x: f.left - b.left + (wideScreen.matches ? 0 : (f.width - pw) / 2), y: f.bottom - b.top - ph, w: pw, h: ph };
      const paper = getComputedStyle(doc).getPropertyValue('--surface').trim();
      const air = part('.stage__air').offsetHeight;
      if (wideScreen.matches) {
        // the piece on the left, the words in the empty room to the right of it
        const side = w * 0.58;
        layout = {
          w, h, photo: p, close: { x: 0, y: 0, w: side, h }, lens: h * 0.95, air: 0,
          hero: { x: 0, y: h * 0.13, w: p.w, h: h * 0.82 },
          room: { x: side * 0.1, y: h * 0.12, w: side * 0.8, h: h * 0.76 },
          paper: [0, 0, 0],
        };
      } else {
        // between the line of words and the bar with the button
        const seen = h - air - part('.stage__floor').offsetHeight;
        layout = {
          w, h, photo: p, close: { x: 0, y: air * 0.75, w, h: h - air * 0.75 }, lens: seen * 1.4, air,
          hero: { x: 0, y: 76, w, h: panel.offsetTop - 84 },
          room: { x: 0, y: air + seen * 0.02, w, h: seen * 0.94 },
          paper: [0, 0, 0],
        };
      }
      return paper;
    };
    let toLinear: (hex: string) => [number, number, number];
    const fit = () => {
      if (!scene) return;
      const paper = measure();
      const l = layout as Layout;
      l.paper = toLinear(/^#[0-9a-f]{6}$/i.test(paper) ? paper : '#faf7f2');
      scene.resize(cv, l, dpr);
    };
    /** Resizing wipes the canvas, so it is drawn again before the screen can show it empty. */
    const refit = () => { fit(); draw(0); };
    const draw = (dt: number) => {
      // the photograph in the scene stands as close as the one on the page
      if (layout) layout.photo = { x: lies.x - (wideScreen.matches ? 0 : (lies.w * (near - 1)) / 2), y: lies.y - lies.h * (near - 1), w: lies.w * near, h: lies.h * near };
      scene?.frame(ahead(s), dt, {
        yaw: drag.yaw, pitch: drag.pitch, tiltX: tilt.x, tiltY: tilt.y, lift,
      });
    };

    const giveUp = () => {
      if (over) return;
      cancelAnimationFrame(raf);
      raf = 0;
      scene?.dispose();
      scene = null;
      if (!settled && counted) countShop('three_d_fallback', item.slug);
      settled = true;
      setMode('stills');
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
      if (!scene || !settled) { if (shown && (s !== target || near !== closer(now))) raf = requestAnimationFrame(tick); return; }
      if (liftFrom && (now > liftFrom || target > 0.02)) lift = Math.min(1, lift + dt / (target > 0.03 ? 0.6 : 2.3));

      if (!drag.turning) {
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

      const resting = s === target && lift >= 1 && !drag.turning && now - touched > 14000;
      if (shown && !document.hidden && !resting) raf = requestAnimationFrame(tick);
    }

    const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
    const rhythm = async () => {
      const empty: number[] = [];
      for (let i = 0, was = await frame(); i < 7; i++) { const now = await frame(); empty.push(now - was); was = now; }
      beat = clamp(middle(empty), 16.7, 34);
    };
    /** A few hidden frames show how fast this phone really is, before anything changes on screen. */
    const rehearse = async () => {
      const most = Math.sqrt((wideScreen.matches ? 2.6e6 : 1.5e6) / (box.clientWidth * box.clientHeight));
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, most));
      for (;;) {
        fit();
        // Nothing is on screen yet, so the browser won't hold us back when we're slow: time the drawing itself.
        const work: number[] = [];
        for (let i = 0; i < 6; i++) {
          await frame();
          if (over || !scene) return false;
          const from = performance.now();
          draw(0.016);
          scene.finish();
          if (i > 1) work.push(performance.now() - from);
          if (i === 1 && performance.now() - from > 160) return false;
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
        const files = fetchPictures(img);
        files.then(() => { fetched = true; }, () => undefined);
        const [lib] = await Promise.all([import('./bookmark-scene'), rhythm()]);
        if (over) return;
        toLinear = lib.hex;
        scene = await lib.BookmarkScene.load(gl, files, turn);
        if (over) { scene.dispose(); return; }
        const from = Date.now();
        let quick = await rehearse();
        if (!quick && moved > from && !over) {
          // A thumb was on the page, which costs the phone something too. Ask again when it's gone.
          await still(400);
          quick = await rehearse();
        }
        if (over) return;
        if (!quick) { giveUp(); return; }
        // At the top it takes over from itself in the photograph, further down from the story's pictures.
        // Both are drawn from the same place in the story, so it needn't wait for the page to be at rest.
        if (s > 0.1) lift = 1;
        draw(0.016);
        // Its first line has often been read by now. The part of the story it belongs to still takes its time.
        if (line === 0 && s < LINES[0].from) since = Math.max(since, performance.now() - (LINES[0].hold - 1.1) * 1000);
        settled = true;
        setMode('live');
        if (counted) countShop('three_d_ready', item.slug);
        liftFrom = performance.now() + (target > 0.02 ? 0 : 700);
        wake();
      } catch {
        giveUp();
      }
    };

    // Everything below waits for the photograph: that comes first. Many visitors scroll within the second, so then it starts at once.
    let asking = false;
    const soon = () => { if (!early) { early = window.setTimeout(begin, 60); fetchPen(); show(performance.now()); } };
    const hurry = () => { if (img.complete) soon(); else if (!asking) { asking = true; img.addEventListener('load', soon, { once: true }); } };
    // What stood in for this until now lets go, and the photograph is taken over where it is.
    (window as Window & { __lean?: () => void }).__lean?.();
    const held = () => { book.style.transformOrigin = wideScreen.matches ? '0 100%' : '50% 100%'; };
    held();
    if (prefersStills()) giveUp();
    hurry();

    const onSize = () => { held(); low(); read(); if (scene && settled) { refit(); wake(); } };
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
    const onLost = (e: Event) => { e.preventDefault(); giveUp(); };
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
      doc.removeAttribute('data-quiet');
    };
  }, [counted, item.slug]);

  // The photographs arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  // Sideways turns the piece; up and down is left to the page. A finger that has only just landed
  // could be starting either, so nothing turns until it has clearly gone sideways.
  const press = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    h.id = e.pointerId; h.x = e.clientX; h.y = e.clientY; h.turning = false;
    if (Math.abs(h.vx) > 0.5) { h.vx = 0; h.vy = 0; }
  };
  const move = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    if (h.id !== e.pointerId) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (!h.turning) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      h.turning = true; h.x = e.clientX; h.y = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
      root.current?.setAttribute('data-turned', '');
      h.wake();
      return;
    }
    h.x = e.clientX; h.y = e.clientY;
    h.yaw += dx * 0.011; h.pitch = clamp(h.pitch + dy * 0.004, -0.5, 0.5);
    h.vx = h.vx * 0.6 + dx * 0.011 * 60 * 0.4; h.vy = 0;
    h.wake();
  };
  const release = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    if (h.id !== e.pointerId) return;
    h.vx = h.turning ? clamp(h.vx, -14, 14) : 0;
    h.id = -1; h.turning = false; h.wake();
  };

  const [first, ...rest] = item.name.split(' ').reverse();
  const title = <>{rest.reverse().join(' ')} <em>{first}</em></>;
  const buy = () => add(item);

  return (
    <div className="story" ref={root} data-mode={mode}>
      <div className="stage" ref={stage}>
        <div className="stage__photo">
          <Book
            at={photo}
            alt={`${item.name} lying in an open book: a mountain, map contours and a compass engraved in warm brown poplar.`}
          />
        </div>

        {stills ? (
          <div className="stage__stills" aria-hidden="true">
            {PICTURES.slice(0, stills).map((c) => (
              <div key={c.still} className={`still still--${c.still}`}>
                {c.still === 'held' ? <Image src={HELD} alt="" width={567} height={1008} sizes="(min-width: 961px) 36vw, 72vw" loading="eager" decoding="sync" />
                  : c.still === 'book' ? <Book alt="" /> : <Drawn n={c.still} />}
              </div>
            ))}
          </div>
        ) : null}

        <canvas
          ref={canvas}
          className="stage__canvas"
          aria-hidden="true"
          onPointerDown={press}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        />
        <p className="stage__hint" aria-hidden="true">Drag to turn it</p>

        <div className="stage__words" id="made">
          {LINES.map((c) => <Said key={c.from} words={c.words} on={c.on} />)}
        </div>
        <div className="stage__air" aria-hidden="true" />
        <div className="stage__floor" aria-hidden="true" />

        <div className="stage__fade" aria-hidden="true" />
        <div className="stage__panel">
          <h1>{title}</h1>
          <div className="stage__buy">
            <p><b>{priceLine}</b> {shippingLine}</p>
            <button type="button" className="btn" onClick={buy}>Add to cart</button>
          </div>
          <p className="stage__line">Finished by hand in California. Ships in 3–5 days.</p>
        </div>
      </div>

      <div className="buybar">
        <div className="wrap buybar__in">
          <p><span>{item.name}</span><b>{priceLine}</b> {shippingLine}</p>
          <button type="button" className="btn" onClick={buy}>Add to cart</button>
        </div>
      </div>
    </div>
  );
}
