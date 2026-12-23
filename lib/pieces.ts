// Mozart Laser pieces that carry an NFC tag (Dec 2026).
//
// Every tagged piece has one short code, and its tag holds one link:
// https://www.mozartlaser.com/p/<code> (www, because the bare domain redirects
// there and Apple won't follow a redirect to read the association file). On an iPhone with Leaf, iOS opens that link
// straight in the app (the apple-app-site-association file in app/.well-known
// names Leaf), and Leaf takes it from there. Without Leaf, the link opens
// app/p/[code], which shows the piece and Get Leaf.
//
// Codes are made on the bench page (/bench/tags) before the tag is written.

/** The letters a code is made from: no 0, 1, i, l or o, so a code read aloud or copied by hand can't be misread. */
export const CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

/** How many letters a new code has: 31^8 is about 850 billion, so two tags never share one by chance. */
export const CODE_LENGTH = 8;

/** The site's own address, which every tag's link starts with: www, where the site is served without a redirect. */
export const SITE_ORIGIN = 'https://www.mozartlaser.com';

/** Leaf on the App Store. */
export const LEAF_APP_STORE_ID = '6824108907';
export const LEAF_APP_STORE_URL = `https://apps.apple.com/app/id${LEAF_APP_STORE_ID}`;

/** Leaf's app id for universal links: the Apple team id and the bundle id. */
export const LEAF_APP_ID = 'M46ZNP323Y.com.norvodesigns.leaf';
/**
 * Leaf's App Clip: what an iPhone without Leaf opens when it touches a piece's tag
 * (once the clip ships and its experience is set up in App Store Connect).
 */
export const LEAF_CLIP_ID = 'M46ZNP323Y.com.norvodesigns.leaf.Clip';

/**
 * What a tag is in, which sets the first part of its link. A bookmark (p) opens
 * its book; a phone rest (r) starts reading when the phone is laid in it and
 * pauses when it's lifted; a coaster (c) starts the tea timer.
 */
export const PIECE_KINDS = {
  p: { label: 'Bookmark', path: 'p' },
  r: { label: 'Phone rest', path: 'r' },
  c: { label: 'Coaster', path: 'c' },
} as const;

export type PieceKind = keyof typeof PIECE_KINDS;

/** Whether a link's last part can be a piece code. Test codes such as test0001 pass too. */
export function isPieceCode(code: string): boolean {
  return /^[a-z0-9]{4,16}$/.test(code);
}

/** Whether a product slug is safe to carry in a tag's link (?s=). */
export function isProductSlug(slug: string): boolean {
  return /^[a-z0-9-]{1,60}$/.test(slug);
}

/**
 * Whether new tags carry the design before the code, /p/<slug>/<code>, rather than after it, /p/<code>?s=<slug>. iOS
 * picks an App Clip card by the start of the link, so only the first form can show that bookmark's own picture. Both
 * open the piece's page and Leaf; Leaf builds from before 23 Dec 2026 read only the second. Turn this on once the
 * phone testing the tags has a newer build.
 */
export const SLUG_IN_PATH = false;

/**
 * The link written onto a piece's tag. With the product's slug (?s=), Leaf's
 * first tap greets that exact piece with its photo; the tag still holds only a
 * short link (NTAG213 has room for about 130 letters).
 */
export function pieceLink(code: string, kind: PieceKind = 'p', productSlug?: string): string {
  const path = `${SITE_ORIGIN}/${PIECE_KINDS[kind].path}`;
  // Only a slug with a hyphen, as every bookmark's has, so it can't be read as a code.
  if (SLUG_IN_PATH && kind === 'p' && productSlug?.includes('-') && isProductSlug(productSlug)) {
    return `${path}/${productSlug}/${code}`;
  }
  const base = `${path}/${code}`;
  return productSlug && isProductSlug(productSlug) ? `${base}?s=${productSlug}` : base;
}

/**
 * The same piece on the bare domain, for the "Open it in Leaf" link on a piece's
 * page. Safari keeps a link to the page's own domain in Safari, and hands one to
 * another domain that Leaf claims to the app (Apple's TN3155). Without Leaf, the
 * bare domain comes straight back to this page.
 */
export function openInLeafLink(code: string, kind: PieceKind = 'p', productSlug?: string): string {
  return pieceLink(code, kind, productSlug).replace(SITE_ORIGIN, 'https://mozartlaser.com');
}

/** A new random code, from the browser's or Node's crypto. */
export function newPieceCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  let code = '';
  for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return code;
}
