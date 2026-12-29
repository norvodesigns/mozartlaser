// The catalogue as a product feed, in the format Google Merchant Center reads
// (RSS 2.0 with the g: fields). Microsoft Merchant Center, Pinterest and Meta take
// the same file. Each of them is given this address once and fetches it on its own
// schedule, so prices and new pieces follow the manager portal without an upload.
//
// g:shipping is the rate for one piece on its own, which is what the field asks for.

import { isVideo } from '@/lib/format';
import { getProducts, type Product } from '@/lib/products';
import { canSyndicate, HANDLING_DAYS, materialName, plainText, productTitle, shippingDollars } from '@/lib/seo';
import { absoluteUrl, SITE_URL } from '@/lib/site';

const xml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = (value: number) => `${value.toFixed(2)} USD`;

function item(product: Product): string | null {
  const [image, ...more] = product.images
    .filter((entry) => !isVideo(entry.src))
    .map((entry) => absoluteUrl(entry.src));
  if (!image) return null;

  const onSale = product.compareAtPrice !== null && product.compareAtPrice > product.price;
  const fields: [string, string][] = [
    ['g:id', product.slug],
    ['g:title', productTitle(product).slice(0, 150)],
    ['g:description', plainText([product.description, ...product.bullets.map((b) => `${b}.`)].join(' ')).slice(0, 5000)],
    ['g:link', absoluteUrl(`/products/${product.slug}`)],
    ['g:image_link', image],
    ...more.slice(0, 10).map((src): [string, string] => ['g:additional_image_link', src]),
    ['g:availability', 'in_stock'],
    ['g:price', money(onSale ? (product.compareAtPrice as number) : product.price)],
    ...(onSale ? [['g:sale_price', money(product.price)] as [string, string]] : []),
    ['g:condition', 'new'],
    ['g:brand', 'Mozart Laser'],
    // Handmade, so there is no barcode or part number to give.
    ['g:identifier_exists', 'no'],
    ['g:product_type', product.category],
    ['g:material', materialName(product)],
    ['g:min_handling_time', String(HANDLING_DAYS.min)],
    ['g:max_handling_time', String(HANDLING_DAYS.max)],
  ];

  return [
    '    <item>',
    ...fields.map(([name, value]) => `      <${name}>${xml(value)}</${name}>`),
    '      <g:shipping>',
    '        <g:country>US</g:country>',
    `        <g:price>${shippingDollars(product)} USD</g:price>`,
    '      </g:shipping>',
    '    </item>',
  ].join('\n');
}

export async function GET() {
  const products = (await getProducts()).filter(canSyndicate);
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>Mozart Laser</title>',
    `    <link>${SITE_URL}</link>`,
    '    <description>Engraved wood and slate, finished by hand in California.</description>',
    ...products.map(item).filter((entry): entry is string => entry !== null),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
