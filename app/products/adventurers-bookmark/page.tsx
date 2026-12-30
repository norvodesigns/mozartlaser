import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductData } from '@/components/ProductData';
import { BookmarkPage } from '@/components/three-d/BookmarkPage';
import { getProducts } from '@/lib/products';
import { productMetadata } from '@/lib/seo';

// The Adventurer's Bookmark has a page of its own, in 3D. It takes the place of the ordinary
// listing at the same address (app/products/[slug]), with the same title, description and
// structured data. To bring the ordinary one back, delete this file and take the slug out of
// OWN_PAGE in lib/products.ts.
const SLUG = 'adventurers-bookmark';

export async function generateMetadata(): Promise<Metadata> {
  const product = (await getProducts()).find((p) => p.slug === SLUG);
  return product ? productMetadata(product) : { title: 'Product not found' };
}

export default async function AdventurersBookmark() {
  const all = await getProducts();
  const product = all.find((p) => p.slug === SLUG);
  if (!product) notFound();
  return (
    <>
      <ProductData product={product} />
      <BookmarkPage product={product} picks={all} live />
    </>
  );
}
