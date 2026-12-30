import type { AstNode, CompilerToken, SourceRange } from '@compiler/compile.js';

// Works out which tokens, nodes and output lines belong to a piece of source.

export interface Position {
  line: number;
  column: number;
}

const compare = (aLine: number, aColumn: number, bLine: number, bColumn: number) => aLine - bLine || aColumn - bColumn;

export function contains(outer: SourceRange, inner: SourceRange) {
  return compare(outer.line, outer.column, inner.line, inner.column) <= 0
    && compare(outer.endLine, outer.endColumn, inner.endLine, inner.endColumn) >= 0;
}

const same = (a: SourceRange, b: SourceRange) => contains(a, b) && contains(b, a);

const isWord = (token?: CompilerToken) => !!token && (token.type === 'STRING' || /^\w/.test(token.text));

// The token under the cursor. Between two tokens, a name or value wins over punctuation.
export function tokenAt(tokens: CompilerToken[], { line, column }: Position): CompilerToken | null {
  const touching = tokens.filter(({ type, range }) => type !== 'NEWLINE'
    && compare(range.line, range.column, line, column) <= 0
    && compare(range.endLine, range.endColumn, line, column) >= 0);
  const [before, after = before] = touching;
  return (isWord(after) ? after : isWord(before) ? before : after) ?? null;
}

const isNode = (value: unknown): value is AstNode => typeof value === 'object' && value !== null && 'kind' in value;

// The nodes around a range, from the whole program down to the most specific one.
export function nodesAround(ast: AstNode, range: SourceRange): AstNode[] {
  const path: AstNode[] = [];
  let next: AstNode | undefined = ast;
  while (next) {
    path.push(next);
    next = Object.values(next).flat().filter(isNode).find(child => child.range && contains(child.range, range));
  }
  return path;
}

// Indexes of the output lines that a range of source turned into.
export function linkedLines(ast: AstNode, lines: (SourceRange | null)[], range: SourceRange): number[] {
  const where = (test: (line: SourceRange) => boolean) =>
    lines.flatMap((line, i) => (line && test(line) ? [i] : []));

  for (const node of nodesAround(ast, range).reverse()) {
    const whole = node.range!;
    if (!same(whole, range)) {
      // Part of a statement can have lines of its own, such as "while x > 0" or a closing brace.
      let part: SourceRange | null = null;
      for (const line of lines) {
        if (line && contains(line, range) && !contains(line, whole) && contains(part ?? whole, line)) part = line;
      }
      if (part) return where(line => same(line, part));
    }
    if (node === ast) break; // everything is linked to the program, which says nothing
    const inside = where(line => contains(whole, line));
    if (inside.length > 0) return inside;
  }
  return [];
}

// The start of the longest run of neighbouring rows. The later one wins a tie, since
// globals and string constants come first and the code that uses them after.
export function mainRow(rows: number[]): number | null {
  let best: number | null = null;
  let bestLength = 0;
  for (let i = 0; i < rows.length;) {
    let end = i + 1;
    while (end < rows.length && rows[end] === rows[end - 1] + 1) end++;
    if (end - i >= bestLength) {
      best = rows[i];
      bestLength = end - i;
    }
    i = end;
  }
  return best;
}
