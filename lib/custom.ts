// Pricing for the made-to-order flow, carried over from the old create.js.
// Personalising a catalogue piece costs more than the catalogue price — that
// surcharge is the studio's rule, not a derivation, so it lives here as data.

export type BlankForm = {
  /** Value submitted to the order backend — kept as the old form sent it. */
  id: string;
  /** What the customer sees, with its finished size. */
  name: string;
  price: number;
  image: string;
  /** Pixel size of the image — carried here so the create flow doesn't ship
      the whole image-size table to the browser for seven pictures. */
  width: number;
  height: number;
};

/** Blank stock for a piece designed from scratch. */
export const blankForms: BlankForm[] = [
  {
    id: 'Wooden Plaque (Horizontal)',
    name: 'Custom Horizontal Plaque (10" × 8")',
    price: 29,
    image: '/products/blank-samples/horizontal.png',
    width: 2000,
    height: 1500,
  },
  {
    id: 'Wooden Plaque (Vertical)',
    name: 'Custom Vertical Plaque (8" × 10")',
    price: 29,
    image: '/products/blank-samples/vertical.png',
    width: 1500,
    height: 2000,
  },
  {
    id: 'Custom Bookmark',
    name: 'Custom Bookmark (6" × 2")',
    price: 14,
    image: '/products/blank-samples/bookmark.png',
    width: 1428,
    height: 2000,
  },
  {
    id: 'Wooden Coaster',
    name: 'Custom Coaster (4" × 4")',
    price: 8,
    image: '/products/blank-samples/coaster.png',
    width: 1500,
    height: 2000,
  },
  {
    id: 'Custom Slate Coaster',
    name: 'Custom Slate Coaster (4" × 4")',
    price: 12,
    image: '/products/blank-samples/1slatedesign.png',
    width: 421,
    height: 456,
  },
  {
    id: 'Custom Wooden Coin',
    name: 'Custom Wooden Coin (2" × 2")',
    price: 10,
    image: '/products/blank-samples/coin.jpg',
    width: 1114,
    height: 2000,
  },
  {
    id: 'Custom Leather Wallet',
    name: 'Custom Leather Wallet',
    price: 23,
    image: '/products/blank-samples/wallet.jpg',
    width: 2000,
    height: 1526,
  },
];

/**
 * Price to personalise a catalogue piece, by product slug. The studio's rule
 * (Dec 2026): a flat add-on of $4 on bookmarks and coins, $5 on coaster sets
 * and plaques, $10 on cutting boards. Norvo's per-product price wins over this. A piece not listed
 * here falls back to PERSONALIZE_FALLBACK, as the old flow did.
 */
export const personalizePrices: Record<string, number> = {
  dove: 29,
  'rose-on-cross': 29,
  train: 29,
  ship: 70,
  'golden-gate-bridge': 29,
  'animal-plaque': 29,
  catalina: 29,
  'big-ben-plaque': 29,
  moon: 29,
  'adventurers-bookmark': 14,
  'leaf-bookmark': 14,
  'historia-bookmark': 14,
  'celtic-cross': 70,
  'tolkien-bookmark': 14,
  'landmarks-of-aviation': 25,
  'np-coasters': 30,
  'dragon-coin': 10,
  'jane-austen-bookmark': 14,
  'wanderer-bookmark': 14,
  'literary-bookmarks-2-pack': 26,
  'stone-steel-and-sky': 80,
};

export const PERSONALIZE_FALLBACK = 20;

/** 20 or more of one design from scratch takes 10% off. */
export const BULK_THRESHOLD = 20;
export const BULK_DISCOUNT = 0.1;

export const FONTS = [
  'Arial',
  'Apple Chancery',
  'Academy Engraved LET',
  'American Typewriter',
  'Apple Symbols',
  'Charmonman',
  'Times New Roman',
  'Source Code Pro',
];

export const FONT_SIZES = ['Small', 'Medium', 'Large'];

/**
 * The placements the studio actually cuts, offered as choices.
 *
 * The old flow asked for this as free prose, which put the layout decision on
 * the customer and produced briefs the studio had to go back and query. The
 * free-text note is still there for anything these don't cover.
 */
export const PLACEMENTS = [
  'Centred on the front',
  'Below the design',
  'Above the design',
  'Along the bottom edge',
  'On the back',
];

/** Rough CSS stacks so a font can be previewed in its own face. */
export const FONT_STACKS: Record<string, string> = {
  Arial: 'Arial, Helvetica, sans-serif',
  'Apple Chancery': '"Apple Chancery", "Snell Roundhand", cursive',
  'Academy Engraved LET': '"Academy Engraved LET", "Cormorant Garamond", serif',
  'American Typewriter': '"American Typewriter", "Courier New", serif',
  'Apple Symbols': '"Apple Symbols", system-ui, sans-serif',
  Charmonman: 'Charmonman, "Apple Chancery", cursive',
  'Times New Roman': '"Times New Roman", Times, serif',
  'Source Code Pro': '"Source Code Pro", ui-monospace, monospace',
};

/** Where the custom order is delivered. Unchanged from the old form. */
export const ORDER_ENDPOINT =
  process.env.NEXT_PUBLIC_ORDER_ENDPOINT ??
  'https://www.formbackend.com/f/8a1738ba071ca12a';

export function unitPrice(base: number, quantity: number, fromScratch: boolean): number {
  if (fromScratch && quantity >= BULK_THRESHOLD) {
    return base * (1 - BULK_DISCOUNT);
  }
  return base;
}
