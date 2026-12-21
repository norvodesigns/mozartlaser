import { NextResponse } from 'next/server';
import { readPiece } from '@/lib/pieceStore';

// What a piece is, for Leaf's first tap (lib/pieceStore.ts). Public facts only.
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { code: string } }) {
  const piece = await readPiece(params.code.toLowerCase());
  if (!piece) return NextResponse.json({ error: 'Not registered' }, { status: 404 });
  return NextResponse.json(piece, { headers: { 'Cache-Control': 'no-store' } });
}
