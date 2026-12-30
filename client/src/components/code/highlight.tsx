import type { ReactNode } from 'react';

const TOKEN = /(\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"?)|\b(start|end|let|if|else|while|for|break|continue|fun|arg|return|true|false)\b|\b(print|input)\b|\b(\d[\w.]*)/gi;
const CLASSES = ['comment', 'string', 'keyword', 'builtin', 'number'];

export function highlight(code: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of code.matchAll(TOKEN)) {
    parts.push(code.slice(end, match.index));
    const kind = CLASSES[match.slice(1).findIndex(group => group !== undefined)];
    parts.push(<span key={match.index} className={`zmm-${kind}`}>{match[0]}</span>);
    end = match.index + match[0].length;
  }
  parts.push(code.slice(end));
  return parts;
}
