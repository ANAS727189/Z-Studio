import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { HAS_CC, LLI, run, wrap } from './helpers.js';

// [name, program body, expected output lines, stdin]
const programs = [
  ['prints integers without decimals', 'print(5)\nprint(10 / 2)\nprint(1000000)', ['5', '5', '1000000']],
  ['prints fractions at useful precision', 'print(7 / 2)\nprint(0.1 + 0.2)\nprint(0.001)', ['3.5', '0.3', '0.001']],
  ['keeps small and large literals exact', 'print(0.0000001 * 10000000)\nprint(1000000000000000000000000)', ['1', '1e+24']],
  ['prints negative zero as zero', 'print(0 * -1)', ['0']],
  ['prints percent signs literally', 'print("100% sure")\nprint("%s %d %n")', ['100% sure', '%s %d %n']],
  ['prints unicode', 'print("नमस्ते é 🚀")', ['नमस्ते é 🚀']],
  ['prints quotes-free backslashes literally', 'print("C:\\new")', ['C:\\new']],

  ['reads numbers from stdin', 'let a\nlet b\ninput(a)\ninput(b)\nprint(a + b)', ['7'], '3 4\n'],
  ['reads text into a string variable', 'let s = ""\ninput(s)\nprint("hi " + s)', ['hi Anas Khan'], 'Anas Khan\n'],
  ['input works inside a function', 'fun ask {\narg = ()\nlet n\ninput(n)\nreturn n * 2\n}\nprint(ask())', ['8'], '4'],

  ['string in an untaken branch is unchanged', 'let s = "first"\nif 1 == 2 {\ns = "second"\n}\nprint(s)', ['first']],
  ['string reassigned in a loop', 'let s = "a"\nfor i = 0, i < 3, i++ {\nprint(s)\ns = "b"\n}', ['a', 'b', 'b']],
  ['string copy', 'let s = "abc"\nlet t = s\nprint(t)', ['abc']],
  ['string comparison', 'let s = "a"\nif s == "a" {\nprint("eq")\n}\nif s != "b" {\nprint("ne")\n}', ['eq', 'ne']],
  ['runtime string concatenation', 'let s = ""\nfor i = 1, i <= 3, i++ {\ns = s + i + ","\n}\nprint(s)', ['1,2,3,']],
  ['string parameters and returns', 'fun greet {\narg = (who)\nreturn "hi " + who\n}\nprint(greet("bob"))', ['hi bob']],
  ['variable declared empty can become a string', 'let s\ns = "x"\nprint(s)', ['x']],
  ['variable declared empty can become an array', 'let b\nb = [1, 2]\nprint(b[1])\nlet b\nprint(b[1])', ['2', '0']],
  ['string array declared again is emptied', 'let b\nb = ["x"]\nlet b\nprint(b[0] + "|")', ['|']],
  ['string arrays', 'let a = ["x", "y"]\na[1] = "z"\nprint(a[0] + a[1])', ['xz']],

  ['functions can update globals', 'let g = 1\nfun bump {\narg = ()\ng = g + 1\nreturn g\n}\nbump()\nprint(g)', ['2']],
  ['let inside a function stays local', 'let g = 1\nfun f {\narg = ()\nlet g = 9\nreturn g\n}\nprint(f())\nprint(g)', ['9', '1']],
  ['a for loop in a function does not clobber a global', 'fun f {\narg = (n)\nlet t = 0\nfor i = 0, i < n, i++ {\nt = t + 1\n}\nreturn t\n}\nlet sum = 0\nfor i = 0, i < 3, i++ {\nsum = sum + f(5)\n}\nprint(sum)', ['15']],

  ['&& short-circuits', 'fun side {\narg = ()\nprint("called")\nreturn 1\n}\nif 1 == 2 && side() == 1 {\nprint("in")\n}\nprint("done")', ['done']],
  ['|| short-circuits', 'fun side {\narg = ()\nprint("called")\nreturn 1\n}\nif 1 == 1 || side() == 1 {\nprint("in")\n}', ['in']],
  ['&& still evaluates the right side when needed', 'print(1 == 1 && 2 == 3)\nprint(1 == 1 && 3 == 3)', ['0', '1']],

  ['underscored names', 'let my_var = 5\nlet _x1 = 2\nprint(my_var + _x1)', ['7']],
  ['not operator', 'let ok = false\nif !ok {\nprint("no")\n}\nprint(!0)\nprint(!5)', ['no', '1', '0']],
  ['compound assignment', 'let x = 10\nx += 5\nx -= 3\nx *= 4\nx /= 6\nx %= 5\nprint(x)', ['3']],
  ['compound assignment on array elements', 'let a = [1, 2]\na[1] += 5\na[0]++\nprint(a[0])\nprint(a[1])', ['2', '7']],
  ['compound step in a for loop', 'for i = 0, i < 6, i += 2 {\nprint(i)\n}', ['0', '2', '4']],
  ['continue in for', 'for i = 0, i < 4, i++ {\nif i == 1 {\ncontinue\n}\nprint(i)\n}', ['0', '2', '3']],
  ['continue in while', 'let i = 0\nwhile i < 3 {\ni++\nif i == 2 {\ncontinue\n}\nprint(i)\n}', ['1', '3']],
  ['break inside a function', 'fun f {\narg = (n)\nwhile n > 0 {\nif n == 3 {\nbreak\n}\nn--\n}\nreturn n\n}\nprint(f(5))', ['3']],
  ['else on its own line', 'if 1 == 2 {\nprint("a")\n}\n\nelse {\nprint("b")\n}', ['b']],
  ['else if on its own line', 'if 1 == 2 {\nprint("a")\n}\nelse if 2 == 2 {\nprint("b")\n}', ['b']],
  ['nested unary minus', 'let x = 3\nprint(-(-x))\nprint(- -x)\nprint(-x * -2)', ['3', '3', '6']],
  ['optional semicolons', 'let a = 1; let b = 2;\nprint(a + b);', ['3']],
  ['functions without parameters may omit arg', 'fun hi {\nprint("yo")\n}\nhi()', ['yo']],
  ['names that exist in C or the runtime', 'fun fmod {\narg = (a, b)\nreturn a % b\n}\nlet main = 5\nlet int = 2\nlet printf = 1\nprint(fmod(main, int) + printf)', ['2']],
  ['a variable may share a name with a block label', 'let if_then = 1\nfor i = 0, i < 2, i++ {\nif if_then == 1 {\nif_then += 1\n}\n}\nprint(if_then)', ['2']],
  ['modulo of fractions and negatives', 'print(5.5 % 2)\nprint(-7 % 3)', ['1.5', '-1']],
  ['division by zero', 'print(1 / 0)\nprint(5 % 0)', ['inf', 'nan']],
  ['bitwise precedence below comparison', 'print(6 & 3)\nprint((5 | 2) ^ 1)', ['2', '6']],
  ['recursion', 'fun fib {\narg = (n)\nif n <= 1 { return n }\nreturn fib(n - 1) + fib(n - 2)\n}\nprint(fib(15))', ['610']],
];

