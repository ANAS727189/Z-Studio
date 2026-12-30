import { useMemo, useState } from 'react';
import { compile, type SourceRange } from '@compiler/compile.js';
import { compileToWat } from '@compiler/wasm-wat.js';
import { astRows } from '../../lib/astRows';
import { colorLine } from '../../lib/outputColors';
import { highlight } from '../code/highlight';

const PROGRAM = `start
  let total = 0
  for i = 1, i <= 10, i++ {
    if i % 2 == 0 {
      total += i * i
    }
  }
  print(total)
end`;

const LINES = PROGRAM.split('\n');
const canPick = (text: string) => !/^\s*(start|end|\})$/.test(text);

// What the compiler made of one line. All of it comes from the real compiler.
function trace(line: number) {
  const { tokens, ast, ir, irLines } = compile(PROGRAM);
  const { wat, lines } = compileToWat(PROGRAM)!;
  const made = (code: string, ranges: (SourceRange | null)[]) =>
    code.split('\n').filter((_, i) => ranges[i]?.line === line && ranges[i]?.endLine === line);
  const rows = astRows(ast!, new Set());
  const first = rows.findIndex(({ node }) => node?.range?.line === line);
  let end = first + 1;
  while (end < rows.length && rows[end].depth > rows[first].depth) end++;
  return {
    tokens: tokens.filter(token => token.line === line && token.type !== 'NEWLINE'),
    tree: rows.slice(first, end)
      .filter(row => row.range?.line === line)
      .map(row => ({ ...row, depth: row.depth - rows[first].depth })),
    ir: made(ir!, irLines!),
    wasm: made(wat, lines),
  };
}

const Code = ({ language, label, lines }: { language: 'ir' | 'wasm'; label: string; lines: string[] }) => (
  <div className="trace-code" role="region" aria-label={label} tabIndex={0}>
    {lines.map((text, i) => (
      <div key={i}>{colorLine(language, text.trim()).map(([color, part], j) => <span key={j} className={color}>{part}</span>)}</div>
    ))}
  </div>
);

const LineTrace = () => {
  const [line, setLine] = useState(5);
  const { tokens, tree, ir, wasm } = useMemo(() => trace(line), [line]);

  return (
    <div className="trace">
      <div className="trace-source" role="group" aria-label="Pick a line">
        {LINES.map((text, i) => canPick(text) ? (
          <button key={i} type="button" aria-pressed={line === i + 1} onClick={() => setLine(i + 1)}>{highlight(text)}</button>
        ) : (
          <div key={i}>{highlight(text)}</div>
        ))}
      </div>

      <ol className="trace-stages">
        <li>
          <h3>The lexer cuts it into tokens</h3>
          <div className="trace-tokens">
            {tokens.map((token, i) => <code key={i} title={token.type}>{token.text}</code>)}
          </div>
        </li>
        <li>
          <h3>The parser works out what belongs to what</h3>
          <div className="trace-code">
            {tree.map(row => (
              <div key={row.key} style={{ paddingLeft: `${row.depth * 1.5}em` }}>
                {row.name} {row.detail && <b>{row.detail}</b>}
              </div>
            ))}
          </div>
        </li>
        <li>
          <h3>The generator writes LLVM IR</h3>
          <Code language="ir" label="LLVM IR" lines={ir} />
        </li>
        <li>
          <h3>And WebAssembly, which your browser runs</h3>
          <Code language="wasm" label="WebAssembly" lines={wasm} />
        </li>
      </ol>
    </div>
  );
};

export default LineTrace;
