import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { reveal } from '@/lib/reveal';
import { LEAF_APP_STORE_ID, LEAF_APP_STORE_URL, isPieceCode, pieceLink } from '@/lib/pieces';

type Props = { params: { code: string } };

export function generateMetadata({ params }: Props): Metadata {
  return {
    title: 'A piece made by hand',
    description: 'A Mozart Laser piece, engraved and finished by hand in California.',
    robots: { index: false, follow: false },
    // Safari's own banner: Open in Leaf when it's installed, Get otherwise.
    other: { 'apple-itunes-app': `app-id=${LEAF_APP_STORE_ID}, app-argument=${pieceLink(params.code)}` },
  };
}

/* What a tap on a piece's tag opens when Leaf isn't on the phone (an iPhone
   with Leaf never gets here: iOS opens the link in the app). */
export default function PiecePage({ params }: Props) {
  const code = params.code.toLowerCase();
  if (!isPieceCode(code)) notFound();

  return (
    <section className="wrap status">
      <div className="head head--center" {...reveal('stagger')}>
        <p className="eyebrow">Mozart Laser</p>
        <h1>
          Made by <em>hand</em>, for reading
        </h1>
        <p className="lede">
          This piece was engraved and finished by hand at a workbench in California. Its tag opens
          Leaf, the reading app from the same bench: tap it to start reading the book it lives in.
        </p>
      </div>
      <div className="row" style={{ justifyContent: 'center' }} {...reveal('stagger')}>
        <a href={LEAF_APP_STORE_URL} className="btn">
          Get Leaf on the App Store
        </a>
        <Link href="/products" className="btn btn--secondary">
          See the shop
        </Link>
      </div>
      <p className="piece-code" {...reveal('fade')}>
        Piece {code}
      </p>
    </section>
  );
}
