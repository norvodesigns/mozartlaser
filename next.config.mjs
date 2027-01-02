/** @type {import('next').NextConfig} */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

// A stamp for each folder of 3D files, made from what is in it, so a changed file gets a new address and no
// browser goes on using the one it kept (components/three-d/stamped.ts). Worked out once, when the site is built.
const THREE_D = 'public/three-d';
const stamps = existsSync(THREE_D)
  ? Object.fromEntries(readdirSync(THREE_D, { withFileTypes: true }).filter((d) => d.isDirectory()).map(({ name }) => {
      const sum = createHash('sha1');
      for (const file of readdirSync(`${THREE_D}/${name}`).sort()) sum.update(file).update(readFileSync(`${THREE_D}/${name}/${file}`));
      return [name, sum.digest('hex').slice(0, 8)];
    }))
  : {};

// The old site was a folder of .html files served by GitHub Pages. Those URLs
// are indexed and linked, so each one moves permanently to its new route.
const legacyRedirects = [
  {
    "source": "/index.html",
    "destination": "/",
    "permanent": true
  },
  {
    "source": "/products.html",
    "destination": "/products",
    "permanent": true
  },
  {
    "source": "/create.html",
    "destination": "/create",
    "permanent": true
  },
  {
    "source": "/About.html",
    "destination": "/about",
    "permanent": true
  },
  {
    "source": "/blog.html",
    "destination": "/blog",
    "permanent": true
  },
  {
    "source": "/success.html",
    "destination": "/order/success",
    "permanent": true
  },
  {
    "source": "/failiure.html",
    "destination": "/order/cancelled",
    "permanent": true
  },
  {
    "source": "/Animal Plaque.html",
    "destination": "/products/animal-plaque",
    "permanent": true
  },
  {
    "source": "/Animal%20Plaque.html",
    "destination": "/products/animal-plaque",
    "permanent": true
  },
  {
    "source": "/Big Ben Plaque.html",
    "destination": "/products/big-ben-plaque",
    "permanent": true
  },
  {
    "source": "/Big%20Ben%20Plaque.html",
    "destination": "/products/big-ben-plaque",
    "permanent": true
  },
  {
    "source": "/Catalina.html",
    "destination": "/products/catalina",
    "permanent": true
  },
  {
    "source": "/Dove.html",
    "destination": "/products/dove",
    "permanent": true
  },
  {
    "source": "/Golden Gate Bridge.html",
    "destination": "/products/golden-gate-bridge",
    "permanent": true
  },
  {
    "source": "/Golden%20Gate%20Bridge.html",
    "destination": "/products/golden-gate-bridge",
    "permanent": true
  },
  {
    "source": "/Jane Austen bookmark.html",
    "destination": "/products/jane-austen-bookmark",
    "permanent": true
  },
  {
    "source": "/Jane%20Austen%20bookmark.html",
    "destination": "/products/jane-austen-bookmark",
    "permanent": true
  },
  {
    "source": "/Literary Bookmarks 2 pack.html",
    "destination": "/products/literary-bookmarks-2-pack",
    "permanent": true
  },
  {
    "source": "/Literary%20Bookmarks%202%20pack.html",
    "destination": "/products/literary-bookmarks-2-pack",
    "permanent": true
  },
  {
    "source": "/Moon.html",
    "destination": "/products/moon",
    "permanent": true
  },
  {
    "source": "/Rose on Cross.html",
    "destination": "/products/rose-on-cross",
    "permanent": true
  },
  {
    "source": "/Rose%20on%20Cross.html",
    "destination": "/products/rose-on-cross",
    "permanent": true
  },
  {
    "source": "/Stone, Steel, and Sky.html",
    "destination": "/products/stone-steel-and-sky",
    "permanent": true
  },
  {
    "source": "/Stone%2C%20Steel%2C%20and%20Sky.html",
    "destination": "/products/stone-steel-and-sky",
    "permanent": true
  },
  {
    "source": "/Tolkien bookmark.html",
    "destination": "/products/tolkien-bookmark",
    "permanent": true
  },
  {
    "source": "/Tolkien%20bookmark.html",
    "destination": "/products/tolkien-bookmark",
    "permanent": true
  },
  {
    "source": "/adventurer's bookmark.html",
    "destination": "/products/adventurers-bookmark",
    "permanent": true
  },
  {
    "source": "/adventurer's%20bookmark.html",
    "destination": "/products/adventurers-bookmark",
    "permanent": true
  },
  {
    "source": "/celtic cross.html",
    "destination": "/products/celtic-cross",
    "permanent": true
  },
  {
    "source": "/celtic%20cross.html",
    "destination": "/products/celtic-cross",
    "permanent": true
  },
  {
    "source": "/custom coaster.html",
    "destination": "/products/custom-coaster",
    "permanent": true
  },
  {
    "source": "/custom%20coaster.html",
    "destination": "/products/custom-coaster",
    "permanent": true
  },
  {
    "source": "/dragon coin.html",
    "destination": "/products/dragon-coin",
    "permanent": true
  },
  {
    "source": "/dragon%20coin.html",
    "destination": "/products/dragon-coin",
    "permanent": true
  },
  {
    "source": "/historia_bookmark.html",
    "destination": "/products/historia-bookmark",
    "permanent": true
  },
  {
    "source": "/landmarks of aviation.html",
    "destination": "/products/landmarks-of-aviation",
    "permanent": true
  },
  {
    "source": "/landmarks%20of%20aviation.html",
    "destination": "/products/landmarks-of-aviation",
    "permanent": true
  },
  {
    "source": "/leaf_bookmark.html",
    "destination": "/products/leaf-bookmark",
    "permanent": true
  },
  {
    "source": "/np_coasters.html",
    "destination": "/products/np-coasters",
    "permanent": true
  },
  {
    "source": "/ship.html",
    "destination": "/products/ship",
    "permanent": true
  },
  {
    "source": "/train.html",
    "destination": "/products/train",
    "permanent": true
  },
  {
    "source": "/wanderer bookmark.html",
    "destination": "/products/wanderer-bookmark",
    "permanent": true
  },
  {
    "source": "/wanderer%20bookmark.html",
    "destination": "/products/wanderer-bookmark",
    "permanent": true
  }
];

