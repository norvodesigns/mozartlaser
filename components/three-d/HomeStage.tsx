'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { formatPrice } from '@/lib/format';
import { Said } from './Said';
import { BROAD, fetchHome } from './home-files';
import type { HomeScene } from './home-scene';
import { RING, story as tell } from './home-story';
import { fingers, newHand, runStage } from './stage-engine';

const FILES = '/three-d/home';

/** What the ring says about a piece. */
export type Shown = { slug: string; name: string; price: number; made: string; image: string };

const DARK = '(prefers-color-scheme: dark)', BROAD_DARK = BROAD.split(', ').map((m) => `${m} and ${DARK}`).join(', ');

/** A picture of the 3D, drawn ahead of time: for a phone and for a wide screen, on the light page and on the dark one. */
function Drawn({ name, dark, at }: { name: string; dark: boolean; at?: Ref<HTMLImageElement> }) {
  const file = `${FILES}/${name}`;
  const kinds = (media: string | undefined, end: string) => ['avif', 'webp'].map((k) => <source key={end + k} media={media} type={`image/${k}`} srcSet={`${file}${end}.${k}`} />);
  return (
    <picture>
      {dark ? kinds(BROAD_DARK, '-wide-dark') : null}
      {dark ? kinds(DARK, '-dark') : null}
      {kinds(BROAD, '-wide')}
      {kinds(undefined, '')}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={at} src={`${file}.jpg`} draggable={false}
        alt={at ? 'Engraved wooden pieces standing in still water in the evening sun: a cutting board with a ship under sail in front, a moon plaque and the Golden Gate Bridge beside it.' : ''}
        {...(at ? { width: 2160, height: 800, decoding: 'async' as const, fetchPriority: 'high' as const } : { decoding: 'sync' as const })}
      />
    </picture>
  );
}

/**
 * The top of the homepage: the headline, the pieces standing in still water in the evening sun and two ways on, and
 * under them the story that scrolling tells. What moves is in home-scene; how it keeps time with the page is in stage-engine.
 */
