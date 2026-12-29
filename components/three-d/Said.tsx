import { Allison } from 'next/font/google';
import { Fragment, type CSSProperties } from 'react';

/** The hand that writes the words that matter. The same one as in the bookmark's film. */
const pen = Allison({ subsets: ['latin'], weight: '400', display: 'swap', preload: false, fallback: ['Cormorant Garamond', 'cursive'], variable: '--font-pen' });

type Phrase = string | [string];

/**
 * One heading of the story, on its own page. Each word rises from behind its baseline, and the
 * phrase in a list is written by the laser: a spark crosses, and the ink cools behind it.
 * The timing is in the stylesheet, off `--i`; `data-on` on the heading starts it.
 */
export function Said({ lines, note }: { lines: Phrase[][]; note?: string }) {
  let i = 0;
  const turn = () => ({ '--i': i++ }) as CSSProperties;
  return (
    <div className={`said ${pen.variable}`}>
      <h2>
        {lines.map((line, n) => (
          <span className="said__line" key={n}>
            {line.map((phrase, k) => (
              <Fragment key={k}>
                {typeof phrase === 'string' ? (
                  phrase.split(' ').map((word) => (
                    <Fragment key={word}><span className="said__word"><span style={turn()}>{word}</span></span>{' '}</Fragment>
                  ))
                ) : (
                  <><em className="said__pen" style={turn()}><span>{phrase[0]}</span></em>{' '}</>
                )}
              </Fragment>
            ))}
          </span>
        ))}
      </h2>
      {note ? <p style={turn()}>{note}</p> : null}
    </div>
  );
}
