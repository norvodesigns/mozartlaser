'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { metaSkipped, metaTrack } from '@/lib/meta';

/**
 * Meta's pixel (lib/meta.ts). Counts a page view on the first page and on
 * every page after it, and loads Meta's script once the page can be used, so
 * it never holds up the first screen. Pages and browsers that are left out
 * never load the script at all.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const [load, setLoad] = useState(false);

  useEffect(() => {
    if (metaSkipped()) return;
    metaTrack('PageView');
    setLoad(true);
  }, [pathname]);

  return load ? <Script id="meta-pixel" src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" /> : null;
}
