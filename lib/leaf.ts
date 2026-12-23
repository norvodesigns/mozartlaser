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

import { blankForms } from './custom';

/** One of the made-to-order blanks Leaf can set the reader's own reading on, as the app sees it. */
export type LeafMadeForm = {
  /** What the order and the card checkout call it. */
  name: string;
  /** Dollars, the made-to-order flow's price for the blank (lib/custom.ts). */
  price: number;
  /** The most letters the piece takes legibly, spaces and line breaks included. */
  letters: number;
};

/** One free piece for reading, in the order they're reached. */
export type LeafReward = {
  /** Stable: claims are kept under it. Never reuse an id for another piece. */
  id: string;
  /** Reading days to reach it, counted from when the reader pressed Start. */
  days: number;
  /** What it is; the app draws and orders these three and skips any it doesn't know. */
  piece: 'quote-bookmark' | 'coin' | 'coaster';
};

/**
 * Free pieces for reading in Leaf (Dec 2026, Caleb: "reward reading with free
 * products ... just enough to keep it fun"). A day counts once the reader has
 * read minutesADay on Leaf's timer. The month's number is held by the database
 * (lib/leaf-rewards.sql), so it's the most this can ever cost, however many
 * people read.
 */
export type LeafRewards = {
  /** New readers can start. False hides it from everyone who hasn't started. */
  open: boolean;
  minutesADay: number;
  /** The most free pieces made in a month, all readers together. 0 stops them. */
  aMonth: number;
  pieces: LeafReward[];
};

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
  /** The blanks Leaf makes pieces on from a reader's own reading, by the app's key (LEAF_MADE). */
  madePieces: Record<string, LeafMadeForm>;
  /**
   * Bookmarks that leave the bench with an NFC tag in them, by product slug. On
   * these the app offers "See it with your own book", the card a touch brings
   * up. Leave a slug out until that bookmark really ships with a tag.
   */
  tagged: string[];
  rewards: LeafRewards;
};

/**
 * Pieces Leaf makes from a reader's own reading (Dec 2026): a kept quote or a
 * finished book on a coaster, a year of books on a plaque, a tea passport on a
 * coin; since 22 Dec also a long passage, a series or one writer's books on a
 * plaque, and hours read on a coin. Each is one of the made-to-order blanks on /create, at that blank's
 * price, so the app, the card checkout and Apple Pay all charge the same.
 */
export const LEAF_MADE: Record<string, { blank: string; name: string; letters: number }> = {
  'slate-coaster': { blank: 'Custom Slate Coaster', name: 'Custom Slate Coaster', letters: 90 },
  coaster: { blank: 'Wooden Coaster', name: 'Custom Coaster', letters: 90 },
  coin: { blank: 'Custom Wooden Coin', name: 'Custom Wooden Coin', letters: 40 },
  plaque: { blank: 'Wooden Plaque (Horizontal)', name: 'Custom Horizontal Plaque', letters: 400 },
};

/** What the reader made, as the app names it (?kind=), for the order's brief. */
export const LEAF_MADE_KINDS: Record<string, string> = {
  quoteCoaster: 'A kept quote, from Leaf',
  bookCoaster: 'A finished book, from Leaf',
  yearPlaque: 'A year of books, from Leaf',
  teaCoin: 'A tea passport, from Leaf',
  quotePlaque: 'A kept passage, from Leaf',
  seriesPlaque: 'A series finished, from Leaf',
  authorPlaque: "One writer's books, from Leaf",
  hoursCoin: 'Hours of reading, from Leaf',
  daysCoin: 'Days of reading, from Leaf',
};

function madePieces(): Record<string, LeafMadeForm> {
  const out: Record<string, LeafMadeForm> = {};
  for (const [key, made] of Object.entries(LEAF_MADE)) {
    const blank = blankForms.find((form) => form.id === made.blank);
    if (blank) out[key] = { name: made.name, price: blank.price, letters: made.letters };
  }
  return out;
}

