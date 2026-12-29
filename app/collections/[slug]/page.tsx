import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { ProductCard } from '@/components/ProductCard';
import { Questions, QuestionsSchema } from '@/components/Questions';
import {
  collectionPath,
  collectionProducts,
  collections,
  getCollection,
  withPrices,
} from '@/lib/collections';
import { formatPrice, getProducts } from '@/lib/products';
import { reveal } from '@/lib/reveal';
import { breadcrumbSchema, itemListSchema } from '@/lib/seo';

type Params = { params: { slug: string } };

export const dynamicParams = false;

export function generateStaticParams() {
  return collections.map((collection) => ({ slug: collection.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const collection = getCollection(params.slug);
  if (!collection) return { title: 'Page not found' };
  const pieces = collectionProducts(collection, await getProducts());
  const description = withPrices(collection.description, pieces);

  return {
    title: collection.metaTitle,
    description,
    alternates: { canonical: collectionPath(collection) },
    openGraph: {
      title: `${collection.metaTitle} | Mozart Laser`,
      description,
      images: pieces[0]?.images[0] ? [pieces[0].images[0].src] : undefined,
      type: 'website',
    },
  };
}

export default async function CollectionPage({ params }: Params) {
  const collection = getCollection(params.slug);
  if (!collection) notFound();

  const pieces = collectionProducts(collection, await getProducts());
  const picks = collection.picks.flatMap((pick) => {
    const piece = pieces.find((p) => p.slug === pick.slug);
    return piece ? [{ ...pick, piece }] : [];
  });
  const questions = collection.questions.map((item) => ({ ...item, a: withPrices(item.a, pieces) }));
  const others = collections.filter((other) => other.slug !== collection.slug);

  return (
    <>
      <JsonLd data={itemListSchema(pieces, collection.label)} />
      <JsonLd
        data={breadcrumbSchema([
          { name: 'Products', path: '/products' },
          { name: collection.label, path: collectionPath(collection) },
        ])}
      />
      <QuestionsSchema items={questions} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">
            <Link href="/products">The shop</Link>
          </p>
          <h1 dangerouslySetInnerHTML={{ __html: collection.titleHtml }} />
          <p className="lede">{collection.lede}</p>
        </div>
        <div className="grid">
          {pieces.map((product, index) => (
            <ProductCard key={product.slug} product={product} priority={index < 2} />
          ))}
        </div>
      </section>

      {picks.length > 0 ? (
        <>
          <hr className="rule" {...reveal('line')} />
          <section className="wrap section">
            <div className="head" {...reveal('stagger')}>
              <p className="eyebrow">Choosing</p>
              <h2 dangerouslySetInnerHTML={{ __html: collection.picksTitleHtml }} />
            </div>
            <div className={picks.length % 3 === 0 ? 'steps steps--three' : 'steps'}>
              {picks.map(({ slug, who, why, piece }) => (
                <div className="step" key={slug} {...reveal()}>
                  <h3>{who}</h3>
                  <p>{why}</p>
                  <p>
                    <Link href={`/products/${slug}`}>{piece.name}</Link>, {formatPrice(piece.price)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">Good to know</p>
          <h2>
            Questions, <em>answered</em>
          </h2>
        </div>
        <Questions items={questions} />
        <div className="row qa-more" {...reveal('stagger')}>
          <Link className="textlink" href="/faq">
            All questions →
          </Link>
          {others.map((other) => (
            <Link className="textlink" key={other.slug} href={collectionPath(other)}>
              {other.label} →
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
