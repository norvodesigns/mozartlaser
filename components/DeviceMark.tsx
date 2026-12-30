'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { reveal } from '@/lib/reveal';

/**
 * Says whether this browser is left out of the visit counts, going by the
 * cookie itself. next.config.mjs sets it when /my-device is opened and clears
 * it on /my-device/count; Norvo Studio's script then counts nothing here.
 */
export function DeviceMark({ wanted }: { wanted: 'out' | 'in' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    const marked = () => {
      try {
        return /(^|;\s*)norvo-skip=1(;|$)/.test(document.cookie) === (wanted === 'out');
      } catch {
        return false;
      }
    };
    if (marked()) return;
    // A copy of the page the browser kept from last time comes without the
    // cookie, so ask for a fresh one before saying it didn't work.
    fetch(wanted === 'out' ? '/my-device' : '/my-device/count', { cache: 'no-store', credentials: 'same-origin' })
      .catch(() => {})
      .then(() => {
        if (!gone) setFailed(!marked());
      });
    return () => {
      gone = true;
    };
  }, [wanted]);

  return (
    <section className="wrap status">
      <div className="head head--center" {...reveal('stagger')}>
        <p className="eyebrow">Visit counts</p>
        <h1>
          {failed ? (
            <>
              That didn&rsquo;t <em>save</em>
            </>
          ) : wanted === 'out' ? (
            <>
              This browser is <em>left out</em>
            </>
          ) : (
            <>
              This browser <em>counts</em> again
            </>
          )}
        </h1>
        <p className="lede" role="status">
          {failed
            ? 'Open this page in a normal window, not a private one, with cookies allowed.'
            : wanted === 'out'
              ? 'Visits from this browser no longer count in Norvo Studio. Open this page once in every browser you use to look at the site.'
              : 'Visits from this browser show in Norvo Studio like anyone else’s.'}
        </p>
      </div>
      <div className="row" style={{ justifyContent: 'center' }} {...reveal('stagger')}>
        <Link href="/" className="btn">
          Go to the site
        </Link>
        {/* Not a <Link>: Next would fetch that page ahead of time, and
            fetching it is what changes the mark. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href={wanted === 'out' ? '/my-device/count' : '/my-device'} className="btn btn--secondary">
          {wanted === 'out' ? 'Count this browser again' : 'Leave this browser out'}
        </a>
      </div>
    </section>
  );
}