export const LEAF_SETTINGS: LeafSettings = {
  freeBookmarkOpen: true,
  bookmarkLetters: 140,
  quoteBookmarkPrice: 14,
  shipsIn: '3 to 5 days',
  shipsTo: ['US'],
  madePieces: madePieces(),
  tagged: [],
  // aMonth is Caleb's (23 Dec 2026). The sum behind it is in Leaf's docs/WORKSHOP.md.
  // Leaf builds from before this show freeBookmarkOpen instead. Once the build
  // with these is the one in the App Store, set that to false.
  // Opens once lib/leaf-rewards.sql has run in the database.
  rewards: {
    open: false,
    minutesADay: 15,
    aMonth: 17,
    pieces: [
      { id: 'bookmark', days: 7, piece: 'quote-bookmark' },
      { id: 'coin', days: 40, piece: 'coin' },
      { id: 'coaster', days: 120, piece: 'coaster' },
    ],
  },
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

/** Several lines of text from a link: as cleanLine, but line breaks are kept (at most 14 lines). */
export function cleanLines(value: string | null, max: number): string {
  if (!value) return '';
  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => cleanLine(line, max))
    .filter(Boolean)
    .slice(0, 14)
    .join('\n')
    .slice(0, max);
}

/** Letters as the app counts them: every character, spaces and line breaks included. */
export function letterCount(text: string): number {
  return Array.from(text).length;
}

/** The brief for a piece Leaf made, or null if the link or request doesn't describe one. */
export function madeDetail(
  input: {
    form?: string | null;
    kind?: string | null;
    words?: string | null;
    by?: string | null;
    type?: string | null;
    /** What artwork from Leaf goes on it, as the app describes it: "The reader's pressed leaf No. 043, maple". */
    art?: string | null;
    /** The design's SVG, exactly as Leaf's preview, uploaded through the dashboard's order-files route. */
    file?: string | null;
  },
): { form: string; name: string; price: number; detail: string } | null {
  const form = input.form ?? '';
  if (!Object.prototype.hasOwnProperty.call(LEAF_MADE, form)) return null;
  const blank = LEAF_SETTINGS.madePieces[form];
  if (!blank) return null;
  const words = cleanLines(input.words ?? null, QUOTE_MAX);
  const art = cleanLine(input.art ?? null, 160);
  // A piece can be the artwork alone (a pressed leaf) or words alone, never neither.
  if ((!words && !art) || letterCount(words) > blank.letters) return null;
  const fileRaw = (input.file ?? '').trim();
  const file = /^https:\/\/[^\s"<>]{1,600}$/.test(fileRaw) ? fileRaw : '';
  // Artwork has to come with its file, or the workbench has nothing to burn.
  if (art && !file) return null;
  const by = cleanLine(input.by ?? null, BY_MAX);
  const kindKey = input.kind ?? '';
  const kind = Object.prototype.hasOwnProperty.call(LEAF_MADE_KINDS, kindKey) ? LEAF_MADE_KINDS[kindKey] : 'From Leaf';
  const typeKey = input.type ?? '';
  const typeface = Object.prototype.hasOwnProperty.call(QUOTE_TYPEFACES, typeKey)
    ? QUOTE_TYPEFACES[typeKey]
    : QUOTE_TYPEFACES.serifItalic;
  const detail = [
    `Piece: ${blank.name}`,
    `Made from: ${kind}`,
    art ? `Artwork: ${art}` : null,
    // Norvo Studio shows a file only with both lines: its name, and its link (with Download).
    file ? `File: leaf-${form}-design.${(/\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(file)?.[1] ?? 'svg').toLowerCase()}` : null,
    file ? `File link: ${file}` : null,
    words ? `Words: “${words.replace(/\n/g, ' / ')}”` : null,
    by ? `Under them: ${by}` : null,
    `Type: ${typeface}`,
    ORDERED_IN_LEAF,
  ]
    .filter(Boolean)
    .join('\n');
  return { form, name: blank.name, price: blank.price, detail };
}

/** Adds the Leaf line to an order line's brief, once. */
export function markFromLeaf(detail: string | undefined): string {
  if (!detail) return ORDERED_IN_LEAF;
  return detail.includes(ORDERED_IN_LEAF) ? detail : `${detail}\n${ORDERED_IN_LEAF}`;
}
