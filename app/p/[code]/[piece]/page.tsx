import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PieceView, pieceMetadata } from '@/components/PieceView';
import { isPieceCode, isProductSlug } from '@/lib/pieces';
import { getProducts } from '@/lib/products';
import { countTap } from '@/lib/pieceStore';

/* A bookmark's tag with its design first: /p/<slug>/<code> (see SLUG_IN_PATH in
   lib/pieces.ts). Next wants one name for a folder at one level, so here `code`
   holds the slug and `piece` the code. */
type Props = { params: { code: string; piece: string } };

function read(params: Props['params']): { slug: string; code: string } | null {
  const slug = params.code.toLowerCase();
  const code = params.piece.toLowerCase();
  // Every bookmark's slug has a hyphen and no code does, so the two can't be mistaken for each other (as in Leaf).
  return isProductSlug(slug) && slug.includes('-') && isPieceCode(code) ? { slug, code } : null;
}

export function generateMetadata({ params }: Props): Metadata {
  const tag = read(params);
  return tag ? pieceMetadata(tag.code, 'p', tag.slug) : {};
}

export default async function Page({ params }: Props) {
  const tag = read(params);
  if (!tag) notFound();
  await countTap(tag.code);
  const product = (await getProducts()).find((each) => each.slug === tag.slug);
  return <PieceView code={tag.code} kind="p" product={product} />;
}
