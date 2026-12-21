// Mozart Laser inside Leaf, the reading app from the same workbench (Dec 2026).
//
// Leaf shows the shop's pieces and opens checkout on this site, in a Safari
// sheet inside the app. Two things here serve it:
//
// - LEAF_SETTINGS, published at /leaf.json, which the app reads to know whether
//   the free quote bookmark is open, how many letters a bookmark takes and what
//   a quote bookmark costs. Change a value here and push: the app picks it up
//   on its next refresh, with no app update.
// - /leaf/buy, the page the app opens to buy. It builds the cart line, marks
//   the order as coming from Leaf, and goes straight on to Stripe Checkout.

export type LeafSettings = {
  /** The free quote bookmark offer, one per iPhone. False pauses it in the app. */
  freeBookmarkOpen: boolean;
  /** The most letters the app lets a reader put on a quote bookmark. */
  bookmarkLetters: number;
  /** What a paid quote bookmark costs, in dollars. */
  quoteBookmarkPrice: number;
  /** How long a piece takes to ship, as the app words it ("ships in …"). */
  shipsIn: string;
  /** Country codes the free bookmark goes to. */
  shipsTo: string[];
};

export const LEAF_SETTINGS: LeafSettings = {
  freeBookmarkOpen: true,
  bookmarkLetters: 140,
  quoteBookmarkPrice: 14,
  shipsIn: '3 to 5 days',
  shipsTo: ['US'],
};

/** localStorage key that marks this browser's next order as placed from Leaf. */
export const ORDER_FROM_KEY = 'orderFrom';

/** The line the order's brief ends with, so the dashboard shows where it came from. */
export const ORDERED_IN_LEAF = 'Ordered in: Leaf';

/** The faces a quote bookmark can be engraved in, as the app names them (?type=). */
export const QUOTE_TYPEFACES: Record<string, string> = {
  serifItalic: 'Cormorant Garamond SemiBold Italic',
  serif: 'Cormorant Garamond SemiBold',
  sans: 'Work Sans',
};

/**
 * The borders and ornaments a quote bookmark can carry, as the app names them
 * (?border=). Each is original line art for the laser; the workbench burns
 * leaf-border-<id>.svg with the words. No border leaves the parameter off.
 */
export const QUOTE_BORDERS: Record<string, string> = {
  line: 'Fine line (leaf-border-line.svg)',
  double: 'Double line (leaf-border-double.svg)',
  dotted: 'Dotted (leaf-border-dotted.svg)',
  corners: 'Corners (leaf-border-corners.svg)',
  sprigs: 'Sprigs, over and under the words (leaf-border-sprigs.svg)',
  vine: 'Vine (leaf-border-vine.svg)',
};

/** Longest quote and attribution the buy page accepts from the app's link. */
export const QUOTE_MAX = 400;
export const BY_MAX = 200;

/** One line of text from a link: no control characters, single spaces, capped. */
export function cleanLine(value: string | null, max: number): string {
  if (!value) return '';
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Adds the Leaf line to an order line's brief, once. */
export function markFromLeaf(detail: string | undefined): string {
  if (!detail) return ORDERED_IN_LEAF;
  return detail.includes(ORDERED_IN_LEAF) ? detail : `${detail}\n${ORDERED_IN_LEAF}`;
}
