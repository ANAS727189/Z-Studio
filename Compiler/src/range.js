const LEXEME = /\/\/.*|\/\*.*?(?:\*\/|$)|"[^"]*"?|\d[\w.]*|\w+|\+\+|--|&&|\|\||[-+*/%=!<>]=|\S/gu;

/**
 * Picks what to underline for an error at a 1-based column: the word, number,
 * string or symbol there. When the code ends before that column, as with a
 * missing ")", it is the last character of the code. endColumn is exclusive.
 */
export function underline(line, column) {
  const at = column - 1;
  let codeEnd = 0;
  for (const match of line.matchAll(LEXEME)) {
    const start = match.index;
    if (start > at) break;
    if (/^\/[/*]/.test(match[0])) {
      if (start === at) return { startColumn: column, endColumn: column + 2 };
      continue;
    }
    codeEnd = start + match[0].trimEnd().length;
    if (at < codeEnd) return { startColumn: start + 1, endColumn: codeEnd + 1 };
  }
  if (codeEnd === 0) return { startColumn: column, endColumn: column + 1 };
  return { startColumn: codeEnd, endColumn: codeEnd + 1 };
}
