import { HomeSections } from '@/components/HomeSections';
import type { Product } from '@/lib/products';
import { reveal } from '@/lib/reveal';
import { PROMISES } from '@/lib/site';
import { HomeStage, type Shown } from './HomeStage';
import { RING } from './home-story';
import { HERE, LEAN_HOME, LOW, MIDDLE, PLAIN } from './page-bits';

import '@/styles/three-d.css';

const made = (p: Product) => (p.wood ? p.wood.charAt(0).toUpperCase() + p.wood.slice(1) : p.material.split('·')[0].trim());

/** The homepage with its first screen in 3D. Everything under that is the homepage as it is. */
export function HomePage3D({ products }: { products: Product[] }) {
  const pieces = RING.flatMap(({ slug }): Shown[] => {
    const p = products.find((x) => x.slug === slug);
    return p ? [{ slug, name: p.name, price: p.price, made: made(p), image: p.images[0].src }] : [];
  });

  return (
    <>
      <style>{HERE}</style>
      <noscript><style>{PLAIN}</style></noscript>

      <HomeStage pieces={pieces} />
      <script dangerouslySetInnerHTML={{ __html: `${LOW};${MIDDLE};${LEAN_HOME}` }} />

      <div className="wrap under">
        <p className="lede under__blurb" {...reveal('rise')}>
          Natural wood, engraved and finished by hand at a California workbench, for people who will pay
          a little more for real time and care. You approve a proof before anything is engraved.
        </p>
        <ul className="spec" {...reveal('stagger')}>
          {PROMISES.map((promise) => <li key={promise}>{promise}</li>)}
        </ul>
      </div>

      <HomeSections products={products} />
    </>
  );
}
