import { compile } from '../src/compile.js';
import { closest } from '../src/suggest.js';

const wrap = body => `start\n${body}\nend\n`;
const errors = source => compile(source).diagnostics.map(d => `${d.line}:${d.column} ${d.message}`);

const fun = 'fun f {\narg = (a)\nreturn a\n}\n';

// [name, program body, every error it should give]. Body starts on line 2.
const cases = [
  ['unknown character', 'let a = 1 @ 2', ['2:11 Unexpected character @']],
  ['single quotes', "print('hi')", ["2:7 Unexpected character '. Strings use double quotes"]],
  ['hash comment', '# note', ['2:1 Unexpected character #. Comments start with //']],
  ['unclosed string', 'print("abc)\nprint(1)', ['2:7 This string is never closed. Add " at the end']],
  ['tab in a string', 'print("a\tb")', ["2:7 Strings can't contain tabs. Use spaces"]],
  ['unclosed comment', 'print(1)\n/* oops', ['3:1 This comment is never closed. Add */ at the end']],
  ['bad hex number', 'let a = 0xZZ', ['2:9 Expected a hex digit after 0x']],
  ['bad binary number', 'let a = 0b2', ['2:9 Expected 0 or 1 after 0b']],
  ['bad octal number', 'let a = 0o9', ['2:9 Expected a digit from 0 to 7 after 0o']],
  ['bad decimal', 'let a = 5.', ['2:9 Expected a digit after the decimal point']],

  ['missing )', 'print(5', ['2:8 Expected ) before the end of the line']],
  ['missing ) in a call', `${fun}let x = f(1 let y = 2`, ['6:13 Expected ) before let']],
  ['missing ) before a semicolon', 'let a = (1; let b = 2', ['2:11 Expected ) before ;']],
  ['missing ]', 'let a = [1, 2\nprint(a[0])', ['2:14 Expected ] before the end of the line']],
  ['missing ] in an index', 'let a = [1]\nprint(a[0)', ['3:10 Expected ] before )']],
  ['missing value', 'let x =\nprint(1)', ['2:8 Expected a value before the end of the line']],
  ['missing value in a block', 'let x = 1\nif x { x = }', ['3:12 Expected a value before }']],
  ['missing array element', 'let a = [1, 2,\nprint(1)', ['2:15 Expected a value before the end of the line']],
  ['missing returned value', 'fun f {\nreturn +\n}', ['3:9 Expected a value before the end of the line']],
  ['missing argument', 'print()', ['2:7 Expected a value before )']],
  ['missing name', 'let = 5', ['2:5 Expected a variable name before =']],
  ['string as a name', 'let "a" = 5', ['2:5 Expected a variable name before "a"']],
  ['keyword as a name', 'let End = 5', ["2:5 End is a keyword, so it can't be used as a name"]],
  ['boolean as a name', 'let true = 5', ["2:5 true is a keyword, so it can't be used as a name"]],
  ['extra )', 'print(1))', ['2:9 Unexpected )']],
  ['extra }', 'print(1)\n}', ['3:1 Unexpected }']],
  ['compound assignment to a number', '5 += 3', ['2:3 += needs a variable or array element on its left']],

  ['input without parentheses', 'let a\ninput a', ['3:7 input requires parentheses, like input(a)']],
  ['input without a name', 'input()', ['2:7 Expected a variable name before )']],
  ['input without )', 'let a\ninput(a', ['3:8 Expected ) before the end of the line']],

  ['if without {', 'let x = 1\nif x > 0\nprint(x)\n}', ['3:9 Expected { before the end of the line']],
  ['if without a condition', 'if {\nprint(1)\n} else {\nprint(2)\n}', ['2:4 Expected a value before {']],
  ['unclosed if', 'let x = 1\nif x {\nprint(x)', ['5:1 Expected } to close the if on line 3']],
  ['unclosed else', 'if 1 {\nprint(1)\n} else {\nprint(2)', ['6:1 Expected } to close the else on line 4']],
  ['unclosed while', 'while 1 {\nif 1 {\nbreak\n}', ['6:1 Expected } to close the while on line 2']],
  ['unclosed for', 'for i = 0, i < 3, i++ {\nprint(i)', ['4:1 Expected } to close the for on line 2']],
  ['unclosed function', 'fun f {\nreturn 1', ['4:1 Expected } to close the function on line 2']],
  ['else without if', 'else {\nprint(1)\n}', ['2:1 else needs an if before it']],

  ['for with semicolons', 'for i = 0; i < 3; i++ {\nprint(i)\n}', ['2:10 Expected , before ;']],
  ['for in brackets', 'for (i = 0, i < 3, i++) {\nprint(i)\n}', ['2:5 Expected a loop variable, like i = 0']],
  ['for without a step', 'for i = 0, i < 3, i {\nprint(i)\n}', ['2:21 Expected a step, like i++ or i += 2']],
  ['for with a prefix step', 'for i = 0, i < 3, ++i {\nprint(i)\n}', ['2:19 Expected a step, like i++ or i += 2']],

  ['function without a name', 'fun {\nreturn 1\n}', ['2:5 Expected a function name before {']],
  ['parameters after the name', 'fun f(a) {\nreturn a\n}', ['2:6 Expected { before (. Parameters go inside, like arg = (a, b)']],
  ['arg without =', 'fun f {\narg (a)\nreturn a\n}', ['3:5 Expected = before (']],
  ['arg without (', 'fun f {\narg = a\nreturn a\n}', ['3:7 Expected ( before a']],
  ['number as a parameter', 'fun f {\narg = (a, 5)\nreturn a\n}', ['3:11 Expected a parameter name before 5']],
  ['arg after other code', 'fun f {\nprint(1)\narg = (a)\nreturn a\n}', ['4:1 arg must be the first line of a function']],

  ['close variable name', 'let total = 1\nprint(totl)', ['3:7 Undefined variable: totl. Did you mean total?']],
  ['close array name', 'let items = [1]\nprint(itmes[0])', ['3:7 Undefined variable: itmes. Did you mean items?']],
  ['different case', 'let n = 1\nprint(N)', ['3:7 Undefined variable: N. Did you mean n?']],
  ['close local name', 'fun f {\narg = (count)\nreturn cuont\n}', ['4:8 Undefined variable: cuont. Did you mean count?']],
  ['nothing close', 'let total = 1\nprint(speed)', ['3:7 Undefined variable: speed']],
  ['short names are not guessed', 'let a = 1\nprint(b)', ['3:7 Undefined variable: b']],
  ['close function name', 'fun square {\nreturn 1\n}\nprint(sqaure())', ['5:7 Undefined function: sqaure. Did you mean square?']],
  ['misspelled print', 'prnt(5)', ['2:1 Undefined function: prnt. Did you mean print?']],
  ['misspelled input', 'let a\nimput(a)', ['3:1 Undefined function: imput. Did you mean input?']],
  ['misspelled print without parentheses', 'pritn "hi"', ['2:1 Undefined variable: pritn. Did you mean print?']],
  ['misspelled let', 'lett x = 5\nprint(x)', ['2:1 Undefined variable: lett. Did you mean let?']],
  ['misspelled keyword inside an expression', 'let a = prnt + 1', ['2:9 Undefined variable: prnt']],

  ['wrong argument type', `${fun}f(1)\nprint(f("x"))`, ["7:9 f takes a number for a elsewhere, so it can't take a string here"]],
  ['negating a string', 'print(-"a")', ['2:6 - needs a number, got a string']],
  ['comparing a string with a number', 'print("a" == 1)', ["2:11 == can't compare a string with a number"]],
];

