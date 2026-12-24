// Free pieces for reading in Leaf, on the server (Dec 2026). The app counts the
// reading days; this decides whether a free piece can be made: the reader
// started long enough ago, hasn't had this piece, nobody at that address has,
// and the month still has a place. The database keeps those four rules
// (lib/leaf-rewards.sql). Then the piece goes to the dashboard as an order for
// $0, so it lands with the shop's other orders and Caleb can turn it down.
//
// A piece can only be asked for by the app itself, on a real iPhone: the request
// comes with Apple's proof of that (lib/app-attest.ts).
//
// What a piece is and how many days it takes come from LEAF_SETTINGS.rewards,
// never from the request. Without LEAF_REWARDS_DB_TOKEN everything answers
// "closed".

import { createHmac } from 'node:crypto';
import { challengeIsFresh, checkAttestation, newChallenge, requestHash } from './app-attest';
import { LEAF_APP_ID } from './pieces';
import { LEAF_SETTINGS, QUOTE_BORDERS, QUOTE_TYPEFACES, cleanLine, letterCount, madeDetail, type LeafReward } from './leaf';

const ORDERS_API_URL =
  process.env.LEAF_REWARDS_ORDERS_URL ??
  'https://dashboard.norvodesigns.com/api/public/v1/businesses/mozart-laser/orders';

export type RewardAnswer = { status: number; body: Record<string, unknown> };

const refuse = (status: number, error: string, extra: Record<string, unknown> = {}): RewardAnswer => ({
  status,
  body: { error, ...extra },
});

/** An install id as Leaf makes it (a UUID), in capitals as the iPhone writes it, or null. */
export function readInstall(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().toUpperCase();
  return /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/.test(id) ? id : null;
}

// MARK: The database

type Rpc = { status?: string; claim?: string; order?: string | null; opensOn?: string; [key: string]: unknown };

/** One of the database's functions; null when it isn't set up. Throws when it can't be reached or refuses. */
async function rpc(name: string, args: Record<string, unknown>): Promise<Rpc | null> {
  const url = process.env.PIECES_SUPABASE_URL;
  const key = process.env.PIECES_SUPABASE_KEY;
  const token = process.env.LEAF_REWARDS_DB_TOKEN;
  if (!url || !key || !token) return null;
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, ...args }),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`${name} answered ${response.status}`);
  const text = await response.text();
  return text ? ((JSON.parse(text) as Rpc | null) ?? {}) : {};
}

// MARK: Only from Leaf

/** What the app has to have Apple vouch for, or null when this isn't set up. */
export function newRewardChallenge(): string | null {
  const secret = process.env.LEAF_REWARDS_DB_TOKEN;
  return secret ? newChallenge(secret) : null;
}

/** The request as text, once Apple's proof says this app on a real iPhone made it for a challenge of ours; else null. */
export function provenRequest(sent: Record<string, unknown>): string | null {
  const secret = process.env.LEAF_REWARDS_DB_TOKEN;
  const { request, challenge, key, attestation } = sent;
  if (!secret || typeof request !== 'string' || typeof challenge !== 'string') return null;
  if (typeof key !== 'string' || typeof attestation !== 'string') return null;
  try {
    if (!challengeIsFresh(challenge, secret)) throw new Error('attestation: challenge');
    checkAttestation({ key, attestation, clientDataHash: requestHash(challenge, request), appId: LEAF_APP_ID });
    return request;
  } catch (error) {
    // The step that failed, for the logs. Nothing from the request.
    console.warn('Leaf rewards refused a proof', error instanceof Error ? error.message.slice(0, 80) : 'unknown');
    return null;
  }
}

// MARK: Starting