const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_THREE_D: JSON.stringify(stamps) },
  images: {
    // AVIF first: the catalogue is cut-out photography on a transparent
    // ground, where AVIF's alpha is a fraction of WebP's, and on a phone the
    // hero's piece waits on its photograph. WebP stays for browsers without it.
    formats: ['image/avif', 'image/webp'],
    // Six widths in place of Next's sixteen. Every photo, width and format is
    // one of the 5,000 resizes a month that Vercel's free plan allows. These
    // cover what the pages ask for at up to three pixels a point: thumbnails
    // (128 to 384), cards (640), photos across a phone (1200) and heroes (1920).
    imageSizes: [128, 256, 384],
    deviceSizes: [640, 1200, 1920],
    // Every optimized size is a cold encode the first time it's asked for,
    // and with the 60s default a quiet storefront kept paying for it. The
    // portal uploads to a fresh timestamped path and never overwrites, so a
    // URL's pixels never change and a year is safe. This repo's own photos go
    // by path (lib/products.ts, ownPath), which Vercel keeps by content.
    minimumCacheTTL: 60 * 60 * 24 * 365,
    // Product photos uploaded through the booking module's manager portal
    // live in Supabase Storage rather than this repo's /public, so Next's
    // image optimizer needs the host allow-listed or it silently refuses to
    // load them.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'rfophffgbaebgusfxykl.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        // The initial CMS seed points product_images.url at this site's own
        // /public files (absolute, not relative), since seeding had neither
        // a browser session nor a service-role key to upload to Storage
        // with. Next treats an absolute self-referential URL as remote too.
        protocol: 'https',
        hostname: 'mozartlaser.com',
        pathname: '/products/**',
      },
    ],
  },
  // Caleb opens /my-device once in each browser he looks at the site with, and
  // Norvo Studio's script leaves that browser out of the counts. The server sets
  // the cookie because Safari drops one set by a page's own script after a week.
  async headers() {
    const mark = (value, seconds) => [
      { key: 'Set-Cookie', value: `norvo-skip=${value}; Path=/; Max-Age=${seconds}; Secure; SameSite=Lax` },
      { key: 'X-Robots-Tag', value: 'noindex' },
    ];
    return [
      // 400 days, the longest Chrome keeps one.
      { source: '/my-device', headers: mark('1', 400 * 24 * 60 * 60) },
      { source: '/my-device/count', headers: mark('', 0) },
    ];
  },
  async redirects() {
    return [
      ...legacyRedirects,
      // Where the 3D page was tried out before it took the listing's place (30 December 2026).
      { source: '/preview/adventurers-bookmark', destination: '/products/adventurers-bookmark', permanent: false },
      // The homepage, since the evening of 1 January 2027.
      { source: '/preview/home', destination: '/', permanent: false },
      // And the eight that went live on 1 January 2027.
      { source: '/preview/products/:slug(historia-bookmark|lamp-post-bookmark|leaf-bookmark|rune-name-bookmark|ex-libris-bookmark|christmas-carol-bookmark|jane-austen-bookmark|tolkien-bookmark)', destination: '/products/:slug', permanent: false },
    ];
  },
};

export default nextConfig;
