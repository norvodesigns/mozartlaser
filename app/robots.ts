import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/order/', '/leaf/', '/bench/', '/p/'] },
    sitemap: 'https://mozartlaser.com/sitemap.xml',
  };
}