/** Starts counting for this iPhone, or says when it started, what it has had and whether this month has room. */
export async function startRewards(install: string): Promise<RewardAnswer> {
  const { open, aMonth } = LEAF_SETTINGS.rewards;
  const answer = await rpc('leaf_rewards_start', { p_install: install, p_a_month: aMonth, p_new: open });
  if (!answer || answer.status === 'closed') return refuse(403, 'closed');
  if (answer.status !== 'ok') return refuse(429, 'busy');
  return {
    status: 200,
    body: { startedAt: answer.startedAt, claimed: answer.claimed, full: answer.full, opensOn: answer.opensOn },
  };
}

// MARK: The address

const STATES = new Set(
  ('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA ' +
    'RI SC SD TN TX UT VT VA WA WV WI WY DC PR GU VI AS MP AA AE AP').split(' '),
);

export type RewardAddress = {
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  email: string;
};

/** The address the piece is posted to, or null when something needed is missing or isn't a US address. */
export function readRewardAddress(raw: unknown): RewardAddress | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const text = (value: unknown, max: number) => cleanLine(typeof value === 'string' ? value : null, max);
  const address: RewardAddress = {
    name: text(a.name, 120),
    line1: text(a.line1, 120),
    line2: text(a.line2, 120),
    city: text(a.city, 80),
    state: text(a.state, 2).toUpperCase(),
    zip: text(a.zip, 10),
    email: text(a.email, 200).toLowerCase(),
  };
  if (!address.name || !address.line1 || !address.city) return null;
  if (!STATES.has(address.state) || !/^\d{5}(-?\d{4})?$/.test(address.zip)) return null;
  if (address.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email)) address.email = '';
  return address;
}

/** Words that are the same place written another way. */
const SAME: Record<string, string> = {
  STREET: 'ST', AVENUE: 'AVE', AV: 'AVE', ROAD: 'RD', DRIVE: 'DR', LANE: 'LN', COURT: 'CT', PLACE: 'PL', CIRCLE: 'CIR',
  BOULEVARD: 'BLVD', HIGHWAY: 'HWY', PARKWAY: 'PKWY', TERRACE: 'TER', TRAIL: 'TRL', SQUARE: 'SQ',
  NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', NORTHEAST: 'NE', NORTHWEST: 'NW', SOUTHEAST: 'SE', SOUTHWEST: 'SW',
};
const UNIT_WORDS = new Set(['APT', 'APARTMENT', 'UNIT', 'SUITE', 'STE', 'NO', 'NUMBER']);

