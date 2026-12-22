// What a Leaf order is and what it costs, worked out on the server only, for
// Leaf's own Apple Pay sheet (app/api/leaf/quote and app/api/leaf/pay).
//
// Prices never come from the app: a shop piece costs what the catalogue says,
// a quote bookmark costs LEAF_SETTINGS.quoteBookmarkPrice, and a piece Leaf
// made costs its made-to-order blank's price (LEAF_SETTINGS.madePieces). Shipping is the
// studio's rule (lib/shipping.ts) and tax is Stripe Tax's, from the address.

import { getProducts } from './products';
import { LEAF_SETTINGS, ORDERED_IN_LEAF, madeDetail, QUOTE_BORDERS, QUOTE_MAX, QUOTE_TYPEFACES, BY_MAX, cleanLine } from './leaf';
import { orderTier, SHIPPING_CENTS, tierFor, type ShippingTier } from './shipping';
import { stripe } from './stripe';

export type LeafLineInput = {
  /** A shop piece by its slug, bought as shown. */
  slug?: string;
  /** A quote bookmark: the words, the book under them, the typeface and border keys. */
  quote?: { words?: string; by?: string; type?: string; border?: string };
  /** A piece Leaf made from the reader's reading, on one of the made-to-order blanks (LEAF_MADE). */
  made?: { form?: string; kind?: string; words?: string; by?: string; type?: string; art?: string; file?: string };
  quantity?: number;
};

export type LeafAddress = {
  name?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
};

export type PricedLine = {
  name: string;
  unitCents: number;
  quantity: number;
  detail: string;
  tier: ShippingTier;
  reference: string;
};

export type LeafTotals = {
  lines: PricedLine[];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  taxCalculation: string | null;
};

const MAX_LINES = 10;
const MAX_QUANTITY = 10;

export async function priceLines(inputs: unknown): Promise<PricedLine[] | null> {
  if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > MAX_LINES) return null;
  const products = await getProducts();
  const lines: PricedLine[] = [];
  for (const raw of inputs as LeafLineInput[]) {
    if (!raw || typeof raw !== 'object') return null;
    const quantity = Number(raw.quantity ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
    if (raw.quote) {
      const words = cleanLine(raw.quote.words ?? null, QUOTE_MAX);
      if (!words) return null;
      const by = cleanLine(raw.quote.by ?? null, BY_MAX);
      const type = raw.quote.type ?? '';
      const typeface = Object.prototype.hasOwnProperty.call(QUOTE_TYPEFACES, type)
        ? QUOTE_TYPEFACES[type]
        : QUOTE_TYPEFACES.serifItalic;
      const borderKey = raw.quote.border ?? '';
      const border = Object.prototype.hasOwnProperty.call(QUOTE_BORDERS, borderKey) ? QUOTE_BORDERS[borderKey] : 'None';
      const detail = [
        'Piece: Quote bookmark',
        `Words: “${words}”`,
        by ? `Under them: ${by}` : null,
        `Type: ${typeface}`,
        `Border: ${border}`,
        ORDERED_IN_LEAF,
        'Paid with: Apple Pay in Leaf',
      ]
        .filter(Boolean)
        .join('\n');
      lines.push({
        name: 'Custom Quote Bookmark',
        unitCents: Math.round(LEAF_SETTINGS.quoteBookmarkPrice * 100),
        quantity,
        detail,
        tier: 'small',
        reference: 'quote-bookmark',
      });
      continue;
    }
    if (raw.made) {
      const made = madeDetail(raw.made);
      if (!made) return null;
      lines.push({
        name: made.name,
        unitCents: Math.round(made.price * 100),
        quantity,
        detail: `${made.detail}\nPaid with: Apple Pay in Leaf`,
        tier: 'small',
        reference: `leaf-made-${made.form}`,
      });
      continue;
    }
    const product = products.find((p) => p.slug === raw.slug);
    // Made-to-order pieces need a proof first, so they go through the order form on the site.
    if (!product || product.custom) return null;
    lines.push({
      name: product.checkoutName || product.name,
      unitCents: Math.round(product.price * 100),
      quantity,
      detail: [ORDERED_IN_LEAF, 'Paid with: Apple Pay in Leaf'].join('\n'),
      tier: tierFor(product),
      reference: product.slug,
    });
  }
  return lines;
}

/** Shipping, and tax when the address is known (Stripe Tax). */
export async function totals(lines: PricedLine[], address: LeafAddress | null): Promise<LeafTotals> {
  const subtotalCents = lines.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
  const shippingCents = SHIPPING_CENTS[orderTier(lines.map((line) => line.tier))];
  let taxCents = 0;
  let taxCalculation: string | null = null;
  if (address?.postalCode) {
    const fields: Record<string, string | number> = {
      currency: 'usd',
      'customer_details[address][line1]': address.line1 ?? '',
      'customer_details[address][city]': address.city ?? '',
      'customer_details[address][state]': address.state ?? '',
      'customer_details[address][postal_code]': address.postalCode,
      'customer_details[address][country]': (address.country || 'US').toUpperCase(),
      'customer_details[address_source]': 'shipping',
      'shipping_cost[amount]': shippingCents,
      'shipping_cost[tax_behavior]': 'exclusive',
    };
    lines.forEach((line, i) => {
      fields[`line_items[${i}][amount]`] = line.unitCents * line.quantity;
      fields[`line_items[${i}][quantity]`] = line.quantity;
      fields[`line_items[${i}][reference]`] = `${line.reference}-${i}`;
      fields[`line_items[${i}][tax_behavior]`] = 'exclusive';
    });
    const calc = await stripe<{ id: string; tax_amount_exclusive: number }>('tax/calculations', fields);
    taxCents = calc.tax_amount_exclusive;
    taxCalculation = calc.id;
  }
  return {
    lines,
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    taxCalculation,
  };
}

/** The address as the app sends it, trimmed; null without a postal code. */
export function readAddress(raw: unknown): LeafAddress | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const text = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const address: LeafAddress = {
    name: text(a.name),
    line1: text(a.line1),
    line2: text(a.line2),
    city: text(a.city),
    state: text(a.state, 40),
    postalCode: text(a.postalCode, 20),
    country: text(a.country, 2) || 'US',
  };
  return address.postalCode ? address : null;
}
