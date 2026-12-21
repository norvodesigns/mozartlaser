// Stripe Checkout for the shop, the custom flow and Leaf's buy page.
//
// It replaces the old checkout server (mozart-backend on Render) so the studio's
// own shipping rule (lib/shipping.ts) can apply. The shape is the old server's:
// POST { items: CartItem[] } and get back { url } to send the customer to.
//
// It needs STRIPE_SECRET_KEY in the project's environment. Until that is set it
// answers 503 with { fallback: true }, and lib/checkout.ts sends the cart to the
// old server instead, so checkout keeps working either way.
//
// Prices: a fixed-price piece from the catalogue is charged at the catalogue's
// price, whatever the browser sent. A made-to-order line is priced by the
// custom flow (lib/custom.ts) in the browser, as it always was.

import { NextResponse } from 'next/server';
import { getProducts, type Product } from '@/lib/products';
import { orderTier, SHIPPING_CENTS, SHIPPING_DAYS, tierFor, tierForName, type ShippingTier } from '@/lib/shipping';

export const dynamic = 'force-dynamic';

type IncomingLine = {
  name?: unknown;
  checkoutName?: unknown;
  slug?: unknown;
  price?: unknown;
  priceId?: unknown;
  quantity?: unknown;
};

type Line = { name: string; unitCents: number; priceId: string | null; quantity: number; tier: ShippingTier };

const MAX_LINES = 30;
const MAX_QUANTITY = 50;
const MAX_UNIT_DOLLARS = 2000;

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function matchProduct(raw: IncomingLine, products: Product[]): Product | undefined {
  const slug = text(raw.slug, 120);
  if (slug) {
    const bySlug = products.find((p) => p.slug === slug);
    if (bySlug) return bySlug;
  }
  const names = [text(raw.name, 200), text(raw.checkoutName, 200)].filter(Boolean);
  return products.find((p) => names.includes(p.name) || names.includes(p.checkoutName));
}

function madeToOrder(raw: IncomingLine): boolean {
  return /made to order/i.test(text(raw.name, 200)) || /made to order/i.test(text(raw.checkoutName, 200));
}

function toLine(raw: IncomingLine, products: Product[]): Line | null {
  const quantity = Number(raw.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;

  const product = matchProduct(raw, products);
  // The name Stripe shows: the shop's checkout name where the browser sent one.
  const name = text(raw.name, 200) || product?.checkoutName || product?.name || '';
  if (!name) return null;

  // A plain catalogue piece is charged what the catalogue says it costs.
  const fixed = product !== undefined && !product.custom && !madeToOrder(raw);
  const dollars = fixed && product ? product.price : Number(raw.price);
  if (!Number.isFinite(dollars) || dollars <= 0 || dollars > MAX_UNIT_DOLLARS) return null;

  const priceId = fixed && product?.stripePriceId ? product.stripePriceId : null;
  const tier = product ? tierFor(product) : tierForName(name);
  return { name, unitCents: Math.round(dollars * 100), priceId, quantity, tier };
}

/** Stripe's API takes form-encoded nested keys: a[b][0][c]=d. */
function form(fields: Record<string, string | number | boolean>): string {
  return Object.entries(fields)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

export async function POST(request: Request) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: 'not_configured', fallback: true }, { status: 503 });

  let body: { items?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const rawItems = Array.isArray(body.items) ? (body.items as IncomingLine[]) : [];
  if (rawItems.length === 0 || rawItems.length > MAX_LINES) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  const products = await getProducts();
  const lines = rawItems.map((raw) => toLine(raw, products));
  if (lines.some((line) => line === null)) {
    return NextResponse.json({ error: 'bad_line' }, { status: 400 });
  }
  const valid = lines as Line[];
  const tier = orderTier(valid.map((line) => line.tier));

  const origin = new URL(request.url).origin;
  const fields: Record<string, string | number | boolean> = {
    mode: 'payment',
    success_url: `${origin}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/order/cancelled`,
    allow_promotion_codes: true,
    // Sales tax, worked out by Stripe Tax from the address, as the old server did.
    'automatic_tax[enabled]': true,
    'shipping_address_collection[allowed_countries][0]': 'US',
    'shipping_options[0][shipping_rate_data][type]': 'fixed_amount',
    'shipping_options[0][shipping_rate_data][display_name]': 'Shipping',
    'shipping_options[0][shipping_rate_data][fixed_amount][amount]': SHIPPING_CENTS[tier],
    'shipping_options[0][shipping_rate_data][fixed_amount][currency]': 'usd',
    'shipping_options[0][shipping_rate_data][tax_behavior]': 'exclusive',
    'shipping_options[0][shipping_rate_data][delivery_estimate][minimum][unit]': 'business_day',
    'shipping_options[0][shipping_rate_data][delivery_estimate][minimum][value]': SHIPPING_DAYS.min,
    'shipping_options[0][shipping_rate_data][delivery_estimate][maximum][unit]': 'business_day',
    'shipping_options[0][shipping_rate_data][delivery_estimate][maximum][value]': SHIPPING_DAYS.max,
    'metadata[shipping_tier]': tier,
  };
  valid.forEach((line, i) => {
    const at = `line_items[${i}]`;
    fields[`${at}[quantity]`] = line.quantity;
    if (line.priceId) {
      fields[`${at}[price]`] = line.priceId;
    } else {
      fields[`${at}[price_data][currency]`] = 'usd';
      fields[`${at}[price_data][unit_amount]`] = line.unitCents;
      fields[`${at}[price_data][tax_behavior]`] = 'exclusive';
      fields[`${at}[price_data][product_data][name]`] = line.name;
    }
  });

  try {
    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form(fields),
      cache: 'no-store',
    });
    const session = (await response.json()) as { url?: string; error?: { message?: string } };
    if (!response.ok || !session.url) {
      console.error('Stripe checkout session failed', response.status, session.error?.message);
      return NextResponse.json({ error: 'stripe_failed', fallback: true }, { status: 502 });
    }
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('Stripe checkout session failed', error);
    return NextResponse.json({ error: 'stripe_unreachable', fallback: true }, { status: 502 });
  }
}
