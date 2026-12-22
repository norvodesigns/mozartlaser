import { LEAF_APP_ID, LEAF_CLIP_ID } from '@/lib/pieces';

// Tells iOS that links to a piece (/p/<code>) open in Leaf when it's installed,
// and in Leaf's App Clip when it isn't (see lib/pieces.ts). Apple fetches this
// through its own CDN, so it has to be JSON at exactly this path, with no redirect.
export const dynamic = 'force-static';

export function GET() {
  const body = {
    applinks: {
      details: [
        {
          appIDs: [LEAF_APP_ID],
          components: [
            { '/': '/p/*', comment: 'The tag in a Mozart Laser bookmark' },
            { '/': '/r/*', comment: 'The tag in a Mozart Laser phone rest' },
            { '/': '/c/*', comment: 'The tag in a Mozart Laser coaster' },
          ],
        },
      ],
    },
    appclips: {
      apps: [LEAF_CLIP_ID],
    },
  };
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
  });
}
