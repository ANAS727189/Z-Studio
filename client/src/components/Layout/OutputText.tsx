import { memo } from 'react';
import type { TextRange } from '../../utils/runInBrowser';

const CHUNK = 4000;
const LONG = 10_000;
const NOTHING: TextRange[] = [];

interface OutputTextProps {
  text: string;
  typed?: TextRange[]; // shown in another colour, so that a conversation is easy to follow
}

const Colored = ({ text, typed }: Required<OutputTextProps>) => {
  const parts = [];
  let end = 0;
  for (const range of typed) {
    parts.push(text.slice(end, range.start), <span key={range.start} className="text-amber">{text.slice(range.start, range.end)}</span>);
    end = range.end;
  }
  return [...parts, text.slice(end)];
};

// Skipping what is off screen keeps a megabyte of output quick to lay out. The height is a
// guess for the scrollbar, until the chunk has been drawn once.
const Chunk = memo(({ text, typed }: Required<OutputTextProps>) => (
  <div style={{ contentVisibility: 'auto', containIntrinsicHeight: `auto ${(text.split('\n').length - 1) * 1.625}em` }}>
    <Colored text={text} typed={typed} />
  </div>
));

// The ranges that touch a piece of the text, counted from its start.
function within(typed: TextRange[], start: number, end: number): TextRange[] {
  const inside = typed.filter(range => range.start < end && range.end > start);
  if (inside.length === 0) return NOTHING; // always the same array, so that the chunk is not drawn again
  return inside.map(range => ({ start: Math.max(0, range.start - start), end: Math.min(end, range.end) - start }));
}

// Output that may still be growing. Long output is split at line ends, so only the last chunk changes.
const OutputText = ({ text, typed = NOTHING }: OutputTextProps) => {
  if (text.length < LONG) return <Colored text={text} typed={typed} />;

  const chunks = [];
  for (let start = 0; start < text.length;) {
    const lineEnd = text.indexOf('\n', start + CHUNK);
    const end = lineEnd === -1 ? text.length : lineEnd + 1;
    chunks.push(<Chunk key={start} text={text.slice(start, end)} typed={within(typed, start, end)} />);
    start = end;
  }
  return chunks;
};

export default OutputText;
