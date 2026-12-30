import fs from 'fs';
import { spawnSync } from 'child_process';
import os from 'os';
import path from 'path';
import { compile } from '../src/compile.js';
import { compileToWasm } from '../src/wasm.js';
import { runWasm } from '../src/wasm-runtime.js';
import { formatNumber, formatIndex, readNumber } from '../src/wasm-number.js';
import { HAS_CC, LLI, run, runInBrowser, wrap } from './helpers.js';

const CRASHED = 'Runtime error: too many function calls inside each other. The recursion never stops, or goes too deep.\n';
const NO_MEMORY = 'Runtime error: out of memory\n';

const output = (body, stdin) => {
  const r = runInBrowser(wrap(body), stdin);
  expect(r.errors).toBeUndefined();
  expect(r.stderr).toBe('');
  return r.stdout.trimEnd().split('\n');
};

// The LLVM backend is the reference: same output, same error, same exit status.
const matchesLLVM = (body, stdin = '') => {
  const source = wrap(body);
  const expected = run(source, { stdin });
  expect(expected.errors).toBeUndefined();
  expect(runInBrowser(source, stdin)).toEqual(expected);
  return expected;
};

describe('number formatting', () => {
  test.each([
    [0, '0'], [-0, '0'], [5, '5'], [-5, '-5'], [999999999999999, '999999999999999'],
    [1e15, '1e+15'], [-1e15, '-1e+15'], [123456789012345680000, '1.23456789e+20'],
    [1e24, '1e+24'], [1e-7, '1e-07'], [1e100, '1e+100'], [1.5e-300, '1.5e-300'],
    [0.1 + 0.2, '0.3'], [0.0001, '0.0001'], [0.00001, '1e-05'], [99999.99999999, '100000'],
    [9999999999.5, '1e+10'], [0.00009999999999999, '0.0001'],
    // Exact ties go to the even digit, unlike in JavaScript.
    [1234567890.5, '1234567890'], [1234567891.5, '1234567892'], [-1234567890.5, '-1234567890'],
    [2 ** -11, '0.00048828125'], [0.5 + 2 ** -33, '0.5000000001'],
    [NaN, 'nan'], [Infinity, 'inf'], [-Infinity, '-inf'],
  ])('%d prints as %s', (value, text) => expect(formatNumber(value)).toBe(text));

  test('an index in an error message always uses %.10g', () => {
    expect(formatIndex(1234567890123)).toBe('1.23456789e+12');
    expect(formatIndex(-0)).toBe('-0');
    expect(formatIndex(-1)).toBe('-1');
  });

  test.skipIf(!HAS_CC)('agrees with printf on 200,000 doubles', () => {
    const values = trickyDoubles(200000);
    const printed = c('double x; while (fread(&x, 8, 1, stdin) == 1) printf("%.10g\\n", x);', values);
    const lines = printed.split('\n');
    const wrong = [...values].flatMap((x, i) => {
      const expected = lines[i].replace('-nan', 'nan');
      return formatIndex(x) === expected ? [] : [[x, formatIndex(x), expected]];
    });
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});

function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return (state >> 8) & 0xffff;
  };
}

// Random bit patterns, ties at the tenth digit, neighbours of powers of ten, and denormals.
function trickyDoubles(count) {
  const next = random(7);
  const values = new Float64Array(count);
  const bits = new BigUint64Array(values.buffer);
  const word = () => (BigInt(next()) << 48n) | (BigInt(next()) << 32n) | (BigInt(next()) << 16n) | BigInt(next());
  for (let i = 0; i < count; i++) {
    const kind = i % 5;
    if (kind === 0) bits[i] = word();
    if (kind === 1) values[i] = (1000000000 + (next() * 65536 + next()) % 4294967296 + 0.5) * 2 ** (next() % 3) * (next() % 2 ? 1 : -1);
    if (kind === 2) {
      values[i] = Number(`1e${(next() % 632) - 323}`);
      bits[i] += BigInt((next() % 7) - 3);
    }
    if (kind === 3) bits[i] = word() >> BigInt(12 + (next() % 50));
    if (kind === 4) values[i] = (next() % 2 ? 1 : -1) * (next() * 65536 + next()) / 10 ** (next() % 14);
  }
  return values;
}

