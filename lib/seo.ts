// What search engines and AI assistants read about a piece: its page title, its
// description and its structured data. Everything here is drawn from the catalogue
// and the shop's own rules (lib/shipping, lib/custom), so a price changed in the
// manager portal changes here too, and nothing is said that the page doesn't say.
//
// Bookmark sizes aren't repeated here. The product page's material line carries them:
// 4.75" × 1.25" on all ten listings, the size Caleb measured on the Adventurer's
// Bookmark and chose for the rest (December 2026).

import type { Metadata } from 'next';
import { formatPrice, isVideo } from './format';
import type { Product } from './products';
import { SHIPPING_CENTS, SHIPPING_DAYS, tierFor } from './shipping';
import { absoluteUrl, CONTACT_EMAIL, SITE_URL, SOCIAL } from './site';

/** "Shipped within 3–5 business days", as the site promises it. */
export const HANDLING_DAYS = { min: 3, max: 5 } as const;

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const RETURNS_ID = `${SITE_URL}/#returns`;

/** Catalogue copy as plain text: no markup, single spaces. */
export function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

/** Whole sentences up to a length, or whole words where that would say too little or run over. */
export function summarize(value: string, max: number): string {
  const text = plainText(value);
  if (text.length <= max) return text;
  let kept = '';
  for (const sentence of text.match(/[^.!?]+[.!?]+["”’]?\s*/g) ?? []) {
    if ((kept + sentence).trimEnd().length > max) break;
    kept += sentence;
  }
  if (kept.trim().length >= max * 0.45) return kept.trim();
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[,;:\s—–-]+$/, '')}…`;
}

/** The first part of the material line, as words: "poplar wood", "natural slate". */
export function materialName(product: Pick<Product, 'material'>): string {
  const first = product.material.split('·')[0]?.trim().toLowerCase() ?? '';
  return /^(poplar|pine|acacia|walnut)$/.test(first) ? `${first} wood` : first;
}

/** The name, plus what it's made of where the name alone doesn't say. */
export function productTitle(product: Pick<Product, 'name' | 'material'>): string {
  const material = materialName(product);
  if (!material || /wood|slate/i.test(product.name)) return product.name;
  return /engrav/i.test(product.name)
    ? `${product.name}, ${material}`
    : `${product.name}, engraved ${material}`;
}

export function productDescription(product: Product): string {
  return `${summarize(product.description, 130)} ${formatPrice(product.price)}, ships in 3–5 days.`;
}

/** Title, description, address and share picture for a piece's page. */
export function productMetadata(product: Product): Metadata {
  return {
    title: productTitle(product),
    description: productDescription(product),
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${productTitle(product)} | Mozart Laser`,
      description: plainText(product.description),
      images: product.images[0] ? [absoluteUrl(product.images[0].src)] : undefined,
      type: 'website',
    },
  };
}

/** Shipping for one piece on its own: the same rate checkout charges. */
export function shippingDollars(product: Pick<Product, 'slug' | 'category'>): string {
  return (SHIPPING_CENTS[tierFor(product)] / 100).toFixed(2);
}

const days = (minValue: number, maxValue: number) => ({
  '@type': 'QuantitativeValue',
  minValue,
  maxValue,
  unitCode: 'DAY',
});

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  '@id': ORGANIZATION_ID,
  name: 'Mozart Laser',
  url: SITE_URL,
  logo: absoluteUrl('/icon.png'),
  image: absoluteUrl('/icon.png'),
  description:
    'A one-person engraving studio in California. Bookmarks, plaques, coasters and cutting boards, laser engraved in natural wood and slate and finished by hand, ready made or to order.',
  email: CONTACT_EMAIL,
  foundingDate: '2024',
  founder: { '@type': 'Person', name: 'Caleb' },
  address: { '@type': 'PostalAddress', addressRegion: 'CA', addressCountry: 'US' },
  areaServed: { '@type': 'Country', name: 'US' },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: CONTACT_EMAIL,
    availableLanguage: 'en',
  },
  sameAs: Object.values(SOCIAL),
  // What /returns-policy says. Each offer points back here.
  hasMerchantReturnPolicy: {
    '@type': 'MerchantReturnPolicy',
    '@id': RETURNS_ID,
    applicableCountry: 'US',
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    merchantReturnLink: absoluteUrl('/returns-policy'),
  },
};

export const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: 'Mozart Laser',
  url: SITE_URL,
  publisher: { '@id': ORGANIZATION_ID },
};

export function productSchema(product: Product) {
  const url = absoluteUrl(`/products/${product.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    description: plainText(product.description),
    url,
    sku: product.slug,
    category: product.category,
    material: materialName(product),
    image: product.images.filter((image) => !isVideo(image.src)).map((image) => absoluteUrl(image.src)),
    brand: { '@type': 'Brand', name: 'Mozart Laser' },
    offers: {
      '@type': 'Offer',
      url,
      price: product.price.toFixed(2),
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': ORGANIZATION_ID },
      hasMerchantReturnPolicy: { '@id': RETURNS_ID },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: shippingDollars(product),
          currency: 'USD',
        },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: days(HANDLING_DAYS.min, HANDLING_DAYS.max),
          // Checkout promises delivery in SHIPPING_DAYS altogether, so the post
          // has whatever is left of that once the piece is made.
          transitTime: days(SHIPPING_DAYS.min - HANDLING_DAYS.min, SHIPPING_DAYS.max - HANDLING_DAYS.max),
        },
      },
    },
  };
}

export function breadcrumbSchema(trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: step.name,
      item: absoluteUrl(step.path),
    })),
  };
}

export function itemListSchema(products: Pick<Product, 'slug' | 'name'>[], name?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    ...(name ? { name } : {}),
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: absoluteUrl(`/products/${product.slug}`),
      name: product.name,
    })),
  };
}

/**
 * Whether a piece can go into the lists other companies' shops and assistants take
 * from us (the product feed, llms.txt). Pieces that trade on a protected author's
 * name or words stay on the site and out of those.
 */
export function canSyndicate(product: Product): boolean {
  const text = [product.name, product.description, ...product.bullets].join(' ');
  return !/tolkien|lord of the rings|hobbit|narnia|c\.?\s?s\.? lewis|who wander are lost/i.test(text);
}
