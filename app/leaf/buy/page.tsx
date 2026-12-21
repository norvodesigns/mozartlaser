import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getProducts } from '@/lib/products';
import { LEAF_SETTINGS } from '@/lib/leaf';
import { LeafBuy, type LeafPiece } from './LeafBuy';

export const metadata: Metadata = {
  title: 'Checkout from Leaf',
  description: 'Buying a Mozart Laser piece from the Leaf app.',
  robots: { index: false, follow: false },
};

/* The page the Leaf app opens, in a Safari sheet inside the app, when a reader
   buys a piece (see lib/leaf.ts). Static like every route: what to buy arrives
   in the link and is read on the client, inside its own Suspense. Only what a
   cart line needs goes to the client, and the price always comes from the
   catalogue or LEAF_SETTINGS, never from the link. */
export default async function LeafBuyPage() {
  const all = await getProducts();
  const pieces: LeafPiece[] = all.map((product) => ({
    slug: product.slug,
    name: product.name,
    checkoutName: product.checkoutName,
    price: product.price,
    priceId: product.stripePriceId,
    custom: product.custom,
  }));

  return (
    <section className="wrap status">
      <Suspense fallback={null}>
        <LeafBuy pieces={pieces} quotePrice={LEAF_SETTINGS.quoteBookmarkPrice} shipsIn={LEAF_SETTINGS.shipsIn} />
      </Suspense>
    </section>
  );
}