/** One home written one way: "12 Oak Street, Apt 4" and "12 OAK ST #4" are the same. */
export function homeOf(address: RewardAddress): string {
  const words = `${address.line1} ${address.line2}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f.']/g, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((word) => word && !UNIT_WORDS.has(word))
    .map((word) => SAME[word] ?? word);
  return `${words.join(' ')}|${address.zip.slice(0, 5)}`;
}

/** What the database keeps in place of the address: it can't be turned back into one without the token. */
function addressKey(address: RewardAddress): string {
  return createHmac('sha256', process.env.LEAF_REWARDS_DB_TOKEN ?? '').update(homeOf(address)).digest('hex');
}

// MARK: The order

type PieceInput = Record<'kind' | 'words' | 'by' | 'type' | 'border' | 'art' | 'file', unknown>;

/** The order line for this piece, or null when its words don't fit or are missing. */
export function rewardLine(reward: LeafReward, raw: unknown): { name: string; detail: string } | null {
  const piece = (raw && typeof raw === 'object' ? raw : {}) as Partial<PieceInput>;
  const text = (value: unknown) => (typeof value === 'string' ? value : null);
  if (reward.piece === 'quote-bookmark') {
    const words = cleanLine(text(piece.words), 1000);
    // The app holds the exact limit; it counts an accented letter as one where this may count two, hence the slack.
    if (!words || letterCount(words) > LEAF_SETTINGS.bookmarkLetters * 1.1) return null;
    const by = cleanLine(text(piece.by), 200);
    const type = text(piece.type) ?? '';
    const border = text(piece.border) ?? '';
    const has = (table: Record<string, string>, key: string) => Object.prototype.hasOwnProperty.call(table, key);
    return {
      name: 'Free quote bookmark (Leaf)',
      detail: [
        `Words: ${words}`,
        by ? `Under them: ${by}` : null,
        `Type: ${has(QUOTE_TYPEFACES, type) ? QUOTE_TYPEFACES[type] : QUOTE_TYPEFACES.serifItalic}`,
        `Border: ${has(QUOTE_BORDERS, border) ? QUOTE_BORDERS[border] : 'None'}`,
        'Wood: Poplar, walnut stain (as in the preview)',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }
  const made = madeDetail({
    form: reward.piece,
    kind: text(piece.kind),
    words: text(piece.words),
    by: text(piece.by),
    type: text(piece.type),
    art: text(piece.art),
    file: text(piece.file),
  });
  return made && { name: `Free ${reward.piece} for reading (Leaf)`, detail: made.detail };
}

/** The dashboard's key for this reader's piece. The bookmark keeps the key Leaf's free bookmark always had. */
export function rewardOrderKey(reward: LeafReward, install: string): string {
  return reward.id === 'bookmark' ? `leaf-free-bookmark-${install}` : `leaf-reward-${reward.id}-${install}`;
}

/** Asks for one free piece: takes a place in the month, places the order, and gives the place back if it's refused. */
export async function claimReward(input: Record<string, unknown>): Promise<RewardAnswer> {
  const install = readInstall(input.install);
  const reward = LEAF_SETTINGS.rewards.pieces.find((piece) => piece.id === input.reward);
  if (!install || !reward) return refuse(400, 'bad_request');
  const address = readRewardAddress(input.address);
  if (!address) return refuse(400, 'bad_address');
  const line = rewardLine(reward, input.piece);
  if (!line) return refuse(400, 'bad_words');

  const place = await rpc('leaf_rewards_claim', {
    p_install: install,
    p_reward: reward.id,
    p_days: reward.days,
    p_a_month: LEAF_SETTINGS.rewards.aMonth,
    p_address_key: addressKey(address),
  });
  if (!place) return refuse(403, 'closed');
  if (place.status === 'claimed') return { status: 200, body: { id: place.order ?? reward.id, duplicate: true } };
  if (place.status !== 'ok' || !place.claim) {
    return refuse(409, place.status ?? 'closed', place.opensOn ? { opensOn: place.opensOn } : {});
  }

  const shipTo = [address.name, address.line1, address.line2, `${address.city}, ${address.state} ${address.zip}`];
  const detail = [
    `Free for reading: ${reward.days} reading days in Leaf.`,
    'Asked for in the Leaf app, checked with Apple.',
    line.detail,
    'Ship to:',
    ...shipTo.filter(Boolean),
    address.email ? `Email: ${address.email}` : null,
  ]
    .filter(Boolean)
    .join('\n');
  const key = rewardOrderKey(reward, install);

  // Past this point a lost answer keeps the place: the order may be in, and asking again finds it by its key.
  const response = await fetch(ORDERS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({
      customer_name: address.name,
      customer_email: address.email || undefined,
      source: 'custom_flow',
      idempotency_key: key,
      amount_total: 0,
      items: [{ name: line.name, quantity: 1, unit_price: 0, detail }],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    // A 4xx is a plain no, so nothing was saved. A 5xx may have been, so the place stays held for the next try.
    if (response.status < 500) await rpc('leaf_rewards_release', { p_claim: place.claim });
    throw new Error(`the dashboard answered ${response.status}`);
  }
  const order = (await response.json()) as { id: string; duplicate?: boolean };
  const duplicate = order.duplicate === true;
  await rpc('leaf_rewards_sent', { p_claim: place.claim, p_order: order.id, p_counts: !duplicate }).catch((error) =>
    // The order is in; the place stays held, which still counts toward the month.
    console.error('Leaf reward not marked sent', order.id, error),
  );
  return { status: 200, body: { id: order.id, duplicate } };
}
