import Image from 'next/image';
import Link from 'next/link';
import { CountView } from '@/components/CountView';
import { ProductBuy } from '@/components/ProductBuy';
import { formatPrice } from '@/lib/format';
import type { Product } from '@/lib/products';
import { reveal } from '@/lib/reveal';
import { plainText } from '@/lib/seo';
import { SHIPPING_CENTS, tierFor } from '@/lib/shipping';
import { BookmarkStage } from './BookmarkStage';
import { PhotoStrip } from './PhotoStrip';
import { QuickAdd } from './QuickAdd';

import '@/styles/three-d.css';

/** Customers' own words, exactly as they wrote them. Page text only: never in the structured data. */
const REVIEWS = [
  {
    name: 'Lisa',
    words:
      'this is my favorite bookmark ever - it makes me feel connected to the book and gives me something physical to ground myself in the story I am reading',
  },
  { name: 'Matt', words: 'I love this bookmark. I use it in my edition of Lord of the Rings regularly' },
];

const PHOTOS = [
  { src: '/products/adventurers-bookmark/held-view.png', width: 567, height: 1008, alt: 'The bookmark held in a hand, about as wide as two fingers.', fit: 'edge' as const },
  { src: '/products/adventurers-bookmark/display.jpg', width: 1125, height: 2000, alt: 'The bookmark lying in the fold of an open book.' },
  { src: '/products/adventurers-bookmark/front-view.png', width: 567, height: 1008, alt: 'The whole front of the bookmark, with its navy cord and tassel.', fit: 'cut' as const },
];

/** Which pieces go with this one, and the one plain reason why. */
export const PICKS: { slug: string; why: string }[] = [
  { slug: 'wanderer-bookmark', why: 'Mountains under a moon, for the next book on the pile.' },
  { slug: 'dragon-coin', why: 'Two inches of poplar to sit beside whatever you are reading.' },
  { slug: 'historia-bookmark', why: 'The ancient Mediterranean, mapped with its ships and cities.' },
  { slug: 'moon', why: 'The craters of the moon in real relief, for the wall by the chair.' },
];

/**
 * What this page asks of the shared styles. In the page, so it goes when the page does.
 *
 * The spacing is what they already ask for, spelled out for phones from before 2022: they say
 * `padding-inline: var(…)`, which Safari 14 drops and older Chrome never learned, and the page
 * ran to the edges of the screen. Newer browsers see no difference.
 */
const HERE = [
  '.announce{display:none}',
  '.masthead{transition:transform var(--dur-base) var(--ease-out-soft),visibility 0s,border-color var(--dur-base) var(--ease-out-soft)}',
  '.wrap{margin-left:auto;margin-right:auto;padding-left:var(--space-5);padding-right:var(--space-5)}',
  '.masthead__in{padding-top:var(--space-4);padding-bottom:var(--space-4)}',
  '.section{padding-top:var(--space-9);padding-bottom:var(--space-9)}',
  '@media(max-width:760px){.section{padding-top:var(--space-8);padding-bottom:var(--space-8)}}',
  '.foot{padding-top:var(--space-8);padding-bottom:var(--space-10)}',
  '@supports not (padding-block:1px){.cart{margin-right:var(--space-4)}.cart span{margin-left:var(--space-2)}.foot a{margin-right:var(--space-4)}}',
  '@supports not (color:color-mix(in srgb,red,blue)){.masthead{background:var(--surface)}}',
].join('');

/** Browsers from before `svh`: lift the name and button clear of the browser's own bar before anything is painted. */
const LOW =
  "(function(){if(window.CSS&&CSS.supports&&CSS.supports('height','1svh'))return;var s=document.querySelector('.story'),g=document.querySelector('.stage');" +
  "if(s&&g&&window.pageYOffset<=40)s.style.setProperty('--low',Math.max(0,g.clientHeight-window.innerHeight)+'px')})()";

const buyable = (p: Product) => ({
  name: p.name,
  checkoutName: p.checkoutName,
  price: p.price,
  priceId: p.stripePriceId,
  slug: p.slug,
});

/**
 * The Adventurer's Bookmark as a 3D page, at its own address in the shop. Without `live` it
 * counts nothing, for trying a change at an unlinked address first.
 */
