'use client';

import { useEffect, useState } from 'react';
import { PIECE_KINDS, newPieceCode, pieceLink, type PieceKind } from '@/lib/pieces';

type Made = { code: string; note: string; at: string; kind?: PieceKind; slug?: string };

export type BenchProduct = { slug: string; name: string; category: string };

/** The shop categories that go with each kind of tag, offered first in the piece list. */
const CATEGORY_FOR: Record<PieceKind, string> = { p: 'Bookmarks', r: '', c: 'Coasters' };

const STORE_KEY = 'benchTags';
const TOKEN_KEY = 'benchEditToken';

/** This browser's edit token: it lets the bench correct the pieces it registered. */
function editToken(): string {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

/** The last codes made on this phone, newest first, with Caleb's note on each. */
function load(): Made[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function BenchTags({ products }: { products: BenchProduct[] }) {
  const [made, setMade] = useState<Made[]>([]);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [kind, setKind] = useState<PieceKind>('p');
  const [slug, setSlug] = useState('');
  const [engraving, setEngraving] = useState('');
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  useEffect(() => {
    setMade(load());
    setCode(newPieceCode());
  }, []);

  const link = code ? pieceLink(code, kind, slug) : '';
  const offered = [
    ...products.filter((product) => product.category === CATEGORY_FOR[kind]),
    ...products.filter((product) => product.category !== CATEGORY_FOR[kind]),
  ];

  /** Registers this tag's piece, so Leaf and the web page can greet it. */
  async function register(): Promise<boolean> {
    const product = products.find((each) => each.slug === slug);
    setSaved('saving');
    try {
      const response = await fetch('/api/pieces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          kind,
          productSlug: slug || undefined,
          title: product?.name ?? PIECE_KINDS[kind].label,
          engraving: engraving.trim() || undefined,
          editToken: editToken(),
        }),
      });
      setSaved(response.ok ? 'saved' : 'failed');
      return response.ok;
    } catch {
      setSaved('failed');
      return false;
    }
  }

  async function copy() {
    void register();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Safari may refuse without a tap; the link is selectable below. */
    }
  }

  async function keep() {
    if (saved !== 'saved') await register();
    const next = [{ code, note: note.trim(), at: new Date().toISOString(), kind, slug }, ...made].slice(0, 50);
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    setMade(next);
    setCode(newPieceCode());
    setNote('');
    setEngraving('');
    setSaved('idle');
  }

  return (
    <div className="bench">
      <div className="head">
        <p className="eyebrow">Bench</p>
        <h1>
          Write a <em>tag</em>
        </h1>
        <p className="lede">
          Copy the link, write it onto the tag with NFC Tools (Write, Add a record, URL), test it with a
          tap, then lock the tag. Keep the code with the order so the piece can be found later.
        </p>
      </div>

      <div className="bench__card">
        <p className="bench__label">The tag goes in a</p>
        <div className="row" role="radiogroup" aria-label="What the tag goes in">
          {(Object.keys(PIECE_KINDS) as PieceKind[]).map((each) => (
            <button
              key={each}
              type="button"
              role="radio"
              aria-checked={kind === each}
              className={kind === each ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => {
                setKind(each);
                setSlug('');
                setSaved('idle');
              }}
            >
              {PIECE_KINDS[each].label}
            </button>
          ))}
        </div>
        <label className="bench__label" htmlFor="bench-piece">
          Which piece (Leaf shows its photo on the first tap)
        </label>
        <select
          id="bench-piece"
          className="bench__input"
          value={slug}
          onChange={(event) => {
            setSlug(event.target.value);
            setSaved('idle');
          }}
        >
          <option value="">{kind === 'r' ? 'Phone rest (not in the shop yet)' : 'Not in the shop / custom piece'}</option>
          {offered.map((product) => (
            <option key={product.slug} value={product.slug}>
              {product.name} ({product.category})
            </option>
          ))}
        </select>
        <label className="bench__label" htmlFor="bench-engraving">
          Engraved words, if any (shown with the piece)
        </label>
        <input
          id="bench-engraving"
          className="bench__input"
          value={engraving}
          maxLength={400}
          onChange={(event) => {
            setEngraving(event.target.value);
            setSaved('idle');
          }}
          placeholder="Not all who wander are lost"
        />
        <p className="bench__label">Link for this tag</p>
        <p className="bench__link" aria-live="polite">
          {link || '…'}
        </p>
        <p className="bench__label" aria-live="polite">
          {saved === 'saving' && 'Registering the piece…'}
          {saved === 'saved' && 'Piece registered.'}
          {saved === 'failed' && 'Couldn’t register the piece. The tag still works; try Copy link again.'}
        </p>
        <label className="bench__label" htmlFor="bench-note">
          Note (order, piece, book), kept on this phone
        </label>
        <input
          id="bench-note"
          className="bench__input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Gatsby bookmark for Sarah"
        />
        <div className="row">
          <button type="button" className="btn" onClick={copy} disabled={!code}>
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <button type="button" className="btn btn--secondary" onClick={keep} disabled={!code}>
            Written, next tag
          </button>
        </div>
      </div>

      {made.length > 0 && (
        <div className="bench__card">
          <p className="bench__label">Written on this phone</p>
          <ul className="bench__list">
            {made.map((item) => (
              <li key={item.code}>
                <span className="bench__code">
                  {PIECE_KINDS[item.kind ?? 'p'].path}/{item.code}
                </span>
                <span>{item.note || 'No note'}</span>
                <span className="bench__date">{new Date(item.at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
