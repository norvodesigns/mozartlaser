'use client';

import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { useCart } from '@/components/CartProvider';
import type { Buyable } from './BookmarkStage';
import { Said } from './Said';
import { fetchPiece } from './piece-files';
import { tell, TOLD } from './piece-stories';
import { fingers, newHand, runStage } from './stage-engine';

/** The photograph on the book, cut to size ahead of time, because the whole first screen waits for it. */
function Book({ files, alt, at }: { files: string; alt: string; at?: Ref<HTMLImageElement> }) {
  const sizes = '(min-width: 961px) 42vw, max(88vw, 50vh)';
  return (
    <picture>
      <source type="image/avif" srcSet={`${files}/book-828.avif 828w, ${files}/book-1080.avif 1080w`} sizes={sizes} />
      <source type="image/webp" srcSet={`${files}/book-1080.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={at} src={`${files}/book-750.jpg`} alt={alt} width={1125} height={2000} decoding={at ? 'async' : 'sync'} draggable={false} {...(at ? { fetchPriority: 'high' as const } : null)} />
    </picture>
  );
}

/** One moment of the 3D scene as a picture, cut for a phone and for a wide screen. */
function Drawn({ files, n }: { files: string; n: number }) {
  const wide = '(min-width: 961px)', file = `${files}/story-${n}`;
  return (
    <picture>
      <source media={wide} type="image/avif" srcSet={`${file}-wide.avif`} />
      <source media={wide} type="image/webp" srcSet={`${file}-wide.webp`} />
      <source type="image/avif" srcSet={`${file}.avif`} />
      <source type="image/webp" srcSet={`${file}.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${file}.jpg`} alt="" decoding="sync" draggable={false} />
    </picture>
  );
}

/**
 * The top of a piece's page: its photograph, name, price and button, and under them the story that
 * scrolling tells. What moves is in piece-scene; how it keeps time with the page is in stage-engine.
 * A piece that needs a name or a date first (`ask`) sends its button there instead of to the cart.
 */
export function PieceStage({ item, priceLine, shippingLine, ask }: { item: Buyable; priceLine: string; shippingLine: string; ask?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const hand = useRef(newHand()).current;
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(0); // how many of the pictures have been asked for
  const { add } = useCart();
  const told = TOLD[item.slug], files = `/three-d/${item.slug}`;
  const story = useMemo(() => tell(told), [told]);

  useEffect(() => runStage({
    root: root.current as HTMLDivElement, stage: stage.current as HTMLDivElement,
    canvas: canvas.current as HTMLCanvasElement, photo: photo.current as HTMLImageElement, hand, story,
    load: async (gl, img, turn, here) => {
      const got = fetchPiece(item.slug, img);
      got.then(here, () => undefined);
      const lib = await import('./piece-scene');
      return lib.PieceScene.load(gl, item.slug, got, turn);
    },
    layout: (box, lies, wide) => {
      const w = box.clientWidth, h = box.clientHeight, part = (n: string) => box.querySelector(n) as HTMLElement;
      const air = part('.stage__air').offsetHeight;
      if (wide) {
        // the piece on the left, the words in the empty room to the right of it
        const side = w * 0.58;
        return {
          w, h, lens: h * 0.95, air: 0,
          hero: { x: 0, y: h * 0.13, w: lies.w, h: h * 0.82 },
          room: { x: side * 0.1, y: h * 0.12, w: side * 0.8, h: h * 0.76 },
          last: { x: 0, y: 0, w: side, h },
        };
      }
      // between the line of words and the bar with the button
      const seen = h - air - part('.stage__floor').offsetHeight;
      return {
        w, h, lens: seen * 1.4, air,
        hero: { x: 0, y: 76, w, h: part('.stage__panel').offsetTop - 84 },
        room: { x: 0, y: air + seen * 0.02, w, h: seen * 0.94 },
        last: { x: 0, y: air * 0.75, w, h: h - air * 0.75 },
      };
    },
    onMode: setMode, onStills: setStills,
  }), [hand, item.slug, story]);

  // The pictures arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  const touch = fingers(hand, story, () => root.current);
  const [first, ...rest] = item.name.replace(/, .*$/, '').split(' ').reverse();
  const button = ask ? <a className="btn" href="#order">{ask}</a> : <button type="button" className="btn" onClick={() => add(item)}>Add to cart</button>;

  return (
    <div className="story" ref={root} data-mode={mode}>
      <div className="stage" ref={stage}>
        <div className="stage__photo">
          <Book files={files} at={photo} alt={`${item.name} ${told.alt}`} />
        </div>

        {stills ? (
          <div className="stage__stills" aria-hidden="true">
            {story.pictures.slice(0, stills).map((from, i) => (
              <div key={from} className={`still ${i < 4 ? 'still--drawn' : 'still--book'}`}>
                {i < 4 ? <Drawn files={files} n={i + 1} /> : <Book files={files} alt="" />}
              </div>
            ))}
          </div>
        ) : null}

        <canvas ref={canvas} className="stage__canvas" aria-hidden="true" {...touch} />
        <p className="stage__hint" aria-hidden="true">Drag to turn it</p>

        <div className="stage__words">
          {story.lines.map((c) => <Said key={c.from} words={c.words} on={c.on} high={c.high} />)}
        </div>
        <div className="stage__air" aria-hidden="true" />
        <div className="stage__floor" aria-hidden="true" />

        <div className="stage__fade" aria-hidden="true" />
        <div className="stage__panel" data-leaves="48">
          <h1>{rest.reverse().join(' ')} <em>{first}</em></h1>
          <div className="stage__buy">
            <p><b>{priceLine}</b> {shippingLine}</p>
            {button}
          </div>
          <p className="stage__line">Finished by hand in California. Ships in 3–5 days.</p>
        </div>
      </div>

      <div className="buybar">
        <div className="wrap buybar__in">
          <p><span>{item.name.replace(/, .*$/, '')}</span><b>{priceLine}</b> {shippingLine}</p>
          {button}
        </div>
      </div>
    </div>
  );
}
