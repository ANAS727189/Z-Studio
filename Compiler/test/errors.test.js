import { run } from './helpers.js';

const wrap = body => `start\n${body}\nend\n`;

// [name, program body, expected message]. Body starts on line 2.
const cases = [
  ['unknown characters', 'let a = 5\nlet b = a @ 3', /line 3, column 11.*@/],
  ['unterminated strings', 'print("abc)', /line 2.*string/i],
  ['unterminated comments', 'print(1)\n/* oops', /line 3.*comment/i],
  ['missing parenthesis, on the right line', 'let a = 5\nprint(a', /line 3.*\)/],
  ['undefined variables', 'let a = 1\nprint(b)', /line 3, column 7.*Undefined variable: b/],
  ['undefined functions', 'prnt(5)', /line 2, column 1.*Undefined function: prnt/],
  ['wrong argument count', 'fun f {\narg = (a, b)\nreturn a + b\n}\nprint(f(1))', /line 6.*f expects 2 arguments, got 1/],
  ['duplicate functions', 'fun f {\nreturn 1\n}\nfun f {\nreturn 2\n}', /line 5.*f is already defined/],
  ['duplicate parameters', 'fun f {\narg = (a, a)\nreturn a\n}', /line 2.*parameter a/],
  ['nested functions', 'if 1 == 1 {\nfun f {\nreturn 1\n}\n}', /line 3.*top level/],
  ['break outside a loop', 'break', /line 2.*break.*loop/],
  ['continue outside a loop', 'continue', /line 2.*continue.*loop/],
  ['return outside a function', 'return 5', /line 2.*return.*function/],
  ['changing a number to a string', 'let a = 5\na = "x"', /line 3.*a is a number.*string/],
  ['arithmetic on strings', 'let s = "a"\nprint(s * 2)', /line 3.*\*.*string/],
  ['strings as conditions', 'if "a" {\nprint(1)\n}', /line 2.*condition.*string/],
  ['indexing a number', 'let a = 5\nprint(a[0])', /line 3.*a is not an array/],
  ['using a whole array', 'let a = [1, 2]\nprint(a)', /line 3.*a is an array/],
  ['resizing an array', 'let a = [1, 2]\na = [1, 2, 3]', /line 3.*a has 2 elements/],
  ['mixed arrays', 'let a = [1, "b"]', /line 2.*same type/],
  ['nested arrays', 'let a = [[1], [2]]', /line 2.*nested/i],
  ['incrementing a literal', '5++', /line 2.*variable/],
  ['numbers too large to represent', `let a = 1${'0'.repeat(400)}`, /line 2.*too large/],
];

describe('compile errors', () => {
  test.each(cases)('%s', (_name, body, message) => {
    const r = run(wrap(body));
    expect(r.stage).toBe('compile');
    expect(r.errors).toMatch(message);
    expect(r.errors).not.toMatch(/\n\s+at |node:internal/);
  });

  test('code after end is rejected, not ignored', () => {
    expect(run('start\nprint(1)\nend\nprint(2)\n').errors).toMatch(/line 4.*after end/);
  });

  test('one mistake gives one error', () => {
    expect(run(wrap('print(5')).errors.split('\n')).toHaveLength(1);
  });

  test('several mistakes are all reported', () => {
    expect(run(wrap('print(x)\nprint(y)')).errors.split('\n')).toHaveLength(2);
  });

  test('absurdly deep nesting is an error, not a crash dump', () => {
    const r = run(wrap(`print(${'('.repeat(50000)}1${')'.repeat(50000)})`));
    expect(r.stage).toBe('compile');
    expect(r.errors).toMatch(/too deeply nested/);
    expect(r.errors).not.toMatch(/node:internal/);
  });
});
