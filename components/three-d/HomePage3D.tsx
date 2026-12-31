import type { Product } from '@/lib/products';
import { HomeBelow } from './HomeBelow';
import { HomeStage, type Shown } from './HomeStage';
import { RING } from './home-story';
import { HERE, LEAN_HOME, LOW, MIDDLE, PLAIN } from './page-bits';

import '@/styles/three-d.css';

const made = (p: Product) => (p.wood ? p.wood.charAt(0).toUpperCase() + p.wood.slice(1) : p.material.split('·')[0].trim());

/** The homepage with its first screen in 3D. What stands under it is in HomeBelow. */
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

      <HomeBelow products={products} />
    </>
  );
}
