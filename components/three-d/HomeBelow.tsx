import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { Newsletter } from '@/components/Newsletter';
import { ProductCard } from '@/components/ProductCard';
import type { Product } from '@/lib/products';
import { reveal } from '@/lib/reveal';
import { itemListSchema } from '@/lib/seo';
import { CONTACT_EMAIL } from '@/lib/site';

/** Six pieces that aren't in the ring on the first screen, so nothing is shown twice. */
const FEATURED = ['adventurers-bookmark', 'dove', 'stone-steel-and-sky', 'tolkien-bookmark', 'catalina', 'rose-on-cross'];

const FACTS = ['Natural wood and slate', 'Made in California', 'Ships in 3–5 days', 'Arrives right, or we fix it'];

const STEPS = [
  ['Tell us about it', 'Send a name, a date, a photograph or a few words. The start of an idea is enough.'],
  ['We draw it', 'We draw the design and email you a proof. Nothing is engraved until you approve it.'],
  ['It is engraved', 'A laser burns the drawing into the wood, line by line. A line in wood can’t be rubbed out, so it has to be right the first time.'],
  ['It is finished by hand', 'The person who drew it sands it, seals it and packs it. It ships within 3 to 5 business days.'],
];

const TESTIMONIALS = [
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

/**
 * The homepage under its first screen. The words carry one thing each: what it is made of, who makes it, how, and
 * how long it lasts. They are said once, and nothing is said that the shop doesn't do.
 */
export function HomeBelow({ products }: { products: Product[] }) {
  const featured = FEATURED.flatMap((slug) => products.find((p) => p.slug === slug) ?? []);

  return (
    <>
      <div className="wrap under">
        <p className="lede under__blurb" {...reveal('rise')}>
          One person, at one workbench in California. Every piece is drawn there, engraved into natural
          wood or slate, then sanded and sealed by hand. The hours that takes are what you feel when you
          pick it up.
        </p>
        <ul className="spec" {...reveal('stagger')}>
          {FACTS.map((fact) => <li key={fact}>{fact}</li>)}
        </ul>
      </div>

      <section className="wrap section" id="products">
        <div className="head head--split">
          <div {...reveal('stagger')}>
            <h2>From the <em>workbench</em></h2>
          </div>
          <Link className="textlink" href="/products" {...reveal('fade')}>See all {products.length} pieces</Link>
        </div>
        <div className="grid grid--three">
          {featured.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section" id="about">
        <div className="craft">
          <div {...reveal('stagger')}>
            <h2 className="craft__quote">A line in wood is there for <em>good</em></h2>
          </div>
          <div {...reveal('stagger')}>
            <p>
              So the work is slow. The drawing is worked on until it is right, and the same hands engrave
              it, sand it and put on the last coat of finish.
            </p>
            <p>
              That is what we mean by luxury. Somebody took the time, in real wood, and you can tell each
              time you use it. No two boards have the same grain, so nobody else has quite the piece you have.
            </p>
            <p><Link className="textlink" href="/about">About the workbench</Link></p>
          </div>
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <h2>How yours is <em>made</em></h2>
        </div>
        <div className="steps">
          {STEPS.map(([title, body], i) => (
            <div className="step" key={title} {...reveal()}>
              <span className="step__n">{i + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
        <p className="under__note" {...reveal('rise')}>
          If it arrives damaged or wrong, <a href={`mailto:${CONTACT_EMAIL}`}>email us</a> and we fix it.
          We <Link href="/returns-policy">don&rsquo;t accept other returns</Link>.
        </p>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <h2>From people who <em>own</em> one</h2>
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

      <section className="band" id="create">
        <div className="wrap band__in" {...reveal('stagger')}>
          <p className="eyebrow">Made to order</p>
          <h2>One that is only <em>yours</em></h2>
          <p>
            Send us the name, the photograph or the words. We draw it, you approve the proof, and
            then it is made. From $8.
          </p>
          <Link className="btn btn--inverse btn--lg" href="/create">Have one made</Link>
          <p className="band__or">Or <Link href="/products">see every piece</Link></p>
        </div>
      </section>

      <div className="wrap">
        <Newsletter title="News from the workbench, and 5% off" text="Leave your email and a coupon arrives within a few hours. After that, we write when there is something new." />
      </div>

      <JsonLd data={itemListSchema(featured)} />
    </>
  );
}
