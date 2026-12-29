import type { Metadata } from 'next';
import { reveal } from '@/lib/reveal';
import { getProducts } from '@/lib/products';
import { CreateFlow } from './CreateFlow';

export const metadata: Metadata = {
  title: 'Custom laser engraving: plaques, bookmarks, coasters',
  description:
    'Custom engraving in natural wood and slate: a name, a date, a photo or your own design. We email you a proof before anything is cut, then finish it by hand in California.',
  alternates: { canonical: '/create' },
};

/* Static, so it's served from the edge and prefetched from every link to it.
   The ?product=&text= a product page hands over is read in the flow itself.
   Only the three fields the picker draws are sent to the client — the full
   catalogue with every description and bullet list made this the heaviest
   page on the site. */
export default async function CreatePage() {
  const all = await getProducts();
  const products = all.map((product) => ({
    slug: product.slug,
    name: product.name,
    images: product.images.slice(0, 1),
    personalizePrice: product.personalizePrice ?? null,
  }));

  // The plain bookmarks a gift set can be made with: catalogue pieces that
  // need no name of their own, one design each (not the two-pack).
  const bookmarks = all
    .filter(
      (product) =>
        product.category === 'Bookmarks' && !product.custom && !/pack/i.test(product.name),
    )
    .map((product) => ({ slug: product.slug, name: product.name }));

  return (
    <section className="section">
      <div className="wrap">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">Made to order</p>
          <h1>
            Tell us what you <em>want</em>
          </h1>
          <p className="lede">
            A name, a date, a photo, a design. Answer three short steps and we will
            send a proof before anything is cut, then make it by hand.
          </p>
        </div>

        <CreateFlow products={products} bookmarks={bookmarks} />
      </div>
    </section>
  );
}
