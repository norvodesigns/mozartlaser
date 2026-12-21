import { NextResponse } from 'next/server';
import { registerPiece, validRegistration, type PieceRegistration } from '@/lib/pieceStore';

// Registers a tag's piece from the bench page (app/bench/tags). First write
// wins; the same browser can correct its own pieces with its edit token.
export async function POST(request: Request) {
  let input: PieceRegistration;
  try {
    input = (await request.json()) as PieceRegistration;
  } catch {
    return NextResponse.json({ ok: false, error: 'Not JSON' }, { status: 400 });
  }
  if (!validRegistration(input)) return NextResponse.json({ ok: false, error: 'Incomplete' }, { status: 400 });
  const ok = await registerPiece(input);
  return NextResponse.json({ ok }, { status: ok ? 200 : 409 });
}
