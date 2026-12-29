// Counts what happens in the shop, for the owner's numbers in Norvo Studio:
// which piece was looked at, added to the cart, taken to checkout and bought.
//
// Each event goes on a queue, window.norvoShop, which Norvo Studio's script
// (loaded in app/layout.tsx) picks up. Until it does, the queue is an array
// nobody reads.
//
// Only the listing's slug is ever passed: never a name, an email or the words
// on a piece. A line made without a shop piece has no slug and isn't counted.
// Nothing here can throw, so counting can't get in the way of a sale.

export type ShopEventType =
  | 'product_view'
  | 'gallery'
  | 'add_to_cart'
  | 'checkout_start'
  | 'purchase'
  /** The 3D piece is on screen and can be moved. */
  | 'three_d_ready'
  /** The visitor got the photographs instead of the 3D piece. */
  | 'three_d_fallback';

export type ShopEvent = { type: ShopEventType; product: string; order?: string };

declare global {
  interface Window {
    norvoShop?: { push: (event: ShopEvent) => unknown };
  }
}

/** Counts one event for one piece. `order` is the Stripe session, on a purchase only. */
export function countShop(type: ShopEventType, product: string | undefined, order?: string): void {
  try {
    if (!product) return;
    const event: ShopEvent = order ? { type, product, order } : { type, product };
    const queue = (window.norvoShop = window.norvoShop || ([] as ShopEvent[]));
    queue.push(event);
  } catch {
    /* A missed count is fine; a broken cart is not. */
  }
}

/** Counts one event for each different piece in a cart, however many of it there are. */
export function countShopLines(
  type: ShopEventType,
  lines: { slug?: string }[],
  order?: string,
): void {
  try {
    new Set(lines.map((line) => line.slug)).forEach((slug) => countShop(type, slug, order));
  } catch {
    /* As above. */
  }
}
