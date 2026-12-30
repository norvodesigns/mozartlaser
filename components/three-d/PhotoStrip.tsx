'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { countShop } from '@/lib/count';

type Photo = { src: string; width: number; height: number; alt: string; fit?: 'cut' | 'edge' };

/** The real photographs: side by side on a wide screen, a strip to swipe on a phone. */
export function PhotoStrip({ slug, photos, counted, label = 'Photographs of the bookmark' }: { slug: string; photos: Photo[]; counted: boolean; label?: string }) {
  const once = useRef(false);
  return (
    <ul
      className="strip"
      tabIndex={0}
      aria-label={label}
      onScroll={(e) => {
        if (once.current || !counted || e.currentTarget.scrollLeft < 40) return;
        once.current = true;
        countShop('gallery', slug);
      }}
    >
      {photos.map((p) => (
        <li key={p.src} className={p.fit ? `strip__${p.fit}` : undefined}>
          <Image src={p.src} alt={p.alt} width={p.width} height={p.height} quality={60} sizes="(max-width: 760px) 74vw, 360px" />
        </li>
      ))}
    </ul>
  );
}
