import type { Metadata } from 'next';
import { getProducts } from '@/lib/products';
import { BenchTags, type BenchProduct } from './BenchTags';

export const metadata: Metadata = {
  title: 'Bench: tags',
  robots: { index: false, follow: false },
};

/* Caleb's page for writing tags at the bench (see lib/pieces.ts). It makes a
   new code, shows the link to write onto the tag, and keeps the last few on
   this phone. Making a code changes nothing anywhere else. */
export default async function BenchTagsPage() {
  const products: BenchProduct[] = (await getProducts()).map((product) => ({
    slug: product.slug,
    name: product.name,
    category: product.category,
  }));
  return (
    <section className="wrap status">
      <BenchTags products={products} />
    </section>
  );
}
