import { LEAF_SETTINGS } from '@/lib/leaf';

// The settings the Leaf app reads (see lib/leaf.ts). Built once at deploy, so
// it's a static file at the edge like every other route.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(LEAF_SETTINGS, {
    headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
