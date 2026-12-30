import Image from 'next/image';
import Link from 'next/link';
import { HomeSections } from '@/components/HomeSections';
import { reveal } from '@/lib/reveal';
import { getProducts } from '@/lib/products';
import { PROMISES } from '@/lib/site';

/** The shelf: three real pieces stood on one line. Optical sizes, not equal ones. */
/** The piece that leads the page. The most striking thing in the catalogue. */
const HERO_SLUG = 'golden-gate-bridge';

/* The shelf takes the ship board where the Golden Gate used to sit, since the
   hero now carries that one. Nothing on this page appears twice. */
const SHELF = [
  { slug: 'wanderer-bookmark', variant: 'a', caption: 'Wanderer Bookmark' },
  { slug: 'ship', variant: 'b', caption: 'Cutting Board with Ship' },
  { slug: 'dragon-coin', variant: 'c', caption: 'Book Dragon Coin' },
] as const;

export default async function HomePage() {
  const products = await getProducts();
  const bySlug = (slug: string) => products.find((p) => p.slug === slug);
  const shelf = SHELF.map((entry) => ({ ...entry, product: bySlug(entry.slug) }));
  const heroPiece = bySlug(HERO_SLUG);

  return (
    <>
      {/* Hero — the one display-xl and the one ember element above the fold.
          The headline is split per word so each can wipe up from its own line.
          The delays are the first screen's choreography, in ms from the moment
          the fonts are in; the piece also waits on its own photograph. */}
      <section className="hero">
        <div className="wrap hero__in">
          <div className="hero__copy">
            <p className="eyebrow" {...reveal('rise', 60)}>
              Handmade in California
            </p>
            <h1 className="hero__title">
              <span className="hero__word" {...reveal('mask', 160)}>
                <span>Handmade</span>
              </span>{' '}
              <span className="hero__word" {...reveal('mask', 320)}>
                <span>
                  <em>Natural</em>
                </span>
              </span>{' '}
              <span className="hero__word" {...reveal('mask', 480)}>
                <span>Luxury</span>
              </span>
            </h1>
            <p className="hero__blurb" {...reveal('rise', 700)}>
              Natural wood, engraved and finished by hand at a California workbench,
              for people who will pay a little more for real time and care. You approve
              a proof before anything is engraved.
            </p>
            <div className="hero__cta" {...reveal('stagger', 880)}>
              <Link className="btn btn--lg" href="/create">
                Create Your Gift
              </Link>
              <Link className="btn btn--secondary btn--lg" href="/products">
                Browse Products
              </Link>
            </div>
            <p className="hero__assure" {...reveal('fade', 1120)}>
              Personalized to order · Design preview included · Ships in 3–5 days
            </p>
          </div>

          {heroPiece && heroPiece.images[0] ? (
            <div className="hero__piece">
              <span className="hero__object" {...reveal('object', 300)}>
                <Image
                  src={heroPiece.images[0].src}
                  alt={`${heroPiece.name}, engraved ${heroPiece.wood ?? 'hardwood'}`}
                  width={heroPiece.images[0].width}
                  height={heroPiece.images[0].height}
                  sizes="(max-width: 900px) 72vw, 460px"
                  priority
                />
              </span>
              <p className="hero__caption" {...reveal('fade', 1300)}>
                <Link href={`/products/${heroPiece.slug}`}>
                  {heroPiece.name} · Poplar · Hand-finished
                </Link>
              </p>
            </div>
          ) : null}
        </div>
      </section>

      <div className="wrap">
        {/* Each piece links through. The object sits in its own wrapper so it
            can lift off a ground shadow instead of floating flat. On a wide
            screen the shelf sits along the bottom of the first view and follows
            the hero in; on a phone it's below the fold and cascades on arrival.
            Not preloaded: on a phone these three competed with the hero's own
            photograph for the connection and pushed it back by a second. */}
        <div className="shelf">
          {shelf.map(({ product, variant, caption }, index) =>
            product && product.images[0] ? (
              <Link
                key={product.slug}
                href={`/products/${product.slug}`}
                className={`shelf__item shelf--${variant}`}
                {...reveal('object', 1200 + index * 180)}
              >
                <figure>
                  <span className="shelf__object">
                    <Image
                      src={product.images[0].src}
                      alt={`${product.name}, engraved ${product.wood ?? 'hardwood'}`}
                      width={product.images[0].width}
                      height={product.images[0].height}
                      sizes="(max-width: 420px) 30vw, (max-width: 860px) 26vw, 320px"
                    />
                  </span>
                  <figcaption>{caption}</figcaption>
                </figure>
              </Link>
            ) : null,
          )}
        </div>

        <ul className="spec" {...reveal('stagger')}>
          {PROMISES.map((promise) => (
            <li key={promise}>{promise}</li>
          ))}
        </ul>
      </div>

      <HomeSections products={products} />
    </>
  );
}
