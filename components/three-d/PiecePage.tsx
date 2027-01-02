import Image from 'next/image';
import Link from 'next/link';
import { CountView } from '@/components/CountView';
import { ProductBuy } from '@/components/ProductBuy';
import { formatPrice, isVideo } from '@/lib/format';
import type { Product } from '@/lib/products';
import { reveal } from '@/lib/reveal';
import { SHIPPING_CENTS, tierFor } from '@/lib/shipping';
import { HERE, LEAN, LOW, PLAIN } from './page-bits';
import { PhotoStrip } from './PhotoStrip';
import { COPY } from './piece-copy';
import { TOLD, WHY } from './piece-stories';
import { PieceStage } from './PieceStage';
import { QuickAdd } from './QuickAdd';
import { stamped } from './stamped';

import '@/styles/three-d.css';

const buyable = (p: Product) => ({
  name: p.name,
  checkoutName: p.checkoutName,
  price: p.price,
  priceId: p.stripePriceId,
  slug: p.slug,
});

/** How a picture sits in its frame: a cut-out has air round it, a hand comes in from the edge. */
const fitted = (src: string) => (/held/.test(src) ? 'edge' as const : /front/.test(src) ? 'cut' as const : undefined);

/** Any piece's page in 3D. Without `live` it counts nothing, for trying it at an unlinked address first. */
export function PiecePage({ product, all, live, as = product.slug }: { product: Product; all: Product[]; live: boolean; /** Which of its stories is told, where a new one is being tried out (REDONE). */ as?: string }) {
  const told = TOLD[as], copy = COPY[product.slug];
  const cents = SHIPPING_CENTS[tierFor(product)], shipping = formatPrice(cents / 100);
  const chosen = told.also.flatMap((slug) => all.filter((p) => p.slug === slug));
  const sameRate = chosen.every((p) => SHIPPING_CENTS[tierFor(p)] === cents);
  const photos = product.images.map((i) => ({ ...i, alt: i.alt || product.name, fit: fitted(i.src), still: isVideo(i.src) && told.film ? stamped(product.slug, 'film.jpg') : undefined }));

  return (
    <>
      {live ? <CountView slug={product.slug} price={product.price} /> : null}
      <style>{HERE}</style>
      <noscript><style>{PLAIN}</style></noscript>

      <PieceStage
        item={buyable(product)}
        priceLine={formatPrice(product.price)}
        shippingLine={`+ ${shipping} shipping`}
        ask={product.custom ? 'Have one made' : undefined}
        counted={live}
        as={as}
      />
      <script dangerouslySetInnerHTML={{ __html: `${LOW};${LEAN}` }} />

      {photos.length > 1 ? (
        <section className="section real" aria-labelledby="real">
          <div className="wrap">
            <div className="head head--sub" {...reveal('stagger')}>
              <p className="eyebrow">{told.computer ? 'The engraving' : 'Photographs'}</p>
              <h2 id="real">{told.computer ? <>A closer <em>look</em></> : <>The <em>real</em> one</>}</h2>
            </div>
          </div>
          <PhotoStrip slug={product.slug} photos={photos} counted={live} label={`Pictures of the ${product.name}`} />
        </section>
      ) : null}

      <section className="section section--sunken" id="order" aria-labelledby="details">
        <div className="wrap facts">
          <div className="facts__words" {...reveal('stagger')}>
            <p className="eyebrow">{product.category}</p>
            <h2 className="pdp__title" id="details">{product.name}</h2>
            <p className="pdp__desc">{copy.text}</p>
            <ul className="pdp__bullets">
              {copy.facts.map((f) => <li key={f}><span>{f}</span></li>)}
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
              {chosen.map((p) => {
                const front = p.images.find((i) => !isVideo(i.src));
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
                    <p className="match__why">{WHY[p.slug]}</p>
                    {p.custom ? (
                      <Link className="btn btn--secondary btn--sm match__add" href={`/products/${p.slug}`}>Have one made · {formatPrice(p.price)}</Link>
                    ) : <QuickAdd item={buyable(p)} label={formatPrice(p.price)} />}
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
