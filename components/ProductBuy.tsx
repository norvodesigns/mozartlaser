'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { useCart } from './CartProvider';
import { PERSONALIZE_FALLBACK, personalizePrices } from '@/lib/custom';
import { formatPrice } from '@/lib/format';
import { optionsFor, singleTextField } from '@/lib/product-options';
import type { Product } from '@/lib/products';

const MAX_ENGRAVING = 60;

/**
 * Personalising is priced differently — it carries the proof and the extra
 * setup — so engraving text is handed to the custom flow rather than quietly
 * attached to a catalogue-priced line.
 *
 * That used to leave a trap: type your text, press the primary "Add to cart"
 * beside it, and the text was dropped without a word. So the primary action
 * follows the field. Empty, it's Add to cart. Once there's text, it becomes
 * "Personalize" — carrying the text on — and the plain option says out loud
 * that it's without engraving. One primary either way.
 */
export function ProductBuy({ product }: { product: Product }) {
  const id = useId();
  const router = useRouter();
  const { add } = useCart();
  const [text, setText] = useState('');

  // A piece with its own form (lib/product-options) asks for its one thing
  // here by name, and takes nothing it can't use.
  const options = optionsFor(product.slug);
  const field = singleTextField(options);
  const maxLength = field?.maxLength ?? MAX_ENGRAVING;

  const personalizePrice =
    product.personalizePrice ?? personalizePrices[product.slug] ?? PERSONALIZE_FALLBACK;
  const engraving = text.trim();

  function personalize() {
    const params = new URLSearchParams({ product: product.slug });
    if (engraving) params.set('text', engraving);
    router.push(`/create?${params.toString()}`);
  }

  function addPlain() {
    add({
      name: product.name,
      checkoutName: product.checkoutName,
      price: product.price,
      priceId: product.stripePriceId,
      slug: product.slug,
    });
  }

  // A made-to-order piece is priced after we see the design, so it has no
  // straight add-to-cart at all. A fixed-price piece without a Stripe Price
  // yet still adds to the cart: the line goes up priced, like a /create line.
  if (product.custom) {
    return (
      <>
        {field ? (
          <div className="ml-field">
            <label className="ml-field__label" htmlFor={`${id}-engraving`}>
              {field.label}
            </label>
            <input
              id={`${id}-engraving`}
              className="ml-field__input"
              value={text}
              maxLength={maxLength}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') personalize();
              }}
              placeholder={field.placeholder}
              aria-describedby={`${id}-hint`}
              autoComplete="off"
            />
            <p className="ml-field__hint" id={`${id}-hint`}>
              {field.hint} We email you a proof before anything is cut.{' '}
              <span className="tabular">{text.length}</span>/{maxLength} characters.
            </p>
          </div>
        ) : null}
        <div className="pdp__actions">
          <button type="button" className="btn btn--lg" onClick={personalize}>
            Start your order
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="ml-field">
        <label className="ml-field__label" htmlFor={`${id}-engraving`}>
          {field ? field.label : 'Engraving text'}
        </label>
        <input
          id={`${id}-engraving`}
          className="ml-field__input"
          value={text}
          maxLength={maxLength}
          onChange={(event) => setText(event.target.value)}
          placeholder={field?.placeholder ?? 'A name, a date, a line'}
          aria-describedby={`${id}-hint`}
        />
        <p className="ml-field__hint" id={`${id}-hint`} aria-live="polite">
          {field
            ? engraving
              ? `${field.hint} Next we take your details and email you a proof before anything is cut — ${formatPrice(personalizePrice)} for this piece, personalized.`
              : `Optional. ${field.hint} ${formatPrice(personalizePrice)} for this piece, personalized, including the proof before we cut.`
            : engraving
              ? `Next you choose the font and placement, and we email you a proof before anything is cut — ${formatPrice(personalizePrice)} for this piece, personalized.`
              : `Optional. Adding your own text or photo goes through our custom flow — ${formatPrice(personalizePrice)} for this piece, including the proof before we cut.`}{' '}
          <span className="tabular">{text.length}</span>/{maxLength} characters.
        </p>
      </div>

      <div className="pdp__actions">
        {engraving ? (
          <>
            {/* Kept no wider than the empty-field pair, so typing the first
                character never wraps the row and shoves the page down. */}
            <button type="button" className="btn btn--lg" onClick={personalize}>
              Personalize it
            </button>
            <button type="button" className="btn btn--secondary btn--lg" onClick={addPlain}>
              Add without text
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--lg" onClick={addPlain}>
              Add to cart
            </button>
            <button type="button" className="btn btn--secondary btn--lg" onClick={personalize}>
              Personalize this piece
            </button>
          </>
        )}
      </div>
    </>
  );
}
