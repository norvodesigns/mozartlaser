// Meta's pixel, so the ads can find people who shop and not only people who
// click. It tells Meta which piece was looked at, put in the cart, taken to
// checkout and bought, with its price in dollars. Never a name, an email or
// the words on a piece, and Meta's automatic matching of customer details is
// left off (autoConfig false, no user data on init).
//
// The same pages Norvo Studio leaves out are left out here: /preview,
// /my-device, and any browser carrying the norvo-skip cookie.
// Nothing here can throw, so tracking can't get in the way of a sale.

export const META_PIXEL_ID = '2399576040827409';

export type MetaEvent = 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase';

export type MetaParams = {
  content_ids?: string[];
  content_type?: 'product';
  value?: number;
  currency?: 'USD';
  num_items?: number;
};

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  loaded?: boolean;
  version?: string;
  push?: unknown;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/** True on the pages and browsers that are never counted. */
export function metaSkipped(): boolean {
  try {
    const path = window.location.pathname;
    if (path.startsWith('/preview') || path.startsWith('/my-device')) return true;
    return /(^|;\s*)norvo-skip=1(;|$)/.test(document.cookie);
  } catch {
    return true;
  }
}

/**
 * Meta's own queue, set up the way its snippet does it, so events sent before
 * fbevents.js arrives are kept and sent once it does. init goes first.
 */
function ensureFbq(): Fbq | undefined {
  if (window.fbq) return window.fbq;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;
  fbq('set', 'autoConfig', false, META_PIXEL_ID);
  fbq('init', META_PIXEL_ID);
  return fbq;
}

/** Sends one event to Meta. `eventId` lets Meta drop a repeat of the same purchase. */
export function metaTrack(event: MetaEvent, params?: MetaParams, eventId?: string): void {
  try {
    if (metaSkipped()) return;
    const fbq = ensureFbq();
    if (!fbq) return;
    if (eventId) fbq('track', event, params ?? {}, { eventID: eventId });
    else if (params) fbq('track', event, params);
    else fbq('track', event);
  } catch {
    /* A missed event is fine; a broken cart is not. */
  }
}

/** The pieces and total of a cart, in the shape Meta reads. */
export function metaCart(lines: { slug?: string; price: number; quantity: number }[]): MetaParams {
  const ids = Array.from(new Set(lines.map((line) => line.slug).filter((slug): slug is string => !!slug)));
  const value = Math.round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;
  const items = lines.reduce((sum, line) => sum + line.quantity, 0);
  return {
    ...(ids.length ? { content_ids: ids, content_type: 'product' as const } : {}),
    value,
    currency: 'USD',
    num_items: items,
  };
}
