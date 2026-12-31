import type { Metadata } from 'next';
import Script from 'next/script';
import { Cormorant_Garamond, Work_Sans } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import { CartProvider } from '@/components/CartProvider';
import { CartDrawer } from '@/components/CartDrawer';
import { EmailFlyout } from '@/components/EmailFlyout';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { JsonLd } from '@/components/JsonLd';
import { MetaPixel } from '@/components/MetaPixel';
import { MOTION_SCRIPT } from '@/lib/motion';
import { organizationSchema, websiteSchema } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

import '@/styles/tokens.css';
import '@/styles/components.css';
import '@/styles/site.css';

// Only the weights the system uses. next/font self-hosts these, so there is no
// render-blocking request to Google and no preconnect to pay for.
const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-cormorant',
});

const workSans = Work_Sans({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--font-work-sans',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Custom Laser Engraved Gifts & Home Decor | Mozart Laser – California',
    template: '%s | Mozart Laser',
  },
  description:
    'Handmade, natural luxury from a one-person engraving studio in California: laser-engraved gifts and home decor, finished by hand to last.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'Mozart Laser',
    url: SITE_URL,
    title: 'Custom Laser Engraved Gifts & Home Decor | Mozart Laser – California',
    description:
      'Handmade laser-engraved gifts and home decor in natural wood. Finished by hand in California, ships in 3–5 days.',
    images: ['/brand/wordmark-ink.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Custom Laser Engraved Gifts & Home Decor | Mozart Laser',
    description:
      'Handmade laser-engraved gifts and home decor in natural wood. Finished by hand in California.',
    images: ['/brand/wordmark-ink.png'],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The motion engine adds a class here before React hydrates.
    <html lang="en" className={`${cormorant.variable} ${workSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} />
        {/* The wordmark is a CSS background, so the browser only finds it
            once the stylesheet has been applied — late enough that the
            masthead painted with a half-drawn logo on a slow connection. */}
        <link
          rel="preload"
          as="image"
          href="/brand/wordmark-ink.png"
          media="(prefers-color-scheme: light)"
        />
        <link
          rel="preload"
          as="image"
          href="/brand/wordmark-light.png"
          media="(prefers-color-scheme: dark)"
        />
      </head>
      <body>
        <JsonLd data={organizationSchema} />
        <JsonLd data={websiteSchema} />
        <CartProvider>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <div className="announce">
            <p>Hand-finished in California · Est. 2024</p>
          </div>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <CartDrawer />
          <EmailFlyout />
        </CartProvider>
        <Analytics />
        <SpeedInsights />
        {/* Meta's pixel for the ads: pieces, prices and page views only.
            Left out on the same pages and browsers as Norvo Studio. */}
        <MetaPixel />
        {/* Website traffic in Norvo Studio: who is on the site right now,
            where visitors are, how they found it, hour by hour. No cookies;
            a visit is a random code the tab keeps until it closes. It also
            follows client-side navigation, so every page counts, and times
            each page while it's on screen. The previews don't count, and nor
            does a browser that has opened /my-device. */}
        <Script
          src="https://studio.norvodesigns.com/norvo-site.js"
          data-site="mozart-laser"
          data-page-time="on"
          data-skip="/preview /my-device"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
