import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PiecePage } from '@/components/three-d/PiecePage';
import { TOLD } from '@/components/three-d/piece-stories';
import { getProducts } from '@/lib/products';

// The 3D listings at addresses nothing links to, to be looked at on a phone before they replace the
// ordinary ones. They count nothing and search engines are told to leave them out.
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(TOLD).map((slug) => ({ slug }));

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const product = (await getProducts()).find((p) => p.slug === params.slug);
  return { title: `${product?.name ?? 'Product'} preview`, robots: { index: false, follow: false } };
}

export default async function PiecePreview({ params }: { params: { slug: string } }) {
  const all = await getProducts(), product = all.find((p) => p.slug === params.slug);
  if (!product) notFound();
  return <PiecePage product={product} all={all} live={false} />;
}
