import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { reveal } from '@/lib/reveal';

export type Question = {
  q: string;
  a: string;
  /** Where to go next, after the answer. */
  link?: { href: string; label: string };
};

/** Questions with their answers in the open, so they're read without a tap and by anything that reads the page. */
export function Questions({ items, level = 3 }: { items: Question[]; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className="qa">
      {items.map((item) => (
        <div className="qa__item" key={item.q} {...reveal()}>
          <Heading className="qa__q">{item.q}</Heading>
          <div className="qa__a">
            <p>{item.a}</p>
            {item.link ? (
              <Link className="textlink" href={item.link.href}>
                {item.link.label} →
              </Link>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One per page: the page's questions, as structured data. */
export function QuestionsSchema({ items }: { items: Question[] }) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: items.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      }}
    />
  );
}
