'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CartItem } from '@/components/CartProvider';
import { startCheckout } from '@/lib/checkout';
import { formatPrice } from '@/lib/format';
import {
  BY_MAX,
  ORDER_FROM_KEY,
  ORDERED_IN_LEAF,
  QUOTE_BORDERS,
  QUOTE_MAX,
  QUOTE_TYPEFACES,
  cleanLine,
  madeDetail,
} from '@/lib/leaf';
import { CONTACT_EMAIL } from '@/lib/site';

export type LeafPiece = {
  slug: string;
  name: string;
  checkoutName: string;
  price: number;
  priceId: string | null;
  custom: boolean;
};

type Plan =
  | { kind: 'buy'; line: CartItem }
  | { kind: 'personalize'; href: string }
  | { kind: 'missing' };

/** What the link from Leaf asks for, as a cart line or a hand-off to the order form. */
function planFrom(params: URLSearchParams, pieces: LeafPiece[], quotePrice: number): Plan {
  const personalize = params.get('personalize');
  if (personalize) {
    const piece = pieces.find((p) => p.slug === personalize);
    if (!piece) return { kind: 'missing' };
    const next = new URLSearchParams({ product: piece.slug });
    const text = cleanLine(params.get('text'), 60);
    if (text) next.set('text', text);
    return { kind: 'personalize', href: `/create?${next.toString()}` };
  }

  // A piece Leaf made from the reader's reading: a coaster, coin or plaque at its blank's price.
  const madeForm = params.get('made');
  if (madeForm) {
    const made = madeDetail({
      form: madeForm,
      kind: params.get('kind'),
      words: params.get('words'),
      by: params.get('by'),
      type: params.get('type'),
      art: params.get('art'),
      file: params.get('file'),
    });
    if (!made) return { kind: 'missing' };
    return {
      kind: 'buy',
      line: {
        id: `leaf-made-${made.form}-${Date.now()}`,
        name: made.name,
        checkoutName: made.name,
        price: made.price,
        priceId: null,
        quantity: 1,
        detail: made.detail,
      },
    };
  }

  const quote = cleanLine(params.get('quote'), QUOTE_MAX);
  if (quote) {
    const by = cleanLine(params.get('by'), BY_MAX);
    const asked = params.get('type') ?? '';
    const typeface = Object.prototype.hasOwnProperty.call(QUOTE_TYPEFACES, asked)
      ? QUOTE_TYPEFACES[asked]
      : QUOTE_TYPEFACES.serifItalic;
    const askedBorder = params.get('border') ?? '';
    const border = Object.prototype.hasOwnProperty.call(QUOTE_BORDERS, askedBorder)
      ? QUOTE_BORDERS[askedBorder]
      : 'None';
    // The words with the book under them, as Leaf's preview shows them on the bookmark.
    const detail = [
      'Piece: Quote bookmark',
      `Words: “${quote}”`,
      by ? `Under them: ${by}` : null,
      `Type: ${typeface}`,
      `Border: ${border}`,
      ORDERED_IN_LEAF,
    ]
      .filter(Boolean)
      .join('\n');
    return {
      kind: 'buy',
      line: {
        id: `leaf-quote-${Date.now()}`,
        name: 'Quote bookmark',
        checkoutName: 'Custom Quote Bookmark',
        price: quotePrice,
        priceId: null,
        quantity: 1,
        detail,
      },
    };
  }

  const piece = pieces.find((p) => p.slug === params.get('item'));
  if (!piece || piece.custom) return { kind: 'missing' };
  return {
    kind: 'buy',
    line: {
      id: piece.priceId ?? `leaf-${piece.slug}`,
      name: piece.name,
      checkoutName: piece.checkoutName,
      price: piece.price,
      priceId: piece.priceId,
      quantity: 1,
      slug: piece.slug,
    },
  };
}

/**
 * Leaf has already shown the piece and its price, so this page goes straight
 * on: it puts the one line in the cart (the order-success page records the
 * order from it, as for any checkout), marks the order as coming from Leaf,
 * and opens Stripe Checkout, where Apple Pay works inside the app's sheet.
 */
export function LeafBuy({
  pieces,
  quotePrice,
  shipsIn,
}: {
  pieces: LeafPiece[];
  quotePrice: number;
  shipsIn: string;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const plan = useMemo(
    () => planFrom(new URLSearchParams(params.toString()), pieces, quotePrice),
    [params, pieces, quotePrice],
  );
  const [state, setState] = useState<'loading' | 'error'>('loading');
  const started = useRef(false);

  const checkout = useCallback(async (line: CartItem) => {
    setState('loading');
    try {
      const url = await startCheckout([line]);
      if (url) {
        // Stored only now, on the way out: CartProvider writes its own copy of
        // the cart as it hydrates, which would wipe a line stored any earlier.
        try {
          window.localStorage.setItem('cart', JSON.stringify([line]));
          window.localStorage.setItem(ORDER_FROM_KEY, 'leaf');
        } catch {
          /* Without storage the order is paid but not recorded on the
             success page; the studio still has it in Stripe. */
        }
        window.location.href = url;
        return;
      }
      setState('error');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (plan.kind === 'personalize') {
      try {
        window.localStorage.setItem(ORDER_FROM_KEY, 'leaf');
      } catch {
        /* As above. */
      }
      router.replace(plan.href);
    } else if (plan.kind === 'buy') {
      void checkout(plan.line);
    }
  }, [plan, router, checkout]);

  if (plan.kind === 'missing') {
    return (
      <>
        <div className="head head--center">
          <p className="eyebrow">From Leaf</p>
          <h1>
            That piece is not in the shop <em>now</em>
          </h1>
          <p className="lede">
            It may have sold out or been taken down for a while. Everything else is in
            the shop.
          </p>
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link href="/products" className="btn">
            See the shop
          </Link>
        </div>
      </>
    );
  }

  if (plan.kind === 'personalize') {
    return (
      <div className="head head--center">
        <p className="eyebrow">From Leaf</p>
        <h1>
          Opening the order <em>form</em>
        </h1>
      </div>
    );
  }

  const { line } = plan;
  return (
    <>
      <div className="head head--center">
        <p className="eyebrow">From Leaf</p>
        <h1>
          {state === 'error' ? (
            <>
              Checkout did not <em>open</em>
            </>
          ) : (
            <>
              Taking you to <em>checkout</em>
            </>
          )}
        </h1>
        <p className="lede">
          {line.name}, {formatPrice(line.price)}. Pay with Apple Pay or a card on the
          next page. It is cut and finished by hand, and ships in {shipsIn}.
        </p>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button
          type="button"
          className="btn btn--lg"
          onClick={() => {
            if (state !== 'loading') void checkout(line);
          }}
          aria-disabled={state === 'loading' ? 'true' : undefined}
        >
          {state === 'loading' ? 'Opening checkout' : 'Try again'}
        </button>
        {state === 'error' ? (
          <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn--secondary btn--lg">
            Email the studio
          </a>
        ) : null}
      </div>
      {state === 'error' ? (
        <p className="ml-field__error" role="alert">
          Nothing was charged. Try again, or email us and we will send you a payment link.
        </p>
      ) : (
        <p className="caption">Shipping and tax are calculated at checkout.</p>
      )}
    </>
  );
}
