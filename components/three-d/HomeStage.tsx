'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { formatPrice } from '@/lib/format';
import { Said } from './Said';
import { fetchHome } from './home-files';
import type { HomeScene } from './home-scene';
import { RING, story as tell } from './home-story';
import { fingers, newHand, runStage } from './stage-engine';

const FILES = '/three-d/home';

/** What the ring says about a piece. */
export type Shown = { slug: string; name: string; price: number; made: string };

/**
 * The moon plaque on its shelf (products/moon/display.jpg). The 3D plaque starts exactly where the real
 * one stands in it. Cut to size ahead of time, because the whole first screen waits for it.
 */
function Shelf({ alt, at }: { alt: string; at?: Ref<HTMLImageElement> }) {
  const sizes = '(min-width: 961px) 42vw, max(100vw, 50vh)';
  return (
    <picture>
      <source type="image/avif" srcSet={`${FILES}/shelf-828.avif 828w, ${FILES}/shelf-1080.avif 1080w`} sizes={sizes} />
      <source type="image/webp" srcSet={`${FILES}/shelf-1080.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={at} src={`${FILES}/shelf-750.jpg`} alt={alt} width={1125} height={2000} decoding="async" draggable={false} {...(at ? { fetchPriority: 'high' as const } : null)} />
    </picture>
  );
}

/** One moment of the 3D scene as a picture, cut for a phone and for a wide screen. */
function Drawn({ n }: { n: number }) {
  const wide = '(min-width: 961px)', dark = '(prefers-color-scheme: dark)', file = `${FILES}/story-${n}`;
  return (
    <picture>
      {/* the last one lies on the page, so it comes in the page's two colours */}
      {n === 5 ? <source media={`${wide} and ${dark}`} type="image/webp" srcSet={`${file}-dark-wide.webp`} /> : null}
      {n === 5 ? <source media={dark} type="image/webp" srcSet={`${file}-dark.webp`} /> : null}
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
 * The top of the homepage: a real photograph, the headline and two buttons, and under them the story
 * that scrolling tells. What moves is in home-scene; how it keeps time with the page is in stage-engine.
 */
export function HomeStage({ pieces }: { pieces: Shown[] }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const scene = useRef<HomeScene | null>(null);
  const hand = useRef(newHand()).current;
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(0); // how many of the pictures have been asked for
  const [front, setFront] = useState(0); // the piece at the front of the ring

  // A piece switched off in the shop leaves the ring too. The moon stays: the whole story is about it.
  const slugs = pieces.map((p) => p.slug).join();
  const ring = useMemo(() => RING.filter((r, i) => i === 0 || slugs.split(',').includes(r.slug)), [slugs]);
  const story = useMemo(() => tell(ring.length), [ring]);
  const step = (Math.PI * 2) / ring.length;
  const facing = (dial: number) => (((Math.round(-dial / step) % ring.length) + ring.length) % ring.length);

  useEffect(() => runStage({
    root: root.current as HTMLDivElement, stage: stage.current as HTMLDivElement,
    canvas: canvas.current as HTMLCanvasElement, photo: photo.current as HTMLImageElement, hand, story,
    load: async (gl, img, turn, here) => {
      const files = fetchHome(img);
      files.then(here, () => undefined);
      const lib = await import('./home-scene');
      return (scene.current = await lib.HomeScene.load(gl, files, turn, ring));
    },
    layout: (box, lies, wide) => {
      const w = box.clientWidth, h = box.clientHeight, part = (n: string) => box.querySelector(n) as HTMLElement;
      const air = part('.stage__air').offsetHeight, said = part('.ringside').offsetHeight;
      if (wide) {
        const side = w * 0.58;
        return {
          w, h, lens: h * 0.72, air: 0,
          hero: { x: lies.x + lies.w * 0.07, y: h * 0.17, w: lies.w * 0.86, h: h * 0.74 },
          room: { x: side * 0.06, y: h * 0.12, w: side * 0.88, h: h * 0.74 },
          last: { x: w * 0.14, y: h * 0.2, w: w * 0.72, h: h * 0.5 },
        };
      }
      const floor = part('.stage__floor').offsetHeight, seen = h - air - floor;
      const top = part('.stage__title').offsetTop + part('.stage__title').offsetHeight;
      return {
        w, h, lens: h * 0.667, air,
        hero: { x: w * 0.05, y: top + 12, w: w * 0.9, h: part('.stage__panel').offsetTop - top - 30 },
        room: { x: 0, y: air, w, h: seen },
        last: { x: w * 0.17, y: air + 74, w: w * 0.66, h: seen - said - 96 },
      };
    },
    onMode: setMode, onStills: setStills,
    onStep: (_, dial) => setFront(facing(dial)),
  }), [hand, ring, story]); // eslint-disable-line react-hooks/exhaustive-deps

  // The pictures arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  const now = pieces.find((p) => p.slug === ring[front].slug);
  const link = useRef<HTMLAnchorElement>(null);
  const go = (by: number) => { hand.stop -= by * step; hand.wake(); };
  const touch = fingers(hand, story, () => root.current, (x, y) => {
    if (!hand.onDial || !stage.current || !scene.current) return;
    const b = stage.current.getBoundingClientRect(), hit = scene.current.pick(x - b.left, y - b.top);
    if (hit < 0) return;
    let by = (hit - front + ring.length) % ring.length;
    if (by > ring.length / 2) by -= ring.length;
    if (by) go(by); else link.current?.click();
  });

  return (
    <div className="story story--home" ref={root} data-mode={mode}>
      <div className="stage" ref={stage}>
        <div className="stage__photo">
          <Shelf at={photo} alt="The moon plaque on a white shelf with cedar behind it: half a moon with its craters, engraved in poplar." />
        </div>

        {stills ? (
          <div className="stage__stills" aria-hidden="true">
            {story.pictures.slice(0, stills).map((from, i) => (
              <div key={from} className={`still still--${i + 1}`}><Drawn n={i + 1} /></div>
            ))}
          </div>
        ) : null}

        <canvas ref={canvas} className="stage__canvas" aria-hidden="true" {...touch} />

        <div className="stage__words">
          {story.lines.map((c) => <Said key={c.from} words={c.words} on={c.on} high={c.high} />)}
        </div>
        <div className="stage__air" aria-hidden="true" />
        <div className="stage__floor" aria-hidden="true" />

        <div className="ringside">
          <button type="button" onClick={() => go(-1)} aria-label="The piece before"><span aria-hidden="true">←</span></button>
          <p aria-live="polite">
            <Link ref={link} href={now ? `/products/${now.slug}` : '/products'}>{now ? now.name : 'All pieces'}</Link>
            {now ? <span>{now.made} · {formatPrice(now.price)}</span> : null}
          </p>
          <button type="button" onClick={() => go(1)} aria-label="The next piece"><span aria-hidden="true">→</span></button>
        </div>

        <div className="stage__fade" aria-hidden="true" />
        <div className="stage__title" data-leaves="-32">
          <h1>Handmade <em>Natural</em> Luxury</h1>
        </div>
        <div className="stage__panel" data-leaves="48">
          <p className="stage__blurb">
            Natural wood, engraved and finished by hand at a California workbench, for people who will pay
            a little more for real time and care. You approve a proof before anything is engraved.
          </p>
          <div className="stage__go">
            <Link className="btn" href="/create">Create Your Gift</Link>
            <Link className="btn btn--secondary" href="/products">Browse Products</Link>
          </div>
          <p className="stage__line">Personalized to order · Ships in 3–5 days</p>
        </div>
      </div>

      <div className="buybar">
        <div className="wrap buybar__in">
          <Link className="textlink" href="/products">Shop all pieces</Link>
          <Link className="btn" href="/create">Create Your Gift</Link>
        </div>
      </div>
    </div>
  );
}
