// The shop by what people look for: a page each for wooden bookmarks, plaques,
// coasters and gifts for readers. The /products filters are buttons, so nothing
// that reads the web by its links could find "the wooden bookmarks" as a page.
//
// Prices never go in the words here. {from} and {personal} are filled from the
// live catalogue when the page is built, and a pick whose piece has been switched
// off in the manager portal drops out.

import type { Question } from '@/components/Questions';
import { BULK_DISCOUNT, BULK_THRESHOLD } from './custom';
import { formatPrice } from './format';
import type { Product } from './products';
import { SHIPPING_CENTS } from './shipping';

const BULK = `${BULK_THRESHOLD} or more of one design made from scratch takes ${BULK_DISCOUNT * 100}% off`;
const SMALL_RATE = formatPrice(SHIPPING_CENTS.small / 100);
const LARGE_RATE = formatPrice(SHIPPING_CENTS.large / 100);

export type Pick = {
  slug: string;
  /** Who it's for. */
  who: string;
  /** What it is, in one plain sentence. */
  why: string;
};

export type Collection = {
  slug: string;
  /** Short name, for links and breadcrumbs. */
  label: string;
  /** Page heading, with its one italic word. */
  titleHtml: string;
  metaTitle: string;
  description: string;
  lede: string;
  /** The catalogue category it covers, or the pieces it gathers, in order. */
  category?: string;
  slugs?: string[];
  picksTitleHtml: string;
  picks: Pick[];
  questions: Question[];
};

