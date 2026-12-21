// Leaf's Apple Pay sheet pays here. The app sends what's in the order, the
// shipping contact Apple Pay shared and the Apple Pay token; this works the
// price out again on the server (lib/leaf-order.ts), turns the token into a
// Stripe card token, charges it with a PaymentIntent and records the order in
// the dashboard, as the site's success page does for a web checkout.
//
// Apple Pay tokens need the merchant ID merchant.com.mozartlaser registered with
// Stripe (Settings › Payments › Apple Pay › iOS certificates).

import { NextResponse } from 'next/server';
import { priceLines, readAddress, totals } from '@/lib/leaf-order';
import { stripe, StripeError, stripeKey, type StripeFields } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

const ORDERS_API_URL =
  process.env.NEXT_PUBLIC_ORDERS_API_URL ??
  'https://dashboard.norvodesigns.com/api/public/v1/businesses/mozart-laser/orders';

type PayBody = {
  items?: unknown;
  address?: unknown;
  email?: unknown;
  /** The quote the sheet showed, in cents; the charge refuses to differ from it. */
  expectedTotalCents?: unknown;
  /** A random id the app makes per tap of Pay, so a retry never charges twice. */
  attempt?: unknown;
  token?: {
    paymentData?: unknown;
    transactionIdentifier?: unknown;
    network?: unknown;
    displayName?: unknown;
  };
};

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export async function POST(request: Request) {
  if (!stripeKey()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  let body: PayBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const lines = await priceLines(body.items);
  const address = readAddress(body.address);
  const email = text(body.email, 200);
  const paymentData = text(body.token?.paymentData, 20_000);
  const attempt = text(body.attempt, 80);
  if (!lines || !address || !address.line1 || !paymentData || !attempt) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  try {
    const t = await totals(lines, address);
    if (typeof body.expectedTotalCents === 'number' && body.expectedTotalCents !== t.totalCents) {
      return NextResponse.json({ error: 'total_changed', totalCents: t.totalCents }, { status: 409 });
    }

    // The Apple Pay payment data, as Stripe's own iOS library sends it.
    const token = await stripe<{ id: string }>(
      'tokens',
      {
        pk_token: paymentData,
        pk_token_transaction_id: text(body.token?.transactionIdentifier, 200) || undefined,
        pk_token_payment_network: text(body.token?.network, 40) || undefined,
        pk_token_instrument_name: text(body.token?.displayName, 120) || undefined,
      },
      `leaf-token-${attempt}`,
    );

    const summary = lines.map((line) => `${line.quantity} × ${line.name}`).join(', ');
    const fields: StripeFields = {
      amount: t.totalCents,
      currency: 'usd',
      confirm: true,
      'payment_method_types[0]': 'card',
      'payment_method_data[type]': 'card',
      'payment_method_data[card][token]': token.id,
      description: `Mozart Laser order from Leaf: ${summary}`.slice(0, 500),
      receipt_email: email || undefined,
      'shipping[name]': address.name || 'Customer',
      'shipping[address][line1]': address.line1,
      'shipping[address][line2]': address.line2 || undefined,
      'shipping[address][city]': address.city,
      'shipping[address][state]': address.state,
      'shipping[address][postal_code]': address.postalCode,
      'shipping[address][country]': address.country || 'US',
      'metadata[source]': 'leaf_apple_pay',
      'metadata[items]': summary.slice(0, 500),
      'metadata[shipping_cents]': t.shippingCents,
      'metadata[tax_cents]': t.taxCents,
      'metadata[tax_calculation]': t.taxCalculation ?? undefined,
    };
    const intent = await stripe<{ id: string; status: string }>('payment_intents', fields, `leaf-pay-${attempt}`);
    if (intent.status !== 'succeeded') {
      return NextResponse.json({ error: 'not_completed', status: intent.status }, { status: 402 });
    }

    // Best effort from here: the customer has paid, so nothing below may fail the answer.
    if (t.taxCalculation) {
      await stripe('tax/transactions/create_from_calculation', {
        calculation: t.taxCalculation,
        reference: intent.id,
      }).catch((error) => console.error('Tax transaction failed', intent.id, error));
    }
    await fetch(ORDERS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: address.name,
        customer_email: email || undefined,
        source: 'cart',
        stripe_session_id: intent.id,
        items: lines.map((line) => ({
          name: line.name,
          quantity: line.quantity,
          unit_price: line.unitCents / 100,
          detail: [
            line.detail,
            `Ship to: ${address.name}, ${address.line1}${address.line2 ? `, ${address.line2}` : ''}, ${address.city}, ${address.state} ${address.postalCode}`,
          ].join('\n'),
        })),
      }),
    }).catch((error) => console.error('Dashboard order failed', intent.id, error));

    return NextResponse.json({ ok: true, payment: intent.id, totalCents: t.totalCents });
  } catch (error) {
    console.error('Leaf payment failed', error);
    if (error instanceof StripeError && error.status < 500) {
      return NextResponse.json({ error: 'declined', message: error.code ?? 'card_error' }, { status: 402 });
    }
    return NextResponse.json({ error: 'payment_failed' }, { status: 502 });
  }
}