export function BookmarkPage({ product, picks, live }: { product: Product; picks: Product[]; live: boolean }) {
  const cents = SHIPPING_CENTS[tierFor(product)];
  const shipping = formatPrice(cents / 100);
  const chosen = PICKS.flatMap(({ slug, why }) => {
    const found = picks.find((p) => p.slug === slug);
    return found ? [{ product: found, why }] : [];
  });
  const sameRate = chosen.every((c) => SHIPPING_CENTS[tierFor(c.product)] === cents);

  return (
    <>
      {live ? <CountView slug={product.slug} /> : null}
      <style>{HERE}</style>
      <noscript>
        <style>{'.story{height:auto!important}.stage{position:relative!important}.stage__canvas,.stage__hint,.stage__words,.buybar{display:none!important}'}</style>
      </noscript>

      <BookmarkStage
        item={buyable(product)}
        priceLine={formatPrice(product.price)}
        shippingLine={`+ ${shipping} shipping`}
        counted={live}
      />
      <script dangerouslySetInnerHTML={{ __html: LOW }} />

      <section className="section section--sunken voices" aria-labelledby="voices">
        <div className="wrap">
          <p className="eyebrow" id="voices">From two people who read with it</p>
          {REVIEWS.map((r) => (
            <figure className="voice" key={r.name} {...reveal('rise')}>
              <blockquote>“{r.words}”</blockquote>
              <figcaption>{r.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="section real" aria-labelledby="real">
        <div className="wrap">
          <div className="head head--sub" {...reveal('stagger')}>
            <p className="eyebrow">Photographs</p>
            <h2 id="real">The <em>real</em> one</h2>
          </div>
        </div>
        <PhotoStrip slug={product.slug} photos={PHOTOS} counted={live} />
      </section>

      <section className="section section--sunken" aria-labelledby="details">
        <div className="wrap facts">
          <div className="facts__words" {...reveal('stagger')}>
            <p className="eyebrow">{product.category}</p>
            <h2 className="pdp__title" id="details">{product.name}</h2>
            <p className="pdp__desc">{plainText(product.description)}</p>
            <ul className="pdp__bullets">
              {product.bullets.map((b) => <li key={b}><span>{b}</span></li>)}
              <li><span>Engraved in a one-person studio in California, then sanded, sealed and finished by hand</span></li>
            </ul>
            <p className="pdp__meta">
              {product.wood ? <span className={`swatch swatch--${product.wood}`} aria-hidden="true" /> : null}
              {product.material}
            </p>
          </div>
          <div className="facts__buy" {...reveal('stagger')}>
            <p className="pdp__price">
              <span className="now">{formatPrice(product.price)}</span>
              <span>+ {shipping} shipping, anywhere in the US</span>
            </p>
            <ProductBuy product={product} />
            <p className="pdp__note">Ships in 3–5 days · Hand-finished in California</p>
          </div>
        </div>
      </section>

      {chosen.length > 0 ? (
        <section className="section" aria-labelledby="picks">
          <div className="wrap">
            <div className="head head--sub" {...reveal('stagger')}>
              <p className="eyebrow">From the same workbench</p>
              <h2 id="picks">We think you would like these as <em>well</em></h2>
              {sameRate ? (
                <p className="text-muted matches__note">
                  Add as many of these as you like: shipping stays {shipping} for the whole order.
                </p>
              ) : null}
            </div>
            <ul className="matches">
              {chosen.map(({ product: p, why }) => {
                const [front] = p.images;
                return (
                  <li className="match" key={p.slug} {...reveal('fade')}>
                    <Link href={`/products/${p.slug}`} className="match__link">
                      <span className="match__well">
                        {front ? (
                          <Image
                            src={front.src}
                            alt={front.alt || `${p.name}, engraved ${p.wood ?? 'wood'}`}
                            width={front.width}
                            height={front.height}
                            sizes="(max-width: 760px) 45vw, 260px"
                          />
                        ) : null}
                      </span>
                      <span className="match__name">{p.name}</span>
                    </Link>
                    <p className="match__why">{why}</p>
                    <QuickAdd item={buyable(p)} label={formatPrice(p.price)} />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
