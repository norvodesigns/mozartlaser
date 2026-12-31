import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { ProductCard } from '@/components/ProductCard';
import { Newsletter } from '@/components/Newsletter';
import { reveal } from '@/lib/reveal';
import type { Product } from '@/lib/products';
import { itemListSchema } from '@/lib/seo';
import { CONTACT_EMAIL } from '@/lib/site';

/* Six pieces the shelf does not already show. The shelf and this grid sat
   three products apart before, so the top of the page introduced the same
   objects twice and the catalogue looked half its real size. */
const FEATURED = [
  'np-coasters',
  'dove',
  'tolkien-bookmark',
  'celtic-cross',
  'moon',
  'catalina',
];

const STEPS = [
  {
    n: '01',
    title: 'You Share Your Vision',
    body: 'Tell us what you want — a name, a date, a photo, a design. Our Create tool or a simple message is all it takes.',
  },
  {
    n: '02',
    title: 'We Design & Preview',
    body: 'We draw your design ourselves and send a visual proof before anything is engraved. You approve it — or we refine it.',
  },
  {
    n: '03',
    title: 'Made at the Workbench',
    body: 'Your piece is laser-engraved into natural wood, then sanded, sealed and finished by hand in California, by the same person who made your proof.',
  },
  {
    n: '04',
    title: 'Delivered to Your Door',
    body: 'Carefully packaged and shipped within 3–5 business days. A lasting keepsake, ready for everyday life.',
  },
];

export const TESTIMONIALS = [
  {
    quote:
      '“The detail on the Golden Gate Bridge plaque is unreal. It looks like something you’d find in a high-end boutique, not a small business.”',
    who: '— Sarah',
  },
  {
    quote:
      '“Bought the Wooden Dove Plaque as a personalized gift for my mom. She actually teared up. The quality and the scripture on it made it feel really special.”',
    who: '— James',
  },
  {
    quote:
      '“Came quickly, packaged beautifully, and the engraving was crisp and clean. Already ordered a second one.”',
    who: '— Matt',
  },
];

/** Everything on the homepage under its first screen. The 3D one has its own, in three-d/HomeBelow. */
export function HomeSections({ products }: { products: Product[] }) {
  const featured = FEATURED.map((slug) => products.find((p) => p.slug === slug)).filter(
    (p): p is Product => Boolean(p),
  );

  return (
    <>
      <section className="wrap section" id="products">
        <div className="head head--split">
          <div {...reveal('stagger')}>
            <p className="eyebrow">Featured Work</p>
            <h2>
              Gallery of <em>Crafted Pieces</em>
            </h2>
          </div>
          <Link className="textlink" href="/products" {...reveal('fade')}>
            View all products →
          </Link>
        </div>
        <div className="grid grid--three">
          {featured.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">Our Process</p>
          <h2>
            From Idea to <em>Heirloom</em>
          </h2>
        </div>
        <div className="steps">
          {STEPS.map((step) => (
            <div className="step" key={step.n} {...reveal()}>
              <span className="step__n">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">What Customers Say</p>
          <h2>
            Words from <em>Real People</em>
          </h2>
        </div>
        <div className="quotes quotes--lead">
          <figure {...reveal()}>
            <blockquote>
              “I found Mozart Laser last minute before Mother&rsquo;s Day. The owner
              suggested switching to vertical orientation to better fit my photo — a
              detail I never would have thought of. My mom loved it. 10/10, between the
              carving and the support.”
            </blockquote>
            <figcaption>— Peyton</figcaption>
          </figure>
        </div>
        <div className="quotes">
          {TESTIMONIALS.map((item) => (
            <figure key={item.who} {...reveal()}>
              <blockquote>{item.quote}</blockquote>
              <figcaption>{item.who}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section" id="about">
        <div className="craft">
          <div {...reveal('stagger')}>
            <p className="eyebrow">Craftsmanship</p>
            <p className="craft__quote">
              “Every mark the laser makes is a mark that <em>lasts</em>.”
            </p>
          </div>
          <div {...reveal('stagger')}>
            <p>
              Mozart Laser is handmade luxury for everyday life. Every piece starts as
              natural wood on a California workbench, where one person spends the hours
              it takes to engrave it, sand it, seal it and finish it by hand.
            </p>
            <p>
              It is for people who will pay a little extra for that time and care, and
              who want to feel something each time they pick it up: beauty, appreciation,
              the grain of real wood. An engraving is a mark that stays. The result is
              something that feels genuinely made — because it is.
            </p>
            <dl className="stats">
              <div>
                <dt>100%</dt>
                <dd>Hand-finished</dd>
              </div>
              <div>
                <dt>3–5</dt>
                <dd>Day turnaround</dd>
              </div>
              <div>
                <dt>∞</dt>
                <dd>Custom orders</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 'var(--space-9)' }}>
        <div className="promise" {...reveal()}>
          <h2>Arrived damaged or wrong? We&rsquo;ll make it right.</h2>
          <p>
            <a href={`mailto:${CONTACT_EMAIL}`}>Email us</a> and we&rsquo;ll fix it.
            Otherwise, we <Link href="/returns-policy">don&rsquo;t accept returns</Link>.
          </p>
        </div>
      </section>

      <section className="band" id="create">
        <div className="wrap band__in" {...reveal('stagger')}>
          <p className="eyebrow">Made to order</p>
          <h2>
            Ready to <em>Create?</em>
          </h2>
          <p>
            Tell us your idea and we will make it by hand. Custom gifts starting at
            $8, and we email you a proof before anything is cut.
          </p>
          <Link className="btn btn--inverse btn--lg" href="/create">
            Start Your Custom Order
          </Link>
          <p className="band__or">
            Or <Link href="/products">browse ready-made products</Link>
          </p>
        </div>
      </section>

      <div className="wrap">
        <Newsletter />
      </div>

      <JsonLd data={itemListSchema(featured)} />
    </>
  );
}
