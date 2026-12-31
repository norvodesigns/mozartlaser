'use client';

import { useEffect } from 'react';
import { countShop } from '@/lib/count';
import { metaTrack } from '@/lib/meta';

/** Counts a product page being opened, for Norvo Studio and for Meta. Draws nothing. */
export function CountView({ slug, price }: { slug: string; price?: number }) {
  useEffect(() => {
    countShop('product_view', slug);
    metaTrack('ViewContent', {
      content_ids: [slug],
      content_type: 'product',
      ...(typeof price === 'number' ? { value: price, currency: 'USD' as const } : {}),
    });
  }, [slug, price]);

  return null;
}
