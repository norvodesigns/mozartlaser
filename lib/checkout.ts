// Starts a Stripe Checkout for some cart lines and returns where to send the
// customer, or null if checkout could not start.
//
// The site's own route (app/api/checkout) carries the studio's shipping rule.
// Until its Stripe key is set it says so, and the cart goes to the old checkout
// server instead, so a customer can always pay.

import type { CartItem } from '@/components/CartProvider';

const SITE_CHECKOUT = '/api/checkout';
const OLD_CHECKOUT =
  process.env.NEXT_PUBLIC_CHECKOUT_ENDPOINT ??
  'https://mozart-backend.onrender.com/create-checkout-session';

async function post(endpoint: string, lines: CartItem[]): Promise<{ url?: string; fallback?: boolean }> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // Both servers read `name`, so send the Stripe-facing one there.
    body: JSON.stringify({
      items: lines.map((line) => ({ ...line, name: line.checkoutName ?? line.name })),
    }),
  });
  try {
    return await response.json();
  } catch {
    return { fallback: true };
  }
}

export async function startCheckout(lines: CartItem[]): Promise<string | null> {
  try {
    const session = await post(SITE_CHECKOUT, lines);
    if (session.url) return session.url;
    if (!session.fallback) return null;
  } catch {
    /* The site's own route unreachable: try the old server. */
  }
  try {
    const session = await post(OLD_CHECKOUT, lines);
    return session.url ?? null;
  } catch {
    return null;
  }
}
