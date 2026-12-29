import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CountView } from '@/components/CountView';
import { JsonLd } from '@/components/JsonLd';
import { ProductBuy } from '@/components/ProductBuy';
import { ProductCard } from '@/components/ProductCard';
import { ProductGallery } from '@/components/ProductGallery';
import { collectionForCategory, collectionPath } from '@/lib/collections';
import { reveal } from '@/lib/reveal';
import { formatPrice, getProduct, getProducts, getRelated } from '@/lib/products';
import {
  breadcrumbSchema,
  plainText,
  productDescription,
  productSchema,
  productTitle,
} from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const product = await getProduct(params.slug);
  if (!product) return { title: 'Product not found' };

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

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProduct(params.slug);
  if (!product) notFound();

  const related = await getRelated(product.slug, 3);
  const onSale = product.compareAtPrice !== null;
  const woodName = product.wood ?? product.material.split('·')[0]?.trim().toLowerCase();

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

      <CountView slug={product.slug} />

      <section className="wrap section">
        <div className="pdp">
          <ProductGallery
            slug={product.slug}
            images={product.images}
            name={product.name}
            wood={woodName}
          />

          {/* The piece rises onto its photograph; the facts about it follow
              down the column. The whole cascade is done inside ~600ms, so
              nobody waits on it to reach the button. */}
          <div className="pdp__info" {...reveal('stagger')}>
            <div className="stack" style={{ gap: 'var(--space-3)' }}>
              <p className="eyebrow">
                <Link
                  href={
                    collection
                      ? collectionPath(collection)
                      : `/products?category=${encodeURIComponent(product.category)}`
                  }
                >
                  {product.category}
                </Link>
              </p>
              <h1 className="pdp__title">{product.name}</h1>
            </div>

            <p className="pdp__price">
              {onSale ? (
                <>
                  <s>{formatPrice(product.compareAtPrice as number)}</s>
                  <span className="now now--sale">{formatPrice(product.price)}</span>
                </>
              ) : (
                <span className="now">{formatPrice(product.price)}</span>
              )}
            </p>

            <p className="pdp__meta">
              {product.wood ? (
                <span className={`swatch swatch--${product.wood}`} aria-hidden="true" />
              ) : null}
              {product.material}
            </p>

            <hr className="rule" />

            <p className="pdp__desc">{plainText(product.description)}</p>

            {product.bullets.length > 0 ? (
              <ul className="pdp__bullets">
                {product.bullets.map((bullet) => (
                  <li key={bullet}>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            <ProductBuy product={product} />

            {/* The homepage carries the spec strip, so this states the same
                promises as a line rather than repeating the component. */}
            <p className="pdp__note">
              Design preview included · Ships in 3–5 days · Hand-finished in California
            </p>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="wrap section">
          <hr className="rule" style={{ marginBottom: 'var(--space-8)' }} {...reveal('line')} />
          <div className="head head--sub" {...reveal('stagger')}>
            <p className="eyebrow">More from the shop</p>
            <h2>
              You might also <em>like</em>
            </h2>
          </div>
          <div className="grid grid--three">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
