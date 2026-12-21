// Leaf's Apple Pay sheet asks here what an order costs: the pieces at the
// shop's prices, the studio's shipping and, once Apple Pay shares the address,
// Stripe Tax. Nothing is charged here. See lib/leaf-order.ts.

import { NextResponse } from 'next/server';
import { priceLines, readAddress, totals } from '@/lib/leaf-order';
import { StripeError, stripeKey } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!stripeKey()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  let body: { items?: unknown; address?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const lines = await priceLines(body.items);
  if (!lines) return NextResponse.json({ error: 'bad_line' }, { status: 400 });
  try {
    const t = await totals(lines, readAddress(body.address));
    return NextResponse.json({
      lines: t.lines.map((line) => ({ name: line.name, cents: line.unitCents * line.quantity })),
      subtotalCents: t.subtotalCents,
      shippingCents: t.shippingCents,
      taxCents: t.taxCents,
      totalCents: t.totalCents,
      taxKnown: t.taxCalculation !== null,
    });
  } catch (error) {
    const status = error instanceof StripeError ? error.status : 502;
    console.error('Leaf quote failed', error);
    return NextResponse.json({ error: 'quote_failed' }, { status: status >= 500 ? 502 : 400 });
  }
}
