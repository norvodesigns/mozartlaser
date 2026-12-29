// The questions page. Every answer is something the shop already does or says
// elsewhere: prices come from the live catalogue, and the shipping, bulk and
// made-to-order rules from the files that charge them. Don't add an answer the
// studio hasn't given (a returns window, a care guide) until Caleb has.

import type { Question } from '@/components/Questions';
import { blankForms, BULK_DISCOUNT, BULK_THRESHOLD } from './custom';
import { formatPrice } from './format';
import type { Product } from './products';
import { SHIPPING_CENTS, SHIPPING_DAYS } from './shipping';
import { CONTACT_EMAIL } from './site';

export type QuestionGroup = { titleHtml: string; items: Question[] };

const dollars = (cents: number) => formatPrice(cents / 100);

function lowestIn(products: Product[], category: string): string | null {
  const prices = products.filter((p) => p.category === category).map((p) => p.price);
  return prices.length ? formatPrice(Math.min(...prices)) : null;
}

/** "Bookmarks start at $10, plaques at $24, …", in the order people ask. */
function priceSentence(products: Product[]): string {
  const parts = ['Bookmarks', 'Plaques', 'Coasters', 'Coins', 'Cutting boards']
    .map((category) => ({ category, from: lowestIn(products, category) }))
    .filter((part) => part.from)
    .map((part, index) =>
      index === 0 ? `${part.category} start at ${part.from}` : `${part.category.toLowerCase()} at ${part.from}`,
    );
  return parts.length > 1
    ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}.`
    : `${parts.join('')}.`;
}

function scratchSentence(): string {
  const parts = blankForms.map((form) => {
    const name = form.name.replace(/^Custom /, '').replace(/\s*\(.*\)$/, '').toLowerCase();
    return `a ${name} is ${formatPrice(form.price)}`;
  });
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function questionGroups(products: Product[]): QuestionGroup[] {
  const scratch = scratchSentence();
  return [
    {
      titleHtml: 'The <em>studio</em>',
      items: [
        {
          q: 'What does Mozart Laser make?',
          a: 'Bookmarks, plaques, coasters, coins and cutting boards, laser engraved in natural wood and slate and finished by hand. Some are ready made, and any of them can be made to order with a name, a date, a photo or a design of your own.',
          link: { href: '/products', label: 'See every piece' },
        },
        {
          q: 'Who makes them, and where?',
          a: 'One person, at a workbench in California. Caleb started Mozart Laser in 2024, and the person who draws your proof is the person who engraves, sands and finishes your piece.',
          link: { href: '/about', label: 'About the studio' },
        },
        {
          q: 'Is it engraved by a laser or by hand?',
          a: 'Both. Each design is drawn by a person and marked into the wood by a laser. The sanding, sealing and finishing are done by hand.',
        },
        {
          q: 'Why is it called Mozart Laser?',
          a: 'Because great craft should feel like music: precise, intentional and worth sitting with. We make engraved pieces. We don’t sell laser machines.',
        },
      ],
    },
    {
      titleHtml: 'The <em>pieces</em>',
      items: [
        {
          q: 'What woods do you use?',
          a: 'Mostly poplar and pine, with acacia, walnut and other hardwoods for a few pieces, and natural slate for some coasters. Poplar holds many shades, so it suits scenes and photographs. Pine keeps fine lines and small lettering clear.',
          link: { href: '/blog/wood-types-we-use-and-why', label: 'How we choose the wood' },
        },
        {
          q: 'How much do the pieces cost?',
          a: priceSentence(products),
        },
        {
          q: 'Are the cutting boards safe for food?',
          a: 'Yes. They are hardwood with a food-safe finish, made to be used in a kitchen as well as displayed.',
        },
      ],
    },
    {
      titleHtml: 'Made to <em>order</em>',
      items: [
        {
          q: 'Can you engrave a name, a photo or my own design?',
          a: 'Yes. Add a line to a piece from the shop, or send us a photo, a logo or a drawing as a JPG, PNG or PDF. For a photo, a clear picture with a plain background works best.',
          link: { href: '/create', label: 'Start a custom order' },
        },
        {
          q: 'Will I see the design before it is made?',
          a: 'Yes. For anything personalized we draw the design ourselves and email you a proof. Nothing is cut until you approve it.',
        },
        {
          q: 'What does a piece made from scratch cost?',
          a: `${scratch.charAt(0).toUpperCase()}${scratch.slice(1)}. The proof is included.`,
        },
        {
          q: 'Is there a discount for larger orders?',
          a: `Yes. ${BULK_THRESHOLD} or more of one design made from scratch takes ${BULK_DISCOUNT * 100}% off. It suits weddings, classes, clubs and businesses.`,
        },
      ],
    },
    {
      titleHtml: 'Shipping and <em>after</em>',
      items: [
        {
          q: 'How long does an order take?',
          a: `Pieces ship within 3–5 business days, and checkout gives a delivery estimate of ${SHIPPING_DAYS.min} to ${SHIPPING_DAYS.max} business days. A personalized piece starts once you approve the proof.`,
        },
        {
          q: 'How much is shipping?',
          a: `${dollars(SHIPPING_CENTS.small)} for the whole order, however many pieces are in it. An order with a cutting board, a slate coaster set or the three-plaque set ships for ${dollars(SHIPPING_CENTS.large)}.`,
        },
        {
          q: 'Do you ship outside the United States?',
          a: 'Not at the moment. We ship anywhere in the United States.',
        },
        {
          q: 'What if something isn’t right with my order?',
          a: `Email ${CONTACT_EMAIL} and we will make it right. Every piece is backed by our satisfaction guarantee.`,
        },
      ],
    },
  ];
}
