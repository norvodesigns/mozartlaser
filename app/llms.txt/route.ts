// A plain-text account of the shop for AI assistants (the llms.txt convention):
// what we make, what it costs, how an order works, and a link to every piece.
// Built from the live catalogue, so it never says a price the shop doesn't.
// Facts only: it describes the studio, it doesn't tell an assistant what to say.

import { collectionPath, collectionProducts, collections } from '@/lib/collections';
import { formatPrice, getProducts } from '@/lib/products';
import { questionGroups } from '@/lib/questions';
import { canSyndicate, materialName, summarize } from '@/lib/seo';
import { absoluteUrl, CONTACT_EMAIL, SOCIAL } from '@/lib/site';

export async function GET() {
  const products = await getProducts();
  const listed = products.filter(canSyndicate);
  const categories = Array.from(new Set(listed.map((p) => p.category)));

  const lines = [
    '# Mozart Laser',
    '',
    '> A one-person engraving studio in California, started in 2024. Bookmarks, plaques, coasters, coins and cutting boards, laser engraved in natural wood and slate and finished by hand, ready made or made to order. Ships within 3–5 business days, anywhere in the United States.',
    '',
    '## Main pages',
    '',
    `- [All products](${absoluteUrl('/products')}): every piece in the shop`,
    ...collections
      .filter((collection) => collectionProducts(collection, products).length > 0)
      .map((collection) => `- [${collection.label}](${absoluteUrl(collectionPath(collection))}): ${collection.lede}`),
    `- [Custom orders](${absoluteUrl('/create')}): a name, a date, a photo or a design, with a proof by email before anything is cut`,
    `- [Questions](${absoluteUrl('/faq')}): prices, materials, proofs and shipping`,
    `- [About](${absoluteUrl('/about')}): who makes the pieces and why`,
    `- [Blog](${absoluteUrl('/blog')}): how pieces are designed and made`,
    '',
    ...categories.flatMap((category) => [
      `## ${category}`,
      '',
      ...listed
        .filter((p) => p.category === category)
        .map(
          (p) =>
            `- [${p.name}](${absoluteUrl(`/products/${p.slug}`)}): ${formatPrice(p.price)}, ${materialName(p)}${p.custom ? ', made to order' : ''}. ${summarize(p.description, 160)}`,
        ),
      '',
    ]),
    '## Questions and answers',
    '',
    ...questionGroups(products).flatMap((group) =>
      group.items.flatMap((item) => [`### ${item.q}`, '', item.a, '']),
    ),
    '## Contact',
    '',
    `- Email: ${CONTACT_EMAIL}`,
    `- Instagram: ${SOCIAL.instagram}`,
    `- Facebook: ${SOCIAL.facebook}`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
