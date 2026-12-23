// Free pieces for reading in Leaf (lib/leaf-rewards.ts). The app posts here:
//   { action: 'start', install }                                start counting, or read where it stands
//   { action: 'claim', install, reward, days, address, piece }  ask for a free piece that's been reached
// Errors come back as { error } with a code the app has words for.

import { NextResponse } from 'next/server';
import { claimReward, readInstall, startRewards } from '@/lib/leaf-rewards';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 20_000) return NextResponse.json({ error: 'bad_request' }, { status: 413, headers });
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400, headers });
  }
  try {
    if (body.action === 'start') {
      const install = readInstall(body.install);
      if (!install) return NextResponse.json({ error: 'bad_request' }, { status: 400, headers });
      const answer = await startRewards(install);
      return NextResponse.json(answer.body, { status: answer.status, headers });
    }
    if (body.action === 'claim') {
      const answer = await claimReward(body);
      return NextResponse.json(answer.body, { status: answer.status, headers });
    }
    return NextResponse.json({ error: 'bad_request' }, { status: 400, headers });
  } catch (error) {
    // Never the request itself: it has an address in it.
    console.error('Leaf rewards failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'unavailable' }, { status: 502, headers });
  }
}
