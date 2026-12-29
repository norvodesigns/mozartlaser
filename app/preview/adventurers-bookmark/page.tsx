import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookmarkPage } from '@/components/three-d/BookmarkPage';
import { getProducts } from '@/lib/products';

// A look at the 3D product page before it takes the listing's place. Nothing links here,
// it isn't in the sitemap, and search engines are asked to leave it alone. It sells the
// real piece through the real cart, but counts no visits (`live` is off).
export const metadata: Metadata = {
  title: 'Adventurer’s Bookmark, preview',
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: '/products/adventurers-bookmark' },
};

export default async function Preview() {
  const all = await getProducts();
  const product = all.find((p) => p.slug === 'adventurers-bookmark');
  if (!product) notFound();
  return <BookmarkPage product={product} picks={all} live={false} />;
}
