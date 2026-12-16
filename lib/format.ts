// Formatting that client components need. Kept apart from lib/products.ts,
// whose static catalogue would otherwise ride along into every client bundle
// that wanted to print a price.

/** Whole-dollar prices print without cents ($24); anything else keeps them. */
export function formatPrice(value: number): string {
  const cents = Math.round(value * 100);
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

/** Media in the gallery may be a still or a short clip. */
export function isVideo(src: string): boolean {
  return /\.(mp4|mov|webm)$/i.test(src);
}
