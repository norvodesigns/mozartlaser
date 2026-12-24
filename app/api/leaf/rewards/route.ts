// Free pieces for reading in Leaf (lib/leaf-rewards.ts). The app posts here:
//   { action: 'challenge' }                             a challenge for the proof below
//   { action: 'start', install }                        start counting, or read where it stands
//   { request, challenge, key, attestation }            one of the two below, with Apple's proof that it's Leaf asking:
//     { action: 'start', install }
//     { action: 'claim', install, reward, address, piece }  a free piece that's been reached
// A piece can only be asked for with proof (lib/app-attest.ts), so nothing but the
// app can. `request` is JSON as text, because the proof covers it letter for letter.
// Errors come back as { error } with a code the app has words for.

import { NextResponse } from 'next/server';
import { claimReward, newRewardChallenge, provenRequest, readInstall, startRewards } from '@/lib/leaf-rewards';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };
const refuse = (status: number, error: string) => NextResponse.json({ error }, { status, headers });

function readObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const text = await request.text().catch(() => '');
  if (text.length > 60_000) return refuse(413, 'bad_request');
  const sent = readObject(text);
  if (!sent) return refuse(400, 'bad_request');
  try {
    if (sent.action === 'challenge') {
      const challenge = newRewardChallenge();
      return challenge ? NextResponse.json({ challenge }, { headers }) : refuse(403, 'closed');
    }
    const proven = 'attestation' in sent;
    const asked = proven ? provenRequest(sent) : null;
    if (proven && !asked) return refuse(403, 'unproven');
    const body = asked ? readObject(asked) : sent;
    if (body?.action === 'start') {
      const install = readInstall(body.install);
      if (!install) return refuse(400, 'bad_request');
      const answer = await startRewards(install);
      return NextResponse.json(answer.body, { status: answer.status, headers });
    }
    if (body?.action === 'claim') {
      if (!proven) return refuse(403, 'unproven');
      const answer = await claimReward(body);
      return NextResponse.json(answer.body, { status: answer.status, headers });
    }
    return refuse(400, 'bad_request');
  } catch (error) {
    // Never the request itself: it has an address in it.
    console.error('Leaf rewards failed', error instanceof Error ? error.message : 'unknown');
    return refuse(502, 'unavailable');
  }
}
