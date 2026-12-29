'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type PointerEvent as Press, type Ref } from 'react';
import { useCart } from '@/components/CartProvider';
import { countShop } from '@/lib/count';
import { Said } from './Said';
import { BEATS } from './beats';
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
 * What is said at each part of the story, and from where to where it is on screen (in screens
 * scrolled). A phrase in a list is the one the laser writes. `still` is its picture for a phone
 * that can't run the 3D: a number is the 3D scene itself, drawn ahead of time at that moment,
 * so the words are always true of what's shown.
 */
const CHAPTERS: { from: number; to: number; still: 1 | 2 | 3 | 'held' | 'book'; lines: (string | [string])[][]; note?: string }[] = [
  { from: 0.4, to: 1.02, still: 1, lines: [['It starts as'], ['plain', ['wood.']]], note: 'One piece at a time, at one workbench.' },
  { from: 1.02, to: 2.16, still: 2, lines: [['The laser burns'], ['in every', ['line.']]], note: 'Then it is sanded and finished by hand.' },
  { from: 2.16, to: 3.1, still: 3, lines: [['You don’t just read a book.'], ['You go', ['live in it'], 'a while.']] },
  { from: 3.36, to: 4.2, still: 'held', lines: [['Then you come back'], ['to something', ['real.']]], note: 'Natural poplar and a navy tassel.' },
  { from: 4.2, to: 99, still: 'book', lines: [['And it keeps'], ['your', ['place.']]] },
];

