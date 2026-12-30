import { Allison } from 'next/font/google';

/** The hand that writes the words that matter. The same one as in the bookmark's film. */
const pen = Allison({ subsets: ['latin'], weight: '400', display: 'swap', preload: false, fallback: ['Cormorant Garamond', 'cursive'], variable: '--font-pen' });

/**
 * One line of the story. The whole line is there at once, so it can be read at a glance; the
 * phrase in a list is then written over its own place in one quick stroke, a spark at the tip.
 * `on` says what is behind the line, which decides its colour. `data-on` on the heading shows it.
 *
 * The stroke is two boxes sliding against each other, not a clip or a mask: phones do that
 * without repainting, so the word can't drop out halfway.
 */
export function Said({ words, on, high }: { words: (string | [string])[]; on: 'bench' | 'sky' | 'paper'; high?: boolean }) {
  return (
    <h2 className={`said said--${on} ${high ? 'said--high ' : ''}${pen.variable}`}>
      {words.map((phrase, k) => {
        const gap = k < words.length - 1 ? ' ' : '';
        return typeof phrase === 'string' ? phrase + gap : (
          <span key={k}>
            <em className="said__pen">
              <span className="said__place">{phrase[0]}</span>
              <span className="said__stroke" aria-hidden="true"><span><span>{phrase[0]}</span></span></span>
            </em>
            {gap}
          </span>
        );
      })}
    </h2>
  );
}
