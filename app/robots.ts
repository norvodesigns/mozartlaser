import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/order/', '/leaf/', '/bench/', '/p/', '/r/', '/c/'] },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