/** The page of words is in from the first of these to the second, steps out for the mountain, and is back by the last. */
const PAGE = { in: [0.1, 0.42], out: [2.72, 2.98], back: [3.24, 3.48] } as const;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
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
 * on top of itself in the photograph, and is then moved by scrolling. Every phone gets the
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
    let shown = true;
    let raf = 0;
    let s = 0;
    let target = 0;
    let lift = 0;
    let liftFrom = 0;
    let last = 0;
    let touched = performance.now();
    let dpr = 1;
    let lowest = false;
    let beat = 16.7; // how often this screen refreshes: 33 ms on a phone saving its battery
    let covered = false; // the page of words is all the way in
    let finger = false;
    let moved = 0; // when the page last scrolled
    let before: { dpr: number; ms: number } | null = null;
    const pace: number[] = [];
    const tilt = { x: 0, y: 0, tx: 0, ty: 0, bx: NaN, by: NaN };

    // ---------------------------------------------------------------- the page's side

    const part = (name: string) => box.querySelector(name) as HTMLElement;
    const panel = part('.stage__panel'), fade = part('.stage__fade'), page = part('.stage__page');
    const words = [...box.querySelectorAll<HTMLElement>('.said')];
    const wideScreen = window.matchMedia('(min-width: 961px)');
    const ready = new WeakSet<Element>(); // pictures that have been fetched and unpacked
    const quiet = (on: boolean) => doc.toggleAttribute('data-quiet', on);

    const low = () => measureLow(el, box);
    const read = () => {
      const top = el.getBoundingClientRect().top;
      const run = el.offsetHeight - box.clientHeight;
      target = clamp((-top / run) * BEATS.end, 0, BEATS.end);
      // Set on the three things that move, not as a variable on the whole story: that would make
      // the browser work out every style in it again on each step of a scroll.
      const gone = smooth(0.05, 0.4, target);
      if (target > 0.02) el.setAttribute('data-ready', '');
      panel.style.opacity = String(Math.max(0, 1 - gone * 1.8));
      panel.style.transform = `translate3d(0, ${(gone * (wideScreen.matches ? -64 : 48)).toFixed(1)}px, 0)`;
      fade.style.opacity = String(Math.max(0, 1 - gone * 1.4));
      const sheet = smooth(PAGE.in[0], PAGE.in[1], target) * (1 - smooth(PAGE.out[0], PAGE.out[1], target) + smooth(PAGE.back[0], PAGE.back[1], target));
      covered = sheet > 0.999;
      const off = ((1 - sheet) * 101).toFixed(2);
      page.style.transform = wideScreen.matches ? `translate3d(${off}%, 0, 0)` : `translate3d(0, -${off}%, 0)`;
      el.toggleAttribute('data-past', target > 0.3);
      const at = CHAPTERS.findIndex((c) => target >= c.from && target < c.to);
      words.forEach((w, i) => w.toggleAttribute('data-on', i === at));
      // A picture takes over once it has arrived; until then the one before it stays.
      const pictures = [...box.querySelectorAll<HTMLElement>('.still')];
      let up = CHAPTERS.length - 1;
      while (up >= 0 && target < CHAPTERS[up].from) up--;
      const reached = up;
      while (up >= 0 && !(pictures[up] && ready.has(pictures[up]))) up--;
      pictures.forEach((w, i) => w.toggleAttribute('data-on', i <= up && i >= up - 1));
      // The menu bar would sit on the words, so it steps aside for as long as the story lasts.
      quiet(target > 0.05 && -top < run + 40);
      // The next picture is fetched while this one is being looked at, and no sooner.
      if (!scene || !settled) setStills((n) => Math.max(n, Math.min(CHAPTERS.length, reached + 2)));
    };
    const wake = () => {
      touched = performance.now();
      if (scene && settled && !raf && shown && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); }
    };
    const onScroll = () => { moved = Date.now(); read(); wake(); };
    // Older Safari can leave a picture blank if it is first shown while still being unpacked.
    const onPicture = (e: Event) => {
      const holder = (e.target as Element).closest('.still');
      if (!holder) return;
      const done = () => { ready.add(holder); read(); };
      const pic = e.target as HTMLImageElement;
      if (pic.decode) pic.decode().then(done, done); else done();
    };
    const onFinger = (e: TouchEvent) => { finger = e.touches.length > 0; moved = Date.now(); };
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
      const f = part('.stage__photo').getBoundingClientRect(), b = box.getBoundingClientRect();
      const p = { x: f.left - b.left, y: f.top - b.top, w: f.width, h: f.height };
      const paper = getComputedStyle(doc).getPropertyValue('--surface').trim();
      if (wideScreen.matches) {
        const side = page.offsetLeft, open = { x: 0, y: 0, w: side, h };
        layout = {
          w, h, photo: p, close: open, open, lens: h * 0.95,
          hero: { x: 0, y: h * 0.13, w: p.w, h: h * 0.82 },
          room: { x: side * 0.1, y: h * 0.12, w: side * 0.8, h: h * 0.76 },
          paper: [0, 0, 0],
        };
      } else {
        // between the page of words and the bar with the button
        const y = page.offsetHeight, seen = h - y - part('.stage__floor').offsetHeight;
        layout = {
          w, h, photo: p, close: { x: 0, y, w, h: h - y }, open: { x: 0, y, w, h: h - y }, lens: seen * 1.4,
          hero: { x: 0, y: 76, w, h: panel.offsetTop - 84 },
          room: { x: 0, y: y + seen * 0.05, w, h: seen * 0.9 },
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
      scene?.frame(s, dt, {
        yaw: drag.yaw, pitch: drag.pitch, tiltX: tilt.x, tiltY: tilt.y, lift, covered,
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
    };

    function tick(now: number) {
      raf = 0;
      if (!scene || over) return;
      const gap = last ? now - last : 16;
      last = now;
      const dt = Math.min(gap, 50) / 1000;

      s += (target - s) * (1 - Math.exp(-dt * 10));
      if (Math.abs(target - s) < 0.0004) s = target;
      if (liftFrom && now > liftFrom) lift = Math.min(1, lift + dt / (target > 0.1 ? 0.8 : 2.3));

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

    /** A few hidden frames show how fast this phone really is, before anything changes on screen. */
    const rehearse = async () => {
      const most = Math.sqrt((wideScreen.matches ? 2.6e6 : 1.5e6) / (box.clientWidth * box.clientHeight));
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, most));
      const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
      const empty: number[] = [];
      for (let i = 0, was = await frame(); i < 7; i++) { const now = await frame(); empty.push(now - was); was = now; }
      beat = clamp(middle(empty), 16.7, 34);
      for (;;) {
        await still();
        fit();
        // Nothing is on screen yet, so the browser won't hold us back when we're slow: time the drawing itself.
        const work: number[] = [];
        for (let i = 0; i < 7; i++) {
          await still();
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
      if (prefersStills()) { giveUp(); return; }
      try {
        if (!img.complete) await new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
        await img.decode().catch(() => undefined);
        const lib = await import('./bookmark-scene');
        if (over) return;
        toLinear = lib.hex;
        scene = await lib.BookmarkScene.load(cv, img, still);
        if (over) { scene.dispose(); return; }
        if (!(await rehearse())) { giveUp(); return; }
        // It takes over from the photograph, or from the story's pictures, only while the page is at rest.
        do {
          await still(260);
          if (over) return;
          s = target;
          if (target > 0.1) lift = 1;
          draw(0.016);
        } while (finger || Date.now() - moved < 200);
        settled = true;
        setMode('live');
        if (counted) countShop('three_d_ready', item.slug);
        liftFrom = performance.now() + (target > 0.1 ? 0 : 700);
        wake();
      } catch {
        giveUp();
      }
    };

    // Everything below waits for the page itself: the photograph, the name and the button come first.
    let early = 0;
    const soon = () => { if (!early) { early = window.setTimeout(begin, 120); el.setAttribute('data-ready', ''); setStills((n) => Math.max(n, 1)); } };
    const idle = () => {
      const w = window as Window & { requestIdleCallback?: (f: () => void, o: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(soon, { timeout: 1200 }); else window.setTimeout(soon, 300);
    };
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });

    const onSize = () => { low(); read(); if (scene && settled) { refit(); wake(); } };
    // Safari only learned the first of these in 2020, and it has no 3D before that anyway.
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onSize);
    sizes?.observe(box);
    if (!sizes) window.addEventListener('resize', onSize);
    const near = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(); });
    near?.observe(box);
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
    box.addEventListener('load', onPicture, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('deviceorientation', onTilt);
    scheme.addEventListener?.('change', onScheme);
    low();
    cv.addEventListener('webglcontextlost', onLost);
    read();

    return () => {
      over = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(early);
      scene?.dispose();
      sizes?.disconnect();
      near?.disconnect();
      window.removeEventListener('resize', onSize);
      window.removeEventListener('load', idle);
      window.removeEventListener('scroll', onScroll);
      (['touchstart', 'touchend', 'touchcancel'] as const).forEach((n) => window.removeEventListener(n, onFinger));
      box.removeEventListener('load', onPicture, true);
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
            {CHAPTERS.slice(0, stills).map((c) => (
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

        <div className="stage__page" id="made">
          {CHAPTERS.map((c) => <Said key={c.still} lines={c.lines} note={c.note} />)}
        </div>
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
