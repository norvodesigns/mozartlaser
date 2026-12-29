'use client';

import { useEffect } from 'react';
import { countShop } from '@/lib/count';

/** Counts a product page being opened. Draws nothing. */
export function CountView({ slug }: { slug: string }) {
  useEffect(() => {
    countShop('product_view', slug);
  }, [slug]);

  return null;
}
