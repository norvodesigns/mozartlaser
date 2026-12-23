import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { reveal } from '@/lib/reveal';
import Image from 'next/image';
import type { Product } from '@/lib/products';
import { LEAF_APP_STORE_ID, LEAF_APP_STORE_URL, isPieceCode, openInLeafLink, pieceLink, type PieceKind } from '@/lib/pieces';

const WHAT: Record<PieceKind, string> = {
  p: 'tap it to start reading the book it lives in.',
  r: 'lay your phone in it and reading starts; lift it and the timer pauses.',
  c: 'touch your phone to it and the tea timer starts.',
};

export function pieceMetadata(code: string, kind: PieceKind, productSlug?: string): Metadata {
  return {
    title: 'A piece made by hand',
    description: 'A Mozart Laser piece, engraved and finished by hand in California.',
    robots: { index: false, follow: false },
    // Safari's own banner: Open in Leaf when it's installed, Get otherwise.
    other: { 'apple-itunes-app': `app-id=${LEAF_APP_STORE_ID}, app-argument=${pieceLink(code, kind, productSlug)}` },
  };
}

export function PieceView({ code: raw, kind, product }: { code: string; kind: PieceKind; product?: Product }) {
  const photo = product?.images[0];
  const code = raw.toLowerCase();
  if (!isPieceCode(code)) notFound();

  return (
    <section className="wrap status">
      <div className="head head--center" {...reveal('stagger')}>
        <p className="eyebrow">Mozart Laser</p>
        {photo && (
          <Image src={photo.src} alt={product?.name ?? "A Mozart Laser piece"} width={photo.width} height={photo.height} className="piece-photo" priority />
        )}
        <h1>
          {product ? product.name : (
            <>
              Made by <em>hand</em>, for reading
            </>
          )}
        </h1>
        <p className="lede">
          This piece was engraved and finished by hand at a workbench in California. Its tag opens
          Leaf, the reading app from the same bench: {WHAT[kind]}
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
      <p {...reveal('fade')}>
        Already have Leaf? <a href={openInLeafLink(code, kind, product?.slug)}>Open it in Leaf</a>
      </p>
      <p className="piece-code" {...reveal('fade')}>
        Piece {code}
      </p>
    </section>
  );
}
