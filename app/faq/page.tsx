import type { Metadata } from 'next';
import Link from 'next/link';
import { Questions, QuestionsSchema } from '@/components/Questions';
import { getProducts } from '@/lib/products';
import { questionGroups } from '@/lib/questions';
import { reveal } from '@/lib/reveal';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Questions: prices, materials, proofs and shipping',
  description:
    'What Mozart Laser makes, what it costs, the woods we use, how proofs and custom orders work, and how long an engraved piece takes to reach you.',
  alternates: { canonical: '/faq' },
};

export default async function FaqPage() {
  const groups = questionGroups(await getProducts());

  return (
    <>
      <QuestionsSchema items={groups.flatMap((group) => group.items)} />

      <section className="wrap section">
        <div className="head" {...reveal('stagger')}>
          <p className="eyebrow">Good to know</p>
          <h1>
            Questions, <em>answered</em>
          </h1>
          <p className="lede">
            What we make, what it costs and how an order works. If yours isn&rsquo;t here,
            write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </div>

        {groups.map((group) => (
          <section className="qa-group" key={group.titleHtml}>
            <div className="head head--sub" {...reveal('stagger')}>
              <h2 dangerouslySetInnerHTML={{ __html: group.titleHtml }} />
            </div>
            <Questions items={group.items} />
          </section>
        ))}
      </section>

      <section className="band">
        <div className="wrap band__in" {...reveal('stagger')}>
          <p className="eyebrow">Made to order</p>
          <h2>
            Have something in <em>mind?</em>
          </h2>
          <p>Tell us your idea and we will send a proof before anything is cut.</p>
          <Link className="btn btn--inverse btn--lg" href="/create">
            Start Your Custom Order
          </Link>
        </div>
      </section>
    </>
  );
}