export const collections: Collection[] = [
  {
    slug: 'wooden-bookmarks',
    label: 'Wooden bookmarks',
    titleHtml: 'Engraved <em>wooden</em> bookmarks',
    metaTitle: 'Engraved wooden bookmarks, handmade in California',
    description:
      'Wooden bookmarks laser engraved in natural poplar and finished by hand by one maker in California. From {from}, or {personal} with a name. Ships in 3–5 days.',
    lede:
      'Real wood, about 1/16 inch thick, engraved and finished by hand at a California workbench. Slim enough for a paperback, and made to stay with a reader for years.',
    category: 'Bookmarks',
    picksTitleHtml: 'Which one for <em>which</em> reader',
    picks: [
      {
        slug: 'historia-bookmark',
        who: 'For the reader of history',
        why: 'A map of the ancient Mediterranean with its ships and cities, and a timeline along the foot.',
      },
      {
        slug: 'adventurers-bookmark',
        who: 'For the one who reads outdoors',
        why: 'Mountain contours and a compass, cut into dark-grained poplar.',
      },
      {
        slug: 'ex-libris-bookmark',
        who: 'For the reader who lends books',
        why: 'Their own name under “Ex libris”, the way an old bookplate reads.',
      },
      {
        slug: 'rune-name-bookmark',
        who: 'For the lover of old stories',
        why: 'A name written in Old English runes, with the plain letters beside it.',
      },
      {
        slug: 'jane-austen-bookmark',
        who: 'For the Austen reader',
        why: 'A line of hers with an illustration to match, stained and sealed by hand.',
      },
      {
        slug: 'leaf-bookmark',
        who: 'For the quiet reader',
        why: 'One bold layered leaf, engraved with real depth.',
      },
    ],
    questions: [
      {
        q: 'What are the bookmarks made of?',
        a: 'Most are natural poplar, about 1/16 inch thick. Each one is laser engraved, then sanded and finished by hand. The grain is the tree’s own, so no two are quite alike.',
      },
      {
        q: 'Can a wooden bookmark be engraved with a name?',
        a: 'Yes. The Ex Libris and Rune Name bookmarks are made around a name, and the others can carry a name, a date or a short dedication. A personalized bookmark starts at {personal}, and we email you a proof before anything is cut.',
      },
      {
        q: 'Can I order bookmarks in bulk for a class, a book club or a wedding?',
        a: `Yes. ${BULK}. Tell us the design and the date you need them by.`,
        link: { href: '/create', label: 'Start a custom order' },
      },
    ],
  },
  {
    slug: 'engraved-wood-plaques',
    label: 'Engraved plaques',
    titleHtml: 'Engraved <em>wood</em> plaques',
    metaTitle: 'Engraved wood plaques, handmade in California',
    description:
      'Wood plaques laser engraved in natural poplar and pine and finished by hand in California: the moon, landmarks, scripture, or your own photo. From {from}.',
    lede:
      'Landmarks, scripture, the surface of the moon, or a photograph of your own, marked into natural wood and finished by hand for a wall you look at every day.',
    category: 'Plaques',
    picksTitleHtml: 'Which one for <em>which</em> wall',
    picks: [
      {
        slug: 'moon',
        who: 'For someone who looks up',
        why: 'The craters and ridges of the lunar surface, engraved in relief so they shift with the light.',
      },
      {
        slug: 'golden-gate-bridge',
        who: 'For anyone who calls the Bay home',
        why: 'The bridge’s towers and cables, line by line, in natural poplar.',
      },
      {
        slug: 'catalina',
        who: 'For a memory of the coast',
        why: 'Avalon Bay on Catalina Island: the pavilion, the palms and the hills behind.',
      },
      {
        slug: 'walden-plaque',
        who: 'For a study or a cabin',
        why: 'Thoreau’s line about going to the woods to live deliberately, over a row of pines.',
      },
      {
        slug: 'dove',
        who: 'For a home of faith',
        why: 'A dove in flight with Psalm 46:5 engraved beneath, in natural pine.',
      },
      {
        slug: 'animal-plaque',
        who: 'For a pet that is family',
        why: 'Your own photo engraved in pine, with a name underneath if you want one.',
      },
    ],
    questions: [
      {
        q: 'Can you engrave a photo on a wood plaque?',
        a: 'Yes. Send a clear photo with a plain background and we engrave it into natural wood. You see a proof by email first, and nothing is cut until you approve it. A custom plaque is 8 × 10 inches, upright or sideways.',
        link: { href: '/create', label: 'Send your photo' },
      },
      {
        q: 'What wood are the plaques made of?',
        a: 'Poplar or pine. Poplar holds many shades, from dark burns to light texture, so it suits scenes and photographs. Pine gives a strong contrast that keeps fine lines and small lettering clear.',
      },
      {
        q: 'Can I add a name or a date to a plaque?',
        a: 'Yes. Any plaque in the shop can carry a name, a date or a short line. A personalized plaque starts at {personal}, including the proof.',
      },
    ],
  },
  {
    slug: 'engraved-coasters',
    label: 'Engraved coasters',
    titleHtml: 'Engraved wood and <em>slate</em> coasters',
    metaTitle: 'Engraved wood and slate coasters, handmade in California',
    description:
      'Coasters laser engraved in natural wood and slate and finished by hand in California: constellations, national parks, a monogram, or your own design. From {from}.',
    lede:
      'Constellations, national parks, a single initial, or a design of your own, engraved in natural pine or slate and made to be used every day.',
    category: 'Coasters',
    picksTitleHtml: 'Which set for <em>which</em> table',
    picks: [
      {
        slug: 'slate-winter-sky-coasters',
        who: 'For the stargazer',
        why: 'Orion, Cassiopeia, the Big Dipper and the Pleiades, plotted from real star positions on dark slate.',
      },
      {
        slug: 'winter-sky-coaster-set',
        who: 'For a cabin or a coffee table',
        why: 'The same four constellations on round natural pine.',
      },
      {
        slug: 'np-coasters',
        who: 'For the national park collector',
        why: 'Yosemite, Yellowstone, Grand Canyon and Zion, one to a coaster.',
      },
      {
        slug: 'landmarks-of-aviation',
        who: 'For the pilot',
        why: 'The Wright Flyer, the Boeing 747-400 and the Concorde, in sealed pine.',
      },
      {
        slug: 'slate-monogram-coasters',
        who: 'For a wedding or a new home',
        why: 'One initial in script inside a laurel wreath, on four slate coasters.',
      },
      {
        slug: 'custom-coaster',
        who: 'For your own logo or artwork',
        why: 'Your design on natural pine, sold singly and proofed before we cut.',
      },
    ],
    questions: [
      {
        q: 'Are wood or slate coasters better?',
        a: `It depends on the look you want. On pine the engraving burns dark against pale wood. On slate it comes up a soft pale grey against dark stone. Slate is heavier, so a slate set ships for ${LARGE_RATE} where a wooden one ships for ${SMALL_RATE}.`,
      },
      {
        q: 'Can the coasters be used every day?',
        a: 'Yes. The wooden coasters are sealed after engraving to resist water and daily wear, and the slate ones are natural stone.',
      },
      {
        q: 'Can I order coasters with my company’s logo?',
        a: `Yes. Upload the logo and we send a proof before anything is cut. ${BULK}.`,
        link: { href: '/create', label: 'Send your logo' },
      },
    ],
  },
  {
    slug: 'gifts-for-readers',
    label: 'Gifts for readers',
    titleHtml: 'Gifts for <em>readers</em>',
    metaTitle: 'Handmade gifts for readers and book lovers',
    description:
      'Handmade gifts for readers in natural wood, engraved and finished by hand in California: bookmarks, a Book Dragon coin, a name in runes. From {from}, ships in 3–5 days.',
    lede:
      'Small things in natural wood for the person who always has a book going, engraved and finished by hand, so the gift lasts longer than the story.',
    slugs: [
      'readers-gift-set',
      'ex-libris-bookmark',
      'dragon-coin',
      'rune-name-bookmark',
      'historia-bookmark',
      'jane-austen-bookmark',
      'adventurers-bookmark',
      'leaf-bookmark',
      'lamp-post-bookmark',
      'christmas-carol-bookmark',
      'walden-plaque',
    ],
    picksTitleHtml: 'If you only know <em>one</em> thing about them',
    picks: [
      {
        slug: 'readers-gift-set',
        who: 'They read everything',
        why: 'Any bookmark in the shop with a Book Dragon Coin, packed together as one gift.',
      },
      {
        slug: 'ex-libris-bookmark',
        who: 'They lend books and want them back',
        why: 'A bookmark with their name set like an old bookplate.',
      },
      {
        slug: 'dragon-coin',
        who: 'They hoard books',
        why: 'A two inch wooden coin with a friendly dragon on one side and “Book Dragon” on the other.',
      },
      {
        slug: 'walden-plaque',
        who: 'They have a reading corner',
        why: 'Thoreau’s line from Walden, engraved for the wall above the chair.',
      },
    ],
    questions: [
      {
        q: 'What is a good gift for a reader if I don’t know their favorite books?',
        a: 'Something with their name on it. The Ex Libris bookmark sets their name under the old bookplate words, “from the library of”, so it suits any shelf. The Reader’s Gift Set pairs a bookmark you pick with a Book Dragon Coin.',
      },
      {
        q: 'How soon can a gift ship?',
        a: 'Pieces ship within 3–5 business days, to any address in the United States. If you have a date to meet, email us before you order and we will tell you if we can make it.',
      },
      {
        q: 'Can I see a personalized gift before it is made?',
        a: 'Yes. We draw it and email you a proof, and nothing is cut until you say it’s right.',
      },
    ],
  },
];

export function getCollection(slug: string): Collection | undefined {
  return collections.find((collection) => collection.slug === slug);
}

/** The page for a catalogue category, where it has one. */
export function collectionForCategory(category: string): Collection | undefined {
  return collections.find((collection) => collection.category === category);
}

export function collectionPath(collection: Collection): string {
  return `/collections/${collection.slug}`;
}

export function collectionProducts(collection: Collection, products: Product[]): Product[] {
  if (collection.category) return products.filter((p) => p.category === collection.category);
  return (collection.slugs ?? [])
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is Product => Boolean(p));
}

/** Fills {from} and {personal} with the collection's lowest live prices. */
export function withPrices(text: string, products: Product[]): string {
  const lowest = (prices: number[]) => (prices.length ? formatPrice(Math.min(...prices)) : '');
  return text
    .replace('{from}', () => lowest(products.map((p) => p.price)))
    .replace('{personal}', () =>
      lowest(products.map((p) => p.personalizePrice).filter((n): n is number => typeof n === 'number')),
    );
}