for (const [backend, enabled] of [['llvm', LLI], ['c', HAS_CC], ['wasm', true]]) {
  describe.skipIf(!enabled)(`running programs with the ${backend} backend`, () => {
    test.each(programs)('%s', (_name, body, expected, stdin) => {
      const result = run(wrap(body), { stdin, backend });
      expect(result.errors).toBeUndefined();
      expect(result.stderr).toBe('');
      expect(result.stdout.trimEnd().split('\n')).toEqual(expected);
      expect(result.status).toBe(0);
    });

    test('stops on out-of-bounds reads and says where', () => {
      const r = run(wrap('let a = [1, 2, 3]\nprint("before")\nprint(a[10])\nprint("after")'), { backend });
      expect(r.stdout).toBe('before\n');
      expect(r.stderr).toMatch(/line 4.*index 10.*a \(size 3\)/);
      expect(r.status).toBe(1);
    });

    test.each(['-1', '100000000', '0 / 0', '1 / 0'])('stops on writes to index %s', index => {
      const r = run(wrap(`let a = [1, 2, 3]\na[${index}] = 5\nprint("after")`), { backend });
      expect(r.stdout).toBe('');
      expect(r.stderr).toMatch(/out of bounds/);
      expect(r.status).toBe(1);
    });

    test('says so when input runs out', () => {
      const r = run(wrap('let n\ninput(n)\nprint(n)'), { backend, stdin: '' });
      expect(r.stderr).toMatch(/line 3.*input\(n\).*no input left/);
      expect(r.status).toBe(1);
    });

    test('says so when input is not a number', () => {
      const r = run(wrap('let n\ninput(n)\nprint(n)'), { backend, stdin: 'abc' });
      expect(r.stderr).toMatch(/line 3.*input\(n\).*expected a number/);
      expect(r.status).toBe(1);
    });

    test('text cannot be used to read process memory', () => {
      const env = { ...process.env, ZMM_SECRET: 'leaked-value' };
      const body = Array.from({ length: 40 }, (_, i) => `print("%${i * 40 + 1}$s")`).join('\n');
      const r = run(wrap(body), { backend, env });
      expect(r.stdout).toContain('%1$s');
      expect(r.stdout).toContain('%1561$s');
      expect(r.stdout).not.toContain('leaked-value');
    });
  });
}

// Every sample in test-code must give the same output from every backend.
const samples = path.join(path.dirname(fileURLToPath(import.meta.url)), '../test-code');
describe.skipIf(!LLI || !HAS_CC)('backends agree on the sample programs', () => {
  test.each(fs.readdirSync(samples).filter(f => f.startsWith('test-')))('%s', file => {
    const source = fs.readFileSync(path.join(samples, file), 'utf8');
    const llvm = run(source, { stdin: '3 4 2 1' });
    const c = run(source, { stdin: '3 4 2 1', backend: 'c' });
    expect(llvm.errors).toBeUndefined();
    expect(llvm.stdout).not.toBe('');
    expect(llvm.status).toBe(0);
    expect(c.stdout).toBe(llvm.stdout);
    expect(run(source, { stdin: '3 4 2 1', backend: 'wasm' })).toEqual(llvm);
  });
});
