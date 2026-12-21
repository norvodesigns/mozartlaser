'use client';

import { useEffect, useState } from 'react';
import { PIECE_KINDS, newPieceCode, pieceLink, type PieceKind } from '@/lib/pieces';

type Made = { code: string; note: string; at: string; kind?: PieceKind; slug?: string };

export type BenchProduct = { slug: string; name: string; category: string };

/** The shop categories that go with each kind of tag, offered first in the piece list. */
const CATEGORY_FOR: Record<PieceKind, string> = { p: 'Bookmarks', r: '', c: 'Coasters' };

const STORE_KEY = 'benchTags';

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

  useEffect(() => {
    setMade(load());
    setCode(newPieceCode());
  }, []);

  const link = code ? pieceLink(code, kind, slug) : '';
  const offered = [
    ...products.filter((product) => product.category === CATEGORY_FOR[kind]),
    ...products.filter((product) => product.category !== CATEGORY_FOR[kind]),
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* Safari may refuse without a tap; the link is selectable below. */
    }
  }

  function keep() {
    const next = [{ code, note: note.trim(), at: new Date().toISOString(), kind, slug }, ...made].slice(0, 50);
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    setMade(next);
    setCode(newPieceCode());
    setNote('');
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
          onChange={(event) => setSlug(event.target.value)}
        >
          <option value="">{kind === 'r' ? 'Phone rest (not in the shop yet)' : 'Not in the shop / custom piece'}</option>
          {offered.map((product) => (
            <option key={product.slug} value={product.slug}>
              {product.name} ({product.category})
            </option>
          ))}
        </select>
        <p className="bench__label">Link for this tag</p>
        <p className="bench__link" aria-live="polite">
          {link || '…'}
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