// Runs the body of a C main on some bytes and returns what it prints.
function c(body, stdin) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zmm-c-'));
  try {
    const program = `#include <math.h>\n#include <stdio.h>\n#include <string.h>\nint main(void) { ${body} return 0; }\n`;
    fs.writeFileSync(path.join(dir, 'a.c'), program);
    const cc = spawnSync('cc', ['-o', path.join(dir, 'a'), path.join(dir, 'a.c'), '-lm'], { encoding: 'utf8' });
    if (cc.status !== 0) throw new Error(cc.stderr);
    return spawnSync(path.join(dir, 'a'), [], { input: stdin, encoding: 'utf8', maxBuffer: 1 << 28 }).stdout;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('reading input', () => {
  const inputs = [
    '3abc', '3 abc', '1e5', '.5', '5.', '.', '+3', '-3', '--3', '+', '-', '+-1', '0x1F', '0X1f', '0x', '0x.', '0xg', '0x1p4',
    '0x1.8p-1', '0x1p', '0x1p+', '0x.8', '-0x10', '0x1.8.8', '0x1e5', 'inf', 'INF', '-inf', 'infinity', 'infinitx',
    'infi', 'infx', 'in', 'nan', 'NaN', '-nan', 'na', 'nanx', 'nan(1)', '1e', '1ex', '1e+', '1e+x', '1e-3', '1E3',
    '1e5.5', '1.2.3', '1..2', '1,000', '00012', '0b1', '1e400', '-1e400', '1e-400', '4.9e-324', '2e-324', '0.1e1e1',
    '123456789012345678901234567890', '0.30000000000000004', '9007199254740993', '0x20000000000001',
    '0x20000000000003', '0x1.fffffffffffff8p0', '0x1p-1074', '0x1.8p-1074', '0x1p-1075', '0x1p1024', '0x0p99999',
    '\t\n\v\f\r 7', '\u00a07', 'é', '', ' ', '\n\n', '0x1p99999999999', '0x1p-99999999999', '1e99999999999', '0e99999999999',
  ];

  test.skipIf(!HAS_CC)('numbers match scanf, including what is left over', () => {
    const body = `
      char all[4096]; size_t n = fread(all, 1, sizeof all, stdin); char *line = all, *end;
      while (line < all + n && (end = strchr(line, 1))) {
        *end = 0;
        FILE *in = end > line ? fmemopen(line, end - line, "r") : fopen("/dev/null", "r");
        double x = 0; int got = fscanf(in, "%lf", &x), left = 0;
        while (fgetc(in) != EOF) left++;
        if (got == 1) printf("%d %.17g %d\\n", got, isnan(x) ? NAN : x, left); else printf("%d\\n", got);
        line = end + 1;
      }`;
    const expected = c(body, inputs.join('\x01') + '\x01').trimEnd().split('\n').map(line => line.split(' '));
    inputs.forEach((text, i) => {
      const bytes = new TextEncoder().encode(text);
      const { status, value, position } = readNumber(bytes, 0);
      const [got, number, left] = expected[i];
      const label = JSON.stringify(text);
      expect(`${label} ${status}`).toBe(`${label} ${got}`);
      if (got !== '1') return;
      const wanted = { inf: Infinity, '-inf': -Infinity, nan: NaN }[number] ?? Number(number);
      expect([label, value, bytes.length - position]).toEqual([label, wanted, Number(left)]);
    });
  });

  const mixed = 'let n\nlet s = ""\nlet m\nlet t = ""\ninput(n)\nprint(n)\ninput(s)\nprint("[" + s + "]")\ninput(m)\nprint(m)\ninput(t)\nprint("[" + t + "]")';
  test.skipIf(!LLI).each([
    ['12 hello world  \n  7\n\n  bye', 'a number, text, a number, text'],
    ['3abc\n4', 'a number with text stuck to it'],
    ['1ex y\n0x10 z', 'half an exponent'],
    ['1\r\nab\r\n2\r\ncd\r\n', 'Windows line endings'],
    ['1\na', 'input that runs out'],
    ['1\nab\nxyz', 'text where a number should be'],
    ['1 नमस्ते 🚀\n2 é', 'unicode'],
    ['1 a\0b\n2 \0c', 'zero bytes'],
    [`1 ${'x'.repeat(1022)}é12\n34\nq`, 'a line that is cut inside a character'],
    [`1 ${'é'.repeat(600)}\n5 q`, 'a long line that is cut between characters'],
    [`1 ${'y'.repeat(1023)}\n5 q`, 'a line of exactly 1023 bytes'],
    ['1 \ufeffbom\n2 \ufeff', 'byte order marks'],
  ])('%j matches LLVM: %s', stdin => { matchesLLVM(mixed, stdin); });

  test.skipIf(!LLI)('text cut inside a character is whole again after joining', () => {
    const r = matchesLLVM('let s = ""\nlet t = ""\ninput(s)\ninput(t)\nprint(s + t)', `${'x'.repeat(1022)}é!`);
    expect(r.stdout).toBe(`${'x'.repeat(1022)}é!\n`);
  });
});

describe('arrays', () => {
  test('each call has its own arrays', () => {
    const numbers = 'fun f {\narg = (n)\nlet a = [n, n * 10, 0]\nif n > 0 {\na[2] = f(n - 1)\n}\nreturn a[0] + a[1] + a[2]\n}\nprint(f(200))';
    expect(output(numbers)).toEqual([String(11 * 200 * 201 / 2)]);
    const strings = 'fun f {\narg = (n)\nlet a = ["<" + n, ">"]\nlet r = ""\nif n > 0 {\nr = f(n - 1)\n}\nreturn a[0] + r + a[1]\n}\nprint(f(3))';
    expect(output(strings)).toEqual(['<3<2<1<0>>>>']);
  });

  test('arrays start empty in every call', () => {
    const body = 'fun f {\narg = (n)\nif n == 1 {\nlet a = [7, 8]\nlet s = ["x", "y"]\nreturn 0\n}\nprint(a[1])\nprint("[" + s[1] + "]")\nreturn 0\n}\nf(1)\nf(2)';
    expect(output(body)).toEqual(['0', '[]']);
  });

  test('returning from inside loops gives the space back', () => {
    const body = `fun f {
arg = (n)
let a = [1, 2, 3, 4, 5, 6, 7, 8]
let s = ["a", "b"]
for i = 0, i < 8, i++ {
while true {
if a[i] == n { return a[i] }
if n == 9 { return 9 }
break
}
}
return 0
}
let sum = 0
for i = 0, i < 3000000, i++ {
sum += f(i & 7)
}
print(sum)`;
    expect(output(body)).toEqual([String(3000000 / 8 * 28)]);
  });

  test('a literal may read the array it replaces', () => {
    expect(output('let a = [1, 2, 3]\na = [a[2], a[1], a[0]]\nprint(a[0])\nprint(a[2])')).toEqual(['3', '1']);
    expect(output('let a = ["x", "y"]\na = [a[1], a[0] + a[1]]\nprint(a[0])\nprint(a[1])')).toEqual(['y', 'xy']);
    expect(output('let a = [1, 2]\nfun f {\nreturn a[0]\n}\na = [5, f()]\nprint(a[1])')).toEqual(['1']);
  });

  test.skipIf(!LLI)('empty arrays reject every index', () => {
    const r = matchesLLVM('let a = []\nlet z = 0 * -1\nprint(a[z])');
    expect(r.stderr).toBe('Runtime error at line 4: index -0 is out of bounds for a (size 0)\n');
  });

  test('a parameter that becomes an array in a function nobody calls', () => {
    expect(output('fun f {\narg = (p)\np = [1, 2]\nreturn p[0]\n}\nprint(1)')).toEqual(['1']);
  });

  test('let without a value clears an array', () => {
    expect(output('let a\na = [1, 2]\nprint(a[1])\nlet a\nprint(a[1])')).toEqual(['2', '0']);
  });

  test('large literals', () => {
    const elements = Array.from({ length: 30000 }, (_, i) => `z + ${i}`).join(', ');
    expect(output(`let z = 1\nlet a = [0, ${elements}]\na = [a[1], ${elements}]\nprint(a[0])\nprint(a[30000])`)).toEqual(['1', '30000']);
  });
});

describe.skipIf(!LLI)('order of evaluation matches LLVM', () => {
  const say = 'let log = ""\nlet a = [10, 20, 30]\nlet s = ["p", "q"]\nfun t {\narg = (x)\nlog = log + x + " "\nreturn x\n}\nfun set {\narg = (i, v)\na[i] = v\nreturn v\n}\n';
  test.each([
    ['arguments and operators', 'print(t(1) + t(2) * t(3) - t(4))\nprint(set(t(0), t(5)))\nprint(log)'],
    ['a variable read before a call that changes it', 'let g = 1\nfun bump {\ng = g + 1\nreturn g\n}\nprint(g + bump())\nprint(g + bump() * g)\nprint(bump() + g)'],
    ['the element is read after the right side ran', 'a[0] += set(0, 100)\nprint(a[0])\na[t(1)] -= t(2) + set(1, 7)\nprint(a[1])\nprint(log)'],
    ['text elements too', 's[0] += s[1] + t(4)\nprint(s[0])\ns[t(1)] += "!"\nprint(s[1])\nprint(log)'],
    ['the index is checked before the right side', 'a[5] = set(0, 1)\nprint("no")'],
    ['the index of a compound assignment too', 'a[t(3)] += t(9)'],
    ['literals', 'a = [t(1), a[0], set(0, 99)]\nprint(a[0])\nprint(a[1])\nprint(a[2])\nprint(log)'],
    ['steps inside an index', 'let i = 0\na[i++] = i++\nprint(a[0])\nprint(i)\nprint(a[i--] + a[--i])\na[a[0]++ - 1]++\nprint(a[0])\nprint(a[1])'],
    ['short circuits', 'print(t(0) && t(1))\nprint(t(2) || t(3))\nprint(t(1) && t(0) || t(7))\nprint(0/0 && 1)\nprint(!(0/0))\nprint(log)'],
  ])('%s', (_name, body) => { matchesLLVM(say + body); });
});

describe.skipIf(!LLI)('numbers match LLVM', () => {
  test.each([
    ['comparisons with nan', 'let n = 0/0\nprint(n == n)\nprint(n != n)\nprint(n < 1)\nprint(n >= 1)\nif n {\nprint("yes")\n}\nwhile n {\nprint("once")\nbreak\n}\nprint(!n)'],
    ['negative zero', 'let z = 0 * -1\nprint(z)\nprint("" + z)\nprint(1 / z)\nprint(1 / -z)\nprint(1 / (0 - 0))\nprint(1 / (-6 % 3))\nprint(1 / (6 % -3))\nprint(-0.0)'],
    ['remainders', ['5.5 % 2', '-7 % 3', '7 % -3', '-7 % -3', '1 % 0', '1/0 % 2', '2 % (1/0)', '0/0 % 1', '9007199254740993 % 2', '1000000000000000000000 % 7', '18446744073709551616 % 10', '9223372036854775808 % 10', '0.3 % 0.1', '-0.5 % 1'].map(e => `print(${e})`).join('\n')],
    ['bits', ['5 & 3', '-1 & 255', '5.9 | 0', '-5.9 | 0', '0/0 | 0', '1/0 | 0', '-1/0 | 0', '1/0 ^ 1', '1000000000000000000000 & 1023', '4294967296 | 1', '9007199254740993 ^ 1'].map(e => `print(${e})`).join('\n')],
    ['joining numbers and text', 'print("a" + 0.1 + 1/3)\nprint(1234567890.5 + "")\nprint(1/0 + "" + 0/0)\nprint(1 + 2 + "x" + 1 + 2)\nprint("" + 1000000000000000)'],
  ])('%s', (_name, body) => { matchesLLVM(body); });
});

describe('strings', () => {
  test.skipIf(!LLI)('are ordered by their UTF-8 bytes', () => {
    // As UTF-16, which JavaScript compares, U+FF5E comes after the emoji.
    const words = ['', 'a', 'ab', 'b', 'B', 'é', '～', '🚀', '｡', 'aé', 'a🚀', 'a～'];
    const lines = words.flatMap(x => words.map(y => `print(("${x}" < "${y}") + ("${x}" == "${y}") * 2 + ("${x}" >= "${y}") * 4)`));
    matchesLLVM(lines.join('\n'));
  });

  test('long strings compare and print correctly', () => {
    const grow = 'let s = "é🚀-"\nfor i = 0, i < 9, i++ {\ns = s + s\n}\n';
    const long = 'é🚀-'.repeat(512);
    expect(output(`${grow}print(s)`)).toEqual([long]);
    expect(output(`${grow}let t = s\ns = s + "a"\nt = t + "b"\nprint(s < t)\nprint(s == t)\nprint(s > "é")\nprint(t == t + "")\nprint(s)\nprint(t)`))
      .toEqual(['1', '0', '1', '1', `${long}a`, `${long}b`]);
    expect(output(`${grow}let t = s\ns = "a" + s\nt = "b" + t\nprint(s)\nprint(t)\nprint("<" + (s + 1) + ">")`))
      .toEqual([`a${long}`, `b${long}`, `<a${long}1>`]);
  });

  test('building a long string one character at a time works from both ends', () => {
    const body = 'let s = ""\nlet t = ""\nfor i = 0, i < 200000, i++ {\ns = s + (i % 10)\nt = (i % 10) + t\n}\nprint(s)\nprint(t)';
    const digits = '0123456789'.repeat(20000);
    expect(output(body)).toEqual([digits, [...digits].reverse().join('')]);
  });

  test('odd but valid literals', () => {
    expect(output('print("\ufeffx")\nprint("__proto__")\nprint("a\\b")')).toEqual(['\ufeffx', '__proto__', 'a\\b']);
    expect(output('print("\ud800" + "x")')).toEqual(['\ufffdx']);
  });

  test.each([
    ['one doubling string', 'print("before")\nlet s = "x"\nwhile true {\ns = s + s\n}'],
    ['one growing string', 'print("before")\nlet s = "0123456789012345678901234567890123456789"\nlet t = s + s + s + s\nwhile true {\ns = s + t\n}'],
    ['an array of big strings', `print("before")\nlet a = [${Array(400).fill('""').join(', ')}]\nlet s = "x"\nfor i = 0, i < 24, i++ {\ns = s + s\n}\nfor i = 0, i < 400, i++ {\na[i] = i + s + s\n}`],
  ])('%s runs out of memory quickly', (_name, body) => {
    const started = Date.now();
    const r = runInBrowser(wrap(body));
    expect(r).toMatchObject({ stdout: 'before\n', stderr: NO_MEMORY, status: 1 });
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe('deep recursion', () => {
  test.each([
    ['plain', 'fun f {\narg = (n)\nreturn f(n + 1) + 1\n}\nf(0)'],
    ['mutual', 'fun f {\narg = (n)\nreturn g(n) + 1\n}\nfun g {\narg = (n)\nreturn f(n) + 1\n}\nf(0)'],
    ['through strings', 'fun f {\narg = (s)\nreturn "a" + f(s + "b")\n}\nf("")'],
    ['with a number array', `fun f {\narg = (n)\nlet a = [${Array(5000).fill(1).join(', ')}]\nreturn f(n + 1) + a[0]\n}\nf(0)`],
    ['with a string array', `fun f {\narg = (n)\nlet a = [${Array(5000).fill('"x"').join(', ')}]\nreturn f(n + 1) + a[0]\n}\nf(0)`],
    ['while printing', 'fun f {\narg = (n)\nprint("line " + n)\nreturn f(n + 1) + 1\n}\nf(0)'],
  ])('%s stops with a clear message', (_name, body) => {
    const r = runInBrowser(wrap(`print("before")\n${body}\nprint("after")`));
    expect(r.stdout).toMatch(/^before\n/);
    expect(r.stdout).not.toContain('after');
    expect(r.stderr).toBe(CRASHED);
  });

  test('printed lines are neither lost nor repeated', () => {
    const r = runInBrowser(wrap('fun f {\narg = (n)\nprint(n)\nreturn f(n + 1) + 1\n}\nf(0)'));
    const lines = r.stdout.trimEnd().split('\n');
    expect(lines.length).toBeGreaterThan(1000);
    expect(lines.every((line, i) => line === String(i))).toBe(true);
  });

  test('reaches a useful depth', () => {
    expect(output('fun f {\narg = (n)\nif n == 0 { return 0 }\nreturn f(n - 1) + 1\n}\nprint(f(10000))')).toEqual(['10000']);
  });
});

describe('runWasm', () => {
  const writes = (body, stdin) => {
    const parts = [];
    const { wasm } = compileToWasm(wrap(body));
    const result = runWasm(wasm, { stdin, write: text => parts.push({ text, at: performance.now() }) });
    return { parts, result, ended: performance.now() };
  };

  test('stdin is optional', () => {
    expect(writes('let n\ninput(n)').result.error).toBe('Runtime error at line 3: input(n) has no input left to read');
  });

  test('sends many lines in few pieces', () => {
    const { parts } = writes('for i = 0, i < 100000, i++ {\nprint(i)\n}');
    expect(parts.length).toBeLessThan(200);
    expect(parts.map(p => p.text).join('')).toBe(Array.from({ length: 100000 }, (_, i) => `${i}\n`).join(''));
  });

  test.each([
    ['a loop', 'let x = 0\nfor i = 0, i < 300000000, i++ {\nx += i\n}'],
    ['recursion', 'fun fib {\narg = (n)\nif n < 2 { return n }\nreturn fib(n - 1) + fib(n - 2)\n}\nfib(38)'],
  ])('does not hold output back during %s', (_name, work) => {
    const { parts, ended } = writes(`for i = 0, i < 50, i++ {\nprint(i)\n}\n${work}`);
    expect(parts.map(p => p.text).join('')).toBe(Array.from({ length: 50 }, (_, i) => `${i}\n`).join(''));
    expect(ended - parts.at(-1).at).toBeGreaterThan(20);
  });

  test('failures that are not the program\'s fault are thrown', () => {
    const { wasm } = compileToWasm(wrap('print(1)'));
    expect(() => runWasm(wasm, { write: () => { throw new TypeError('worker is gone'); } })).toThrow('worker is gone');
    expect(() => runWasm(wasm, { write: () => { throw new RangeError('not a stack problem'); } })).toThrow('not a stack problem');
    expect(() => runWasm(new Uint8Array([1, 2, 3]), { write: () => {} })).toThrow(WebAssembly.CompileError);
  });

  test('runs do not affect each other', () => {
    const { wasm } = compileToWasm(wrap('let a = [1]\na[0] += 1\nlet s\ns = s + "x"\nprint(s + a[0])'));
    for (let i = 0; i < 3; i++) {
      let out = '';
      expect(runWasm(wasm, { write: text => { out += text; } })).toEqual({ error: null });
      expect(out).toBe('x2\n');
    }
  });
});

describe('diagnostics are the same as compile()', () => {
  const nested = n => `print(${'('.repeat(n)}1${')'.repeat(n)})`;
  test.each([
    'start\nlet a = @\nend', 'start\nprint(1\nend', 'start\nprint(b)\nend', '', 'print(1)', 'start\nend\nprint(1)',
    'start\nlet a = [1]\nprint(a)\na = "x"\nf(1)\nreturn 1\nend', wrap('let a = [1, "x"]'), wrap('break\nprint("a" - 1)'),
    wrap(nested(200)), wrap(nested(20000)), wrap(`print(${Array(20000).fill('1').join(' + ')})`), wrap(`print(${'-'.repeat(1)}${'!'.repeat(30000)}1)`),
  ])('%#', source => {
    const { wasm, diagnostics } = compileToWasm(source);
    expect(diagnostics).toEqual(compile(source).diagnostics);
    expect(wasm === null).toBe(diagnostics.length > 0);
  });
});

describe('found by the final check', () => {
  test.each(['print(a[-0.5])', 'a[-0.5] = 5', 'a[-0.9]++'])('an empty array has no element to round to: %s', use => {
    const { stdout, stderr } = matchesLLVM(`let a = []\nlet b = [1, 2]\nprint("x")\n${use}\nprint(b[0])`);
    expect(stdout).toBe('x\n');
    expect(stderr).toMatch(/^Runtime error at line 5: index -0\.[59] is out of bounds for a \(size 0\)\n$/);
  });

  test.skipIf(!HAS_CC)('an empty array has no element to round to in C', () => {
    const { stdout, stderr } = run(wrap('let a = []\nprint("x")\nprint(a[-0.5])'), { backend: 'c' });
    expect(stdout).toBe('x\n');
    expect(stderr).toMatch(/index -0\.5 is out of bounds for a \(size 0\)/);
  });

  test('continue in an inner loop stays in the inner loop', () => {
    matchesLLVM('for i = 0, i < 3, i++ {\nfor j = 0, j < 3, j++ {\nif j == 1 {\ncontinue\n}\nprint(i * 10 + j)\n}\nprint("next")\n}');
  });

  test('text arrays start out empty', () => {
    matchesLLVM('for i = 0, i < 1, i++ {\nif i == 5 {\nlet z = ["q"]\n}\nlet a = ["x"]\nprint(a[0] + "|")\n}');
  });

  test('an array literal that reads the array it replaces', () => {
    expect(output('let a = [1, 2]\na = [5, -a[0]]\nprint(a[1])')).toEqual(['-1']);
    expect(output('let a = [1, 2]\na = [5, a[0]++]\nprint(a[1])')).toEqual(['1']);
  });
});
