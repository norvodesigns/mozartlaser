// Shipping, as the studio charges it (Caleb, 21 Dec 2026): $2 for the small
// pieces (bookmarks, coins, tags, coasters, plaques) and $5 for cutting boards
// and the other large or heavy ones. One rate covers the whole order, anywhere
// in the US, however many pieces are in it: an order with one large piece in it
// ships at the large rate.
//
// Used by the checkout route (app/api/checkout), which is where Stripe gets it.

import type { Product } from './products';

export type ShippingTier = 'small' | 'large';

export const SHIPPING_CENTS: Record<ShippingTier, number> = { small: 200, large: 500 };

/** Shown in Stripe Checkout under the shipping line. */
export const SHIPPING_DAYS = { min: 3, max: 8 } as const;

/**
 * Pieces that ship at the large rate although their category doesn't say so:
 * the triptych is three plaques in one box, and a set of four slate coasters
 * weighs far more than wood.
 */
const LARGE_SLUGS = new Set(['stone-steel-and-sky', 'slate-winter-sky-coasters', 'slate-monogram-coasters']);

export function tierFor(product: Pick<Product, 'slug' | 'category'>): ShippingTier {
  if (product.category.toLowerCase() === 'cutting boards') return 'large';
  return LARGE_SLUGS.has(product.slug) ? 'large' : 'small';
}

/**
 * A line no catalogue product matches (a blank-stock order, an old cart) goes
 * by its name: a cutting board is large, everything else the studio cuts on
 * blank stock is small.
 */
export function tierForName(name: string): ShippingTier {
  return /cutting board/i.test(name) ? 'large' : 'small';
}

export function orderTier(tiers: ShippingTier[]): ShippingTier {
  return tiers.includes('large') ? 'large' : 'small';
}
