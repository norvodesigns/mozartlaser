'use client';

import { useCart } from '@/components/CartProvider';
import type { Buyable } from './BookmarkStage';

/** One tap from a suggestion to the cart, with the price on the button. */
export function QuickAdd({ item, label }: { item: Buyable; label: string }) {
  const { add } = useCart();
  return (
    <button type="button" className="btn btn--secondary btn--sm match__add" onClick={() => add(item)} aria-label={`Add ${item.name} to cart, ${label}`}>
      Add · {label}
    </button>
  );
}
