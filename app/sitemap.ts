import type { MetadataRoute } from 'next';
import { collectionPath, collections } from '@/lib/collections';
import { getProducts } from '@/lib/products';
import { isoMonth, posts } from '@/lib/posts';
import { absoluteUrl, SITE_URL } from '@/lib/site';

// No lastModified except where the date is known. Stamping every page with the
// moment the file was built told crawlers the whole shop changed every hour, which
// teaches them to ignore the field.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();

  return [
    { url: SITE_URL, priority: 1 },
    { url: absoluteUrl('/products'), priority: 0.9 },
    ...collections.map((collection) => ({
      url: absoluteUrl(collectionPath(collection)),
      priority: 0.9,
    })),
    { url: absoluteUrl('/create'), priority: 0.8 },
    { url: absoluteUrl('/faq'), priority: 0.7 },
    { url: absoluteUrl('/returns-policy'), priority: 0.4 },
    { url: absoluteUrl('/about'), priority: 0.5 },
    { url: absoluteUrl('/blog'), priority: 0.6 },
    ...products.map((product) => ({
      url: absoluteUrl(`/products/${product.slug}`),
      priority: 0.8,
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: isoMonth(post.date) ?? undefined,
      priority: 0.5,
    })),
  ];
}
