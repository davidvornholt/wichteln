import type { CSSProperties } from 'react';

const spaces = /\s+/u;
const letterStagger = 110;

type Line = {
  readonly word: string;
  // How many letters of the title come before this line.
  readonly before: number;
};

const linesOf = (title: string): ReadonlyArray<Line> => {
  let before = 0;
  return title.split(spaces).map((word) => {
    const line = { word, before };
    before += Array.from(word).length;
    return line;
  });
};

const Lines = ({ title }: { readonly title: string }) => {
  const lines = linesOf(title);
  const longest = Math.max(...lines.map(({ word }) => Array.from(word).length));
  return (
    <span
      className="surprise-title-lines"
      // biome-ignore lint/nursery/noInlineStyles: The title's length and number of lines are data, not design tokens.
      style={
        {
          '--letters': longest,
          '--lines': lines.length,
        } as CSSProperties
      }
    >
      {lines.map(({ word, before }) => (
        <span className="surprise-title-line" key={before}>
          {Array.from(word).map((letter, index) => (
            <span
              className="surprise-title-letter"
              // biome-ignore lint/suspicious/noArrayIndexKey: the letters of a title never reorder.
              key={index}
              // biome-ignore lint/nursery/noInlineStyles: Each letter rises after the one before it.
              style={
                {
                  '--wait': `${(before + index) * letterStagger}ms`,
                } as CSSProperties
              }
            >
              {letter}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
};

type SurpriseTitleProps = {
  readonly id: string;
  readonly title: string;
};

// The title rises letter by letter from behind the horizon and stands on it,
// mirrored in the water below.
export const SurpriseTitle = ({ id, title }: SurpriseTitleProps) => (
  <>
    <h2 className="surprise-title" id={id}>
      <span className="sr-only">{title}</span>
      <span aria-hidden="true">
        <Lines title={title} />
      </span>
    </h2>
    <div aria-hidden="true" className="surprise-title" data-mirrored="true">
      <Lines title={title} />
    </div>
  </>
);