export function HomeStage({ pieces }: { pieces: Shown[] }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const pan = useRef<HTMLDivElement | null>(null);
  const scene = useRef<HomeScene | null>(null);
  const hand = useRef(newHand()).current;
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(0); // how many of the pictures have been asked for
  const [front, setFront] = useState(0); // the piece at the front of the ring

  // A piece switched off in the shop leaves the ring too. The ship stays: the whole story is about it.
  const slugs = pieces.map((p) => p.slug).join();
  const ring = useMemo(() => RING.filter((r, i) => i === 0 || slugs.split(',').includes(r.slug)), [slugs]);
  const story = useMemo(() => tell(ring.length), [ring]);
  const step = (Math.PI * 2) / ring.length;
  const facing = (dial: number) => (((Math.round(-dial / step) % ring.length) + ring.length) % ring.length);

  useEffect(() => runStage({
    root: root.current as HTMLDivElement, stage: stage.current as HTMLDivElement,
    canvas: canvas.current as HTMLCanvasElement, photo: photo.current as HTMLImageElement, hand, story,
    load: async (gl, _, turn, here) => {
      const files = fetchHome(window.matchMedia(BROAD).matches);
      files.first.then(here, () => undefined);
      const lib = await import('./home-scene');
      return (scene.current = await lib.HomeScene.load(gl, files, turn, ring));
    },
    layout: (box, lies, wide) => {
      const w = box.clientWidth, h = box.clientHeight, tall = (n: string) => (box.querySelector(n) as HTMLElement).offsetHeight;
      if (wide) {
        const air = h * 0.145;
        return { w, h, lens: h * 0.72, air, hero: lies, room: { x: w * 0.2, y: air, w: w * 0.6, h: h - air - 78 }, last: { x: 0, y: h * 0.18, w, h: h * 0.55 } };
      }
      const air = tall('.stage__air'), seen = h - air - tall('.stage__floor');
      return { w, h, lens: h * 0.667, air, hero: lies, room: { x: 0, y: air, w, h: seen }, last: { x: 0, y: air + 12, w, h: seen - tall('.ringside') - 30 } };
    },
    onMode: (m) => { setMode(m); if (m === 'stills') setFront(0); }, onStills: setStills,
    onStep: (_, dial) => setFront(facing(dial)),
  }), [hand, ring, story]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming from another page of the site no script in the markup is run, so MIDDLE is done here, before the first paint.
  const strip = useCallback((p: (HTMLDivElement & { centred?: number }) | null) => {
    pan.current = p;
    if (p && !p.centred) { p.scrollLeft = (p.scrollWidth - p.clientWidth) / 2; p.centred = 1; }
  }, []);

  // The picture can be swiped from the first paint, by the browser alone (.stage__pan). The ring turns with it, so when the
  // 3D takes over, even in the middle of a swipe, it stands where the picture has got to.
  useEffect(() => {
    const p = pan.current as HTMLDivElement, c = canvas.current as HTMLCanvasElement;
    let more = 0; // a swipe past the picture's last piece counts too, and is made up for by the 3D
    const follow = () => {
      const stop = (p.scrollWidth - p.clientWidth) / 2, by = stop ? p.scrollLeft / stop - 1 : 0;
      if (Math.abs(by) < 0.01 && !hand.dial) return;
      root.current?.setAttribute('data-turned', '');
      hand.dial = -by * step; hand.vd = 0; hand.stop = -(Math.round(by) + more) * step; hand.wake();
    };
    let x = 0, was = 0;
    const down = (e: TouchEvent) => { x = e.touches[0].clientX; was = p.scrollLeft; };
    const up = (e: TouchEvent) => {
      const by = x - e.changedTouches[0].clientX, end = by > 0 ? p.scrollWidth - p.clientWidth : 0;
      if (Math.abs(by) > 40 && Math.abs(was - end) < 12) { more += Math.sign(by); follow(); }
    };
    const leave = () => p.removeEventListener('scroll', follow); // from the first touch on the 3D itself
    // A trackpad swipes it sideways too. Only listens: a browser that has to ask first holds up every scroll here while the
    // 3D is being made ready. That it doesn't go back a page meanwhile is said in three-d.css (overscroll-behavior-x).
    const wheel = (e: WheelEvent) => {
      if (!hand.onDial || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      leave(); root.current?.setAttribute('data-turned', '');
      hand.dial -= (e.deltaX / (Math.min(c.clientWidth, 900) * 0.62)) * step; hand.vd = 0; hand.stop = Math.round(hand.dial / step) * step; hand.wake();
    };
    follow();
    p.addEventListener('scroll', follow, { passive: true }); p.addEventListener('touchstart', down, { passive: true }); p.addEventListener('touchend', up, { passive: true });
    c.addEventListener('pointerdown', leave); c.addEventListener('wheel', wheel, { passive: true });
    return () => { leave(); p.removeEventListener('touchstart', down); p.removeEventListener('touchend', up); c.removeEventListener('pointerdown', leave); c.removeEventListener('wheel', wheel); };
  }, [hand, step]);

  // The pictures arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  const now = pieces.find((p) => p.slug === ring[front].slug);
  const link = useRef<HTMLAnchorElement>(null);
  const go = (by: number) => {
    if (mode === 'stills') setFront((f) => (f + by + ring.length) % ring.length);
    else { hand.stop -= by * step; hand.wake(); }
  };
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
          <div className="stage__pan" ref={strip}>
            <div className="stage__strip"><i /><i /><i /><Drawn name="ring" dark at={photo} /></div>
          </div>
        </div>

        {stills ? (
          <div className="stage__stills" aria-hidden="true">
            {story.pictures.slice(0, stills).map((from, i) => (
              <div key={from} className={`still still--${i + 1}`}><Drawn name={i < story.pictures.length - 1 ? `story-${i + 1}` : 'ring'} dark /></div>
            ))}
          </div>
        ) : null}

        <canvas ref={canvas} className="stage__canvas" aria-hidden="true" {...touch} />

        <div className="stage__words">
          {story.lines.map((c) => <Said key={c.from} words={c.words} on={c.on} high={c.high} />)}
        </div>
        <div className="stage__air" aria-hidden="true" />
        <div className="stage__floor" aria-hidden="true" />

        {/* Without the 3D the last picture has the ship in front, so the arrows bring each other piece's own photograph. */}
        {mode === 'stills' && front && now ? (
          <div className="ringphoto"><Image key={now.slug} src={now.image} alt={now.name} fill sizes="(min-width: 961px) 480px, 70vw" /></div>
        ) : null}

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
          <h1>Handmade <em>natural</em> luxury</h1>
        </div>
        <div className="stage__panel" data-leaves="48">
          <div className="stage__go">
            <Link className="btn" href="/create">Have one made</Link>
            <Link className="textlink" href="/products">See every piece</Link>
          </div>
          <p className="stage__line">Made in California · Ships in 3–5 days</p>
        </div>
      </div>

      <div className="buybar">
        <div className="wrap buybar__in">
          <Link className="textlink" href="/products">See every piece</Link>
          <Link className="btn" href="/create">Have one made</Link>
        </div>
      </div>
    </div>
  );
}
