// The piece register (Dec 2026, Caleb's yes on Dec 21): each tag's code and the
// piece it's in, kept in the Norvo dashboard's database (table piece_tags) and
// reached only through three database functions: read a piece, register a
// piece, count a tap. Nothing about readers is kept.
//
// The database's address and publishable key come from the Vercel project's
// settings (PIECES_SUPABASE_URL, PIECES_SUPABASE_KEY), never from this repo.
// Without them every call quietly does nothing and the pages still work.

import { isPieceCode, isProductSlug, type PieceKind } from './pieces';

export type RegisteredPiece = {
  code: string;
  kind: PieceKind;
  productSlug: string | null;
  title: string;
  engraving: string | null;
  typeface: string | null;
  border: string | null;
  wood: string | null;
  madeOn: string;
  taps: number;
};

export type PieceRegistration = {
  code: string;
  kind: PieceKind;
  productSlug?: string;
  title: string;
  engraving?: string;
  editToken: string;
};

async function rpc(name: string, args: Record<string, unknown>): Promise<Response | null> {
  const url = process.env.PIECES_SUPABASE_URL;
  const key = process.env.PIECES_SUPABASE_KEY;
  if (!url || !key) return null;
  return fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
}

/** The piece with this code, or null when it isn't registered (or the database can't be reached). */
export async function readPiece(code: string): Promise<RegisteredPiece | null> {
  if (!isPieceCode(code)) return null;
  try {
    const response = await rpc('piece_tag', { p_code: code });
    if (!response?.ok) return null;
    return (await response.json()) as RegisteredPiece | null;
  } catch {
    return null;
  }
}

/** Counts a tap on a piece's link. Best-effort: a failure never blocks the page. */
export async function countTap(code: string): Promise<void> {
  if (!isPieceCode(code)) return;
  try {
    await rpc('count_piece_tap', { p_code: code });
  } catch {
    /* The page shows either way. */
  }
}

const clip = (text: string | undefined, max: number) => (text ?? '').trim().slice(0, max);

/** Whether a registration from the bench page is well formed. */
export function validRegistration(input: PieceRegistration): boolean {
  return (
    isPieceCode(input.code) &&
    ['p', 'r', 'c'].includes(input.kind) &&
    (!input.productSlug || isProductSlug(input.productSlug)) &&
    clip(input.title, 120).length > 0 &&
    typeof input.editToken === 'string' &&
    input.editToken.length >= 16 &&
    input.editToken.length <= 80
  );
}

/** Registers a piece; true when it was saved (a code someone else registered first is refused). */
export async function registerPiece(input: PieceRegistration): Promise<boolean> {
  if (!validRegistration(input)) return false;
  try {
    const response = await rpc('register_piece_tag', {
      p_code: input.code,
      p_kind: input.kind,
      p_product_slug: input.productSlug ?? '',
      p_title: clip(input.title, 120),
      p_engraving: clip(input.engraving, 400),
      p_typeface: '',
      p_border: '',
      p_wood: '',
      p_edit_token: input.editToken,
    });
    return !!response?.ok && (await response.json()) === true;
  } catch {
    return false;
  }
}
