// The few Stripe calls the site makes, over Stripe's REST API with the secret key
// in STRIPE_SECRET_KEY (no SDK: one fetch each). Server-side only.

export type StripeFields = Record<string, string | number | boolean | undefined>;

export class StripeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export function stripeKey(): string | null {
  return process.env.STRIPE_SECRET_KEY || null;
}

/** Stripe takes form-encoded nested keys: a[b][0][c]=d. Undefined fields are left out. */
export function form(fields: StripeFields): string {
  return Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

export async function stripe<T>(path: string, fields: StripeFields, idempotencyKey?: string): Promise<T> {
  const key = stripeKey();
  if (!key) throw new StripeError('not_configured', 503);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers,
    body: form(fields),
    cache: 'no-store',
  });
  const body = (await response.json()) as T & { error?: { message?: string; code?: string } };
  if (!response.ok) {
    throw new StripeError(body.error?.message ?? 'stripe_failed', response.status, body.error?.code);
  }
  return body;
}
