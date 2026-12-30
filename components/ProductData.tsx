import { JsonLd } from '@/components/JsonLd';
import { collectionForCategory, collectionPath } from '@/lib/collections';
import type { Product } from '@/lib/products';
import { breadcrumbSchema, productSchema } from '@/lib/seo';

/** What a product's page tells search engines, whichever way the page looks. Draws nothing. */
export function ProductData({ product }: { product: Product }) {
  const collection = collectionForCategory(product.category);
  return (
    <>
      <JsonLd data={productSchema(product)} />
      <JsonLd
        data={breadcrumbSchema([
          { name: 'Products', path: '/products' },
          ...(collection ? [{ name: collection.label, path: collectionPath(collection) }] : []),
          { name: product.name, path: `/products/${product.slug}` },
        ])}
      />
    </>
  );
}
