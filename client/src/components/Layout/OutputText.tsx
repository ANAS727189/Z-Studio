import { memo } from 'react';

const CHUNK = 4000;
const LONG = 10_000;

// Skipping what is off screen keeps a megabyte of output quick to lay out. The height is a
// guess for the scrollbar, until the chunk has been drawn once.
const Chunk = memo(({ text }: { text: string }) => (
  <div style={{ contentVisibility: 'auto', containIntrinsicHeight: `auto ${(text.split('\n').length - 1) * 1.625}em` }}>
    {text}
  </div>
));

// Output that may still be growing. Long output is split at line ends, so only the last chunk changes.
const OutputText = ({ text }: { text: string }) => {
  if (text.length < LONG) return text;

  const chunks = [];
  for (let start = 0; start < text.length;) {
    const lineEnd = text.indexOf('\n', start + CHUNK);
    const end = lineEnd === -1 ? text.length : lineEnd + 1;
    chunks.push(<Chunk key={start} text={text.slice(start, end)} />);
    start = end;
  }
  return chunks;
};

export default OutputText;
