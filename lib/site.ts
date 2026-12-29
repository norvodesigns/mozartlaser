/** The seven promises, as one wrapped spec strip. Uppercase is set by the CSS. */
export const PROMISES = [
  'Handcrafted in California',
  'Custom Laser Engraving',
  'Personalized to Order',
  'Ships in 3–5 Days',
  'Arrives Right, or We Fix It',
  'Design Preview Included',
  'Natural Wood, Made by Hand',
] as const;

export const CONTACT_EMAIL = 'mozartlaser@gmail.com';

/**
 * The address search engines and AI assistants are given, everywhere: canonicals,
 * the sitemap, structured data, llms.txt, the product feed. It is www because the
 * bare domain answers every request with a redirect here, and a canonical that
 * redirects is a page those crawlers have to guess about.
 */
export const SITE_URL = 'https://www.mozartlaser.com';

/** The studio's own profiles, linked in the footer. */
export const SOCIAL = {
  facebook: 'https://www.facebook.com/profile.php?id=61585614995027',
  instagram: 'https://instagram.com/mozartlaser',
  x: 'https://X.com/mozartlaser',
} as const;

/** A path, or one of the catalogue's absolute image URLs, on the address above. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path.replace(/^https:\/\/mozartlaser\.com(?=\/|$)/, SITE_URL);
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}
