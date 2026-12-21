import type { Metadata } from 'next';
import { PieceView, pieceMetadata } from '@/components/PieceView';
import { isProductSlug } from '@/lib/pieces';
import { getProducts } from '@/lib/products';
import { countTap } from '@/lib/pieceStore';

type Props = { params: { code: string }; searchParams: { s?: string } };

function slugOf(searchParams: Props['searchParams']): string | undefined {
  const slug = typeof searchParams.s === 'string' ? searchParams.s.toLowerCase() : undefined;
  return slug && isProductSlug(slug) ? slug : undefined;
}

/* What a tap on a piece's tag opens when Leaf isn't on the phone (an iPhone
   with Leaf never gets here: iOS opens the link in the app). See lib/pieces.ts. */
export function generateMetadata({ params, searchParams }: Props): Metadata {
  return pieceMetadata(params.code, 'c', slugOf(searchParams));
}

export default async function Page({ params, searchParams }: Props) {
  const slug = slugOf(searchParams);
  await countTap(params.code.toLowerCase());
  const product = slug ? (await getProducts()).find((each) => each.slug === slug) : undefined;
  return <PieceView code={params.code} kind="c" product={product} />;
}
