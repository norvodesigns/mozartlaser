'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type PointerEvent as Press, type Ref } from 'react';
import { useCart } from '@/components/CartProvider';
import { countShop } from '@/lib/count';
import { BEATS } from './beats';
import type { BookmarkScene, Layout } from './bookmark-scene';

export type Buyable = {
  name: string;
  checkoutName: string;
  price: number;
  priceId: string | null;
  slug: string;
};

const HELD = '/products/adventurers-bookmark/held-view.png';

/** What is said at each part of the story, and from where to where it is on screen (in screens scrolled). */
const CHAPTERS = [
  { from: 0.46, to: 1.0, tone: 'dark', still: 'grain' },
  { from: 1.08, to: 1.98, tone: 'dark', still: 'lines' },
  { from: 2.56, to: 3.16, tone: 'dark', still: 'summit' },
  { from: 3.5, to: 4.14, tone: 'light', still: 'held' },
  { from: 4.34, to: 99, tone: 'light', still: 'book' },
] as const;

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
  const file = '/three-d/adventurers-bookmark/book';
  return (
    <picture>
      <source type="image/avif" srcSet={`${file}-828.avif 828w, ${file}-1080.avif 1080w`} sizes="(min-width: 961px) 42vw, max(88vw, 50vh)" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={at} src={`${file}-1080.webp`} alt={alt} width={1125} height={2000} fetchPriority={at ? 'high' : 'auto'} decoding="async" draggable={false} />
    </picture>
  );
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
  const hand = useRef({ yaw: 0, pitch: 0, vx: 0, vy: 0, x: 0, y: 0, id: -1, wake: () => {} });
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(false);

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
    let before: { dpr: number; ms: number } | null = null;
    const pace: number[] = [];
    const tilt = { x: 0, y: 0, tx: 0, ty: 0, bx: NaN, by: NaN };

    // ---------------------------------------------------------------- the page's side

    let lastY = window.scrollY;
    let run = 0;
    const quiet = (on: boolean) => doc.toggleAttribute('data-quiet', on);

    const read = () => {
      const top = el.getBoundingClientRect().top;
      const unit = (el.offsetHeight - box.clientHeight) / BEATS.end;
      target = clamp(-top / unit, 0, BEATS.end);
      el.style.setProperty('--gone', String(smooth(0.05, 0.4, target)));
      el.toggleAttribute('data-past', target > 0.3);
      el.querySelectorAll<HTMLElement>('[data-chapter]').forEach((m) => {
        const c = CHAPTERS[Number(m.dataset.chapter)];
        m.toggleAttribute('data-on', target >= c.from && target < c.to);
      });
      const y = window.scrollY;
      run = Math.sign(y - lastY) === Math.sign(run) ? run + y - lastY : y - lastY;
      lastY = y;
      if (target <= 0.05 || top < -(el.offsetHeight - box.clientHeight) - 40 || run < -30) quiet(false);
      else if (run > 6) quiet(true);
      if (target > 0.25 && !settled) setStills(true);
    };
    const wake = () => {
      touched = performance.now();
      if (scene && settled && !raf && shown && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); }
    };
    const onScroll = () => { read(); wake(); };
    drag.wake = wake;

    // ---------------------------------------------------------------- the 3D side

    const measure = () => {
      const w = box.clientWidth, h = box.clientHeight;
      const wide = window.matchMedia('(min-width: 961px)').matches;
      const f = (box.querySelector('.stage__photo') as HTMLElement).getBoundingClientRect(), b = box.getBoundingClientRect();
      const p = { x: f.left - b.left, y: f.top - b.top, w: f.width, h: f.height };
      const panel = (box.querySelector('.stage__panel') as HTMLElement).offsetTop;
      const paper = getComputedStyle(doc).getPropertyValue('--surface').trim();
      layout = wide
        ? {
            w, h, photo: p, close: p,
            hero: { x: 0, y: h * 0.13, w: p.w, h: h * 0.82 },
            room: { x: w * 0.1, y: h * 0.12, w: w * 0.44, h: h * 0.76 },
            paper: [0, 0, 0],
          }
        : {
            w, h, photo: p, close: { x: 0, y: h * 0.15, w, h: h * 0.85 },
            hero: { x: 0, y: 76, w, h: panel - 84 },
            room: { x: 0, y: h * 0.27, w, h: h * 0.61 },
            paper: [0, 0, 0],
          };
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
    const draw = (dt: number) => {
      scene?.frame(s, dt, {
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
      setStills(true);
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

      if (drag.id < 0) {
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
          dpr = before.dpr; beat = Math.max(beat, Math.min(ms, 34)); lowest = true; before = null; fit();
        } else if (!lowest && ms > beat + 9) {
          const next = Math.max(1, dpr * 0.8);
          if (next < dpr - 0.02) { before = { dpr, ms }; dpr = next; fit(); } else lowest = true;
        } else {
          before = null;
          if (ms > 60) { giveUp(); return; }
        }
      }

      const resting = s === target && lift >= 1 && drag.id < 0 && now - touched > 14000;
      if (shown && !document.hidden && !resting) raf = requestAnimationFrame(tick);
    }

    /** A few hidden frames show how fast this phone really is, before anything changes on screen. */
    const rehearse = async () => {
      const wide = window.matchMedia('(min-width: 961px)').matches;
      const most = Math.sqrt((wide ? 2.6e6 : 1.5e6) / (box.clientWidth * box.clientHeight));
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, most));
      const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
      const empty: number[] = [];
      for (let i = 0, was = await frame(); i < 7; i++) { const now = await frame(); empty.push(now - was); was = now; }
      beat = clamp(middle(empty), 16.7, 34);
      for (;;) {
        fit();
        // Nothing is on screen yet, so the browser won't hold us back when we're slow: time the drawing itself.
        const work: number[] = [];
        for (let i = 0; i < 7; i++) {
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
        scene = await lib.BookmarkScene.load(cv, img);
        if (over) { scene.dispose(); return; }
        s = target;
        if (target > 0.1) lift = 1;
        if (!(await rehearse())) { giveUp(); return; }
        s = target;
        draw(0.016);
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
    const soon = () => { if (!early) early = window.setTimeout(begin, 120); };
    const idle = () => {
      const w = window as Window & { requestIdleCallback?: (f: () => void, o: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(soon, { timeout: 1200 }); else window.setTimeout(soon, 300);
    };
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
    window.addEventListener('touchstart', soon, { once: true, passive: true });

    const sizes = new ResizeObserver(() => { read(); if (scene && settled) { fit(); wake(); draw(0); } });
    sizes.observe(box);
    const near = new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(); });
    near.observe(box);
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
    const onScheme = () => { fit(); wake(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('deviceorientation', onTilt);
    scheme.addEventListener('change', onScheme);
    cv.addEventListener('webglcontextlost', onLost);
    read();

    return () => {
      over = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(early);
      scene?.dispose();
      sizes.disconnect();
      near.disconnect();
      window.removeEventListener('load', idle);
      window.removeEventListener('touchstart', soon);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('deviceorientation', onTilt);
      scheme.removeEventListener('change', onScheme);
      cv.removeEventListener('webglcontextlost', onLost);
      doc.removeAttribute('data-quiet');
    };
  }, [counted, item.slug]);

  // The photographs arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  // Sideways turns the piece; up and down is left to the page.
  const press = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    h.id = e.pointerId; h.x = e.clientX; h.y = e.clientY; h.vx = 0; h.vy = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    root.current?.setAttribute('data-turned', '');
    h.wake();
  };
  const move = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    if (h.id !== e.pointerId) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    h.x = e.clientX; h.y = e.clientY;
    h.yaw += dx * 0.011; h.pitch = clamp(h.pitch + dy * 0.004, -0.5, 0.5);
    h.vx = h.vx * 0.6 + dx * 0.011 * 60 * 0.4; h.vy = 0;
    h.wake();
  };
  const release = (e: Press<HTMLCanvasElement>) => {
    const h = hand.current;
    if (h.id === e.pointerId) { h.id = -1; h.vx = clamp(h.vx, -14, 14); h.wake(); }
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
            {CHAPTERS.map((c, i) => (
              <div key={c.still} className={`still still--${c.still}`} data-chapter={i} data-tone={c.tone}>
                {c.still === 'held'
                  ? <Image src={HELD} alt="" width={567} height={1008} sizes="(min-width: 961px) 36vw, 72vw" />
                  : <Book alt="" />}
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

        <div className="stage__words">
          <div className="say say--dark" data-chapter="0" id="made">
            <h2>It starts as plain <em>wood</em>.</h2>
            <p>One piece at a time, at one workbench in California.</p>
          </div>
          <div className="say say--dark" data-chapter="1">
            <h2>The laser burns in every <em>line</em>.</h2>
            <p>Then it is sanded, sealed and finished by hand.</p>
          </div>
          <div className="say say--dark" data-chapter="2">
            <h2>You don’t just <em>read</em> a book. You go live in it a while.</h2>
          </div>
          <div className="say" data-chapter="3">
            <h2>Then you come back to something <em>real</em>.</h2>
            <p>Natural poplar, a navy tassel, and grain no other piece has.</p>
          </div>
          <div className="say" data-chapter="4">
            <h2>It keeps your <em>place</em>.</h2>
          </div>
        </div>

        <div className="stage__panel">
          <div className="stage__name">
            <h1>{title}</h1>
            <p><b>{priceLine}</b> {shippingLine}</p>
          </div>
          <button type="button" className="btn btn--lg" onClick={buy}>Add to cart</button>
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
