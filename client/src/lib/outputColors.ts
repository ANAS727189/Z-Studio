// Light colouring for the generated code. Returns [class, text] pairs.

export const COLORS = {
  keyword: 'text-purple-300',
  type: 'text-cyan-300',
  number: 'text-amber-300',
  string: 'text-green-300',
  name: 'text-gray-100',
  label: 'text-pink-300',
  dim: 'text-gray-500',
  plain: 'text-gray-400',
};

type Rule = [color: keyof typeof COLORS, pattern: string];

const RULES: Record<'ir' | 'c' | 'wasm', Rule[]> = {
  ir: [
    ['string', 'c?"[^"]*"'],
    ['label', '^[\\w.]+:|label %[\\w.]+'],
    ['name', '[%@][\\w.]+'],
    ['type', '\\b(?:double|void|i\\d+)\\b\\**'],
    ['number', '-?\\b(?:0x[0-9A-F]+|\\d[\\d.]*(?:e[+-]?\\d+)?)\\b'],
    ['keyword', '\\b[a-z_]\\w*\\b'],
  ],
  c: [
    ['dim', '/\\*.*?\\*/|^#include'],
    ['string', '"(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\'|<\\w+\\.h>'],
    ['type', '\\b(?:double|void|int|char|const|static|inline|size_t|long)\\b'],
    ['keyword', '\\b(?:if|else|while|for|break|continue|return|sizeof)\\b'],
    ['number', '\\b\\d[\\w.]*'],
    ['name', '[A-Za-z_]\\w*'],
  ],
  wasm: [
    ['dim', ';;.*'],
    ['string', '"(?:[^"\\\\]|\\\\.)*"'],
    ['label', '\\$(?:block|loop)\\d+'],
    ['name', '\\$[\\w.]+'],
    ['type', '\\b(?:[if]\\d\\d|externref)\\b(?!\\.)'],
    ['number', '-?\\b(?:inf|\\d[\\d.]*(?:e[+-]?\\d+)?)\\b'],
    ['keyword', '\\b[a-z_][\\w.]*'],
  ],
};

const COMPILED = Object.fromEntries(Object.entries(RULES).map(([language, rules]) => [
  language, new RegExp(rules.map(([, pattern]) => `(${pattern})`).join('|'), 'g'),
])) as Record<keyof typeof RULES, RegExp>;

export function colorLine(language: keyof typeof RULES, line: string): [string, string][] {
  const parts: [string, string][] = [];
  let end = 0;
  for (const match of line.matchAll(COMPILED[language])) {
    if (match.index > end) parts.push([COLORS.plain, line.slice(end, match.index)]);
    const rule = RULES[language][match.slice(1).findIndex(group => group !== undefined)];
    parts.push([COLORS[rule[0]], match[0]]);
    end = match.index + match[0].length;
  }
  if (end < line.length) parts.push([COLORS.plain, line.slice(end)]);
  return parts;
}
