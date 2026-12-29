import type { Metadata } from 'next';
import Link from 'next/link';
import { toCardProduct } from '@/components/ProductCard';
import { reveal } from '@/lib/reveal';
import { getCategories, getProducts, type Product } from '@/lib/products';
import { collectionPath, collections } from '@/lib/collections';
import { ProductsBrowser } from './ProductsBrowser';

export const metadata: Metadata = {
  title: 'Engraved wood gifts: bookmarks, plaques and coasters',
  description:
    'Every piece in the shop: handmade laser engraved plaques, bookmarks, coasters, coins and cutting boards in natural poplar, pine and acacia. Finished by hand in California, ships in 3–5 days.',
  alternates: { canonical: '/products' },
};

/* Static, not rendered per request: reading `searchParams` here made every
   visit a cold serverless render, and made the page impossible to prefetch —
   the header's link to it fetched nothing, so every click waited on the
   server. The ?category= a PDP links with is read on the client instead. */
/** What the shop search matches against: name, kind, material, description
    and bullets, lower-cased, with any markup in the description stripped. */
function searchTextFor(product: Product): string {
  return [
    product.name,
    product.category,
    product.material,
    product.description.replace(/<[^>]*>/g, ' '),
    ...product.bullets,
  ]
    .join(' ')
    .toLowerCase();
}

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);

  return (
    <section className="wrap section">
      <div className="head" {...reveal('stagger')}>
        <p className="eyebrow">The shop</p>
        <h1>
          Gallery of <em>Crafted Pieces</em>
        </h1>
        <p className="lede">
          Every piece is handmade to order in natural wood and finished by hand.
          Anything here can carry a name, a date or a design of your own.
        </p>
      </div>

      <ProductsBrowser
        products={products.map(toCardProduct)}
        categories={categories}
        searchText={Object.fromEntries(products.map((p) => [p.slug, searchTextFor(p)]))}
      />

      <nav className="row qa-more" aria-label="Collections" {...reveal('stagger')}>
        {collections.map((collection) => (
          <Link className="textlink" key={collection.slug} href={collectionPath(collection)}>
            {collection.label} →
          </Link>
        ))}
      </nav>
    </section>
  );
}
