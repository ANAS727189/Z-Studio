import { compile } from '../src/compile.js';
import { underline } from '../src/range.js';

// The marks sit under the part of the line that should be underlined.
const marked = (line, column) => {
  const { startColumn, endColumn } = underline(line, column);
  return line.slice(startColumn - 1, endColumn - 1);
};

describe('underline', () => {
  test.each([
    ['a word', 'print(total)', 7, 'total'],
    ['a word before an operator', 'totl+1', 1, 'totl'],
    ['a number', 'let a = 12.5 * 3', 9, '12.5'],
    ['a malformed number', 'let a = 0xZZ + 1', 9, '0xZZ'],
    ['a string with spaces', 'a = "one two" + 1', 5, '"one two"'],
    ['an unterminated string', 'print("abc)  ', 7, '"abc)'],
    ['an unknown character', 'let b = a @ 3', 11, '@'],
    ['an unknown character wider than one code unit', 'a 🚀 b', 3, '🚀'],
    ['a two-character operator', 'a == "x"', 3, '=='],
    ['the start of a comment', 'let a = 1 /* oops', 11, '/*'],
    ['the last character, for a problem at the end of the line', 'print(a', 8, 'a'],
    ['the last character of the code, not of the comment after it', 'print(12 // note', 17, '2'],
    ['code after a string that contains //', 'print("a // b" + c', 18, 'c'],
  ])('marks %s', (_name, line, column, expected) => {
    expect(marked(line, column)).toBe(expected);
  });

  test('is never empty', () => {
    expect(underline('', 1)).toEqual({ startColumn: 1, endColumn: 2 });
    expect(underline('// note', 8)).toEqual({ startColumn: 8, endColumn: 9 });
  });
});

describe('compile adds a range to', () => {
  test.each([
    ['lexer errors', 'start\nlet a = @\nend', { column: 9, startColumn: 9, endColumn: 10 }],
    ['parser errors', 'start\nprint(1\nend', { column: 8, startColumn: 7, endColumn: 8 }],
    ['analyzer errors', 'start\nprint(totl)\nend', { column: 7, startColumn: 7, endColumn: 11 }],
    ['programs with Windows line endings', 'start\r\nprint(totl)\r\nend', { column: 7, startColumn: 7, endColumn: 11 }],
  ])('%s', (_name, source, range) => {
    expect(compile(source).diagnostics).toEqual([{ line: 2, message: expect.any(String), ...range }]);
  });
});
