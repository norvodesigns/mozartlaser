import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, PROMISES } from '@/lib/site';
import { reveal } from '@/lib/reveal';

export const metadata: Metadata = {
  title: 'About: one maker at a California workbench',
  description:
    'Mozart Laser makes handmade, natural luxury: laser engravings made and finished by hand at a California workbench, for people who value the time and care behind what they own.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <>
      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">Mozart Laser · California</p>
          <h1>
            Every mark the laser makes is a mark that <em>lasts</em>
          </h1>
          <p className="lede">
            Made by hand in California, one piece at a time, from one maker to the
            person who keeps it.
          </p>
        </div>
      </section>

      <div className="wrap">
        <ul className="spec" {...reveal('stagger')}>
          {PROMISES.map((promise) => (
            <li key={promise}>{promise}</li>
          ))}
        </ul>
      </div>

      <section className="wrap section">
        <div className="craft">
          <div {...reveal('stagger')}>
            <p className="eyebrow">Who we are</p>
            <p className="craft__quote">
              A small Christian studio in <em>California</em>
            </p>
          </div>
          <div {...reveal('stagger')}>
            <p>
              Mozart Laser is a small Christian company based in California dedicated to
              bringing beauty into people&rsquo;s homes through laser engravings. We
              make handmade pieces in natural wood for people who will pay a little extra
              for the time and care behind them, and who believe the things you surround
              yourself with should point to what is good, true, and lasting.
            </p>
            <p>
              Every piece we create is designed with intention and engraved with care —
              whether it is a meaningful scripture plaque, a custom keepsake, or a
              timeless decorative piece. Each one means hours at the workbench, making
              marks into a real surface that will outlast the years, so it can bring a
              little beauty and appreciation into an ordinary day. It is made by a
              person, for a person.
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

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">What we hold to</p>
          <h2>
            Three things we do not <em>bend</em> on
          </h2>
        </div>
        <div className="steps">
          <div className="step" {...reveal()}>
            <span className="step__n">01</span>
            <h3>Craftsmanship</h3>
            <p>
              Every piece is designed with intention and engraved with care. We
              don&rsquo;t cut corners — we cut wood, precisely, and finish everything by
              hand.
            </p>
          </div>
          <div className="step" {...reveal()}>
            <span className="step__n">02</span>
            <h3>Meaning</h3>
            <p>
              We create pieces that carry weight — scripture, landmarks, personal
              moments — in natural wood that shows its grain. Things worth keeping.
              Things worth giving.
            </p>
          </div>
          <div className="step" {...reveal()}>
            <span className="step__n">03</span>
            <h3>Excellence</h3>
            <p>
              We only ship what we&rsquo;d be proud to display in our own home. If
              it&rsquo;s not right, we run it again until it is.
            </p>
          </div>
        </div>
      </section>

      <hr className="rule" {...reveal('line')} />

      <section className="wrap section">
        <div className="quotes quotes--lead">
          <figure {...reveal()}>
            <blockquote>
              “Our mission is to craft engraved pieces by hand that connect the maker
              and the person who keeps them, inspire faith, and stand the test of
              time.”
            </blockquote>
            <figcaption>— Caleb, founder</figcaption>
          </figure>
        </div>
      </section>

      <section className="band">
        <div className="wrap band__in" {...reveal('stagger')}>
          <p className="eyebrow">Get in touch</p>
          <h2>
            Let&rsquo;s make something <em>together</em>
          </h2>
          <p>
            Questions, custom orders, or just want to say hi — we&rsquo;d love to hear
            from you. Every order is handled personally, from design to finishing.
          </p>
          <Link className="btn btn--inverse btn--lg" href="/create">
            Start Your Custom Order
          </Link>
          <p className="band__or">
            Or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </section>
    </>
  );
}