describe('error messages', () => {
  test.each(cases)('%s', (_name, body, expected) => {
    expect(errors(wrap(body))).toEqual(expected);
  });

  test('missing start, end and everything', () => {
    expect(errors('print(1)\nend')).toEqual(['1:1 Program must begin with start']);
    expect(errors('start\nprint(12)\n\n\n')).toEqual(['2:9 Program must end with end']);
    expect(errors('')).toEqual(['1:1 Program must begin with start']);
    expect(errors('start\nprint(1')).toEqual(['2:7 Expected ) before the end of the program']);
  });

  test('a comment or blank line before start is fine', () => {
    expect(errors('// my program\n\nstart\nprint(1)\nend')).toEqual([]);
  });

  test('a long string is shortened when it is quoted back', () => {
    expect(errors(wrap(`let "${'long '.repeat(20)}" = 1`))).toEqual(['2:5 Expected a variable name before "long long long long …"']);
  });
});

test('closest only offers obvious matches', () => {
  expect(closest('totl', ['tail', 'total'])).toBe('total');
  expect(closest('conut', ['count'])).toBe('count');
  expect(closest('x1', ['x2'])).toBeNull();
  expect(closest('cat', ['dog', 'cart'])).toBe('cart');
  expect(closest('speed', ['total'])).toBeNull();
  expect(closest('anything', [])).toBeNull();
});

// Deleting any one token from a real program must never hang, crash or leak a token name.
test('broken programs always give readable errors', () => {
  const source = wrap(`${fun}let xs = [1, 2]\nfor i = 0, i < 2, i++ {\nif xs[i] == 1 && !false {\nprint("a" + f(i))\n} else {\nxs[i] += -2\n}\n}\nwhile true {\nbreak\n}\nlet n\ninput(n)`);
  expect(errors(source)).toEqual([]);
  const { tokens } = compile(source);
  const lines = source.split('\n');
  for (const { type, text, line, column } of tokens) {
    if (type === 'NEWLINE') continue;
    const length = type === 'STRING' ? text.length + 2 : text.length;
    const copy = [...lines];
    copy[line - 1] = copy[line - 1].slice(0, column - 1) + copy[line - 1].slice(column - 1 + length);
    for (const d of compile(copy.join('\n')).diagnostics) {
      expect(d.message).not.toMatch(/undefined|null|NaN|\n|[A-Z]{3,}/);
      expect(d.endColumn).toBeGreaterThan(d.startColumn);
      expect(d.line).toBeGreaterThanOrEqual(1);
    }
  }
});
