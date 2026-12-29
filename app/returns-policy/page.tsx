import type { Metadata } from 'next';
import { reveal } from '@/lib/reveal';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Returns policy',
  description:
    "We don't accept returns, but if your piece arrives damaged or wrong, email us and we'll make it right.",
  alternates: { canonical: '/returns-policy' },
};

// The wording is Caleb's decision (28 Dec 2026). Don't add terms, windows or
// conditions here that he hasn't given.
export default function ReturnsPolicyPage() {
  return (
    <section className="wrap section">
      <div className="head" {...reveal('stagger')}>
        <p className="eyebrow">Good to know</p>
        <h1>
          Returns <em>policy</em>
        </h1>
        <p className="lede">
          We don&rsquo;t accept returns, but if your piece arrives damaged or wrong,{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>email us</a> and we&rsquo;ll make it right.
        </p>
      </div>
    </section>
  );
}
