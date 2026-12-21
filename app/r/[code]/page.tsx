import type { Metadata } from 'next';
import { PieceView, pieceMetadata } from '@/components/PieceView';

type Props = { params: { code: string } };

/* What a tap on a piece's tag opens when Leaf isn't on the phone (an iPhone
   with Leaf never gets here: iOS opens the link in the app). See lib/pieces.ts. */
export function generateMetadata({ params }: Props): Metadata {
  return pieceMetadata(params.code, 'r');
}

export default function Page({ params }: Props) {
  return <PieceView code={params.code} kind="r" />;
}
