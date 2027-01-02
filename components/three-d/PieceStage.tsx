'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react';
import { useCart } from '@/components/CartProvider';
import { countShop } from '@/lib/count';
import type { Buyable } from './BookmarkStage';
import { FILMS } from './film-plans';
import { Said } from './Said';
import { layPiece } from './piece-layout';
import { tell, TOLD, under } from './piece-stories';
import { openScene } from './scenes';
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
 * scrolling tells. What moves is in its scene (scenes); how it keeps time with the page is in stage-engine.
 * A piece that needs a name or a date first (`ask`) sends its button there instead of to the cart.
 * With `counted`, Norvo Studio hears once whether this visitor got the 3D or the pictures.
 */
export function PieceStage({ item, priceLine, shippingLine, ask, counted, as }: { item: Buyable; priceLine: string; shippingLine: string; ask?: string; counted: boolean; /** Which story is told, and the folder its pictures are in. */ as: string }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const hand = useRef(newHand()).current;
  const [mode, setMode] = useState<'wait' | 'live' | 'stills'>('wait');
  const [stills, setStills] = useState(0); // how many of the pictures have been asked for
  const { add } = useCart();
  const told3d = useRef(false);
  const told = TOLD[as], files = `/three-d/${as}`;
  const story = useMemo(() => tell(told), [told]), drawn = told.drawn.length;

  useEffect(() => runStage({
    root: root.current as HTMLDivElement, stage: stage.current as HTMLDivElement,
    canvas: canvas.current as HTMLCanvasElement, photo: photo.current as HTMLImageElement, hand, story,
    load: (gl, img, turn, here) => openScene(as, gl, img, turn, here),
    layout: (box, lies, wide) => {
      const part = (n: string) => box.querySelector(n) as HTMLElement;
      return layPiece({
        w: box.clientWidth, h: box.clientHeight, air: part('.stage__air').offsetHeight,
        floor: part('.stage__floor').offsetHeight, panel: part('.stage__panel').offsetTop, photo: lies, wide,
      });
    },
    onMode: (got) => {
      setMode(got);
      if (counted && !told3d.current) countShop(got === 'live' ? 'three_d_ready' : 'three_d_fallback', item.slug);
      told3d.current = true;
    },
    onStills: setStills,
  }), [as, counted, hand, item.slug, story]);

  // The pictures arrive after a scroll has been read, so read it again for them.
  useEffect(() => { if (stills) window.dispatchEvent(new Event('scroll')); }, [stills]);

  const touch = fingers(hand, story, () => root.current);
  const name = item.name.replace(/, .*$/, ''), at = name.lastIndexOf(' '), [plain, slanted] = told.title ?? [name.slice(0, at), name.slice(at + 1)];
  const button = ask ? <a className="btn" href="#order">{ask}</a> : <button type="button" className="btn" onClick={() => add(item)}>Add to cart</button>;

  return (
    <div className="story story--piece" ref={root} data-mode={mode} style={{ '--run': story.scroll[story.scroll.length - 1][0] } as CSSProperties}>
      <div className="stage" ref={stage}>
        <div className="stage__photo">
          <Book files={files} at={photo} alt={`${item.name} ${told.alt}`} />
        </div>

        {stills ? (
          <div className="stage__stills" aria-hidden="true">
            {story.pictures.slice(0, stills).map((from, i) => (
              <div key={from} className={`still ${i < drawn ? `still--${under(told, i) ?? 'bare'}` : 'still--book'}`}>
                {i < drawn ? <Drawn files={files} n={i + 1} /> : <Book files={files} alt="" />}
              </div>
            ))}
          </div>
        ) : null}

        <canvas ref={canvas} className="stage__canvas" aria-hidden="true" {...touch} />
        {FILMS[as] ? null : <p className="stage__hint" aria-hidden="true">Drag to turn it</p>}

        <div className="stage__words">
          {story.lines.map((c) => <Said key={c.from} words={c.words} on={c.on} high={c.high} />)}
        </div>
        <div className="stage__air" aria-hidden="true" />
        <div className="stage__floor" aria-hidden="true" />

        <div className="stage__fade" aria-hidden="true" />
        <div className="stage__panel" data-leaves="48">
          <h1>{plain} <em>{slanted}</em></h1>
          <div className="stage__buy">
            <p><b>{priceLine}</b> {shippingLine}</p>
            {button}
          </div>
          <p className="stage__line">Finished by hand in California. Ships in 3–5 days.</p>
        </div>
      </div>

      <div className="buybar">
        <div className="wrap buybar__in">
          <p><span>{told.title ? told.title.join(' ') : name}</span><b>{priceLine}</b> {shippingLine}</p>
          {button}
        </div>
      </div>
    </div>
  );
}
