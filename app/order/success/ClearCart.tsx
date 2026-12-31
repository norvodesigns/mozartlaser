'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { readStoredCart } from '@/components/CartProvider';
import { countShopLines } from '@/lib/count';
import { metaCart, metaTrack } from '@/lib/meta';
import { submitOrder, type OrderContact } from '@/lib/orders';
import { ORDER_FROM_KEY, markFromLeaf } from '@/lib/leaf';

function readLastOrderContact(): OrderContact {
  try {
    const raw = window.localStorage.getItem('lastOrderContact');
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return {
      name: typeof parsed?.name === 'string' ? parsed.name : undefined,
      email: typeof parsed?.email === 'string' ? parsed.email : undefined,
    };
  } catch {
    return {};
  }
}

/**
 * The order is paid for, so the cart it came from is spent — but it's also
 * the only record of what was ordered (custom-flow contact info included),
 * so it's read and sent to the manager portal's orders API before being
 * cleared, not after.
 */
export function ClearCart() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const contact = readLastOrderContact();
    // An order placed from the Leaf app (app/leaf/buy) says so in its brief.
    let fromLeaf = false;
    try {
      fromLeaf = window.localStorage.getItem(ORDER_FROM_KEY) === 'leaf';
    } catch {
      /* Storage can be unavailable; the order is simply not marked. */
    }
    const items = readStoredCart().map((item) =>
      fromLeaf ? { ...item, detail: markFromLeaf(item.detail) } : item,
    );
    const sessionId = searchParams.get('session_id') ?? undefined;

    submitOrder(items, contact, sessionId).finally(() => {
      try {
        window.localStorage.removeItem('cart');
        window.localStorage.removeItem('lastOrderContact');
        window.localStorage.removeItem(ORDER_FROM_KEY);
      } catch {
        /* Storage can be unavailable; nothing here depends on it. */
      }
    });

    // Counted from the lines already read, once the order is on its way.
    if (sessionId) countShopLines('purchase', items, sessionId);
    // Meta drops a second Purchase with the same Stripe session, so a reload can't count twice.
    if (sessionId && items.length) metaTrack('Purchase', metaCart(items), sessionId);

    // Intentionally once on mount: this page is only ever landed on right
    // after a checkout, and re-running on a searchParams change would
    // resubmit the same order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
