import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductData } from '@/components/ProductData';
import { getProducts } from '@/lib/products';
import { productMetadata } from '@/lib/seo';
import { PiecePage } from './PiecePage';

// A piece's 3D page in the place of its ordinary listing: same address, title, description and structured data, and it
// counts. Each one is a file of its own (app/products/<slug>/page.tsx), so the other listings fetch none of this. To bring
// an ordinary listing back, delete that file and take the slug out of OWN_PAGE in lib/products.ts.

export async function liveMetadata(slug: string): Promise<Metadata> {
  const product = (await getProducts()).find((p) => p.slug === slug);
  return product ? productMetadata(product) : { title: 'Product not found' };
}

export async function LivePiece({ slug }: { slug: string }) {
  const all = await getProducts(), product = all.find((p) => p.slug === slug);
  if (!product) notFound();
  return (
    <>
      <ProductData product={product} />
      <PiecePage product={product} all={all} live />
    </>
  );
}
